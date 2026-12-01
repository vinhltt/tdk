import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { cli, epic, issue, ledger, observeStatus, plan, project, setLifecycle, spec, specMarkdown, tmpDir, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

type Row = { kind: string; key: string; reason: string; status_name?: string; lifecycle?: string; observed_status?: string; record_only?: boolean; record_value?: string; last_status_set?: string; guidance?: string };
const rows = (r: { json: Record<string, any> }) => r.json['actions'] as Row[];
const kinds = (r: { json: Record<string, any> }) => rows(r).map((a) => a.kind);

const MAP = { planned: 'Planned', in_progress: 'Doing', blocked: 'Blocked', done: 'Done', cancelled: 'Dropped', archived: 'Shelved' };
const LIFECYCLES = ['planned', 'in_progress', 'blocked', 'done', 'cancelled', 'archived'] as const;

function linked(extra: Record<string, unknown> = {}, config: Record<string, unknown> = { statusMap: MAP }) {
  const root = project(config);
  const dir = spec(root, 'sample-1');
  ledger(dir, { spec: { ...issue(1), last_push_hash: 'stale', ...extra } });
  return { root, dir };
}

describe('status from the lifecycle', () => {
  for (const lifecycle of LIFECYCLES) {
    it(`${lifecycle} maps through statusMap to a status action after the content action`, () => {
      const { root, dir } = linked();
      setLifecycle(dir, lifecycle);
      const r = plan(root, 'sample-1', [], observeStatus('Old'));
      expect(kinds(r)).toEqual(['update', 'status']);
      expect(rows(r)[1]).toMatchObject({ lifecycle, status_name: MAP[lifecycle], observed_status: 'Old', record_field: 'last_status_set' });
    });
  }

  it('is silent without statusMap, and for a lifecycle status the map has no key for', () => {
    const none = linked({}, {});
    setLifecycle(none.dir, 'done');
    expect(kinds(plan(none.root, 'sample-1', [], observeStatus('Old')))).toEqual(['update']);
    const partial = linked({}, { statusMap: { planned: 'Planned' } });
    setLifecycle(partial.dir, 'done');
    expect(kinds(plan(partial.root, 'sample-1', [], observeStatus('Old')))).toEqual(['update']);
  });

  it('follows a spec before planning through the quality gate', () => {
    const { root } = linked({}, { statusMap: { ready: 'Ready', draft: 'Draft' } });
    expect(rows(plan(root, 'sample-1', [], observeStatus('Old'))).find((a) => a.kind === 'status')).toMatchObject({ lifecycle: 'ready', status_name: 'Ready' });
  });

  it('resolves an archived spec and pushes archived', () => {
    const root = project({ statusMap: MAP });
    const dir = join(root, '.specify/archive/feature/sample-1');
    write(join(dir, 'spec.md'), specMarkdown());
    setLifecycle(dir, 'archived');
    ledger(dir, { spec: issue(1) });
    expect(rows(plan(root, 'archive/feature/sample-1', [], observeStatus('Old'))).find((a) => a.kind === 'status')).toMatchObject({ lifecycle: 'archived', status_name: 'Shelved' });
  });

  it('gives an unlinked unit and an unpromoted seed no status', () => {
    const root = project({ statusMap: MAP });
    spec(root, 'sample-1');
    expect(kinds(plan(root, 'sample-1'))).toEqual(['create']);
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: issue(1), 'seed:alpha': issue(2) });
    expect(rows(plan(root, 'sample-epic', [], observeStatus('Old'))).filter((a) => a.kind === 'status')).toEqual([]);
  });

  it('a promoted child spec pushes its status onto the seed issue', () => {
    const root = project({ statusMap: MAP });
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: { ...issue(1), last_push_hash: 'x' }, 'seed:alpha': { ...issue(2), child_spec: 'feature/sample-child' } });
    setLifecycle(spec(root, 'sample-child', { frontmatter: 'promoted_from: "sample-epic#alpha"\n' }), 'in_progress');
    const status = rows(plan(root, 'sample-child', [], observeStatus('Old'))).find((a) => a.kind === 'status');
    expect(status).toMatchObject({ key: 'seed:alpha', status_name: 'Doing' });
  });

  it('is part of plan_hash', () => {
    const { root, dir } = linked();
    setLifecycle(dir, 'planned');
    const args = ['plan', '--project-root', root, '--id', 'sample-1'];
    const before = cli(args).json['plan_hash'];
    setLifecycle(dir, 'done');
    expect(cli(args).json['plan_hash']).not.toBe(before);
  });
});

describe('board status observation', () => {
  it('not on the board: a status action with no observed status', () => {
    const { root, dir } = linked({ last_status_set: 'Planned' });
    setLifecycle(dir, 'done');
    const status = rows(plan(root, 'sample-1', [], observeStatus(undefined))).find((a) => a.kind === 'status');
    expect(status).toBeDefined();
    expect(status).not.toHaveProperty('observed_status');
  });

  it('a failed status lookup yields no status action and says so', () => {
    const { root, dir } = linked();
    setLifecycle(dir, 'done');
    const r = plan(root, 'sample-1', [], (id) => (id.startsWith('status:') ? { state: 'error', error: 'rate limited' } : { state: 'not-found' }));
    expect(r.code).toBe(0);
    expect(kinds(r)).toEqual(['update', 'skip']);
    expect(rows(r)[1]!.reason).toContain('rate limited');
  });

  it('a missing status observation stops, but only when a status action could follow', () => {
    const { root, dir } = linked();
    setLifecycle(dir, 'done');
    const first = cli(['plan', '--project-root', root, '--id', 'sample-1']);
    const observed = join(tmpDir(), 'o.json');
    write(observed, JSON.stringify({ lookups: {} }));
    expect(cli(['plan', '--project-root', root, '--id', 'sample-1', '--observed', observed, '--expect-hash', first.json['plan_hash']]).json['stop'].code).toBe('observation-missing');
    const unmapped = linked({}, { statusMap: { planned: 'Planned' } });
    setLifecycle(unmapped.dir, 'done');
    const hash = cli(['plan', '--project-root', unmapped.root, '--id', 'sample-1']).json['plan_hash'];
    expect(cli(['plan', '--project-root', unmapped.root, '--id', 'sample-1', '--observed', observed, '--expect-hash', hash]).code).toBe(0);
  });
});

describe('drift', () => {
  const doneSpec = (extra: Record<string, unknown>) => {
    const made = linked(extra);
    setLifecycle(made.dir, 'done');
    return made.root;
  };

  it('stops resolving itself once the board shows the target: a record-only status, then silence', () => {
    const root = doneSpec({ last_status_set: 'Doing' });
    const first = plan(root, 'sample-1', [], observeStatus('Done'));
    expect(rows(first).filter((a) => a.kind !== 'update')).toMatchObject([{ kind: 'status', record_only: true, record_value: 'Done', record_field: 'last_status_set' }]);
    const settled = doneSpec({ last_status_set: 'Done' });
    expect(kinds(plan(settled, 'sample-1', [], observeStatus('Done')))).toEqual(['update']);
  });

  it('a hand-moved card is reported and never overwritten', () => {
    const r = plan(doneSpec({ last_status_set: 'Doing' }), 'sample-1', [], observeStatus('Backlog'));
    expect(kinds(r)).toEqual(['update', 'drift']);
    expect(rows(r)[1]).toMatchObject({ observed_status: 'Backlog', last_status_set: 'Doing', status_name: 'Done' });
    expect(rows(r)[1]!.guidance).toContain('--accept-drift');
  });

  it('is no drift while the ledger has no last_status_set', () => {
    expect(kinds(plan(doneSpec({}), 'sample-1', [], observeStatus('Backlog')))).toEqual(['update', 'status']);
  });

  it('is no drift when the board still shows what TDK set', () => {
    expect(kinds(plan(doneSpec({ last_status_set: 'Doing' }), 'sample-1', [], observeStatus('Doing')))).toEqual(['update', 'status']);
  });

  it('--accept-drift takes the board status as the baseline and overwrites it', () => {
    const r = plan(doneSpec({ last_status_set: 'Doing' }), 'sample-1', ['--accept-drift'], observeStatus('Backlog'));
    expect(kinds(r)).toEqual(['update', 'status']);
    expect(rows(r)[1]).toMatchObject({ status_name: 'Done', observed_status: 'Backlog' });
  });

  it('--accept-drift changes plan_hash', () => {
    const root = doneSpec({ last_status_set: 'Doing' });
    const args = ['plan', '--project-root', root, '--id', 'sample-1'];
    expect(cli([...args, '--accept-drift']).json['plan_hash']).not.toBe(cli(args).json['plan_hash']);
  });
});

describe('closeOn', () => {
  const closing = (config: Record<string, unknown>, entry: Record<string, unknown> = {}, ledgerExtra: Record<string, unknown> = {}, tracker?: Record<string, unknown>) => {
    const root = project(config);
    const dir = spec(root, 'sample-1');
    setLifecycle(dir, 'done');
    ledger(dir, { spec: { ...(tracker ?? issue(1)), last_push_hash: 'stale', ...entry } }, ledgerExtra);
    return root;
  };
  const closeRows = (root: string, extra: string[] = []) => rows(plan(root, 'sample-1', extra)).filter((a) => a.kind === 'close');

  it('closes a github issue whose lifecycle status is in closeOn, once', () => {
    expect(closeRows(closing({ closeOn: ['done'] }))).toMatchObject([{ lifecycle: 'done', record_field: 'closed_at' }]);
    expect(closeRows(closing({ closeOn: ['done'] }, { closed_at: '2026-11-28T00:00:00Z' }))).toEqual([]);
  });

  it('does not close for another lifecycle status or an empty closeOn', () => {
    expect(closeRows(closing({ closeOn: ['cancelled'] }))).toEqual([]);
    expect(closeRows(closing({}))).toEqual([]);
  });

  it('closes a gitlab issue', () => {
    const root = closing(
      { provider: 'gitlab', target: { project: 'sample/proj' }, closeOn: ['done'] }, {},
      { provider: 'gitlab', target: { project: 'sample/proj' } },
      { id: 'sample/proj#1', url: 'https://gitlab.com/sample/proj/-/issues/1' },
    );
    expect(closeRows(root)).toHaveLength(1);
  });

  it('never closes a provider that is neither github nor gitlab', () => {
    const root = closing({ provider: 'custom', target: {}, recipe: '.specify/tracker/r.md', closeOn: ['done'] }, {}, { provider: 'custom', target: {} }, { id: 'sample-1', url: 'https://tracker.example.com/1' });
    write(join(root, '.specify/tracker/r.md'), '# recipe\n');
    expect(closeRows(root)).toEqual([]);
  });

  it('closes after the status action, and only at write access', () => {
    const root = closing({ closeOn: ['done'], statusMap: MAP });
    const r = plan(root, 'sample-1', [], observeStatus('Old'));
    expect(kinds(r)).toEqual(['update', 'status', 'close']);
    expect(closeRows(root, ['--access', 'comment'])).toEqual([]);
    expect(rows(plan(root, 'sample-1', ['--access', 'comment'])).filter((a) => a.kind === 'skip').map((a) => a.reason)).toContain('access comment');
  });
});
