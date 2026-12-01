import { describe, expect, it } from 'bun:test';
import { ACTION_KINDS, type Action, type ActionKind } from '../scripts/tracker-action-types';
import { filterByAccess } from '../scripts/tracker-access-filter';
import { TRACKER_ACCESS_LEVELS } from '../../../../../scripts/ts/src/utils/types';
import { cli, epic, issue, ledger, observeStatus, plan, project, setLifecycle, spec, useTempDirCleanup } from './fixtures';

useTempDirCleanup();

const action = (kind: ActionKind, extra: Partial<Action> = {}): Action => ({
  kind, unit: 'u', ref: 'feature/sample-1', key: 'spec', ledger_dir: 'd', reason: 'r', source_hash: 'h', needs_approval: kind === 'adopt',
  lifecycle: 'done', status_name: 'Done', ...extra,
});
const noLedgers = new Map();

// What each action kind becomes at each access level; `same` means it passes through untouched.
const MATRIX: Record<ActionKind, Record<'write' | 'comment' | 'readonly', string>> = {
  create: { write: 'same', comment: 'unlinked', readonly: 'skip' },
  update: { write: 'same', comment: 'comment', readonly: 'skip' },
  status: { write: 'same', comment: 'comment', readonly: 'skip' },
  link: { write: 'same', comment: 'skip', readonly: 'skip' },
  close: { write: 'same', comment: 'skip', readonly: 'skip' },
  adopt: { write: 'same', comment: 'adopt', readonly: 'skip' },
  relink: { write: 'same', comment: 'same', readonly: 'same' },
  comment: { write: 'same', comment: 'same', readonly: 'skip' },
  'link-source': { write: 'same', comment: 'same', readonly: 'same' },
  unlinked: { write: 'same', comment: 'same', readonly: 'same' },
  skip: { write: 'same', comment: 'same', readonly: 'same' },
  orphan: { write: 'same', comment: 'same', readonly: 'same' },
  drift: { write: 'same', comment: 'same', readonly: 'same' },
};

describe('access matrix', () => {
  it('covers every action kind and every access level', () => {
    expect(Object.keys(MATRIX).sort()).toEqual([...ACTION_KINDS].sort());
    for (const kind of ACTION_KINDS) expect(Object.keys(MATRIX[kind]).sort()).toEqual([...TRACKER_ACCESS_LEVELS].sort());
  });

  for (const kind of ACTION_KINDS) {
    for (const level of TRACKER_ACCESS_LEVELS) {
      it(`${kind} at ${level}`, () => {
        const input = action(kind);
        const [out] = filterByAccess([input], level, noLedgers);
        const expected = MATRIX[kind][level];
        if (expected === 'same') expect(out).toEqual(input);
        else expect(out!.kind).toBe(expected as ActionKind);
        if (level === 'readonly' && expected === 'skip') expect(out).toMatchObject({ reason: 'access readonly', blocked_kind: kind });
        if (level === 'comment' && expected === 'skip' && kind !== 'update' && kind !== 'status') expect(out).toMatchObject({ reason: 'access comment', blocked_kind: kind });
      });
    }
  }

  it('a record-only status is a ledger write and passes at every level', () => {
    for (const level of TRACKER_ACCESS_LEVELS) {
      const input = action('status', { record_only: true });
      expect(filterByAccess([input], level, noLedgers)).toEqual([input]);
    }
  });

  it('adopt at comment keeps its approval and places the marker in a comment', () => {
    expect(filterByAccess([action('adopt')], 'comment', noLedgers)[0]).toMatchObject({ kind: 'adopt', needs_approval: true, marker_via: 'comment' });
  });

  it('the comment for a status carries the text and the ledger field to record', () => {
    expect(filterByAccess([action('status')], 'comment', noLedgers)[0]).toMatchObject({
      kind: 'comment', comment_for: 'status',
      comment_body: "TDK: `feature/sample-1` moved to `done`; suggested board status 'Done'.",
      record_field: 'last_status_commented', record_value: 'done',
    });
    expect(filterByAccess([action('update')], 'comment', noLedgers)[0]).toMatchObject({ kind: 'comment', comment_for: 'update', record_field: 'last_comment_hash', record_value: 'h' });
  });
});

describe('comment access in a plan', () => {
  const MAP = { done: 'Done' };
  const commented = (extra: Record<string, unknown> = {}) => {
    const root = project({ access: 'comment', statusMap: MAP });
    const dir = spec(root, 'sample-1');
    setLifecycle(dir, 'done');
    ledger(dir, { spec: { ...issue(1), ...extra } });
    return { root, dir };
  };
  const kinds = (r: { json: Record<string, any> }) => (r.json['actions'] as Array<{ kind: string }>).map((a) => a.kind);

  it('turns an update and a status change into one comment each', () => {
    const { root } = commented();
    const r = plan(root, 'sample-1', [], observeStatus('Old'));
    expect(kinds(r)).toEqual(['comment', 'comment']);
    expect(r.json['actions'].map((a: { comment_for: string }) => a.comment_for)).toEqual(['update', 'status']);
  });

  it('a rerun after recording what was posted emits no comment', () => {
    const first = commented();
    const posted = plan(first.root, 'sample-1', [], observeStatus('Old')).json['actions'] as Array<{ record_field: string; record_value: string }>;
    const entry = Object.fromEntries(posted.map((a) => [a.record_field, a.record_value]));
    expect(entry).toEqual({ last_comment_hash: expect.any(String), last_status_commented: 'done' });
    const root = project({ access: 'comment', statusMap: MAP });
    const dir = spec(root, 'sample-1');
    setLifecycle(dir, 'done');
    ledger(dir, { spec: { ...issue(1), ...entry } });
    const again = plan(root, 'sample-1', [], observeStatus('Old'));
    expect(kinds(again)).toEqual(['skip', 'skip']);
    expect(kinds(again)).not.toContain('comment');
    for (const a of again.json['actions'] as Array<Record<string, unknown>>) {
      expect(String(a['reason'])).toStartWith('unchanged');
      expect(a).not.toHaveProperty('blocked_kind');
    }
  });

  it('comments again when the content or the lifecycle status moves on', () => {
    const { root, dir } = commented({ last_comment_hash: 'old', last_status_commented: 'planned' });
    setLifecycle(dir, 'done');
    expect(kinds(plan(root, 'sample-1', [], observeStatus('Old')))).toEqual(['comment', 'comment']);
  });

  it('a unit without an issue is unlinked, never created', () => {
    const root = project({ access: 'comment' });
    spec(root, 'sample-1');
    expect(plan(root, 'sample-1').json['actions'][0]).toMatchObject({ kind: 'unlinked', blocked_kind: 'create' });
  });

  it('adopt keeps needing approval and names the comment as the marker place', () => {
    const root = project({ access: 'comment' });
    spec(root, 'sample-1');
    const r = plan(root, 'sample-1', [], () => ({ state: 'found', matches: [{ ...issue(7), by: 'label' }] }));
    expect(r.json['actions'][0]).toMatchObject({ kind: 'adopt', needs_approval: true, marker_via: 'comment' });
  });

  it('an entry made by pull is commented on like any other linked entry, never created', () => {
    const { root } = commented({ direction: 'pull' });
    expect(kinds(plan(root, 'sample-1', [], observeStatus('Old')))).not.toContain('create');
  });

  it('link is skipped for a child whose parent link is pending', () => {
    const root = project({ access: 'comment' });
    const dir = epic(root, 'sample-epic', ['alpha']);
    ledger(dir, { epic: { ...issue(1), last_push_hash: 'x' }, 'seed:alpha': { ...issue(2), parent_id: issue(1).id, last_push_hash: 'x' } });
    const link = plan(root, 'sample-epic').json['actions'].find((a: { key: string }) => a.key === 'seed:alpha');
    expect(link).toMatchObject({ kind: 'skip', reason: 'access comment', blocked_kind: 'link' });
  });
});

describe('readonly access in a plan', () => {
  it('writes nothing: every write is a skip with the reason access readonly', () => {
    const root = project({ statusMap: { done: 'Done' }, closeOn: ['done'] });
    const dir = spec(root, 'sample-1');
    setLifecycle(dir, 'done');
    ledger(dir, { spec: { ...issue(1), last_push_hash: 'stale' } });
    const r = plan(root, 'sample-1', ['--access', 'readonly'], observeStatus('Old'));
    expect(r.json['actions'].map((a: { kind: string; reason: string }) => `${a.kind}:${a.reason}`)).toEqual(['skip:access readonly', 'skip:access readonly', 'skip:access readonly']);
    const created = project();
    spec(created, 'sample-2');
    expect(plan(created, 'sample-2', ['--access', 'readonly']).json['actions'][0]).toMatchObject({ kind: 'skip', reason: 'access readonly', blocked_kind: 'create' });
  });

  it('a configured readonly tracker refuses to be raised', () => {
    const root = project({ access: 'readonly' });
    spec(root, 'sample-1');
    expect(cli(['plan', '--project-root', root, '--id', 'sample-1', '--access', 'comment']).json['stop'].code).toBe('access-raise-refused');
  });

  it('--access lowers the configured level and is part of plan_hash', () => {
    const root = project();
    spec(root, 'sample-1');
    const args = ['plan', '--project-root', root, '--id', 'sample-1'];
    expect(cli([...args, '--access', 'comment']).json['plan_hash']).not.toBe(cli(args).json['plan_hash']);
  });
});
