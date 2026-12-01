import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { epic, issue, ledger, plan, project, spec, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

const keys = (r: { json: Record<string, any> }) => (r.json['actions'] as Array<{ key: string; kind: string }>).map((a) => `${a.kind}:${a.key}`);

describe('spec lineage', () => {
  it('promoted_from <epic>#<slice> is a seed in the epic ledger, with the epic synced first', () => {
    const root = project();
    const epicDir = epic(root, 'sample-epic', ['alpha']);
    spec(root, 'sample-child', { frontmatter: 'promoted_from: "sample-epic#alpha"\n' });
    const r = plan(root, 'sample-child');
    expect(keys(r)).toEqual(['create:epic', 'create:seed:alpha']);
    const seed = r.json['actions'][1];
    expect(seed.ledger_dir).toBe('.specify/feature/sample-epic');
    expect(seed.ref).toBe('feature/sample-epic#alpha');
    expect(seed.parent.key).toBe('epic');

    ledger(epicDir, { epic: { ...issue(1), last_push_hash: 'x' } });
    const linked = plan(root, 'sample-child');
    expect(keys(linked)).toEqual(['create:seed:alpha']);
    expect(linked.json['actions'][0].parent.id).toBe(issue(1).id);
  });

  it('adds the raw promoted_from value as a marker lookup', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha']);
    spec(root, 'sample-child', { frontmatter: 'promoted_from: "sample-epic#alpha"\n' });
    const r = plan(root, 'sample-child', [], () => ({ state: 'not-found' }));
    expect(r.code).toBe(0);
    const first = require('node:child_process').spawnSync(process.execPath, [join(import.meta.dir, '../scripts/tracker-action-plan.ts'), 'plan', '--project-root', root, '--id', 'sample-child']);
    const lookups = JSON.parse(first.stdout.toString()).lookups;
    const seed = lookups.find((l: { unit: string }) => l.unit.endsWith(':seed:alpha'));
    expect(seed.by.map((b: { value: string }) => b.value)).toContain('tdk-ref: sample-epic#alpha');
    expect(seed.by.map((b: { value: string }) => b.value)).toContain('tdk-ref: feature/sample-epic#alpha');
  });

  it('a slice missing from the manifest is unlinked, never created', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha']);
    spec(root, 'sample-child', { frontmatter: 'promoted_from: "sample-epic#nope"\n' });
    const r = plan(root, 'sample-child');
    expect(keys(r)).toEqual(['unlinked:spec']);
    expect(r.json['actions'][0].guidance).toContain('nope');
  });

  it('parent_spec makes a child of the parent spec and ignores a legacy promoted_from', () => {
    const root = project();
    const parentDir = spec(root, 'sample-parent');
    spec(root, 'sample-child', { frontmatter: 'parent_spec: sample-parent\npromoted_from: "SAMPLE-9"\n' });
    const first = plan(root, 'sample-child');
    expect(keys(first)).toEqual(['create:spec', 'create:spec']);
    expect(first.json['actions'][0].ledger_dir).toBe('.specify/feature/sample-parent');
    expect(first.json['actions'][1].parent.ledger_dir).toBe('.specify/feature/sample-parent');

    ledger(parentDir, { spec: issue(1) });
    const second = plan(root, 'sample-child');
    expect(keys(second)).toEqual(['create:spec']);
    expect(second.json['actions'][0].parent.id).toBe(issue(1).id);
  });

  it('a parent_spec loop stops', () => {
    const root = project();
    spec(root, 'sample-a', { frontmatter: 'parent_spec: sample-b\n' });
    spec(root, 'sample-b', { frontmatter: 'parent_spec: sample-a\n' });
    expect(plan(root, 'sample-a').json['stop'].code).toBe('lineage-cycle');
  });

  it('a legacy promoted_from without parent_spec is unlinked with guidance', () => {
    const root = project();
    spec(root, 'sample-1', { frontmatter: 'promoted_from: "SAMPLE-9"\n' });
    const r = plan(root, 'sample-1');
    expect(keys(r)).toEqual(['unlinked:spec']);
    expect(r.json['actions'][0].guidance).toContain('parent_spec');
  });

  it('a standalone spec is its own spec unit', () => {
    const root = project();
    spec(root, 'sample-1');
    expect(keys(plan(root, 'sample-1'))).toEqual(['create:spec']);
  });

  it('traversal through promoted_from or parent_spec stops', () => {
    const root = project();
    spec(root, 'sample-1', { frontmatter: 'promoted_from: "../../../etc#alpha"\n' });
    expect(plan(root, 'sample-1').json['stop'].code).toBe('path-traversal');
    spec(root, 'sample-2', { frontmatter: 'parent_spec: ../../x\n' });
    expect(plan(root, 'sample-2').json['stop'].code).toBe('path-traversal');
  });
});

describe('source issue', () => {
  const url = issue(5).url;

  it('links the source issue instead of creating one (block scalar and quoted scalar)', () => {
    for (const input of [`input: |\n  Seed text\n  Source issue: ${url}\n`, `input: "Seed text\\nSource issue: ${url}"\n`]) {
      const root = project();
      spec(root, 'sample-1', { frontmatter: input });
      const r = plan(root, 'sample-1');
      expect(r.json['actions'][0]).toMatchObject({ kind: 'link-source', source_issue_url: url });
    }
  });

  it('an existing ledger entry wins over the source line, and pull entries never create', () => {
    const root = project();
    const dir = spec(root, 'sample-1', { frontmatter: `input: |\n  Source issue: ${url}\n` });
    ledger(dir, { spec: { ...issue(5), direction: 'pull', last_pull_hash: 'h' } });
    expect(keys(plan(root, 'sample-1'))).toEqual(['update:spec']);
  });
});

describe('archived specs and epics', () => {
  it('resolve through archive/<folder>/<ticket> and by plain id', () => {
    const root = project();
    write(join(root, '.specify/archive/feature/sample-1/spec.md'), require('./fixtures').specMarkdown());
    expect(keys(plan(root, 'archive/feature/sample-1'))).toEqual(['create:spec']);
    expect(keys(plan(root, 'sample-1'))).toEqual(['create:spec']);
  });

  it('an archived epic resolves too', () => {
    const root = project();
    const dir = epic(root, 'sample-epic', ['alpha']);
    require('node:fs').mkdirSync(join(root, '.specify/archive/feature'), { recursive: true });
    require('node:fs').renameSync(dir, join(root, '.specify/archive/feature/sample-epic'));
    expect(keys(plan(root, 'archive/feature/sample-epic'))).toEqual(['create:epic', 'create:seed:alpha']);
  });

  it('the manifest-only epic fallback still rejects traversal and stays inside the specs root', () => {
    const root = project();
    epic(root, 'sample-epic', ['alpha']);
    write(join(root, 'outside/tasks-breakdown.md'), '# T\n');
    for (const id of ['../../outside', 'feature/../../outside', 'archive/../outside']) {
      expect(plan(root, id).json['stop'].code, id).toMatch(/path-traversal|unit-resolve-failed/);
    }
  });

  it('only manifest rows become seeds', () => {
    const root = project();
    const dir = epic(root, 'sample-epic', ['alpha']);
    write(join(dir, 'tasks-breakdown/task-009-stray.md'), '# stray');
    expect(keys(plan(root, 'sample-epic'))).toEqual(['create:epic', 'create:seed:alpha']);
  });

  it('a seed link that escapes the feature directory stops', () => {
    const root = project();
    const dir = epic(root, 'sample-epic', ['alpha']);
    write(join(dir, 'tasks-breakdown.md'), '# T\n\n## Child Spec Seeds\n\n| # | Slice key | Title | Depends | Seed file | Status |\n|---|---|---|---|---|---|\n| 001 | alpha | A | none | [x](../../secret.md) | |\n');
    expect(plan(root, 'sample-epic').json['stop'].code).toBe('path-outside-workspace');
  });
});
