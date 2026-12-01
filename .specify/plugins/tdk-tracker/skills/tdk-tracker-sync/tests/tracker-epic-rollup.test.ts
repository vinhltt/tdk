import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { childrenOfEpic, childrenOfSeed, rollupStatus } from '../scripts/tracker-epic-rollup';
import { epic, issue, ledger, observeStatus, plan, project, setLifecycle, spec, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

const MAP = { in_progress: 'Doing', done: 'Done' };
const epicStatus = (r: { json: Record<string, any> }) => (r.json['actions'] as Array<{ kind: string; key: string; status_name?: string }>)
  .find((a) => a.key === 'epic' && a.kind === 'status');

describe('rollupStatus', () => {
  const cases: Array<[string[], string | undefined]> = [
    [[], undefined],
    [['draft'], undefined],
    [['draft', 'ready'], undefined],
    [['cancelled', 'draft'], undefined],
    [['planned', 'draft'], 'in_progress'],
    [['in_progress'], 'in_progress'],
    [['blocked'], 'in_progress'],
    [['done', 'draft'], 'in_progress'],
    [['archived', 'planned'], 'in_progress'],
    [['done'], 'done'],
    [['done', 'archived', 'cancelled'], 'done'],
    [['archived'], 'done'],
    [['cancelled'], 'done'],
  ];
  for (const [children, expected] of cases) {
    it(`${JSON.stringify(children)} gives ${expected ?? 'no status'}`, () => {
      expect(rollupStatus(children)).toBe(expected);
    });
  }
});

describe('rollupStatus with manifest rows that have no child', () => {
  it('never done while a row is unstarted', () => {
    expect(rollupStatus(['done'], 2)).toBe('in_progress');
    expect(rollupStatus(['done', 'archived'], 1)).toBe('in_progress');
    expect(rollupStatus(['cancelled'], 1)).toBeUndefined();
    expect(rollupStatus(['done'], 0)).toBe('done');
  });
});

describe('child matching by promoted_from', () => {
  const children = ['sample-epic#alpha', 'feature/sample-epic#beta', 'sample-epic', 'archive/feature/sample-epic#gamma', 'other-epic#alpha', 'SAMPLE-9']
    .map((promotedFrom, i) => ({ dir: `/d${i}`, promotedFrom }));
  // A bare ticket is the epic in the default folder, like the lineage resolution.
  const resolveEpic = (name: string) => (name.includes('/') ? name : `feature/${name}`);

  it('an epic owns the bare, foldered, slice-less and archive-prefixed forms of its id', () => {
    expect(childrenOfEpic(children, 'feature/sample-epic', resolveEpic).map((c) => c.dir)).toEqual(['/d0', '/d1', '/d2', '/d3']);
  });

  it('a seed owns only its slice', () => {
    expect(childrenOfSeed(children, 'feature/sample-epic#alpha', resolveEpic).map((c) => c.dir)).toEqual(['/d0']);
    expect(childrenOfSeed(children, 'feature/sample-epic#gamma', resolveEpic).map((c) => c.dir)).toEqual(['/d3']);
  });

  it('a name that resolves to no epic owns no child', () => {
    expect(childrenOfEpic(children, 'feature/sample-epic', () => undefined)).toEqual([]);
  });
});

describe('two epics with the same ticket', () => {
  function twoEpics() {
    const root = project({ statusMap: MAP });
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: issue(1), 'seed:alpha': issue(2) });
    write(join(root, '.specify/other/sample-epic/tasks-breakdown.md'), '# Other\n');
    return root;
  }

  it('a bare ticket belongs to the epic in the default folder', () => {
    const root = twoEpics();
    setLifecycle(spec(root, 'sample-bare', { frontmatter: 'promoted_from: "sample-epic#alpha"\n' }), 'in_progress');
    expect(epicStatus(plan(root, 'feature/sample-epic', [], observeStatus('Old')))).toMatchObject({ status_name: 'Doing' });
  });

  it('a foldered value belongs to the epic of that folder only', () => {
    const root = twoEpics();
    setLifecycle(spec(root, 'sample-foldered', { frontmatter: 'promoted_from: "other/sample-epic#alpha"\n' }), 'in_progress');
    expect(epicStatus(plan(root, 'feature/sample-epic', [], observeStatus('Old')))).toBeUndefined();
  });
});

describe('epic rollup in a plan', () => {
  it('a manifest row with no child keeps the epic in progress and unclosed', () => {
    const root = project({ statusMap: MAP, closeOn: ['done'] });
    const dir = epic(root, 'sample-epic', ['s0', 's1', 's2']);
    ledger(dir, { epic: issue(1), 'seed:s0': issue(2), 'seed:s1': issue(3), 'seed:s2': issue(4) });
    setLifecycle(spec(root, 'sample-child-0', { frontmatter: 'promoted_from: "sample-epic#s0"\n' }), 'done');
    const forEpic = (observed: string) => (plan(root, 'sample-epic', [], observeStatus(observed)).json['actions'] as Array<{ kind: string; key: string; status_name?: string }>)
      .filter((a) => a.key === 'epic' && ['status', 'drift', 'close'].includes(a.kind)).map((a) => `${a.kind}:${a.status_name ?? ''}`);
    expect(forEpic('Old')).toEqual(['status:Doing']);
    expect(forEpic('Doing').some((a) => a.startsWith('close'))).toBe(false);
  });

  it('the epic is done once every manifest row has a finished child', () => {
    const root = project({ statusMap: MAP, closeOn: ['done'] });
    const dir = epic(root, 'sample-epic', ['s0', 's1']);
    ledger(dir, { epic: issue(1), 'seed:s0': issue(2), 'seed:s1': issue(3) });
    for (const i of [0, 1]) setLifecycle(spec(root, `sample-child-${i}`, { frontmatter: `promoted_from: "sample-epic#s${i}"\n` }), 'done');
    const actions = plan(root, 'sample-epic', [], observeStatus('Doing')).json['actions'] as Array<{ kind: string; key: string }>;
    expect(actions.filter((a) => a.key === 'epic' && ['status', 'close'].includes(a.kind)).map((a) => a.kind)).toEqual(['status', 'close']);
  });

  function setup(statuses: Array<'planned' | 'done' | 'cancelled' | 'archived' | null>, promotedFrom = (i: number) => `sample-epic#s${i}`) {
    const root = project({ statusMap: MAP });
    const dir = epic(root, 'sample-epic', statuses.map((_, i) => `s${i}`));
    ledger(dir, Object.fromEntries([['epic', issue(1)], ...statuses.map((_, i) => [`seed:s${i}`, issue(i + 2)])]));
    statuses.forEach((status, i) => {
      const child = spec(root, `sample-child-${i}`, { frontmatter: `promoted_from: "${promotedFrom(i)}"\n` });
      if (status) setLifecycle(child, status);
    });
    return root;
  }

  it('in_progress as soon as one child is planned', () => {
    expect(epicStatus(plan(setup(['planned', null]), 'sample-epic', [], observeStatus('Old')))).toMatchObject({ status_name: 'Doing', lifecycle: 'in_progress' });
  });

  it('done when every child is done, archived or cancelled', () => {
    expect(epicStatus(plan(setup(['done', 'archived', 'cancelled']), 'sample-epic', [], observeStatus('Old')))).toMatchObject({ status_name: 'Done', lifecycle: 'done' });
  });

  it('no status while no child has started', () => {
    expect(epicStatus(plan(setup([null, null]), 'sample-epic', [], observeStatus('Old')))).toBeUndefined();
  });

  it('finds a child that sits in archive/', () => {
    const root = project({ statusMap: MAP });
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: issue(1), 'seed:alpha': issue(2) });
    write(join(root, '.specify/archive/feature/sample-old/spec.md'), '---\ntitle: "Old"\nstatus: archived\npromoted_from: "sample-epic#alpha"\n---\n# Old\n');
    setLifecycle(join(root, '.specify/archive/feature/sample-old'), 'archived');
    expect(epicStatus(plan(root, 'sample-epic', [], observeStatus('Old')))).toMatchObject({ status_name: 'Done' });
  });

  it('a child of the older promoted_from form counts as started but fills no row, so the epic stays in progress', () => {
    const root = project({ statusMap: MAP });
    const dir = epic(root, 'sample-epic', ['alpha', 'beta']);
    ledger(dir, { epic: issue(1), 'seed:alpha': issue(2), 'seed:beta': issue(3) });
    setLifecycle(spec(root, 'sample-new', { frontmatter: 'promoted_from: "sample-epic#alpha"\n' }), 'done');
    setLifecycle(spec(root, 'sample-legacy', { frontmatter: 'promoted_from: "feature/sample-epic"\n' }), 'done');
    expect(epicStatus(plan(root, 'sample-epic', [], observeStatus('Old')))).toMatchObject({ status_name: 'Doing', lifecycle: 'in_progress' });
    setLifecycle(spec(root, 'sample-second', { frontmatter: 'promoted_from: "sample-epic#beta"\n' }), 'done');
    expect(epicStatus(plan(root, 'sample-epic', [], observeStatus('Old')))).toMatchObject({ status_name: 'Done', lifecycle: 'done' });
  });

  it('a seed follows its promoted child and keeps its status while it has none', () => {
    const root = setup(['planned', null]);
    const r = plan(root, 'sample-epic', [], observeStatus('Old'));
    const seed = (key: string) => (r.json['actions'] as Array<{ key: string; kind: string }>).filter((a) => a.key === key && a.kind === 'status');
    expect(seed('seed:s0')).toHaveLength(0);
    expect(seed('seed:s1')).toHaveLength(0);
    const withMap = project({ statusMap: { planned: 'Planned', ...MAP } });
    const dir = epic(withMap, 'sample-epic', ['s0', 's1']);
    ledger(dir, { epic: issue(1), 'seed:s0': issue(2), 'seed:s1': issue(3) });
    setLifecycle(spec(withMap, 'sample-child-0', { frontmatter: 'promoted_from: "sample-epic#s0"\n' }), 'planned');
    const mapped = plan(withMap, 'sample-epic', [], observeStatus('Old'));
    expect((mapped.json['actions'] as Array<{ key: string; kind: string; status_name?: string }>).filter((a) => a.kind === 'status').map((a) => `${a.key}:${a.status_name}`))
      .toEqual(['epic:Doing', 'seed:s0:Planned']);
  });
});
