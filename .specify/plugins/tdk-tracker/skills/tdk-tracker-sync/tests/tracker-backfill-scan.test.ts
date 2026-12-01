import { describe, expect, it } from 'bun:test';
import { mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { cli, epic, issue, ledger, project, spec, tmpDir, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

type Json = Record<string, any>;

function planAll(root: string, observe: (lookupId: string) => unknown = () => ({ state: 'not-found' }), extra: string[] = []) {
  const first = cli(['plan', '--project-root', root, '--all', ...extra]);
  if (first.code !== 0) return { first, second: first };
  const lookups: Record<string, unknown> = {};
  for (const l of first.json['lookups'] as Array<{ id: string }>) lookups[l.id] = observe(l.id);
  const observed = join(tmpDir(), 'observed.json');
  write(observed, JSON.stringify({ lookups }));
  const second = cli(['plan', '--project-root', root, '--all', ...extra, '--observed', observed, '--expect-hash', first.json['plan_hash']]);
  return { first, second };
}

const order = (r: { json: Json }) => (r.json['actions'] as Array<{ kind: string; unit: string }>).map((a) => `${a.kind} ${a.unit.replace('.specify/feature/', '')}`);

describe('plan --all', () => {
  it('merges an epic, its seeds, a promoted child and a standalone spec in dependency order', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha', 'beta']);
    spec(root, 'sample-child', { frontmatter: 'promoted_from: "sample-epic#alpha"\n' });
    spec(root, 'sample-standalone');
    spec(root, 'sample-parent');
    spec(root, 'sample-grandchild', { frontmatter: 'parent_spec: sample-parent\n' });
    const { second } = planAll(root);
    expect(second.code).toBe(0);
    expect(order(second)).toEqual([
      'create sample-epic:epic',
      'create sample-epic:seed:beta',
      'create sample-epic:seed:alpha',
      'create sample-parent:spec',
      'create sample-grandchild:spec',
      'create sample-standalone:spec',
    ]);
  });

  it('one plan hash covers every unit and a changed unit changes it', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha']);
    spec(root, 'sample-a');
    const before = cli(['plan', '--project-root', root, '--all']).json['plan_hash'];
    spec(root, 'sample-a', { summary: 'Changed problem.' });
    const after = cli(['plan', '--project-root', root, '--all']).json['plan_hash'];
    expect(before).toMatch(/^[0-9a-f]{64}$/);
    expect(after).not.toBe(before);
  });

  it('skips archive/ at the top and inside a folder', () => {
    const root = project();
    spec(root, 'sample-live');
    write(join(root, '.specify', 'archive', 'feature', 'sample-old', 'spec.md'), '---\ntitle: Old\n---\n# Old\n');
    write(join(root, '.specify', 'feature', 'archive', 'spec.md'), '# not a unit\n');
    const { first } = planAll(root);
    expect((first.json['units'] as Json[]).map((u) => u['taskId'])).toEqual(['feature/sample-live']);
  });

  it('stops on a legacy tasks-breakdown/index.md', () => {
    const root = project();
    spec(root, 'sample-live');
    write(join(root, '.specify', 'feature', 'sample-legacy', 'tasks-breakdown', 'index.md'), '# index\n');
    const r = cli(['plan', '--project-root', root, '--all']);
    expect(r.code).toBe(1);
    expect(r.json['stop'].code).toBe('legacy-layout');
    expect(r.json['stop'].message).toContain('legacy layout detected');
  });

  it('an empty workspace plans nothing', () => {
    const root = project();
    const { first, second } = planAll(root);
    expect(first.json['units']).toEqual([]);
    expect(second.json['actions']).toEqual([]);
  });

  it('a linked unit with an unchanged hash is skipped, a spec seeded from an issue is link-source', () => {
    const root = project();
    const dir = spec(root, 'sample-linked');
    ledger(dir, { spec: { ...issue(1), last_push_hash: 'x' } });
    spec(root, 'sample-seeded', { frontmatter: `input: "Title\\n\\nSource issue: ${issue(7).url}"\n` });
    const { second } = planAll(root);
    expect(order(second)).toEqual(['update sample-linked:spec', 'link-source sample-seeded:spec']);
  });

  it('orphan seed keys are reported per epic', () => {
    const root = project();
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: { ...issue(1), last_push_hash: 'x' }, 'seed:gone': { ...issue(2), last_push_hash: 'y' } });
    const { second } = planAll(root, () => ({ state: 'not-found' }));
    expect(order(second).filter((line) => line.startsWith('orphan'))).toEqual(['orphan sample-epic:seed:gone']);
  });

  it('rejects a scanned directory that is a symlink out of the workspace', () => {
    const root = project();
    const outside = tmpDir();
    write(join(outside, 'spec.md'), '---\ntitle: Outside\n---\n# Outside\n');
    mkdirSync(join(root, '.specify', 'feature'), { recursive: true });
    symlinkSync(outside, join(root, '.specify', 'feature', 'sample-link'));
    const r = cli(['plan', '--project-root', root, '--all']);
    expect(r.code).toBe(1);
    expect(r.json['stop'].code).toBe('path-outside-workspace');
  });

  it('cannot be combined with --id and needs one of the two', () => {
    const root = project();
    expect(cli(['plan', '--project-root', root, '--all', '--id', 'x']).json['stop'].code).toBe('invalid-argument');
    expect(cli(['plan', '--project-root', root]).json['stop'].code).toBe('invalid-argument');
  });
});

describe('adopt proposals', () => {
  const lookupFor = (json: Json, suffix: string) => (json['lookups'] as Json[]).find((l) => String(l['unit']).endsWith(suffix))!['id'];

  it('pass 1 lists the title of every unit that still needs a search', () => {
    const root = project();
    const dir = spec(root, 'sample-linked', { title: 'Linked one' });
    ledger(dir, { spec: { ...issue(1), last_push_hash: 'x' } });
    spec(root, 'sample-open', { title: 'Open one' });
    const first = cli(['plan', '--project-root', root, '--all']);
    expect(first.json['title_candidates']).toEqual([{ unit: '.specify/feature/sample-open:spec', title: 'Open one' }]);
  });

  it('a key match is an adopt that needs approval', () => {
    const root = project();
    spec(root, 'sample-a');
    const { second } = planAll(root, () => ({ state: 'found', matches: [{ ...issue(3), by: 'key' }] }));
    const [action] = second.json['actions'];
    expect(action).toMatchObject({ kind: 'adopt', needs_approval: true, match: { by: 'key', id: issue(3).id } });
  });

  it('a marker match by another author is an adopt that needs approval; one by the current identity is a relink', () => {
    const root = project();
    spec(root, 'sample-a');
    const foreign = planAll(root, () => ({ state: 'found', matches: [{ ...issue(3), by: 'marker', author_is_self: false }] }));
    expect(foreign.second.json['actions'][0]).toMatchObject({ kind: 'adopt', needs_approval: true, match: { by: 'marker' } });
    const own = planAll(root, () => ({ state: 'found', matches: [{ ...issue(3), by: 'marker', author_is_self: true }] }));
    expect(own.second.json['actions'][0].kind).toBe('relink');
  });

  it('a pair the agent proposes by title goes through the observation and always needs approval', () => {
    const root = project();
    spec(root, 'sample-a');
    const { first, second } = planAll(root, () => ({ state: 'found', matches: [{ ...issue(4), by: 'title', author_is_self: true }] }));
    expect(lookupFor(first.json, ':spec')).toBe('find:.specify/feature/sample-a:spec');
    expect(second.json['actions'][0]).toMatchObject({ kind: 'adopt', needs_approval: true, match: { by: 'title', id: issue(4).id } });
  });

  it('a title match ranks below key and marker when several issues match', () => {
    const root = project();
    spec(root, 'sample-a');
    const { second } = planAll(root, () => ({
      state: 'found',
      matches: [{ ...issue(4), by: 'title' }, { ...issue(5), by: 'marker', author_is_self: false }],
    }));
    const action = second.json['actions'][0];
    expect(action.match.id).toBe(issue(5).id);
    expect(action.candidates.map((c: Json) => c['by'])).toEqual(['marker', 'title']);
  });

  it('a unit with an unresolved lineage is unlinked and has no lookup to adopt through', () => {
    const root = project();
    spec(root, 'sample-old', { frontmatter: 'promoted_from: "SAMPLE-9"\n' });
    const { first, second } = planAll(root);
    expect(first.json['lookups']).toEqual([]);
    expect(first.json['title_candidates']).toEqual([]);
    expect(second.json['actions'][0].kind).toBe('unlinked');
  });

  it('adopt at comment access carries the marker in a comment, at readonly it is skipped', () => {
    const root = project();
    spec(root, 'sample-a');
    const found = () => ({ state: 'found', matches: [{ ...issue(4), by: 'title' }] });
    expect(planAll(root, found, ['--access', 'write']).second.json['actions'][0].kind).toBe('adopt');
    const comment = planAll(root, found, ['--access', 'comment']).second.json['actions'][0];
    expect(comment).toMatchObject({ kind: 'adopt', marker_via: 'comment' });
    expect(planAll(root, found, ['--access', 'readonly']).second.json['actions'][0].kind).toBe('skip');
  });
});

describe('plan --all failures and manifest rows', () => {
  it('names the directory that stopped the scan', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha']);
    write(join(root, '.specify/feature/sample-epic/tasks-breakdown.md'), '# T\n\n## Child Spec Seeds\n\n| # | Slice key | Title | Depends on | Seed file | Status |\n|---|---|---|---|---|---|\n| 001 | alpha | A | none | [x](../../escape.md) | |\n');
    const r = cli(['plan', '--project-root', root, '--all']);
    expect(r.json['stop']).toMatchObject({ code: 'path-outside-workspace', id: 'feature/sample-epic' });
    expect(r.json['stop'].message).toContain('feature/sample-epic');
  });

  it('a manifest row with an empty seed file cell is still a seed unit', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha']);
    write(join(root, '.specify/feature/sample-epic/tasks-breakdown.md'), '# T\n\n## Child Spec Seeds\n\n| # | Slice key | Title | Depends on | Seed file | Status |\n|---|---|---|---|---|---|\n| 001 | alpha | Title of alpha | none |  | |\n');
    const r = cli(['plan', '--project-root', root, '--id', 'sample-epic']);
    expect(r.code).toBe(0);
    expect((r.json['units'] as Array<{ key: string }>).map((u) => u.key)).toEqual(['epic', 'seed:alpha']);
  });
});
