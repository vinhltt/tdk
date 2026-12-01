import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { cli, epic, issue, ledger, plan, project, REPO, spec, tmpDir, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

const kinds = (r: { json: Record<string, any> }) => (r.json['actions'] as Array<{ kind: string }>).map((a) => a.kind);

describe('plan pass 1', () => {
  it('lists a find lookup per unsynced unit with label, marker and key criteria', () => {
    const root = project({ ticketIsIssueKey: true });
    spec(root, 'sample-1');
    const r = cli(['plan', '--project-root', root, '--id', 'sample-1']);
    expect(r.code).toBe(0);
    expect(r.json['schema']).toBe(1);
    expect(r.json['phase']).toBe('lookup');
    expect(r.json['lookups'][0].by).toEqual([
      { by: 'label', value: 'tdk:feature/sample-1' },
      { by: 'marker', value: 'tdk-ref: feature/sample-1' },
      { by: 'key', value: 'sample-1' },
    ]);
  });

  it('emits a status lookup for linked units when statusMap exists', () => {
    const root = project({ statusMap: { done: 'Done' } });
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: issue(1) });
    const r = cli(['plan', '--project-root', root, '--id', 'sample-1']);
    expect(r.json['lookups'].map((l: { kind: string }) => l.kind)).toEqual(['status']);
  });

  it('keeps plan_hash stable and sensitive to the inputs', () => {
    const root = project();
    spec(root, 'sample-1');
    const args = ['plan', '--project-root', root, '--id', 'sample-1'];
    const a = cli(args).json['plan_hash'];
    expect(cli(args).json['plan_hash']).toBe(a);
    expect(cli([...args, '--force']).json['plan_hash']).not.toBe(a);
    spec(root, 'sample-1', { summary: 'changed' });
    expect(cli(args).json['plan_hash']).not.toBe(a);
  });

  it('echoes accept-drift and a lower access level', () => {
    const root = project();
    spec(root, 'sample-1');
    const r = cli(['plan', '--project-root', root, '--id', 'sample-1', '--accept-drift', '--access', 'comment']);
    expect(r.json['access']).toBe('comment');
    expect(r.json['accept_drift']).toBe(true);
  });
});

describe('plan pass 2 action kinds', () => {
  it('create: no entry and nothing found', () => {
    const root = project();
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1');
    expect(kinds(r)).toEqual(['create']);
    expect(r.json['actions'][0].needs_approval).toBe(false);
    expect(r.json['actions'][0].ledger_dir).toBe('.specify/feature/sample-1');
  });

  it('adopt by label needs approval', () => {
    const root = project();
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1', [], () => ({ state: 'found', matches: [{ ...issue(7), by: 'label' }] }));
    expect(r.json['actions'][0]).toMatchObject({ kind: 'adopt', needs_approval: true, match: { by: 'label' } });
  });

  it('adopt by key when the ticket is the issue key', () => {
    const root = project({ ticketIsIssueKey: true });
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1', [], () => ({ state: 'found', matches: [{ ...issue(7), by: 'key' }] }));
    expect(r.json['actions'][0]).toMatchObject({ kind: 'adopt', match: { by: 'key' } });
  });

  it('adopt for a marker match that is not by the current identity', () => {
    const root = project();
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1', [], () => ({ state: 'found', matches: [{ ...issue(7), by: 'marker', author_is_self: false }] }));
    expect(r.json['actions'][0]).toMatchObject({ kind: 'adopt', needs_approval: true, match: { by: 'marker' } });
  });

  it('relink: one marker match authored by the current identity needs no approval', () => {
    const root = project();
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1', [], () => ({ state: 'found', matches: [{ ...issue(7), by: 'marker', author_is_self: true }] }));
    expect(r.json['actions'][0]).toMatchObject({ kind: 'relink', needs_approval: false, match: { by: 'marker' } });
  });

  it('adopt lists every candidate when several issues match', () => {
    const root = project();
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1', [], () => ({ state: 'found', matches: [{ ...issue(7), by: 'marker', author_is_self: true }, { ...issue(8), by: 'label' }] }));
    expect(r.json['actions'][0].kind).toBe('adopt');
    expect(r.json['actions'][0].match.id).toBe(issue(8).id);
    expect(r.json['actions'][0].candidates).toHaveLength(2);
  });

  it('link: entry has a parent but was never linked', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: { ...issue(2), parent_id: issue(1).id } });
    expect(kinds(plan(root, 'sample-1'))).toEqual(['link']);
  });

  it('update when the source hash differs, skip when it matches', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: { ...issue(1), last_push_hash: 'stale' } });
    const first = plan(root, 'sample-1');
    expect(kinds(first)).toEqual(['update']);
    ledger(dir, { spec: { ...issue(1), last_push_hash: first.json['actions'][0].source_hash } });
    const second = plan(root, 'sample-1');
    expect(second.json['actions'][0]).toMatchObject({ kind: 'skip', reason: 'unchanged' });
  });

  it('source hash ignores CRLF and surrounding whitespace but follows SC lines and questions', () => {
    const root = project();
    spec(root, 'sample-1');
    const hash = () => plan(root, 'sample-1').json['actions'][0].source_hash;
    const a = hash();
    write(join(root, '.specify/feature/sample-1/spec.md'), (spec(root, 'sample-1'), '') + require('node:fs').readFileSync(join(root, '.specify/feature/sample-1/spec.md'), 'utf8').replace(/\n/g, '\r\n'));
    expect(hash()).toBe(a);
    spec(root, 'sample-1', { criteria: ['- **SC-001**: sample outcome', '- **SC-002**: another'] });
    const b = hash();
    expect(b).not.toBe(a);
    spec(root, 'sample-1', { criteria: ['- **SC-001**: sample outcome', '- **SC-002**: another'], questions: '1. Open?' });
    expect(hash()).not.toBe(b);
  });

  it('--force updates every linked unit and never creates for a unit with an entry', () => {
    const root = project();
    const dir = epic(root, 'sample-epic', ['alpha', 'beta']);
    ledger(dir, { epic: issue(1), 'seed:alpha': issue(2), 'seed:beta': issue(3) });
    const r = plan(root, 'sample-epic', ['--force']);
    expect(kinds(r)).toEqual(['update', 'update', 'update']);
    expect(kinds(r)).not.toContain('create');
  });

  it('epic plan: epic and seeds come first-to-last, seeds are children of the epic', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha', 'beta']);
    const r = plan(root, 'sample-epic');
    expect(r.json['actions'].map((a: { key: string }) => a.key)).toEqual(['epic', 'seed:alpha', 'seed:beta']);
    expect(r.json['actions'][1].parent).toMatchObject({ key: 'epic' });
  });

  it('skips a seed whose child spec owns the issue', () => {
    const root = project();
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: { ...issue(1), last_push_hash: 'x' }, 'seed:alpha': { ...issue(2), child_spec: 'feature/sample-child' } });
    const r = plan(root, 'sample-epic');
    expect(r.json['actions'][1].reason).toStartWith('child-owned');
  });

  it('orphan: a seed key missing from the manifest', () => {
    const root = project();
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: issue(1), 'seed:alpha': issue(2), 'seed:gone': issue(3) });
    const r = plan(root, 'sample-epic');
    expect(kinds(r)).toContain('orphan');
    expect(r.json['actions'].find((a: { kind: string }) => a.kind === 'orphan').key).toBe('seed:gone');
  });

  it('a pull-direction entry follows the linked rules: update on a changed hash, never create', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: { ...issue(1), direction: 'pull' } });
    const first = plan(root, 'sample-1');
    expect(kinds(first)).toEqual(['update']);
    ledger(dir, { spec: { ...issue(1), direction: 'pull', last_push_hash: first.json['actions'][0].source_hash } });
    expect(kinds(plan(root, 'sample-1'))).toEqual(['skip']);
  });
});

describe('createAt clarify', () => {
  it('skips a spec whose gate source is tdk-specify', () => {
    const root = project({ createAt: 'clarify' });
    spec(root, 'sample-1', { gateSource: 'tdk-specify' });
    expect(plan(root, 'sample-1').json['actions'][0]).toMatchObject({ kind: 'skip', reason: expect.stringContaining('create-at') });
  });

  it('creates when the gate source is tdk-clarify', () => {
    const root = project({ createAt: 'clarify' });
    spec(root, 'sample-1', { gateSource: 'tdk-clarify' });
    expect(kinds(plan(root, 'sample-1'))).toEqual(['create']);
  });

  it('treats a missing gate as not clarified', () => {
    const root = project({ createAt: 'clarify' });
    spec(root, 'sample-1', { gateSource: null });
    expect(kinds(plan(root, 'sample-1'))).toEqual(['skip']);
  });

  it('creates once the lifecycle reached planned', () => {
    const root = project({ createAt: 'clarify' });
    const dir = spec(root, 'sample-1', { gateSource: 'tdk-specify' });
    write(join(dir, 'plan.md'), '---\nstatus: planned\n---\n# Plan\n\n## Phases\n\n| # | File | Status | Blocks | BlockedBy |\n|---|---|---|---|---|\n| 1 | [phase-1-sample](phase-1-sample.md) | todo | — | — |\n');
    expect(kinds(plan(root, 'sample-1'))).toEqual(['create']);
  });

  it('creates epic and seed units regardless', () => {
    const root = project({ createAt: 'clarify' });
    epic(root, 'sample-epic', ['alpha']);
    expect(kinds(plan(root, 'sample-epic'))).toEqual(['create', 'create']);
  });
});

describe('plan stops', () => {
  const stopCode = (r: { json: Record<string, any>; code: number }) => { expect(r.code).not.toBe(0); return r.json['stop'].code; };

  it('hash mismatch, missing observation, observation error', () => {
    const root = project();
    spec(root, 'sample-1');
    const first = cli(['plan', '--project-root', root, '--id', 'sample-1']);
    const observed = join(tmpDir(), 'o.json');
    write(observed, JSON.stringify({ lookups: {} }));
    const run = (hash: string) => cli(['plan', '--project-root', root, '--id', 'sample-1', '--observed', observed, '--expect-hash', hash]);
    expect(stopCode(run('0'.repeat(64)))).toBe('plan-hash-mismatch');
    expect(stopCode(run(first.json['plan_hash']))).toBe('observation-missing');
    write(observed, JSON.stringify({ lookups: { [first.json['lookups'][0].id]: { state: 'error', error: 'boom' } } }));
    expect(stopCode(run(first.json['plan_hash']))).toBe('observation-error');
  });

  it('observation matches from a foreign repo are rejected', () => {
    const root = project();
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1', [], () => ({ state: 'found', matches: [{ id: 'other-org/other#1', url: 'https://github.com/other-org/other/issues/1', by: 'label' }] }));
    expect(stopCode(r)).toBe('ledger-entry-foreign-target');
  });

  it('an invalid observation file stops', () => {
    const root = project();
    spec(root, 'sample-1');
    const first = cli(['plan', '--project-root', root, '--id', 'sample-1']);
    const observed = join(tmpDir(), 'o.json');
    write(observed, '{"lookups": 5}');
    expect(stopCode(cli(['plan', '--project-root', root, '--id', 'sample-1', '--observed', observed, '--expect-hash', first.json['plan_hash']]))).toBe('observation-invalid');
  });

  it('access above the configured level is refused', () => {
    const root = project({ access: 'comment' });
    spec(root, 'sample-1');
    expect(stopCode(cli(['plan', '--project-root', root, '--id', 'sample-1', '--access', 'write']))).toBe('access-raise-refused');
  });

  it('not-configured and config-invalid', () => {
    const none = project(null);
    expect(stopCode(cli(['plan', '--project-root', none, '--id', 'sample-1']))).toBe('not-configured');
    const bad = project({ provider: 'github', target: { repo: 'not-a-repo' } });
    const r = cli(['plan', '--project-root', bad, '--id', 'sample-1']);
    expect(stopCode(r)).toBe('config-invalid');
    expect(r.json['stop'].message).toStartWith('tracker config invalid');
  });

  it('ledger-mismatch stops before any action', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: issue(1) }, { target: { repo: 'sample-org/other-repo' } });
    expect(stopCode(plan(root, 'sample-1'))).toBe('ledger-mismatch');
  });

  it('a ledger entry from another repo is foreign', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: { id: 'other-org/other#1', url: 'https://github.com/other-org/other/issues/1' } });
    expect(stopCode(plan(root, 'sample-1'))).toBe('ledger-entry-foreign-target');
  });

  it('a ledger child_spec with traversal or an absolute path is invalid', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: { ...issue(1), child_spec: '../x' } });
    expect(stopCode(plan(root, 'sample-1'))).toBe('ledger-invalid');
    ledger(dir, { spec: { ...issue(1), child_spec: '/etc/x' } });
    expect(stopCode(plan(root, 'sample-1'))).toBe('ledger-invalid');
  });

  it('custom without a recipe, and a recipe outside the workspace', () => {
    const custom = project({ provider: 'custom', target: {} });
    spec(custom, 'sample-1');
    expect(stopCode(cli(['plan', '--project-root', custom, '--id', 'sample-1']))).toBe('custom-missing-recipe');
    const outside = tmpDir();
    write(join(outside, 'r.md'), 'x');
    const root = project({ recipe: join(outside, 'r.md') });
    spec(root, 'sample-1');
    expect(stopCode(cli(['plan', '--project-root', root, '--id', 'sample-1']))).toBe('path-outside-workspace');
  });

  it('unknown task id and legacy layout', () => {
    const root = project();
    expect(stopCode(cli(['plan', '--project-root', root, '--id', 'sample-9']))).toBe('unit-resolve-failed');
    write(join(root, '.specify/feature/sample-old/tasks-breakdown/index.md'), '# old');
    const r = cli(['plan', '--project-root', root, '--id', 'sample-old']);
    expect(stopCode(r)).toBe('legacy-layout');
    expect(r.json['stop'].message).toContain('legacy layout detected');
  });

  it('unknown flags and commands are a JSON stop', () => {
    expect(cli(['plan', '--bogus']).json['stop'].code).toBe('invalid-argument');
    expect(cli(['nope']).json['stop'].code).toBe('invalid-argument');
    const root = project();
    expect(cli(['plan', '--project-root', root, '--id', 'x', '--entry', 'y']).json['stop'].code).toBe('invalid-argument');
  });
});

it('REPO fixture stays generic', () => {
  expect(REPO).toBe('sample-org/sample-repo');
});
