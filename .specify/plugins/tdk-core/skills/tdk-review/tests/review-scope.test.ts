import { afterEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';
import * as nodeFs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { computeReviewScope, ReviewScopeError, type ReviewScope, type ReviewSlice } from '../scripts/review-scope';

const BUNDLE = resolve(import.meta.dir, '../scripts/review-scope.js');
// A fixture runs dozens of git processes, and process start-up on Windows can take a fixture past the 5 s default.
setDefaultTimeout(30_000);
const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf-8' }).trim();
}
function put(path: string, content: string | Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
/**
 * Runs `body` while `dir` refuses new entries: `mode` on POSIX; on Windows, where mode bits do not stop writes, a deny
 * ACE for Everyone on adding files and subdirectories. The directory is writable again afterwards either way.
 */
function whileUnwritable(dir: string, mode: number, body: () => void): void {
  if (process.platform !== 'win32') {
    chmodSync(dir, mode);
    try { body(); } finally { chmodSync(dir, 0o755); }
    return;
  }
  const icacls = (...args: string[]): void => {
    const run = spawnSync('icacls', [dir, ...args], { encoding: 'utf-8' });
    if (run.status !== 0) throw new Error(`icacls ${args.join(' ')} failed: ${run.stderr || run.stdout}`);
  };
  icacls('/deny', '*S-1-1-0:(WD,AD)');
  try { body(); } finally { icacls('/remove:d', '*S-1-1-0'); }
}
/** Access denied is EACCES on POSIX; Windows reports a denied create as EPERM. */
const ACCESS_DENIED = process.platform === 'win32' ? expect.stringMatching(/^(EACCES|EPERM)$/) : 'EACCES';
function initRepo(dir: string, files: Record<string, string> = { 'src/a.ts': 'export const a = 1;\n' }): string {
  mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q', '-b', 'main');
  for (const [name, body] of Object.entries(files)) put(join(dir, name), body);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  return git(dir, 'rev-parse', 'HEAD');
}

type MapMode = 'realized' | 'seed' | 'pending' | 'badbase' | 'none';
interface PhaseSpec { n: number; status?: string; paths: string[] }
interface Fx { root: string; feature: string; api: string; base: string }

/** An artifact host with one nested code repo (`apps/api`), a plan with phases, and a git-map in the requested state. */
function fixture(phases: PhaseSpec[], mode: MapMode = 'realized'): Fx {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-')));
  roots.push(root);
  const api = join(root, 'apps', 'api');
  const base = initRepo(api);
  put(join(root, '.specify', '.specify.json'), JSON.stringify({ version: '1.0', name: 'fixture', subWorkspaces: [{ name: 'api', path: 'apps/api' }] }));
  const feature = join(root, 'specs', 'task-1');
  writePlan(feature, phases);
  const baseLine = mode === 'badbase' ? '0123456789abcdef0123456789abcdef01234567' : base;
  const frontmatter = mode === 'seed' ? 'task_id: task-1' : `task_id: task-1\nfeature_branch: feat/x\nbase_commit_by_repo:\n  api: ${baseLine}`;
  const branch = mode === 'pending' ? '-' : 'feat/x';
  if (mode !== 'none') {
    put(join(feature, 'git-map.md'), `---\n${frontmatter}\n---\n# Git map\n\n| Sub-workspace | Repo path | Milestone | Branch | Base ref | Worktree path |\n|---|---|---|---|---|---|\n| api | apps/api | main | ${branch} | refs/heads/main | - |\n`);
  }
  return { root, feature, api, base };
}

function writePlan(feature: string, phases: PhaseSpec[]): void {
  const rows = phases.map((p) => `| ${p.n} | [Phase ${p.n}](phase-0${p.n}-work.md) | ${p.status ?? 'done'} | — | — |`).join('\n');
  put(join(feature, 'plan.md'), `---\nstatus: in_progress\n---\n# Plan\n\n## Phases\n\n| # | File | Status | Blocks | BlockedBy |\n|---|---|---|---|---|\n${rows}\n`);
  for (const p of phases) {
    put(join(feature, `phase-0${p.n}-work.md`), `---\nphase: ${p.n}\nstatus: ${p.status ?? 'done'}\n---\n# Phase ${p.n}: Work\n\n## Overview\nWork.\n\n## Related Code Files\n${p.paths.map((path) => `- Modify: \`${path}\``).join('\n')}\n`);
  }
}

interface MapRow { name: string; path: string; branch?: string; worktree?: string }
/** A realized git-map: one row per entry (branch `feat/x` unless given) and the given base commits. */
function mapOf(rows: MapRow[], bases: Record<string, string>, extra = ''): string {
  const baseLines = Object.entries(bases).map(([name, sha]) => `  ${name}: ${sha}`).join('\n');
  const table = rows.map((row) => `| ${row.name} | ${row.path} | main | ${row.branch ?? 'feat/x'} | refs/heads/main | ${row.worktree ?? '-'} |`).join('\n');
  return `---\ntask_id: task-1\nfeature_branch: feat/x\nbase_commit_by_repo:\n${baseLines}\n${extra}---\n\n| Sub-workspace | Repo path | Milestone | Branch | Base ref | Worktree path |\n|---|---|---|---|---|---|\n${table}\n`;
}

/** Project root each scope result was computed for: `diffFile` paths are relative to it. */
const rootOf = new WeakMap<object, string>();
const track = <T extends object>(result: T, root: string): T => { rootOf.set(result, root); return result; };
const compute = (options: Parameters<typeof computeReviewScope>[0]): ReviewScope => track(computeReviewScope(options), resolve(options.projectRoot));

/** The diff files of one slice, concatenated in `changes` order. */
function sliceDiff(result: Pick<ReviewScope, 'slices'>, slice: Pick<ReviewSlice, 'changes'>): string {
  const root = rootOf.get(result)!;
  return slice.changes.map((change) => (change.diffFile === null ? '' : readFileSync(join(root, change.diffFile), 'utf-8'))).join('');
}
/** All diff text the scope wrote for one repo, in slice and file order. */
function repoDiff(result: Pick<ReviewScope, 'slices'>, repoPath: string): string {
  return result.slices.filter((slice) => slice.repoPath === repoPath).map((slice) => sliceDiff(result, slice)).join('');
}
/** The skill's integrity check: `git -C <project-root>/<key> <porcelainArgs>` for every recorded key. */
function replayPorcelain(result: Pick<ReviewScope, 'porcelain' | 'porcelainArgs'>): Record<string, string[]> {
  const root = rootOf.get(result)!;
  return Object.fromEntries(Object.keys(result.porcelain).map((key) => [
    key, execFileSync('git', ['-C', join(root, key), ...result.porcelainArgs], { encoding: 'utf-8' }).split('\0').filter(Boolean),
  ]));
}

const scope = (fx: Fx, phase?: number): ReviewScope => compute({ projectRoot: fx.root, featureDir: fx.feature, phase });
function stop(fx: Fx, phase?: number): ReviewScopeError {
  try { scope(fx, phase); } catch (error) { if (error instanceof ReviewScopeError) return error; throw error; }
  throw new Error('expected a ReviewScopeError');
}

describe('review scope: realized git-map rows', () => {
  it('diffs base to working tree: committed, uncommitted and untracked content all reach the diff (V10)', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', 'apps/api/src/new-file.ts', 'apps/api/src/committed.ts'] }]);
    put(join(fx.api, 'src', 'committed.ts'), 'export const committed = 1;\n');
    git(fx.api, 'add', '-A'); git(fx.api, 'commit', '-q', '-m', 'work');
    put(join(fx.api, 'src', 'a.ts'), 'export const a = 2; // uncommitted\n');
    put(join(fx.api, 'src', 'new-file.ts'), 'export const created = 42;\n');

    const result = scope(fx);
    expect(result.empty).toBe(false);
    expect(result.repos).toHaveLength(1);
    const repo = result.repos[0]!;
    const diff = repoDiff(result, repo.repoPath);
    expect(repo).toMatchObject({ subWorkspace: 'api', repoPath: 'apps/api', baseCommit: fx.base, source: 'git-map', includesUncommitted: true, workingRoot: fx.api });
    expect(repo.files.sort()).toEqual(['src/a.ts', 'src/committed.ts', 'src/new-file.ts']);
    expect(diff).toContain('+export const committed = 1;');
    expect(diff).toContain('+export const a = 2; // uncommitted');
    expect(diff).toContain('+++ b/src/new-file.ts');
    expect(diff).toContain('+export const created = 42;');
    expect(repo.diffLines).toBe(diff.trimEnd().split('\n').length);
    expect(repo.truncated).toEqual([]);
    expect(result.phases).toEqual({ reviewed: [1], skipped: [] });
    expect(result.porcelain['apps/api']).toEqual([' M src/a.ts', '?? src/new-file.ts']);
  });

  it('lists an untracked binary and an untracked file over 1 MB as stat-only in `truncated`, with no diff file', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/blob.bin', 'apps/api/big.txt'] }]);
    put(join(fx.api, 'blob.bin'), Buffer.from([0, 1, 2, 3, 0, 0, 255]));
    put(join(fx.api, 'big.txt'), 'x'.repeat(1024 * 1024 + 1));
    const scoped = scope(fx);
    const repo = scoped.repos[0]!;
    expect(repo.truncated.sort((a, b) => a.path.localeCompare(b.path))).toEqual([{ path: 'big.txt', reason: 'oversize' }, { path: 'blob.bin', reason: 'binary' }]);
    expect(scoped.slices[0]!.changes).toEqual([
      { path: 'big.txt', added: null, deleted: null, diffLines: 0, diffFile: null, hunks: [] },
      { path: 'blob.bin', added: null, deleted: null, diffLines: 0, diffFile: null, hunks: [] },
    ]);
    expect(repoDiff(scoped, repo.repoPath)).toBe('');
    expect(repo.diffLines).toBe(0);
  });

  it('a large tracked change and a large untracked text file are rendered in full, never cut or listed in `truncated`', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', 'apps/api/src/huge.ts', 'apps/api/long.txt'] }]);
    put(join(fx.api, 'src', 'huge.ts'), 'seed\n');
    git(fx.api, 'add', '-A'); git(fx.api, 'commit', '-q', '-m', 'seed');
    put(join(fx.api, 'src', 'huge.ts'), 'x\n'.repeat(2500));
    put(join(fx.api, 'src', 'a.ts'), 'export const a = 3;\n');
    put(join(fx.api, 'long.txt'), lines(2600, 'long'));
    const scoped = scope(fx);
    const repo = scoped.repos[0]!;
    expect(repo.truncated).toEqual([]);
    const byPath = new Map(scoped.slices[0]!.changes.map((change) => [change.path, change]));
    expect(byPath.get('src/huge.ts')).toMatchObject({ added: 2500, deleted: 0 });
    expect(byPath.get('long.txt')).toMatchObject({ added: 2600, deleted: 0 });
    const diff = repoDiff(scoped, repo.repoPath);
    expect(diff).toContain('+export const a = 3;');
    expect(diff).toContain('+x\n+x');
    expect(diff).toContain('+long-2599\n');
    expect(repo.diffLines).toBe(diff.trimEnd().split('\n').length);
  });

  it('reports empty when nothing changed since the base, so no reviewer is spawned (AC10 data half)', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const result = scope(fx);
    expect(result.empty).toBe(true);
    expect(result.repos[0]!.files).toEqual([]);
    expect(result.slices).toEqual([]);
    expect(result.repos[0]!.diffLines).toBe(0);
  });

  it('--phase NN narrows to that phase\'s files and leaves the other phase out', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/one.ts'] }, { n: 2, paths: ['apps/api/src/two.ts'] }]);
    put(join(fx.api, 'src', 'one.ts'), 'one\n');
    put(join(fx.api, 'src', 'two.ts'), 'two\n');
    const result = scope(fx, 2);
    expect(result.repos[0]!.files).toEqual(['src/two.ts']);
    expect(repoDiff(result, result.repos[0]!.repoPath)).toContain('+two');
    expect(repoDiff(result, result.repos[0]!.repoPath)).not.toContain('+one');
    expect(result.phases).toEqual({ reviewed: [2], skipped: [{ number: 1, status: 'done' }] });
  });

  it('a full run reviews only done phases and lists the others as skipped', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/one.ts'] }, { n: 2, status: 'todo', paths: ['apps/api/src/two.ts'] }]);
    put(join(fx.api, 'src', 'one.ts'), 'one\n');
    const result = scope(fx);
    expect(result.phases).toEqual({ reviewed: [1], skipped: [{ number: 2, status: 'todo' }] });
  });
});

describe('review scope: preconditions', () => {
  it('stops with phase_in_progress when any phase is in_progress, on a full run and on --phase for that phase', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }, { n: 2, status: 'in_progress', paths: ['apps/api/src/b.ts'] }]);
    expect(stop(fx).code).toBe('phase_in_progress');
    expect(stop(fx, 2).code).toBe('phase_in_progress');
  });

  it('--phase on a done phase is allowed even while another phase is in_progress', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }, { n: 2, status: 'in_progress', paths: ['apps/api/src/b.ts'] }]);
    expect(scope(fx, 1).phases.reviewed).toEqual([1]);
  });

  it('stops with phase_not_done for a todo phase and phase_not_found for an unknown one', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }, { n: 2, status: 'todo', paths: ['apps/api/src/b.ts'] }]);
    expect(stop(fx, 2)).toMatchObject({ code: 'phase_not_done', details: { phase: 2, status: 'todo' } });
    expect(stop(fx, 9).code).toBe('phase_not_found');
  });
});

describe('review scope: rows that are not reviewed', () => {
  it('an invalid base commit goes to notReviewed with its reason and is never treated as an empty diff', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }], 'badbase');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const result = scope(fx);
    expect(result.repos).toEqual([]);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'api', state: 'invalid-base-commit', reason: 'does not name a commit in this repository', blocking: true }]);
    expect(result.incomplete).toBe(true);
    expect(result.empty).toBe(false);
  });

  it('an invalid base commit blocks only a row with recorded work: no branch, or a cleaned row, never blocks', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const bad = '0123456789abcdef0123456789abcdef01234567';
    put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'api', path: 'apps/api', branch: '-' }], { api: bad }));
    const noBranch = scope(fx);
    expect(noBranch.notReviewed).toEqual([{ subWorkspace: 'api', state: 'invalid-base-commit', reason: 'does not name a commit in this repository' }]);
    expect(noBranch.incomplete).toBe(false);

    put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'api', path: 'apps/api' }], { api: bad }, 'cleaned_by_repo:\n  api: 2026-10-01T00:00:00Z\n'));
    const cleaned = scope(fx);
    expect(cleaned.notReviewed).toMatchObject([{ subWorkspace: 'api', state: 'invalid-base-commit' }]);
    expect(cleaned.notReviewed[0]).not.toHaveProperty('blocking');
    expect(cleaned.incomplete).toBe(false);
  });

  it('a realized row whose repository directory was removed is missing_repository and blocks the review', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    rmSync(fx.api, { recursive: true, force: true });
    const result = scope(fx);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'api', state: 'missing_repository', reason: 'apps/api does not exist', blocking: true }]);
    expect(result.incomplete).toBe(true);
    expect(result.repos).toEqual([]);
  });

  it('a pending row whose directory does not exist yet is listed but never blocks', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }], 'pending');
    rmSync(fx.api, { recursive: true, force: true });
    const result = scope(fx);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'api', state: 'missing_repository', reason: 'apps/api does not exist' }]);
    expect(result.incomplete).toBe(false);
  });

  it('a repository replaced by a bare clone that still holds the base is not a working tree, and blocks', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const bare = join(fx.root, 'bare.git');
    git(fx.root, 'clone', '-q', '--bare', fx.api, bare);
    rmSync(fx.api, { recursive: true, force: true });
    cpSync(bare, fx.api, { recursive: true });
    const result = scope(fx);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'api', state: 'identity_failed', reason: 'not a git working tree', blocking: true }]);
    expect(result.incomplete).toBe(true);
  });

  it('a sub path that resolves outside the workspace through a symlink fails the identity gate and blocks', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const outside = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-outside-')));
    roots.push(outside);
    cpSync(fx.api, join(outside, 'api'), { recursive: true });
    rmSync(fx.api, { recursive: true, force: true });
    symlinkSync(join(outside, 'api'), fx.api);
    const result = scope(fx);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'api', state: 'identity_failed', reason: 'repository root escapes or equals the workspace', blocking: true }]);
    expect(result.incomplete).toBe(true);
    expect(result.repos).toEqual([]);
  });

  it('a pending row (no branch yet) is not reviewed, and its paths are not silently re-routed to the HEAD fallback', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }], 'pending');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const result = scope(fx);
    expect(result.notReviewed).toMatchObject([{ subWorkspace: 'api', state: 'pending' }]);
    expect(result.repos).toEqual([]);
  });

  it('a worktree path that is an independent clone fails the identity gate; a real registered worktree is reviewed in place', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const mapWith = (worktree: string): string => `---\ntask_id: task-1\nfeature_branch: feat/x\nbase_commit_by_repo:\n  api: ${fx.base}\n---\n\n| Sub-workspace | Repo path | Milestone | Branch | Base ref | Worktree path |\n|---|---|---|---|---|---|\n| api | apps/api | main | feat/x | refs/heads/main | ${worktree} |\n`;
    const dir = join(fx.root, '_worktrees', 'api', 'feat-x');

    mkdirSync(dirname(dir), { recursive: true });
    git(fx.root, 'clone', '-q', fx.api, dir);
    put(join(fx.feature, 'git-map.md'), mapWith('_worktrees/api/feat-x'));
    const clone = scope(fx);
    expect(clone.notReviewed).toEqual([{ subWorkspace: 'api', state: 'identity_failed', reason: 'worktree path is not a worktree of this repository', blocking: true }]);
    expect(clone.incomplete).toBe(true);

    rmSync(dir, { recursive: true, force: true });
    git(fx.api, 'worktree', 'add', '-q', '-b', 'feat/x', dir);
    put(join(dir, 'src', 'a.ts'), 'export const a = "in-worktree";\n');
    put(join(fx.api, 'src', 'a.ts'), 'export const a = "main-checkout";\n');
    const scoped = scope(fx);
    const repo = scoped.repos[0]!;
    const diff = repoDiff(scoped, repo.repoPath);
    expect(repo.workingRoot).toBe(dir);
    expect(diff).toContain('in-worktree');
    expect(diff).not.toContain('main-checkout');
    expect(scoped.incomplete).toBe(false);
  });

  it('a worktree row is snapshot under its worktree path, so the integrity replay reads the worktree, not the main checkout', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const dir = join(fx.root, '_worktrees', 'api', 'feat-x');
    git(fx.api, 'worktree', 'add', '-q', '-b', 'feat/x', dir);
    put(join(fx.feature, 'git-map.md'), `---\ntask_id: task-1\nfeature_branch: feat/x\nbase_commit_by_repo:\n  api: ${fx.base}\n---\n\n| Sub-workspace | Repo path | Milestone | Branch | Base ref | Worktree path |\n|---|---|---|---|---|---|\n| api | apps/api | main | feat/x | refs/heads/main | _worktrees/api/feat-x |\n`);
    put(join(dir, 'src', 'a.ts'), 'export const a = "in-worktree";\n');
    put(join(dir, 'src', 'new.ts'), 'export const n = 1;\n');
    const result = scope(fx);
    expect(result.repos[0]).toMatchObject({ repoPath: 'apps/api', workingRoot: dir });
    expect(result.porcelain['_worktrees/api/feat-x']).toEqual([' M src/a.ts', '?? src/new.ts']);
    expect(Object.hasOwn(result.porcelain, 'apps/api')).toBe(false);
    expect(replayPorcelain(result)).toEqual(result.porcelain);
  });

  it('a recorded worktree that no longer exists falls back to the repository itself', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.feature, 'git-map.md'), `---\ntask_id: task-1\nfeature_branch: feat/x\nbase_commit_by_repo:\n  api: ${fx.base}\n---\n\n| Sub-workspace | Repo path | Milestone | Branch | Base ref | Worktree path |\n|---|---|---|---|---|---|\n| api | apps/api | main | feat/x | refs/heads/main | _worktrees/api/gone |\n`);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    expect(scope(fx).repos[0]).toMatchObject({ workingRoot: fx.api, source: 'git-map' });
  });
});

describe('review scope: fallback to git diff HEAD', () => {
  it('a seed-only git-map records no realized repository, so Related Code Files are diffed against HEAD and labeled fallback', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }], 'seed');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const result = scope(fx);
    expect(result.notReviewed).toEqual([]);
    expect(result.repos).toHaveLength(1);
    expect(result.repos[0]).toMatchObject({ source: 'fallback', subWorkspace: null, baseCommit: fx.base, workingRoot: fx.api });
    expect(repoDiff(result, result.repos[0]!.repoPath)).toContain('+changed');
  });

  it('a monolith project with no git-map and no sub-workspaces diffs its single repo against HEAD', () => {
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-mono-')));
    roots.push(root);
    const base = initRepo(root);
    put(join(root, '.specify', '.specify.json'), JSON.stringify({ version: '1.0', name: 'mono' }));
    git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'config');
    const feature = join(root, 'specs', 'task-1');
    writePlan(feature, [{ n: 1, paths: ['src/a.ts', 'src/added.ts'] }]);
    put(join(root, 'src', 'a.ts'), 'export const a = 9;\n');
    put(join(root, 'src', 'added.ts'), 'export const added = true;\n');
    const result = compute({ projectRoot: root, featureDir: feature });
    expect(result.repos).toHaveLength(1);
    expect(result.repos[0]).toMatchObject({ source: 'fallback', repoPath: '.', workingRoot: root });
    expect(result.repos[0]!.baseCommit).not.toBe('');
    expect(result.repos[0]!.baseCommit).toBe(git(root, 'rev-parse', 'HEAD'));
    expect(base).not.toBe(result.repos[0]!.baseCommit);
    expect(repoDiff(result, result.repos[0]!.repoPath)).toContain('+export const a = 9;');
    expect(repoDiff(result, result.repos[0]!.repoPath)).toContain('+export const added = true;');
  });

  it('reports a Related Code Files entry that would leave the project under notReviewed, and diffs the rest', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', '../outside.ts', '/etc/passwd'] }], 'seed');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const result = scope(fx);
    expect(result.notReviewed.map((entry) => [entry.subWorkspace, entry.state])).toEqual([['../outside.ts', 'unsafe_path'], ['/etc/passwd', 'unsafe_path']]);
    expect(result.repos[0]!.files).toEqual(['src/a.ts']);
    expect(result.empty).toBe(false);
  });

  it('a directory entry naming a nested repo is diffed in that repo, not in the enclosing one', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api'] }], 'none');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const result = scope(fx);
    expect(result.repos).toHaveLength(1);
    expect(result.repos[0]).toMatchObject({ source: 'fallback', workingRoot: fx.api, files: ['src/a.ts'] });
    expect(result.empty).toBe(false);
  });

  it('a symlink inside the project that points at an outside repository is refused, never diffed', () => {
    const fx = fixture([{ n: 1, paths: ['link/secret.txt'] }], 'none');
    const outside = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-outside-')));
    roots.push(outside);
    initRepo(outside, { 'secret.txt': 'secret\n' });
    put(join(outside, 'secret.txt'), 'changed secret\n');
    symlinkSync(outside, join(fx.root, 'link'));
    const result = scope(fx);
    expect(result.repos).toEqual([]);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'link/secret.txt', state: 'outside_project', reason: 'path resolves outside the project through a symlink' }]);
    expect(JSON.stringify(result)).not.toContain('changed secret');
    expect(result.empty).toBe(false);
  });

  it('a `.` entry stays inside the project when the project sits inside a larger repository', () => {
    const outer = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-outer-')));
    roots.push(outer);
    const projectRoot = join(outer, 'proj');
    const feature = join(projectRoot, 'specs', 'task-1');
    put(join(projectRoot, '.specify', '.specify.json'), JSON.stringify({ version: '1.0', name: 'inner' }));
    put(join(projectRoot, 'a.ts'), 'old\n');
    put(join(outer, 'outside.ts'), 'old\n');
    writePlan(feature, [{ n: 1, paths: ['.'] }]);
    git(outer, 'init', '-q', '-b', 'main'); git(outer, 'add', '-A'); git(outer, 'commit', '-q', '-m', 'base');
    put(join(projectRoot, 'a.ts'), 'new\n');
    put(join(outer, 'outside.ts'), 'SECRET-OUTSIDE\n');
    const result = compute({ projectRoot, featureDir: feature });
    expect(result.repos[0]!.files).toEqual(['proj/a.ts']);
    expect(repoDiff(result, result.repos[0]!.repoPath)).not.toContain('SECRET-OUTSIDE');
  });

  it('a plain directory of a root repo whose row is not realized still falls back to HEAD (plain monorepo)', () => {
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-plain-')));
    roots.push(root);
    initRepo(root, { 'apps/web/index.ts': 'old\n', '.specify/.specify.json': JSON.stringify({ version: '1.0', name: 'plain', subWorkspaces: [{ name: 'web', path: 'apps/web' }] }) });
    const feature = join(root, 'specs', 'task-1');
    writePlan(feature, [{ n: 1, paths: ['apps/web/index.ts'] }]);
    put(join(feature, 'git-map.md'), '---\ntask_id: task-1\nfeature_branch: feat/x\n---\n\n| Sub-workspace | Repo path | Milestone | Branch | Base ref | Worktree path |\n|---|---|---|---|---|---|\n| web | apps/web | main | - | refs/heads/main | - |\n');
    put(join(root, 'apps', 'web', 'index.ts'), 'new\n');
    const result = compute({ projectRoot: root, featureDir: feature });
    expect(result.notReviewed).toEqual([]);
    expect(result.repos[0]).toMatchObject({ source: 'fallback', files: ['apps/web/index.ts'] });
  });
});

describe('review scope: untracked content edge cases', () => {
  it('an untracked symlink to a directory is flagged unreadable instead of counting as reviewed with no content', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/dirlink'] }]);
    symlinkSync(tmpdir(), join(fx.api, 'src', 'dirlink'));
    expect(scope(fx).repos[0]!.truncated).toEqual([{ path: 'src/dirlink', reason: 'unreadable' }]);
  });

  it('the porcelain snapshot lists files inside a new directory, so a write there changes it', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/newdir/one.ts'] }]);
    put(join(fx.api, 'newdir', 'one.ts'), 'one\n');
    put(join(fx.api, 'newdir', 'two.ts'), 'two\n');
    const result = scope(fx);
    expect(result.porcelain['apps/api']!.sort()).toEqual(['?? newdir/one.ts', '?? newdir/two.ts']);
    expect(result.porcelainArgs).toEqual(['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  });

  it('an empty untracked file still lands in files[] and its new-file header reaches the diff', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/__init__.py'] }]);
    put(join(fx.api, '__init__.py'), '');
    const scoped = scope(fx);
    const repo = scoped.repos[0]!;
    const diff = repoDiff(scoped, repo.repoPath);
    expect(repo.files).toEqual(['__init__.py']);
    expect(repo.truncated).toEqual([]);
    expect(diff).toContain('new file mode');
  });

  it('a non-ASCII path is reported literally, not as an octal-quoted string', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/é.ts'] }]);
    put(join(fx.api, 'é.ts'), 'x\n');
    const scoped = scope(fx);
    const repo = scoped.repos[0]!;
    const diff = repoDiff(scoped, repo.repoPath);
    expect(repo.files).toEqual(['é.ts']);
    expect(diff).toContain('+++ b/é.ts');
  });

  it('user diff config (noprefix, color, external) cannot change the diff shape', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    git(fx.api, 'config', 'diff.noprefix', 'true');
    git(fx.api, 'config', 'color.ui', 'always');
    git(fx.api, 'config', 'diff.external', 'false');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const scoped = scope(fx);
    const repo = scoped.repos[0]!;
    const diff = repoDiff(scoped, repo.repoPath);
    expect(diff).toContain('+++ b/src/a.ts');
    expect(diff).not.toContain('\u001b[');
  });
});

describe('review scope: integrity snapshot of the artifact host', () => {
  it('snapshots the repo holding the feature dir even when every code repo is mapped separately', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    git(fx.root, 'init', '-q', '-b', 'main');
    git(fx.root, 'add', '-A');
    git(fx.root, 'commit', '-q', '-m', 'host');
    put(join(fx.feature, 'reviews', 'stray.md'), 'x\n');
    const result = scope(fx);
    expect(result.repos.map((repo) => repo.source)).toEqual(['git-map']);
    expect(Object.keys(result.porcelain).sort()).toEqual(['.', 'apps/api']);
    expect(result.porcelain['.']).toEqual(['?? specs/task-1/reviews/stray.md']);
  });

  it('does not duplicate the host key when the host is already a reviewed repo', () => {
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-host-')));
    roots.push(root);
    initRepo(root, { 'src/a.ts': 'old\n', '.specify/.specify.json': JSON.stringify({ version: '1.0', name: 'mono' }) });
    const feature = join(root, 'specs', 'task-1');
    writePlan(feature, [{ n: 1, paths: ['src/a.ts'] }]);
    put(join(root, 'src', 'a.ts'), 'new\n');
    const result = compute({ projectRoot: root, featureDir: feature });
    expect(Object.keys(result.porcelain)).toEqual(['.']);
    expect(result.warnings).toEqual([]);
  });

  it('warns, instead of silently skipping the check, when the feature dir is not in any repository', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    expect(scope(fx).warnings).toEqual(['feature dir is not inside a git repository; reviewer writes there cannot be detected']);
  });
});

describe('review scope: --phase and non-realized rows', () => {
  it('--phase does not list a repository the phase never touched as not reviewed', () => {
    const fx = fixture([{ n: 1, paths: ['docs/readme.md'] }], 'pending');
    expect(scope(fx, 1).notReviewed.some((entry) => entry.subWorkspace === 'api')).toBe(false);
  });

  it('--phase with an entry naming an ancestor directory reviews the committed work of the row under it', () => {
    const fx = fixture([{ n: 1, paths: ['docs/x.md'] }, { n: 2, paths: ['apps'] }]);
    put(join(fx.api, 'src', 'committed.ts'), 'export const committed = 1;\n');
    git(fx.api, 'add', '-A'); git(fx.api, 'commit', '-q', '-m', 'work');
    const result = scope(fx, 2);
    expect(result.repos).toMatchObject([{ subWorkspace: 'api', source: 'git-map', baseCommit: fx.base, files: ['src/committed.ts'] }]);
  });

  it('a narrowed run whose phase repo is unchanged is empty with nothing to report', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }, { n: 2, paths: ['docs/other.md'] }]);
    const result = scope(fx, 1);
    expect(result.notReviewed).toEqual([]);
    expect(result.empty).toBe(true);
  });
});

const lines = (count: number, tag: string): string => Array.from({ length: count }, (_, i) => `${tag}-${i}\n`).join('');

/** A plain monorepo: one root repository, configured sub-workspaces as plain directories, no git-map. */
function monorepo(subWorkspaces: { name: string; path: string }[], paths: string[]): Fx {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-slices-')));
  roots.push(root);
  const base = initRepo(root, {
    'apps/backend/src/seed.ts': 'seed\n', 'apps/web/src/seed.ts': 'seed\n',
    '.specify/.specify.json': JSON.stringify({ version: '1.0', name: 'mono', docs: { path: 'docs' }, subWorkspaces }),
  });
  const feature = join(root, 'specs', 'task-1');
  writePlan(feature, [{ n: 1, paths }]);
  return { root, feature, api: join(root, 'apps', 'backend'), base };
}

describe('review scope: sub-workspace slices', () => {
  const BACKEND_AND_WEB = [{ name: 'backend', path: 'apps/backend' }, { name: 'web', path: 'apps/web' }];

  it('a plain monorepo with two changed sub-workspaces yields one slice each, with disjoint files and configured routing paths', () => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    put(join(fx.root, 'apps', 'backend', 'src', 'api.ts'), 'export const api = 1;\n');
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    const result = scope(fx);
    expect(result.repos).toHaveLength(1);
    expect(result.slices.map((slice) => [slice.id, slice.subWorkspace])).toEqual([['.#backend', 'backend'], ['.#web', 'web']]);
    const [backend, web] = result.slices;
    expect(backend).toMatchObject({ repoPath: '.', files: ['apps/backend/src/api.ts'], routingPaths: ['apps/backend/src/api.ts'] });
    expect(web).toMatchObject({ repoPath: '.', files: ['apps/web/src/ui.ts'], routingPaths: ['apps/web/src/ui.ts'] });
    expect(sliceDiff(result, backend!)).not.toContain('ui = 1');
    expect(sliceDiff(result, web!)).not.toContain('api = 1');
    expect(result.repos[0]!.diffLines).toBe(backend!.diffLines + web!.diffLines);
    expect(result.repos[0]).not.toHaveProperty('diff');
  });

  it('a nested git-map repo maps repo-relative files under its configured path', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    expect(scope(fx).slices).toMatchObject([{ id: 'apps/api#api', repoPath: 'apps/api', subWorkspace: 'api', files: ['src/a.ts'], routingPaths: ['apps/api/src/a.ts'] }]);
  });

  it('a worktree row routes under the configured path, not under the worktree directory', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const dir = join(fx.root, '_worktrees', 'api', 'feat-x');
    mkdirSync(dirname(dir), { recursive: true });
    git(fx.api, 'worktree', 'add', '-q', '-b', 'feat/x', dir);
    put(join(fx.feature, 'git-map.md'), `---\ntask_id: task-1\nfeature_branch: feat/x\nbase_commit_by_repo:\n  api: ${fx.base}\n---\n\n| Sub-workspace | Repo path | Milestone | Branch | Base ref | Worktree path |\n|---|---|---|---|---|---|\n| api | apps/api | main | feat/x | refs/heads/main | _worktrees/api/feat-x |\n`);
    put(join(dir, 'src', 'a.ts'), 'in-worktree\n');
    const result = scope(fx);
    expect(result.repos[0]!.workingRoot).toBe(dir);
    expect(result.slices).toMatchObject([{ id: 'apps/api#api', subWorkspace: 'api', routingPaths: ['apps/api/src/a.ts'] }]);
  });

  it('a project root reached through a symlink still routes git-map files under the configured path', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const outer = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-link-')));
    roots.push(outer);
    const link = join(outer, 'project');
    symlinkSync(fx.root, link);
    const result = compute({ projectRoot: link, featureDir: join(link, 'specs', 'task-1') });
    expect(result.slices).toMatchObject([{ id: 'apps/api#api', subWorkspace: 'api', routingPaths: ['apps/api/src/a.ts'] }]);
  });

  it('two unowned fallback repos get distinct ids that never collide with a configured slice', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', 'tools/x', 'tools/y'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    for (const name of ['x', 'y']) {
      initRepo(join(fx.root, 'tools', name), { 'tool.ts': 'old\n' });
      put(join(fx.root, 'tools', name, 'tool.ts'), `new-${name}\n`);
    }
    const result = scope(fx);
    expect(result.slices.map((slice) => [slice.id, slice.subWorkspace, slice.routingPaths])).toEqual([
      ['apps/api#api', 'api', ['apps/api/src/a.ts']],
      ['tools/x#-', null, ['tools/x/tool.ts']],
      ['tools/y#-', null, ['tools/y/tool.ts']],
    ]);
  });

  it('a configured root `.` sub-workspace owns only what no deeper path owns, and keeps its own name', () => {
    const fx = monorepo([{ name: 'root', path: '.' }, ...BACKEND_AND_WEB], ['apps/backend', 'README.md']);
    put(join(fx.root, 'apps', 'backend', 'src', 'api.ts'), 'api\n');
    put(join(fx.root, 'README.md'), 'readme\n');
    expect(scope(fx).slices.map((slice) => [slice.id, slice.files])).toEqual([['.#backend', ['apps/backend/src/api.ts']], ['.#root', ['README.md']]]);
  });
});

/** The hardened per-file `git diff` the helper must reproduce, run directly from `workingRoot`. */
const HARDENED = ['--no-ext-diff', '--no-textconv', '--no-color', '--no-renames', '--submodule=short', '--src-prefix=a/', '--dst-prefix=b/'];
function directDiff(workingRoot: string, base: string, path: string, untracked: boolean): string {
  const args = untracked
    ? ['diff', '--no-index', ...HARDENED, '--', '/dev/null', path]
    : ['diff', ...HARDENED, '--relative', base, '--', `:(literal)${path}`];
  try { return execFileSync('git', ['-C', workingRoot, ...args], { encoding: 'utf-8' }); }
  catch (error) { return (error as { stdout: string }).stdout; } // `--no-index` exits 1 when the files differ
}
const RUN_ID = /^\d{8}T\d{6}Z-[0-9a-f]{6}$/;

describe('review scope: diff files', () => {
  it('writes each content file whole, equal to the hardened git diff, with workingRoot a subdirectory of its repo', () => {
    const fx = innerFixture('clone', [{ n: 1, paths: ['src/be/core', 'src/be/auth'] }]);
    put(join(fx.core, 'a.ts'), 'export const a = 3;\n');
    rmSync(join(fx.auth, 'i.ts'));
    const result = scope(fx);
    expect(result.repos.map((repo) => repo.workingRoot)).toEqual([fx.core, fx.auth]);
    const seen: string[] = [];
    for (const repo of result.repos) {
      for (const slice of result.slices.filter((candidate) => candidate.repoPath === repo.repoPath)) {
        for (const change of slice.changes) {
          const expected = directDiff(repo.workingRoot, repo.baseCommit, change.path, change.path === 'u.ts');
          expect(expected).not.toBe('');
          expect(readFileSync(join(fx.root, change.diffFile!), 'utf-8')).toBe(expected);
          expect(change.diffLines).toBe(expected.trimEnd().split('\n').length);
          seen.push(`${repo.repoPath}:${change.path}`);
        }
      }
    }
    expect(seen.sort()).toEqual(['src/be/auth:i.ts', 'src/be/core:a.ts', 'src/be/core:n.ts', 'src/be/core:u.ts']);
    const byPath = new Map(result.slices.flatMap((slice) => slice.changes).map((change) => [change.path, change]));
    expect(byPath.get('a.ts')).toMatchObject({ added: 1, deleted: 1 });
    expect(byPath.get('n.ts')).toMatchObject({ added: 1, deleted: 0 });
    expect(byPath.get('i.ts')).toMatchObject({ added: 0, deleted: 1 });
    expect(byPath.get('u.ts')).toMatchObject({ added: 1, deleted: 0 });
  });

  describe('hunk ranges', () => {
    const headersOf = (root: string, diffFile: string): string[] =>
      readFileSync(join(root, diffFile), 'utf-8').split('\n').filter((line) => line.startsWith('@@')).map((line) => line.replace(/^@@ -(\S+) \+(\S+) @@.*$/, '$1 $2'));
    const asHeader = (hunk: { oldStart: number; oldLines: number; newStart: number; newLines: number }): string => `${hunk.oldStart},${hunk.oldLines} ${hunk.newStart},${hunk.newLines}`;

    it('a modified file with two separate hunks reports exactly those ranges, equal to its `@@` headers', () => {
      const fx = fixture([{ n: 1, paths: ['apps/api/long.txt'] }]);
      const body = Array.from({ length: 40 }, (_, i) => `row-${i + 1}\n`);
      put(join(fx.api, 'long.txt'), body.join(''));
      git(fx.api, 'add', '-A'); git(fx.api, 'commit', '-q', '-m', 'long');
      put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'api', path: 'apps/api' }], { api: git(fx.api, 'rev-parse', 'HEAD') }));
      const edited = [...body];
      edited[1] = 'changed-2\n';
      edited[2] = 'changed-3\n';
      edited[35] = 'changed-36\n';
      put(join(fx.api, 'long.txt'), edited.join(''));
      const change = scope(fx).slices[0]!.changes[0]!;
      expect(change.hunks).toEqual([{ oldStart: 1, oldLines: 6, newStart: 1, newLines: 6 }, { oldStart: 33, oldLines: 7, newStart: 33, newLines: 7 }]);
      expect(change.hunks.map(asHeader)).toEqual(headersOf(fx.root, change.diffFile!));
    });

    it('an untracked file reports one new-file hunk whose `newLines` is its line count', () => {
      const fx = fixture([{ n: 1, paths: ['apps/api/fresh.txt'] }]);
      put(join(fx.api, 'fresh.txt'), lines(7, 'f'));
      expect(scope(fx).slices[0]!.changes[0]!.hunks).toEqual([{ oldStart: 0, oldLines: 0, newStart: 1, newLines: 7 }]);
    });

    it('a deleted tracked file reports `newStart: 0, newLines: 0`', () => {
      const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
      rmSync(join(fx.api, 'src', 'a.ts'));
      expect(scope(fx).slices[0]!.changes[0]!.hunks).toEqual([{ oldStart: 1, oldLines: 1, newStart: 0, newLines: 0 }]);
    });

    it('a stat-only file reports no hunks', () => {
      const fx = fixture([{ n: 1, paths: ['apps/api/blob.bin'] }]);
      put(join(fx.api, 'blob.bin'), Buffer.from([0, 1, 2, 0]));
      expect(scope(fx).slices[0]!.changes[0]).toMatchObject({ diffFile: null, hunks: [] });
    });

    it('a header without counts parses as one line on each side', () => {
      const fx = fixture([{ n: 1, paths: ['apps/api/one.txt'] }]);
      put(join(fx.api, 'one.txt'), 'x\n');
      git(fx.api, 'add', '-A'); git(fx.api, 'commit', '-q', '-m', 'one');
      put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'api', path: 'apps/api' }], { api: git(fx.api, 'rev-parse', 'HEAD') }));
      put(join(fx.api, 'one.txt'), 'y\n');
      const change = scope(fx).slices[0]!.changes[0]!;
      expect(headersOf(fx.root, change.diffFile!)).toEqual(['1 1']);
      expect(change.hunks).toEqual([{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1 }]);
    });

    it('a path both deleted from the index and untracked keeps every hunk in order', () => {
      const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
      git(fx.api, 'rm', '-q', '--cached', 'src/a.ts');
      expect(scope(fx).slices[0]!.changes[0]!.hunks).toEqual([{ oldStart: 1, oldLines: 1, newStart: 0, newLines: 0 }, { oldStart: 0, oldLines: 0, newStart: 1, newLines: 1 }]);
    });
  });

  it('names run dir, slice and file by position; diffFile paths are POSIX and relative to the project root', () => {
    const fx = monorepo([{ name: 'backend', path: 'apps/backend' }, { name: 'web', path: 'apps/web' }], ['apps/backend', 'apps/web']);
    put(join(fx.root, 'apps', 'backend', 'src', 'one.ts'), 'one\n');
    put(join(fx.root, 'apps', 'backend', 'src', 'two.ts'), 'two\n');
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'ui\n');
    const result = scope(fx);
    expect(result.diffDir).toMatch(/^specs\/task-1\/reviews\/\.diff\/\d{8}T\d{6}Z-[0-9a-f]{6}$/);
    expect(result.slices.flatMap((slice) => slice.changes.map((change) => change.diffFile))).toEqual([
      `${result.diffDir}/01/01.diff`, `${result.diffDir}/01/02.diff`, `${result.diffDir}/02/01.diff`,
    ]);
    expect(existsSync(join(fx.root, `${result.diffDir}/02/01.diff`))).toBe(true);
  });

  it('is self-ignoring: `.diff/.gitignore` is `*` and the repository status is unchanged by the run', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    git(fx.root, 'init', '-q', '-b', 'main');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const status = (): string => git(fx.root, 'status', '--porcelain=v1', '-uall');
    const before = status();
    const result = scope(fx);
    expect(readFileSync(join(fx.feature, 'reviews', '.diff', '.gitignore'), 'utf-8')).toBe('*');
    expect(status()).toBe(before);
  });

  it('restores a missing `.gitignore` when `.diff/` already exists', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    mkdirSync(join(fx.feature, 'reviews', '.diff'), { recursive: true });
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    scope(fx);
    expect(readFileSync(join(fx.feature, 'reviews', '.diff', '.gitignore'), 'utf-8')).toBe('*');
  });

  it('a second run deletes the first run directory and leaves entries that are not run ids', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const diffRoot = join(fx.feature, 'reviews', '.diff');
    const first = scope(fx);
    put(join(diffRoot, 'notes', 'keep.txt'), 'keep');
    put(join(diffRoot, '20260101T000000Z-zzzzzz', 'keep.txt'), 'keep');
    put(join(diffRoot, 'readme.txt'), 'keep');
    const second = scope(fx);
    expect(second.diffDir).not.toBe(first.diffDir);
    expect(existsSync(join(fx.root, first.diffDir))).toBe(false);
    expect(readdirSync(diffRoot).filter((name) => RUN_ID.test(name))).toEqual([second.diffDir.split('/').pop()!]);
    for (const kept of ['notes/keep.txt', '20260101T000000Z-zzzzzz/keep.txt', 'readme.txt']) expect(existsSync(join(diffRoot, kept))).toBe(true);
  });

  it('removes a stale regular file named like a run id instead of failing every later run', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const stale = join(fx.feature, 'reviews', '.diff', '20260101T000000Z-abcdef');
    put(stale, 'leftover');
    const result = scope(fx);
    expect(existsSync(stale)).toBe(false);
    expect(existsSync(join(fx.root, result.diffDir))).toBe(true);
  });

  it('records a porcelain equal to the live status when a run restores a deleted `.gitignore`', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    git(fx.root, 'init', '-q', '-b', 'main');
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    scope(fx);
    rmSync(join(fx.feature, 'reviews', '.diff', '.gitignore'));
    const second = scope(fx);
    const live = execFileSync('git', ['-C', fx.root, 'status', '--porcelain=v1', '-z', '--untracked-files=all'], { encoding: 'utf-8' }).split('\0').filter(Boolean);
    expect(second.porcelain['.']).toEqual(live);
    expect(live.some((line) => line.includes('.diff'))).toBe(false);
  });

  it('the JSON carries no diff text', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'SENTINEL-CONTENT\n');
    const text = JSON.stringify(scope(fx));
    expect(text).not.toContain('SENTINEL-CONTENT');
    expect(text).not.toContain('@@');
  });

  it('JSON size follows the file count, not the diff length', () => {
    const sizeFor = (repeat: number): number => {
      const fx = fixture([{ n: 1, paths: ['apps/api/a.txt', 'apps/api/b.txt'] }]);
      put(join(fx.api, 'a.txt'), lines(20 * repeat, 'a'));
      put(join(fx.api, 'b.txt'), lines(20 * repeat, 'b'));
      const result = scope(fx);
      expect(result.slices[0]!.changes).toHaveLength(2);
      // Mask what is random or machine-specific (temp root, run id) and the numeric values (line counts); the structure is what is compared.
      return JSON.stringify(result).split(fx.root).join('ROOT').replace(/\d{8}T\d{6}Z-[0-9a-f]{6}/g, 'RUN').replace(/(?<=[:[,])\d+(?=[,}\]])/g, '#').length;
    };
    expect(sizeFor(10)).toBe(sizeFor(1));
  });
});

describe('review scope: diff directory guard', () => {
  /** Everything under `dir`, as relative path -> kind, so "nothing written or deleted" is a plain equality. */
  function tree(dir: string, prefix = ''): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir).sort().flatMap((name) => {
      const info = lstatSync(join(dir, name));
      const path = `${prefix}${name}`;
      return info.isDirectory() ? [`${path}/`, ...tree(join(dir, name), `${path}/`)] : [path];
    });
  }
  function refused(fx: Fx): ReviewScopeError {
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    return stop(fx);
  }

  it('refuses a `reviews` symlink and writes nothing through it', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const outside = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-outside-')));
    roots.push(outside);
    symlinkSync(outside, join(fx.feature, 'reviews'));
    expect(refused(fx)).toMatchObject({ code: 'diff_write_failed', details: { reason: 'reviews_unsafe' } });
    expect(tree(outside)).toEqual([]);
  });

  it('refuses a `reviews/.diff` symlink and writes nothing through it', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const outside = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-outside-')));
    roots.push(outside);
    mkdirSync(join(fx.feature, 'reviews'));
    symlinkSync(outside, join(fx.feature, 'reviews', '.diff'));
    expect(refused(fx)).toMatchObject({ code: 'diff_write_failed', details: { reason: 'diff_root_unsafe' } });
    expect(tree(outside)).toEqual([]);
  });

  it('refuses a run-id-named symlink pointing outside: nothing is deleted through it and nothing is written', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const outside = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-outside-')));
    roots.push(outside);
    put(join(outside, 'precious.txt'), 'precious');
    const diffRoot = join(fx.feature, 'reviews', '.diff');
    mkdirSync(diffRoot, { recursive: true });
    symlinkSync(outside, join(diffRoot, '20260101T000000Z-abcdef'));
    const older = join(diffRoot, '20250101T000000Z-123456');
    put(join(older, 'x.diff'), 'older');
    const before = tree(diffRoot);
    expect(refused(fx)).toMatchObject({ code: 'diff_write_failed', details: { reason: 'run_dir_unsafe' } });
    expect(tree(outside)).toEqual(['precious.txt']);
    expect(tree(diffRoot)).toEqual(before);
  });

  it('refuses a `.gitignore` that is a symlink or a directory, without writing through it', () => {
    for (const make of ['symlink', 'directory'] as const) {
      const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
      const outside = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-outside-')));
      roots.push(outside);
      const diffRoot = join(fx.feature, 'reviews', '.diff');
      mkdirSync(diffRoot, { recursive: true });
      if (make === 'symlink') symlinkSync(join(outside, 'target'), join(diffRoot, '.gitignore'));
      else mkdirSync(join(diffRoot, '.gitignore'));
      expect(refused(fx)).toMatchObject({ code: 'diff_write_failed', details: { reason: 'gitignore_unsafe' } });
      expect(tree(outside)).toEqual([]);
    }
  });

  it('refuses `.diff` when it is a regular file', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    mkdirSync(join(fx.feature, 'reviews'));
    put(join(fx.feature, 'reviews', '.diff'), 'not a directory');
    expect(refused(fx)).toMatchObject({ code: 'diff_write_failed', details: { reason: 'diff_root_unsafe' } });
    expect(readFileSync(join(fx.feature, 'reviews', '.diff'), 'utf-8')).toBe('not a directory');
  });

  it.skipIf(process.getuid?.() === 0)('maps an I/O failure to `diff_write_failed`, e.g. a read-only `.diff`', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const diffRoot = join(fx.feature, 'reviews', '.diff');
    mkdirSync(diffRoot, { recursive: true });
    whileUnwritable(diffRoot, 0o555, () => {
      expect(refused(fx)).toMatchObject({ code: 'diff_write_failed', details: { reason: ACCESS_DENIED } });
    });
  });

  it('refuses a feature dir outside the project and keeps project-relative details', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const elsewhere = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-feature-')));
    roots.push(elsewhere);
    cpSync(fx.feature, join(elsewhere, 'task-1'), { recursive: true });
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    let error: unknown;
    try { compute({ projectRoot: fx.root, featureDir: join(elsewhere, 'task-1') }); } catch (caught) { error = caught; }
    expect(error).toBeInstanceOf(ReviewScopeError);
    expect(error).toMatchObject({ code: 'diff_write_failed', details: { reason: 'feature_outside_project' } });
    expect(JSON.stringify((error as ReviewScopeError).details)).not.toContain(elsewhere);
    expect(existsSync(join(elsewhere, 'task-1', 'reviews'))).toBe(false);
  });
});

describe('review scope: segment edge cases', () => {
  it('a path untracked with `git rm --cached` keeps its deletion and its content, once each', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    git(fx.api, 'rm', '-q', '--cached', 'src/a.ts');
    const result = scope(fx);
    expect(result.repos[0]!.files).toEqual(['src/a.ts']);
    const diff = sliceDiff(result, result.slices[0]!);
    expect(result.slices[0]!.changes).toHaveLength(1);
    expect(diff).toContain('deleted file mode');
    expect(diff).toContain('new file mode');
    expect(diff.split('+export const a = 1;')).toHaveLength(2);
    expect(result.slices[0]!.changes[0]).toMatchObject({ added: 1, deleted: 1 });
  });

  it('a file replaced by a directory does not pull the directory content into its own segment twice', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    rmSync(join(fx.api, 'src', 'a.ts'));
    put(join(fx.api, 'src', 'a.ts', 'inner.ts'), 'export const inner = 1;\n');
    git(fx.api, 'add', '-A');
    const diff = repoDiff(scope(fx), 'apps/api');
    expect(diff).toContain('deleted file mode');
    expect(diff.split('+export const inner = 1;')).toHaveLength(2);
  });

  it('a slice whose only entry has no content has no diff file, so nothing is dispatched for it', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/nested'] }]);
    initRepo(join(fx.api, 'nested', 'lib'), { 'x.ts': 'x\n' });
    const result = scope(fx);
    expect(result.slices).toMatchObject([{ id: 'apps/api#api', files: ['nested/lib/'], truncated: [{ path: 'nested/lib/', reason: 'directory' }], changes: [{ path: 'nested/lib/', added: null, deleted: null, diffLines: 0, diffFile: null, hunks: [] }], diffLines: 0 }]);
  });
});

describe('review scope: slices feed the routing resolver', () => {
  const CLI = resolve(import.meta.dir, '../../../../../scripts/ts/src/index.ts');
  async function resolveSlice(root: string, paths: string[]) {
    const proc = Bun.spawn([process.execPath, CLI, 'routing', 'phase-delegates', 'resolve', '--project-root', root, '--domain', 'review', '--path', ...paths], { cwd: root, stdout: 'pipe', stderr: 'pipe' });
    const stdout = await new Response(proc.stdout).text();
    expect(await proc.exited).toBe(0);
    return JSON.parse(stdout) as { skills: string[]; agents: string[] };
  }

  async function slicesOf(subWorkspaces: { name: string; path: string }[]) {
    const fx = monorepo(subWorkspaces, ['apps/backend', 'apps/web']);
    put(join(fx.root, 'apps', 'backend', 'src', 'api.ts'), 'api\n');
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'ui\n');
    const route = join(fx.root, 'docs', 'custom-workflow', 'delegate-routing.md');
    const paths = Object.fromEntries(scope(fx).slices.map((slice) => [slice.subWorkspace, slice.routingPaths]));
    return { root: fx.root, route, backend: paths.backend!, web: paths.web! };
  }

  it('each slice gets its own route and never a sibling\'s; the global fallback lands only on an unrouted slice', async () => {
    const fx = await slicesOf([{ name: 'backend', path: 'apps/backend' }, { name: 'web', path: 'apps/web' }]);
    put(fx.route, '## backend\n- review: /backend-checks, @backend-reviewer\n');
    expect(await resolveSlice(fx.root, fx.backend)).toEqual(expect.objectContaining({ skills: ['/backend-checks'], agents: ['@backend-reviewer'] }));
    expect(await resolveSlice(fx.root, fx.web)).toEqual(expect.objectContaining({ skills: [], agents: [] }));

    put(fx.route, '## global\n- review: /global-checks\n\n## backend\n- review: /backend-checks, @backend-reviewer\n');
    expect(await resolveSlice(fx.root, fx.backend)).toEqual(expect.objectContaining({ skills: ['/backend-checks'], agents: ['@backend-reviewer'] }));
    expect(await resolveSlice(fx.root, fx.web)).toEqual(expect.objectContaining({ skills: ['/global-checks'], agents: [] }));
  });

  it('with a configured root `.` section, a slice also gets the root route (resolver ancestor matching), still nothing from a sibling', async () => {
    const fx = await slicesOf([{ name: 'root', path: '.' }, { name: 'backend', path: 'apps/backend' }, { name: 'web', path: 'apps/web' }]);
    put(fx.route, '## root\n- review: /root-checks\n\n## backend\n- review: /backend-checks, @backend-reviewer\n\n## web\n- review: /web-checks\n');
    const backend = await resolveSlice(fx.root, fx.backend);
    expect(backend.skills.sort()).toEqual(['/backend-checks', '/root-checks']);
    expect(backend.agents).toEqual(['@backend-reviewer']);
    const web = await resolveSlice(fx.root, fx.web);
    expect(web.skills.sort()).toEqual(['/root-checks', '/web-checks']);
    expect(web.agents).toEqual([]);
  });
});

type InnerKind = 'submodule' | 'clone';
interface InnerFx extends Fx { be: string; core: string; auth: string }
const INNER_SUBS = [{ name: 'core', path: 'src/be/core' }, { name: 'auth', path: 'src/be/auth' }];

/**
 * Sub-workspaces that are directories inside one repository `src/be`, mounted as a real submodule of a root repo or as a
 * nested clone. Both rows are realized from the same base; the feature is committed in `src/be`, plus one untracked file.
 *
 * `grouped` swaps the upstream for a repository with `Shared`, `Shared.Data` and `App.sln` next to `core` and `auth`,
 * ignores `_worktrees/` in the root, and leaves the main checkout on another task's branch holding another task's commits.
 * The feature work then lives in worktrees added with `addTaskWorktree`.
 */
function innerFixture(kind: InnerKind, phases: PhaseSpec[], rows: MapRow[] = INNER_SUBS, subWorkspaces = INNER_SUBS, options: { grouped?: boolean } = {}): InnerFx {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-inner-')));
  const upstream = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-upstream-')));
  roots.push(root, upstream);
  const base = initRepo(upstream, options.grouped
    ? { 'core/a.ts': 'export const a = 1;\n', 'auth/i.ts': 'export const i = 1;\n', 'Shared/s.ts': 'export const s = 1;\n', 'Shared.Data/d.ts': 'export const d = 1;\n', 'App.sln': 'sln 1\n' }
    : { 'core/a.ts': 'export const a = 1;\n', 'auth/i.ts': 'export const i = 1;\n', 'shared/s.ts': 'export const s = 1;\n' });
  put(join(root, '.specify', '.specify.json'), JSON.stringify({ version: '1.0', name: 'inner', subWorkspaces }));
  if (options.grouped) put(join(root, '.gitignore'), '_worktrees/\n');
  const be = join(root, 'src', 'be');
  if (kind === 'submodule') {
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'host');
    git(root, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', upstream, 'src/be');
    git(root, 'commit', '-q', '-m', 'mount');
  } else {
    mkdirSync(dirname(be), { recursive: true });
    git(root, 'clone', '-q', upstream, be);
  }
  if (options.grouped) {
    git(be, 'checkout', '-q', '-b', 'feature/sample-014');
    put(join(be, 'core', 'other-task.ts'), 'export const other = 1;\n');
    put(join(be, 'App.sln'), 'sln other\n');
    git(be, 'add', '-A'); git(be, 'commit', '-q', '-m', 'other task');
  } else {
    git(be, 'checkout', '-q', '-b', 'feat/x');
    put(join(be, 'core', 'a.ts'), 'export const a = 2;\n');
    put(join(be, 'core', 'n.ts'), 'export const n = 1;\n');
    put(join(be, 'auth', 'i.ts'), 'export const i = 2;\n');
    git(be, 'add', '-A'); git(be, 'commit', '-q', '-m', 'feature');
    put(join(be, 'core', 'u.ts'), 'export const u = 1;\n');
  }
  const feature = join(root, 'specs', 'task-1');
  writePlan(feature, phases);
  put(join(feature, 'git-map.md'), mapOf(rows, Object.fromEntries(rows.map((row) => [row.name, base]))));
  return { root, feature, api: be, base, be, core: join(be, 'core'), auth: join(be, 'auth') };
}

/**
 * A linked worktree of the grouped repository at `_worktrees/be/<name>`, on `feature/<rest of name>` from the recorded base.
 * `files` are committed there; `untracked` are left uncommitted. Returns the worktree root.
 */
function addTaskWorktree(fx: InnerFx, name: string, files: Record<string, string>, untracked: Record<string, string> = {}): string {
  const worktree = join(fx.root, '_worktrees', 'be', name);
  git(fx.be, 'worktree', 'add', '-q', '-b', name.replace('feature-', 'feature/'), worktree, fx.base);
  for (const [path, body] of Object.entries(files)) put(join(worktree, path), body);
  git(worktree, 'add', '-A'); git(worktree, 'commit', '-q', '-m', 'task work');
  for (const [path, body] of Object.entries(untracked)) put(join(worktree, path), body);
  return worktree;
}

/** Every routed path appears in exactly one slice, and slice ids are unique. */
function expectDisjointSlices(result: ReviewScope): void {
  const routed = result.slices.flatMap((slice) => slice.routingPaths);
  expect(new Set(routed).size).toBe(routed.length);
  expect(new Set(result.slices.map((slice) => slice.id)).size).toBe(result.slices.length);
}

describe('review scope: sub-workspaces inside a nested repository', () => {
  const ALL = [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/auth/i.ts'] }];

  for (const kind of ['submodule', 'clone'] as const) {
    it(`${kind}: a committed feature is diffed from the recorded base at the sub path, in sub-path coordinates`, () => {
      const fx = innerFixture(kind, ALL);
      const result = scope(fx);
      expect(result.empty).toBe(false);
      expect(result.incomplete).toBe(false);
      expect(result.notReviewed).toEqual([]);
      const core = result.repos.find((repo) => repo.subWorkspace === 'core')!;
      expect(core).toMatchObject({ repoPath: 'src/be/core', workingRoot: fx.core, baseCommit: fx.base, source: 'git-map', files: ['a.ts', 'n.ts', 'u.ts'] });
      expect(result.slices.find((slice) => slice.id === 'src/be/core#core')).toMatchObject({
        subWorkspace: 'core', files: ['a.ts', 'n.ts', 'u.ts'], routingPaths: ['src/be/core/a.ts', 'src/be/core/n.ts', 'src/be/core/u.ts'],
      });
      const diff = repoDiff(result, 'src/be/core');
      expect(diff).toContain('diff --git a/a.ts b/a.ts');
      expect(diff).toContain('+export const a = 2;');
      expect(diff).toContain('+++ b/u.ts');
      expect(diff).toContain('+export const u = 1;');
    });

    it(`${kind}: two rows in one repository see only their own files`, () => {
      const result = scope(innerFixture(kind, ALL));
      expect(result.slices.map((slice) => [slice.id, slice.files])).toEqual([['src/be/core#core', ['a.ts', 'n.ts', 'u.ts']], ['src/be/auth#auth', ['i.ts']]]);
      expect(repoDiff(result, 'src/be/auth')).not.toContain('export const a');
      expectDisjointSlices(result);
    });

    it(`${kind}: --phase narrows within the sub path and leaves a row the phase never touches out`, () => {
      const fx = innerFixture(kind, [{ n: 1, paths: ['src/be/core/a.ts'] }, { n: 2, paths: ['src/be/auth/i.ts'] }]);
      const result = scope(fx, 1);
      expect(result.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['src/be/core', ['a.ts']]]);
    });
  }

  it('an own row of the same repository covers its inner rows: one repo, one slice per deepest owner', () => {
    const subs = [{ name: 'be', path: 'src/be' }, ...INNER_SUBS];
    const result = scope(innerFixture('submodule', ALL, subs, subs));
    expect(result.repos.map((repo) => repo.repoPath)).toEqual(['src/be']);
    expect(result.slices.map((slice) => slice.id)).toEqual(['src/be#auth', 'src/be#core']);
    expectDisjointSlices(result);
  });

  it('a recorded worktree that exists blocks an inner row with no repo-level sub-workspace; a missing one falls back to the sub path', () => {
    const rows = (worktree: string): MapRow[] => [{ ...INNER_SUBS[0]!, worktree }, INNER_SUBS[1]!];
    const fx = innerFixture('clone', ALL, rows('_worktrees/core/feat-x'));
    mkdirSync(join(fx.root, '_worktrees', 'core', 'feat-x'), { recursive: true });
    const blocked = scope(fx);
    expect(blocked.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'nested worktree without a repo-level sub-workspace', blocking: true }]);
    expect(blocked.incomplete).toBe(true);

    put(join(fx.feature, 'git-map.md'), mapOf(rows('_worktrees/core/gone'), { core: fx.base, auth: fx.base }));
    const fallback = scope(fx);
    expect(fallback.repos.find((repo) => repo.subWorkspace === 'core')).toMatchObject({ workingRoot: fx.core, source: 'git-map' });
    expect(fallback.incomplete).toBe(false);
  });

  it('an existing recorded worktree of an inner row that is not a registered worktree blocks even when an own row of the same repository is diffed', () => {
    const subs = [{ name: 'be', path: 'src/be' }, ...INNER_SUBS];
    const fx = innerFixture('clone', ALL, [subs[0]!, { ...INNER_SUBS[0]!, worktree: '_worktrees/core/feat-x' }, INNER_SUBS[1]!], subs);
    mkdirSync(join(fx.root, '_worktrees', 'core', 'feat-x'), { recursive: true });
    const result = scope(fx);
    expect(result.repos.map((repo) => repo.repoPath)).toEqual(['src/be']);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'worktree path is not a worktree of this repository', blocking: true }]);
    expect(result.incomplete).toBe(true);
  });

  it('an inner row with no branch yet is listed as pending and its paths are not re-diffed against HEAD', () => {
    const fx = innerFixture('clone', ALL, [{ ...INNER_SUBS[0]!, branch: '-' }, INNER_SUBS[1]!]);
    const result = scope(fx);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'core', state: 'pending', reason: 'repository has no branch yet' }]);
    expect(result.repos.map((repo) => repo.repoPath)).toEqual(['src/be/auth']);
  });

  it('a path no row owns in a mapped repository is diffed against HEAD and reported, without blocking', () => {
    const fx = innerFixture('clone', [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/auth/i.ts', 'src/be/shared/s.ts'] }]);
    put(join(fx.be, 'shared', 's.ts'), 'export const s = 2;\n');
    const result = scope(fx);
    expect(result.repos.find((repo) => repo.repoPath === 'src/be')).toMatchObject({ source: 'fallback', files: ['shared/s.ts'] });
    expect(result.notReviewed).toEqual([{ subWorkspace: 'src/be/shared/s.ts', state: 'unmapped_in_mapped_repo', reason: 'repository has a git-map row with a recorded base; only changes since HEAD were reviewed for this path' }]);
    expect(result.incomplete).toBe(false);
  });

  it('an unmapped path note does not hide an empty scope: nothing changed since the base or HEAD is still empty', () => {
    const fx = innerFixture('clone', [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/shared/s.ts'] }]);
    rmSync(join(fx.core, 'u.ts'));
    const head = git(fx.be, 'rev-parse', 'HEAD');
    put(join(fx.feature, 'git-map.md'), mapOf(INNER_SUBS, { core: head, auth: head }));
    const result = scope(fx);
    expect(result.notReviewed).toMatchObject([{ subWorkspace: 'src/be/shared/s.ts', state: 'unmapped_in_mapped_repo' }]);
    expect(result.empty).toBe(true);
    expect(result.incomplete).toBe(false);
  });

  it('a claimed sub path reached through a symlink is not diffed a second time, also while its row is pending', () => {
    const fx = innerFixture('clone', [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/auth/i.ts', 'alias/a.ts', 'alias2/i.ts'] }], [INNER_SUBS[0]!, { ...INNER_SUBS[1]!, branch: '-' }]);
    symlinkSync(fx.core, join(fx.root, 'alias'));
    symlinkSync(fx.auth, join(fx.root, 'alias2'));
    const result = scope(fx);
    expect(result.repos.map((repo) => repo.repoPath)).toEqual(['src/be/core']);
    expect(result.notReviewed).toMatchObject([{ subWorkspace: 'auth', state: 'pending' }]);
  });

  for (const phase of [undefined, 1]) {
    it(`an entry naming an ancestor directory reviews the rows under it from their base and never re-diffs their files (${phase === undefined ? 'full run' : '--phase'})`, () => {
      // The file entry under `core` must not narrow the row: the ancestor entry already puts all of `core` in scope.
      const fx = innerFixture('clone', [{ n: 1, paths: ['src/be', 'src/be/core/a.ts'] }]);
      put(join(fx.be, 'shared', 's.ts'), 'export const s = 2;\n');
      put(join(fx.core, 'a.ts'), 'export const a = 3; // uncommitted\n');
      const result = scope(fx, phase);
      expect(result.repos.map((repo) => [repo.repoPath, repo.source, repo.files])).toEqual([
        ['src/be/core', 'git-map', ['a.ts', 'n.ts', 'u.ts']],
        ['src/be/auth', 'git-map', ['i.ts']],
        ['src/be', 'fallback', ['shared/s.ts']],
      ]);
      expect(result.notReviewed).toMatchObject([{ subWorkspace: 'src/be', state: 'unmapped_in_mapped_repo' }]);
      expectDisjointSlices(result);
    });
  }

  it('--phase on a path no row owns still reports the mapped repository, although no row is diffed in this run', () => {
    const fx = innerFixture('clone', [{ n: 1, paths: ['src/be/core/a.ts'] }, { n: 2, paths: ['src/be/shared/s.ts'] }]);
    put(join(fx.be, 'shared', 's.ts'), 'export const s = 2;\n');
    const result = scope(fx, 2);
    expect(result.repos.map((repo) => [repo.repoPath, repo.source, repo.files])).toEqual([['src/be', 'fallback', ['shared/s.ts']]]);
    expect(result.notReviewed).toMatchObject([{ subWorkspace: 'src/be/shared/s.ts', state: 'unmapped_in_mapped_repo' }]);
    expect(result.incomplete).toBe(false);
  });

  it('an inner row with a branch and a base missing from its repository blocks the review', () => {
    const fx = innerFixture('clone', ALL);
    put(join(fx.feature, 'git-map.md'), mapOf(INNER_SUBS, { core: '0123456789abcdef0123456789abcdef01234567', auth: fx.base }));
    const result = scope(fx);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'core', state: 'invalid-base-commit', reason: 'does not name a commit in this repository', blocking: true }]);
    expect(result.incomplete).toBe(true);
    expect(result.repos.map((repo) => repo.repoPath)).toEqual(['src/be/auth']);
  });
});

const GROUP_PATHS: Record<string, string> = {
  be: 'src/be', core: 'src/be/core', auth: 'src/be/auth', shared: 'src/be/Shared', 'shared-data': 'src/be/Shared.Data',
};
const GROUP_SUBS = Object.entries(GROUP_PATHS).map(([name, path]) => ({ name, path }));
const WT1 = '_worktrees/be/feature-sample-001';
const WT2 = '_worktrees/be/feature-sample-002';
/** Map rows for the named sub-workspaces of the grouped repository, all recorded at `worktree`. */
const groupRows = (names: string[], worktree: string = WT1): MapRow[] => names.map((name) => ({ name, path: GROUP_PATHS[name]!, branch: 'feature/sample-001', worktree }));
const writeGroupMap = (fx: InnerFx, rows: MapRow[], feature = fx.feature): void =>
  put(join(feature, 'git-map.md'), mapOf(rows, Object.fromEntries(rows.map((row) => [row.name, fx.base]))));
const GROUP_WORK = {
  'core/a.ts': 'export const a = 2;\n', 'core/n.ts': 'export const n = 1;\n', 'auth/i.ts': 'export const i = 2;\n',
  'Shared/s.ts': 'export const s = 2;\n', 'Shared.Data/d.ts': 'export const d = 2;\n', 'App.sln': 'sln 2\n',
};
const GROUP_ALL = [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/auth/i.ts', 'src/be/Shared/s.ts', 'src/be/Shared.Data/d.ts', 'src/be/App.sln'] }];

describe('review scope: sub-workspaces inside a repository group worktree', () => {
  for (const kind of ['submodule', 'clone'] as const) {
    const grouped = (rows: MapRow[], phases: PhaseSpec[] = GROUP_ALL, subs = GROUP_SUBS): InnerFx =>
      innerFixture(kind, phases, rows, subs, { grouped: true });

    it(`${kind}: without an own row each inner row is diffed at <worktree>/<prefix> from the base, never from the main checkout's branch`, () => {
      const fx = grouped(groupRows(['core', 'auth']), [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/auth/i.ts'] }]);
      const wt = addTaskWorktree(fx, 'feature-sample-001', GROUP_WORK, { 'core/u.ts': 'export const u = 1;\n' });
      const result = scope(fx);
      expect(result.repos.map((repo) => [repo.repoPath, repo.workingRoot, repo.baseCommit, repo.files])).toEqual([
        ['src/be/core', join(wt, 'core'), fx.base, ['a.ts', 'n.ts', 'u.ts']],
        ['src/be/auth', join(wt, 'auth'), fx.base, ['i.ts']],
      ]);
      expect(result.slices.map((slice) => slice.id)).toEqual(['src/be/core#core', 'src/be/auth#auth']);
      expect(result.slices[0]!.routingPaths).toEqual(['src/be/core/a.ts', 'src/be/core/n.ts', 'src/be/core/u.ts']);
      const diff = result.slices.map((slice) => sliceDiff(result, slice)).join('');
      expect(diff).toContain('+export const u = 1;');
      expect(diff).toContain('+export const i = 2;');
      expect(diff).not.toContain('other-task');
      expect(result.notReviewed).toEqual([]);
      expect(result.incomplete).toBe(false);
      expectDisjointSlices(result);
      // Each inner row is snapshot where it was diffed: replaying its key reads the worktree, not the main checkout.
      expect(Object.keys(result.porcelain)).toEqual(expect.arrayContaining([`${WT1}/core`, `${WT1}/auth`]));
      expect(replayPorcelain(result)).toEqual(result.porcelain);
    });

    it(`${kind}: Shared.Data routes to shared-data and Shared to shared, whether or not an own row exists`, () => {
      const absent = grouped(groupRows(['shared', 'shared-data']), [{ n: 1, paths: ['src/be/Shared/s.ts', 'src/be/Shared.Data/d.ts'] }]);
      addTaskWorktree(absent, 'feature-sample-001', GROUP_WORK);
      const result = scope(absent);
      expect(result.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['src/be/Shared', ['s.ts']], ['src/be/Shared.Data', ['d.ts']]]);
      expect(result.slices.map((slice) => [slice.id, slice.routingPaths])).toEqual([
        ['src/be/Shared#shared', ['src/be/Shared/s.ts']], ['src/be/Shared.Data#shared-data', ['src/be/Shared.Data/d.ts']],
      ]);

      const present = grouped(groupRows(['be', 'shared', 'shared-data']));
      addTaskWorktree(present, 'feature-sample-001', GROUP_WORK);
      const covered = scope(present);
      expect(covered.slices.find((slice) => slice.subWorkspace === 'shared-data')!.routingPaths).toEqual(['src/be/Shared.Data/d.ts']);
      expect(covered.slices.find((slice) => slice.subWorkspace === 'shared')!.routingPaths).toEqual(['src/be/Shared/s.ts']);
    });

    it(`${kind}: an own row covers rows sharing its worktree: one diff at the worktree root, no file in two slices, App.sln to the repo-level row`, () => {
      const fx = grouped(groupRows(['be', 'core', 'auth', 'shared', 'shared-data']));
      const wt = addTaskWorktree(fx, 'feature-sample-001', GROUP_WORK, { 'core/u.ts': 'export const u = 1;\n' });
      const result = scope(fx);
      expect(result.repos.map((repo) => [repo.repoPath, repo.workingRoot])).toEqual([['src/be', wt]]);
      expect(result.notReviewed).toEqual([]);
      expect(result.incomplete).toBe(false);
      expect(result.slices.map((slice) => slice.id)).toEqual(['src/be#auth', 'src/be#be', 'src/be#core', 'src/be#shared', 'src/be#shared-data']);
      expect(result.slices.find((slice) => slice.subWorkspace === 'be')!.files).toEqual(['App.sln']);
      expect(result.slices.find((slice) => slice.subWorkspace === 'core')!.files).toEqual(['core/a.ts', 'core/n.ts', 'core/u.ts']);
      expect(repoDiff(result, 'src/be')).not.toContain('other-task');
      expectDisjointSlices(result);
    });

    it(`${kind}: a member recorded at a different registered worktree, or at none, blocks as a group mismatch`, () => {
      const fx = grouped([...groupRows(['be']), ...groupRows(['core', 'auth'], WT2)]);
      addTaskWorktree(fx, 'feature-sample-001', GROUP_WORK);
      addTaskWorktree(fx, 'feature-sample-002', { 'core/t2.ts': 'export const t = 1;\n' });
      const mismatch = scope(fx);
      expect(mismatch.repos.map((repo) => repo.repoPath)).toEqual(['src/be']);
      expect(mismatch.notReviewed).toEqual([
        { subWorkspace: 'core', state: 'identity_failed', reason: 'group worktree mismatch', blocking: true },
        { subWorkspace: 'auth', state: 'identity_failed', reason: 'group worktree mismatch', blocking: true },
      ]);
      expect(mismatch.incomplete).toBe(true);

      writeGroupMap(fx, [{ name: 'be', path: 'src/be', branch: 'feature/sample-001' }, ...groupRows(['core'])]);
      const mainOwn = scope(fx);
      expect(mainOwn.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'group worktree mismatch', blocking: true }]);

      writeGroupMap(fx, [...groupRows(['be']), ...groupRows(['core'], '-')]);
      const memberOnMain = scope(fx);
      expect(memberOnMain.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'group worktree mismatch', blocking: true }]);
    });

    it(`${kind}: two tasks in one repository each review only their own worktree`, () => {
      const fx = grouped(groupRows(['core', 'auth']), [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/auth/i.ts'] }]);
      addTaskWorktree(fx, 'feature-sample-001', { 'core/a.ts': GROUP_WORK['core/a.ts'], 'auth/i.ts': GROUP_WORK['auth/i.ts'] });
      addTaskWorktree(fx, 'feature-sample-002', { 'core/t2.ts': 'export const t = 1;\n', 'Shared/s.ts': GROUP_WORK['Shared/s.ts'] });
      const second = join(fx.root, 'specs', 'task-2');
      writePlan(second, [{ n: 1, paths: ['src/be/core/t2.ts', 'src/be/Shared/s.ts'] }]);
      writeGroupMap(fx, groupRows(['core', 'shared'], WT2), second);

      const first = scope(fx);
      expect(first.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['src/be/core', ['a.ts']], ['src/be/auth', ['i.ts']]]);
      const other = compute({ projectRoot: fx.root, featureDir: second });
      expect(other.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['src/be/core', ['t2.ts']], ['src/be/Shared', ['s.ts']]]);
      for (const result of [first, other]) {
        expect(result.incomplete).toBe(false);
        expect(result.slices.map((slice) => sliceDiff(result, slice)).join('')).not.toContain('other-task');
      }
      expect(repoDiff(first, 'src/be/core')).not.toContain('t2.ts');
      expect(repoDiff(other, 'src/be/core')).not.toContain('a.ts');
    });

    it(`${kind}: --phase narrows the worktree diff to that phase's files`, () => {
      const fx = grouped(groupRows(['core', 'auth']), [{ n: 1, paths: ['src/be/core/a.ts'] }, { n: 2, paths: ['src/be/auth/i.ts'] }]);
      addTaskWorktree(fx, 'feature-sample-001', GROUP_WORK, { 'core/u.ts': 'export const u = 1;\n' });
      expect(scope(fx, 1).repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['src/be/core', ['a.ts']]]);
    });

    it(`${kind}: no repo-level sub-workspace configured blocks the row as an incomplete scope`, () => {
      const fx = grouped(groupRows(['core']), [{ n: 1, paths: ['src/be/core/a.ts'] }], GROUP_SUBS.filter((sub) => sub.name !== 'be'));
      addTaskWorktree(fx, 'feature-sample-001', GROUP_WORK);
      const result = scope(fx);
      expect(result.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'nested worktree without a repo-level sub-workspace', blocking: true }]);
      expect(result.incomplete).toBe(true);
      expect(result.repos).toEqual([]);
    });

    it(`${kind}: a recorded directory that is neither a registered worktree nor shares the object store blocks with the worktree reason`, () => {
      const fx = grouped(groupRows(['core'], '_worktrees/be/feature-sample-009'), [{ n: 1, paths: ['src/be/core/a.ts'] }]);
      mkdirSync(join(fx.root, '_worktrees', 'be', 'feature-sample-009'), { recursive: true });
      const bare = scope(fx);
      expect(bare.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'worktree path is not a worktree of this repository', blocking: true }]);

      rmSync(join(fx.root, '_worktrees', 'be', 'feature-sample-009'), { recursive: true });
      git(fx.root, 'clone', '-q', fx.be, join(fx.root, '_worktrees', 'be', 'feature-sample-009'));
      const clone = scope(fx);
      expect(clone.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'worktree path is not a worktree of this repository', blocking: true }]);
      expect(clone.incomplete).toBe(true);
    });

    it(`${kind}: a worktree without the sub-workspace directory blocks instead of diffing the main checkout`, () => {
      const fx = grouped(groupRows(['core']), [{ n: 1, paths: ['src/be/core/a.ts'] }]);
      const wt = addTaskWorktree(fx, 'feature-sample-001', { 'App.sln': 'sln 2\n' });
      rmSync(join(wt, 'core'), { recursive: true });
      const result = scope(fx);
      expect(result.notReviewed).toEqual([{ subWorkspace: 'core', state: 'identity_failed', reason: 'worktree has no core directory', blocking: true }]);
      expect(result.repos).toEqual([]);
    });

    it(`${kind}: a recorded worktree that is gone falls back to the main checkout`, () => {
      const fx = grouped(groupRows(['core'], '_worktrees/be/feature-sample-gone'), [{ n: 1, paths: ['src/be/core/other-task.ts'] }]);
      const result = scope(fx);
      expect(result.repos).toMatchObject([{ subWorkspace: 'core', workingRoot: fx.core, files: ['other-task.ts'] }]);
      expect(result.incomplete).toBe(false);
    });
  }
});

/** A root repository with a plain directory sub-workspace `apps/web`, its row realized from the root's first commit. */
function plainFixture(paths: string[], subWorkspaces = [{ name: 'web', path: 'apps/web' }]): Fx {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-plain-')));
  roots.push(root);
  const base = initRepo(root, { 'apps/web/index.ts': 'old\n', 'apps/other.ts': 'old\n', '.specify/.specify.json': JSON.stringify({ version: '1.0', name: 'plain', subWorkspaces }) });
  const feature = join(root, 'specs', 'task-1');
  writePlan(feature, [{ n: 1, paths }]);
  put(join(feature, 'git-map.md'), mapOf(subWorkspaces, Object.fromEntries(subWorkspaces.map((sub) => [sub.name, base]))));
  put(join(root, 'apps', 'web', 'index.ts'), 'new\n');
  git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'feature');
  return { root, feature, api: join(root, 'apps', 'web'), base };
}

/**
 * A root repository whose plain directory sub-workspace `apps` holds the own repository `apps/api`, mounted as a
 * submodule or as a nested clone, with or without its own row. Feature work is committed in both repositories; a
 * submodule's new gitlink is committed in the root.
 */
function plainHostFixture(kind: InnerKind, withApiRow: boolean): Fx {
  const subWorkspaces = [{ name: 'apps', path: 'apps' }, ...(withApiRow ? [{ name: 'api', path: 'apps/api' }] : [])];
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-host-')));
  const upstream = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-upstream-')));
  roots.push(root, upstream);
  const apiBase = initRepo(upstream);
  const base = initRepo(root, { 'apps/other.ts': 'old\n', '.specify/.specify.json': JSON.stringify({ version: '1.0', name: 'host', subWorkspaces }) });
  const api = join(root, 'apps', 'api');
  if (kind === 'submodule') {
    git(root, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', upstream, 'apps/api');
    git(root, 'commit', '-q', '-m', 'mount');
  } else {
    git(root, 'clone', '-q', upstream, api);
  }
  git(api, 'checkout', '-q', '-b', 'feat/x');
  put(join(api, 'src', 'a.ts'), 'export const a = 2;\n');
  git(api, 'commit', '-qam', 'feature');
  put(join(root, 'apps', 'other.ts'), 'new\n');
  git(root, 'add', 'apps/other.ts', ...(kind === 'submodule' ? ['apps/api'] : []));
  git(root, 'commit', '-q', '-m', 'feature');
  const feature = join(root, 'specs', 'task-1');
  writePlan(feature, [{ n: 1, paths: ['apps/other.ts', 'apps/api/src/a.ts'] }]);
  put(join(feature, 'git-map.md'), mapOf(subWorkspaces, withApiRow ? { apps: base, api: apiBase } : { apps: base }));
  return { root, feature, api, base };
}

describe('review scope: own repositories inside another row', () => {
  for (const kind of ['submodule', 'clone'] as const) {
    it(`${kind}: an own repository inside another own repository is diffed by its own row only`, () => {
      const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-own-')));
      const upstream = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-upstream-')));
      roots.push(root, upstream);
      const libBase = initRepo(upstream);
      const subWorkspaces = [{ name: 'be', path: 'src/be' }, { name: 'lib', path: 'src/be/lib' }];
      put(join(root, '.specify', '.specify.json'), JSON.stringify({ version: '1.0', name: 'own', subWorkspaces }));
      const be = join(root, 'src', 'be');
      initRepo(be);
      const lib = join(be, 'lib');
      if (kind === 'submodule') {
        git(be, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', upstream, 'lib');
        git(be, 'commit', '-q', '-m', 'mount');
      } else {
        git(be, 'clone', '-q', upstream, 'lib');
        put(join(be, '.gitignore'), 'lib/\n');
        git(be, 'add', '.gitignore'); git(be, 'commit', '-q', '-m', 'ignore');
      }
      const beBase = git(be, 'rev-parse', 'HEAD');
      git(lib, 'checkout', '-q', '-b', 'feat/x');
      put(join(lib, 'src', 'a.ts'), 'export const lib = 2;\n');
      git(lib, 'commit', '-qam', 'feature');
      put(join(be, 'src', 'a.ts'), 'export const be = 2;\n');
      git(be, 'add', 'src/a.ts', ...(kind === 'submodule' ? ['lib'] : []));
      git(be, 'commit', '-q', '-m', 'feature');
      const feature = join(root, 'specs', 'task-1');
      writePlan(feature, [{ n: 1, paths: ['src/be/src/a.ts', 'src/be/lib/src/a.ts'] }]);
      put(join(feature, 'git-map.md'), mapOf(subWorkspaces, { be: beBase, lib: libBase }));
      const result = compute({ projectRoot: root, featureDir: feature });
      expect(result.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['src/be', ['src/a.ts']], ['src/be/lib', ['src/a.ts']]]);
      expect(result.slices.map((slice) => slice.id)).toEqual(['src/be#be', 'src/be/lib#lib']);
    });

    it(`${kind}: an inner row never diffs an own nested clone inside its directory`, () => {
      const subs = [...INNER_SUBS, { name: 'lib', path: 'src/be/core/lib' }];
      const fx = innerFixture(kind, [{ n: 1, paths: ['src/be/core/a.ts', 'src/be/core/lib/src/a.ts'] }], INNER_SUBS, subs);
      const libBase = initRepo(join(fx.core, 'lib'));
      put(join(fx.core, 'lib', 'src', 'a.ts'), 'export const lib = 2;\n');
      put(join(fx.feature, 'git-map.md'), mapOf([...INNER_SUBS, { name: 'lib', path: 'src/be/core/lib' }], { core: fx.base, auth: fx.base, lib: libBase }));
      const result = scope(fx);
      expect(result.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['src/be/core/lib', ['src/a.ts']], ['src/be/core', ['a.ts', 'n.ts', 'u.ts']], ['src/be/auth', ['i.ts']]]);
      expectDisjointSlices(result);
    });
  }
});

describe('review scope: plain directory rows and lost repositories', () => {
  it('a realized plain directory row is diffed from its recorded base, and its porcelain key matches the host\'s', () => {
    const fx = plainFixture(['apps/web/index.ts']);
    const result = scope(fx);
    expect(result.repos).toMatchObject([{ subWorkspace: 'web', repoPath: 'apps/web', workingRoot: fx.api, baseCommit: fx.base, source: 'git-map', files: ['index.ts'] }]);
    expect(result.slices).toMatchObject([{ id: 'apps/web#web', routingPaths: ['apps/web/index.ts'] }]);
    expect(Object.keys(result.porcelain).sort()).toEqual(['.', 'apps/web']);
    expect(result.porcelain['apps/web']).toEqual(result.porcelain['.']);
  });

  it('a plain row with a branch and a base that is not in the repository blocks the review', () => {
    const fx = plainFixture(['apps/web/index.ts']);
    put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'web', path: 'apps/web' }], { web: '0123456789abcdef0123456789abcdef01234567' }));
    const result = scope(fx);
    expect(result.notReviewed).toEqual([{ subWorkspace: 'web', state: 'invalid-base-commit', reason: 'does not name a commit in this repository; apps/web is not a separate git repository', blocking: true }]);
    expect(result.incomplete).toBe(true);
    expect(result.repos).toEqual([]);
  });

  it('a plain row with an existing recorded worktree blocks; a missing one is diffed at the sub path', () => {
    const fx = plainFixture(['apps/web/index.ts']);
    mkdirSync(join(fx.root, '_worktrees', 'web', 'feat-x'), { recursive: true });
    put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'web', path: 'apps/web', worktree: '_worktrees/web/feat-x' }], { web: fx.base }));
    const blocked = scope(fx);
    expect(blocked.notReviewed).toEqual([{ subWorkspace: 'web', state: 'identity_failed', reason: 'nested worktree layout undefined', blocking: true }]);
    expect(blocked.incomplete).toBe(true);

    put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'web', path: 'apps/web', worktree: '_worktrees/web/gone' }], { web: fx.base }));
    expect(scope(fx).repos).toMatchObject([{ subWorkspace: 'web', workingRoot: fx.api, source: 'git-map', files: ['index.ts'] }]);
  });

  it('an ancestor directory entry next to a realized plain row leaves that row\'s files to the row', () => {
    const fx = plainFixture(['apps/web/index.ts', 'apps']);
    put(join(fx.api, 'extra.ts'), 'extra\n');
    put(join(fx.root, 'apps', 'other.ts'), 'new\n');
    const result = scope(fx);
    expect(result.repos.map((repo) => [repo.repoPath, repo.source, repo.files])).toEqual([['apps/web', 'git-map', ['index.ts', 'extra.ts']], ['.', 'fallback', ['apps/other.ts']]]);
    expect(result.notReviewed).toEqual([]);
    expectDisjointSlices(result);
  });

  it('nested directory rows split their files: the outer row never re-diffs the inner row\'s', () => {
    const fx = plainFixture(['apps/web/index.ts', 'apps/other.ts'], [{ name: 'apps', path: 'apps' }, { name: 'web', path: 'apps/web' }]);
    put(join(fx.root, 'apps', 'other.ts'), 'new\n');
    const result = scope(fx);
    expect(result.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['apps', ['other.ts']], ['apps/web', ['index.ts']]]);
    expectDisjointSlices(result);
  });

  it('an own repository that lost its .git inside a git workspace blocks instead of being skipped', () => {
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-lost-')));
    roots.push(root);
    put(join(root, '.specify', '.specify.json'), JSON.stringify({ version: '1.0', name: 'lost', subWorkspaces: [{ name: 'api', path: 'apps/api' }] }));
    const feature = join(root, 'specs', 'task-1');
    writePlan(feature, [{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    git(root, 'init', '-q', '-b', 'main'); git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'host');
    const base = initRepo(join(root, 'apps', 'api'));
    put(join(feature, 'git-map.md'), mapOf([{ name: 'api', path: 'apps/api' }], { api: base }));
    put(join(root, 'apps', 'api', 'src', 'a.ts'), 'changed\n');
    rmSync(join(root, 'apps', 'api', '.git'), { recursive: true, force: true });
    const result = compute({ projectRoot: root, featureDir: feature });
    expect(result.notReviewed).toEqual([{ subWorkspace: 'api', state: 'invalid-base-commit', reason: 'does not name a commit in this repository; apps/api is not a separate git repository', blocking: true }]);
    expect(result.incomplete).toBe(true);
    expect(result.repos).toEqual([]);
  });

  for (const kind of ['submodule', 'clone'] as const) {
    it(`${kind}: an own repository inside a realized plain row is diffed by its own row only`, () => {
      const fx = plainHostFixture(kind, true);
      const result = scope(fx);
      expect({ repos: result.repos.map((repo) => [repo.repoPath, repo.source, repo.files]), notReviewed: result.notReviewed })
        .toEqual({ repos: [['apps/api', 'git-map', ['src/a.ts']], ['apps', 'git-map', ['other.ts']]], notReviewed: [] });
      expectDisjointSlices(result);
    });
  }

  it('a submodule no row maps is diffed as its gitlink inside the enclosing row, whatever `diff.submodule` says', () => {
    const fx = plainHostFixture('submodule', false);
    git(fx.root, 'config', 'diff.submodule', 'diff');
    const result = scope(fx);
    expect(result.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['apps', ['api', 'other.ts']]]);
    expect(repoDiff(result, 'apps')).toContain('+Subproject commit ');
  });

  it('a directory replaced by a submodule keeps both the gitlink and the removed files', () => {
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-swap-')));
    const upstream = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-scope-upstream-')));
    roots.push(root, upstream);
    initRepo(upstream);
    const subWorkspaces = [{ name: 'apps', path: 'apps' }];
    const base = initRepo(root, { 'apps/api/x.ts': 'vendored\n', '.specify/.specify.json': JSON.stringify({ version: '1.0', name: 'swap', subWorkspaces }) });
    git(root, 'rm', '-rq', 'apps/api');
    git(root, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', upstream, 'apps/api');
    git(root, 'commit', '-q', '-m', 'swap');
    const feature = join(root, 'specs', 'task-1');
    writePlan(feature, [{ n: 1, paths: ['apps/api'] }]);
    put(join(feature, 'git-map.md'), mapOf(subWorkspaces, { apps: base }));
    const result = compute({ projectRoot: root, featureDir: feature });
    expect(result.repos.map((repo) => [repo.repoPath, repo.files])).toEqual([['apps', ['api', 'api/x.ts']]]);
    const diff = repoDiff(result, 'apps');
    expect(diff).toContain('+Subproject commit ');
    expect(diff.match(/-vendored/g)).toHaveLength(1);
  });

  it('an own repository keeps repo-root diff coordinates for tracked and untracked files', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', 'apps/api/src/new.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    put(join(fx.api, 'src', 'new.ts'), 'created\n');
    const diff = repoDiff(scope(fx), 'apps/api');
    expect(diff).toContain('diff --git a/src/a.ts b/src/a.ts');
    expect(diff).toContain('diff --git a/src/new.ts b/src/new.ts');
    expect(diff).toContain('+++ b/src/new.ts');
  });
});

describe('review-scope bundle', () => {
  async function run(fx: Fx, extra: string[] = [], bundle = BUNDLE) {
    const proc = Bun.spawn([process.execPath, '--no-install', bundle, '--project-root', fx.root, '--feature-dir', fx.feature, ...extra], { cwd: fx.root, stdout: 'pipe', stderr: 'pipe' });
    const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
    return { exitCode: await proc.exited, stderr, payload: JSON.parse(stdout) };
  }

  it('runs from a copy of the skill dir outside any project, with no consumer scripts/ts tree', async () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-skill-')));
    roots.push(dir);
    // Only what ships: scripts/ without node_modules. tests/ and anything else stays behind.
    cpSync(resolve(BUNDLE, '..'), join(dir, 'tdk-review', 'scripts'), { recursive: true, filter: (src) => !src.includes('node_modules') });
    const result = await run(fx, [], join(dir, 'tdk-review', 'scripts', 'review-scope.js'));
    expect(result.exitCode).toBe(0);
    expect(result.payload).toMatchObject({ ok: true, empty: false, repos: [{ subWorkspace: 'api', source: 'git-map' }] });
  });

  it('diffs an inner row at its group worktree', async () => {
    const fx = innerFixture('clone', [{ n: 1, paths: ['src/be/core/a.ts'] }], groupRows(['core']), GROUP_SUBS, { grouped: true });
    const wt = addTaskWorktree(fx, 'feature-sample-001', GROUP_WORK);
    const result = await run(fx);
    expect(result.exitCode).toBe(0);
    expect(result.payload).toMatchObject({ ok: true, incomplete: false, repos: [{ subWorkspace: 'core', workingRoot: join(wt, 'core'), files: ['a.ts', 'n.ts'] }] });
  });

  it('exits 1 with invalid_arguments for a missing option or an unknown flag', async () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    const unknown = await run(fx, ['--bogus']);
    expect(unknown.exitCode).toBe(1);
    expect(unknown.payload).toEqual({ ok: false, error: 'invalid_arguments' });
    const proc = Bun.spawn([process.execPath, '--no-install', BUNDLE, '--project-root', fx.root], { stdout: 'pipe', stderr: 'pipe' });
    expect(JSON.parse(await new Response(proc.stdout).text())).toEqual({ ok: false, error: 'invalid_arguments' });
    expect(await proc.exited).toBe(1);
  });

  it('prints the scope JSON on success', async () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const result = await run(fx);
    expect(result.exitCode).toBe(0);
    expect(result.payload).toMatchObject({ ok: true, empty: false, repos: [{ subWorkspace: 'api', source: 'git-map' }] });
    const [change] = result.payload.slices[0].changes;
    expect(readFileSync(join(fx.root, change.diffFile), 'utf-8')).toContain('+changed');
    expect(JSON.stringify(result.payload)).not.toContain('+changed');
  });

  it('exits 1 with the error envelope for an in_progress phase, and rejects a non-numeric --phase', async () => {
    const fx = fixture([{ n: 1, status: 'in_progress', paths: ['apps/api/src/a.ts'] }]);
    const blocked = await run(fx);
    expect(blocked.exitCode).toBe(1);
    expect(blocked.payload).toMatchObject({ ok: false, error: 'phase_in_progress', phases: [1] });
    const bad = await run(fx, ['--phase', 'one']);
    expect(bad.exitCode).toBe(1);
    expect(bad.payload).toMatchObject({ ok: false, error: 'invalid_phase' });
  });

  it('end to end from a copied skill dir: scope reports an untracked defect, and the report is the only porcelain change (AC1)', async () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', 'apps/api/src/b.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'export const a = 2;\n');
    put(join(fx.api, 'src', 'b.ts'), 'export function run(x) { return eval(x); }\n');
    // The artifact host must be a repository too, otherwise scope has no host key and the porcelain check would be vacuous.
    git(fx.root, 'init', '-q', '-b', 'main');
    const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-skill-')));
    roots.push(dir);
    cpSync(resolve(BUNDLE, '..'), join(dir, 'scripts'), { recursive: true, filter: (src) => !src.includes('node_modules') });

    const scoped = await run(fx, [], join(dir, 'scripts', 'review-scope.js'));
    expect(scoped.exitCode).toBe(0);
    expect(scoped.payload).toMatchObject({ ok: true, empty: false });
    const repo = scoped.payload.repos[0];
    const diff = repoDiff(track(scoped.payload, fx.root), repo.repoPath);
    expect(repo.files.sort()).toEqual(['src/a.ts', 'src/b.ts']);
    // The planted defect sits in an untracked file: its content must reach the reviewers.
    expect(diff).toContain('+export function run(x) { return eval(x); }');
    expect(Object.keys(scoped.payload.porcelain).sort()).toEqual(['.', 'apps/api']);

    // The skill's integrity check: replay `git -C <repo> <porcelainArgs>` for every key.
    const snapshot = (): Record<string, string[]> => {
      const result: Record<string, string[]> = {};
      for (const key of Object.keys(scoped.payload.porcelain)) {
        result[key] = execFileSync('git', ['-C', join(fx.root, key), ...scoped.payload.porcelainArgs], { encoding: 'utf-8' }).split('\0').filter(Boolean);
      }
      return result;
    };
    const before = snapshot();
    expect(before).toEqual(scoped.payload.porcelain);

    const proc = Bun.spawn([process.execPath, '--no-install', join(dir, 'scripts', 'review-write-report.js'), '--project-root', fx.root, '--feature-dir', fx.feature, '--slug', 'e2e-standard'], {
      cwd: fx.root, stdin: new Blob(['---\nverdict: changes_requested\n---\n# Report\n']), stdout: 'pipe', stderr: 'pipe',
    });
    expect(await proc.exited).toBe(0);

    const after = snapshot();
    expect(after['apps/api']).toEqual(before['apps/api']);
    const added = after['.']!.filter((line) => !before['.']!.includes(line));
    expect(added).toHaveLength(1);
    expect(added[0]).toMatch(/^\?\? specs\/task-1\/reviews\/\d{8}-\d{6}-e2e-standard\.md$/);
    expect(before['.']!.filter((line) => !after['.']!.includes(line))).toEqual([]);
  });
});

/** The lines of a material file between its fences, grouped by section header. */
function parseMaterial(result: Pick<ReviewScope, 'slices'>, slice: Pick<ReviewSlice, 'materialFile'>): { text: string; assignment: string; workingRoot: string; files: Record<string, unknown>[]; others: Record<string, unknown>[] } {
  const text = readFileSync(join(rootOf.get(result)!, slice.materialFile!), 'utf-8');
  const lines = text.split('\n');
  expect(lines.at(-1)).toBe('');
  const body = lines.slice(0, -1);
  expect(body[0]).toBe('=== REVIEWED MATERIAL ===');
  expect(body.at(-1)).toBe('=== REVIEWED MATERIAL ===');
  const filesAt = body.indexOf('FILES');
  const othersAt = body.indexOf('OTHER_CHANGES');
  expect(body[3]).toBe('FILES');
  return {
    text,
    assignment: body[1]!,
    workingRoot: body[2]!.replace(/^WORKING_ROOT /, ''),
    files: body.slice(filesAt + 1, othersAt).map((line) => JSON.parse(line)),
    others: body.slice(othersAt + 1, -1).map((line) => JSON.parse(line)),
  };
}

describe('review scope: material files', () => {
  const BACKEND_AND_WEB = [{ name: 'backend', path: 'apps/backend' }, { name: 'web', path: 'apps/web' }];
  const twoSlices = (): { fx: Fx; result: ReviewScope } => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    put(join(fx.root, 'apps', 'backend', 'src', 'api.ts'), 'export const api = 1;\n');
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    return { fx, result: scope(fx) };
  };

  it('writes one material file per slice with content; a stat-only slice has materialFile null', () => {
    const { result } = twoSlices();
    expect(result.slices.map((slice) => slice.materialFile)).toEqual([`${result.diffDir}/01/files.txt`, `${result.diffDir}/02/files.txt`]);
    const fx = fixture([{ n: 1, paths: ['apps/api/nested'] }]);
    initRepo(join(fx.api, 'nested', 'lib'), { 'x.ts': 'x\n' });
    expect(scope(fx).slices[0]!.materialFile).toBeNull();
  });

  it('material has the fences, header, working root, JSON lines and absolute diff files', () => {
    const { fx, result } = twoSlices();
    const backend = parseMaterial(result, result.slices[0]!);
    expect(backend.assignment).toBe('ASSIGNMENT slice=.#backend repo=. sub_workspace=backend');
    expect(backend.workingRoot).toBe(fx.root);
    const change = result.slices[0]!.changes[0]!;
    expect(backend.files).toEqual([{ path: 'apps/backend/src/api.ts', added: 1, deleted: 0, diffFile: join(fx.root, change.diffFile!) }]);
    expect(readFileSync(backend.files[0]!.diffFile as string, 'utf-8')).toContain('+export const api = 1;');
    expect(backend.others).toEqual([{ slice: '.#web', workingRoot: fx.root, path: 'apps/web/src/ui.ts' }]);
  });

  it('a stat-only file stays in FILES with diffFile null and never appears in another slice\'s OTHER_CHANGES', () => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    put(join(fx.root, 'apps', 'backend', 'src', 'api.ts'), 'export const api = 1;\n');
    put(join(fx.root, 'apps', 'backend', 'src', 'blob.bin'), Buffer.from([0, 1, 2, 3]));
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    const result = scope(fx);
    const backend = parseMaterial(result, result.slices[0]!);
    expect(backend.files.map((file) => [file.path, file.diffFile === null])).toEqual([['apps/backend/src/api.ts', false], ['apps/backend/src/blob.bin', true]]);
    expect(backend.files[1]).toMatchObject({ added: null, deleted: null });
    expect(parseMaterial(result, result.slices[1]!).others.map((other) => other.path)).toEqual(['apps/backend/src/api.ts']);
  });

  it('OTHER_CHANGES excludes the slice\'s own files and spans slices of another repo and of the same repo', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', 'tools/x.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const tools = join(fx.root, 'tools');
    initRepo(tools, { 'x.ts': 'x\n', 'y.ts': 'y\n' });
    put(join(tools, 'x.ts'), 'x2\n');
    const result = scope(fx);
    const api = result.slices.find((slice) => slice.id === 'apps/api#api')!;
    const other = result.slices.find((slice) => slice.id === 'tools#-')!;
    const apiMaterial = parseMaterial(result, api);
    expect(apiMaterial.others).toEqual([{ slice: 'tools#-', workingRoot: tools, path: 'x.ts' }]);
    expect(apiMaterial.workingRoot).toBe(fx.api);
    const toolsMaterial = parseMaterial(result, other);
    expect(toolsMaterial.others).toEqual([{ slice: 'apps/api#api', workingRoot: fx.api, path: 'src/a.ts' }]);
    expect(toolsMaterial.assignment).toBe('ASSIGNMENT slice=tools#- repo=tools sub_workspace=null');
  });

  it('OTHER_CHANGES is empty when the run has one slice, and holds slices of the same repository in slice order', () => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts'] }]);
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    const single = scope(fx);
    const material = parseMaterial(single, single.slices[0]!);
    expect(material.others).toEqual([]);
    expect(material.text).toContain('OTHER_CHANGES\n=== REVIEWED MATERIAL ===\n');

    const { result } = twoSlices();
    expect(parseMaterial(result, result.slices[1]!).others.map((other) => other.slice)).toEqual(['.#backend']);
  });

  it('marks a deleted file with removed:true right after path; modified, added and line-trimmed files carry no such field', () => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    rmSync(join(fx.root, 'apps', 'backend', 'src', 'seed.ts'));
    const result = scope(fx);
    const web = parseMaterial(result, result.slices[1]!);
    expect(web.others).toEqual([{ slice: '.#backend', workingRoot: fx.root, path: 'apps/backend/src/seed.ts', removed: true }]);
    expect(Object.keys(web.others[0]!)).toEqual(['slice', 'workingRoot', 'path', 'removed']);

    const trimmed = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    put(join(trimmed.root, 'apps', 'backend', 'src', 'seed.ts'), 'one\ntwo\nthree\n');
    git(trimmed.root, 'add', '-A');
    git(trimmed.root, 'commit', '-q', '-m', 'grow');
    // Emptied but present: every hunk has zero new lines, yet the file still exists.
    put(join(trimmed.root, 'apps', 'backend', 'src', 'seed.ts'), '');
    put(join(trimmed.root, 'apps', 'backend', 'src', 'added.ts'), 'new\n');
    put(join(trimmed.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    const result2 = scope(trimmed);
    const others = parseMaterial(result2, result2.slices[1]!).others;
    expect(others.map((other) => other.path).sort()).toEqual(['apps/backend/src/added.ts', 'apps/backend/src/seed.ts']);
    for (const other of others) expect(other).not.toHaveProperty('removed');
  });

  it('paths with quotes, newlines and unicode stay valid JSON on one line', () => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    const odd = ['say "hi".ts', 'new\nline.ts', 'café-中.ts', 'back\\slash.ts'];
    if (process.platform === 'win32') {
      // NTFS cannot hold a quote or a newline in a name, and git for Windows reads a backslash in a pathspec as a
      // directory separator, so that name cannot be addressed there. The other names exist only in the repository:
      // committed and absent from the working tree, they reach the scope as deleted files with their exact paths and diffs.
      odd.pop();
      for (const name of odd) {
        const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: fx.root, input: 'x\n', encoding: 'utf-8' }).trim();
        git(fx.root, '-c', 'core.protectNTFS=false', 'update-index', '--add', '--cacheinfo', `100644,${blob},apps/backend/src/${name}`);
      }
      git(fx.root, 'commit', '-q', '-m', 'odd names');
    } else for (const name of odd) put(join(fx.root, 'apps', 'backend', 'src', name), 'x\n');
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    const result = scope(fx);
    const web = parseMaterial(result, result.slices[1]!);
    expect(web.others.map((other) => other.path).sort()).toEqual(odd.map((name) => `apps/backend/src/${name}`).sort());
    const own = parseMaterial(result, result.slices[0]!);
    expect(own.files.map((file) => file.path).sort()).toEqual(odd.map((name) => `apps/backend/src/${name}`).sort());
  });

  it('materialFile is a POSIX path relative to the project root inside diffDir', () => {
    const { fx, result } = twoSlices();
    for (const slice of result.slices) {
      expect(slice.materialFile!.startsWith(`${result.diffDir}/`)).toBe(true);
      expect(slice.materialFile!).toMatch(/^[^/].*\/\d{2}\/files\.txt$/);
      expect(existsSync(join(fx.root, slice.materialFile!))).toBe(true);
    }
  });

  /** A tools repo next to the `apps/api` row, so the run has a git-map slice and a fallback slice. */
  const apiAndTools = (): Fx & { tools: string } => {
    const fx = fixture([{ n: 1, paths: ['apps/api/src/a.ts', 'tools/x.ts'] }]);
    const tools = join(fx.root, 'tools');
    initRepo(tools, { 'x.ts': 'x\n' });
    put(join(fx.api, 'src', 'a.ts'), 'changed\n');
    put(join(tools, 'x.ts'), 'x2\n');
    return { ...fx, tools };
  };

  it('a git-map row with a worktree has that worktree as its WORKING_ROOT, here and in the other slices\' OTHER_CHANGES', () => {
    const fx = apiAndTools();
    const worktree = join(fx.root, '_worktrees', 'api', 'wt');
    git(fx.api, 'worktree', 'add', '-q', '-b', 'feat/x', worktree, fx.base);
    put(join(worktree, 'src', 'a.ts'), 'changed in worktree\n');
    put(join(fx.feature, 'git-map.md'), mapOf([{ name: 'api', path: 'apps/api', worktree: '_worktrees/api/wt' }], { api: fx.base }));
    const result = scope(fx);
    const api = result.slices.find((slice) => slice.id === 'apps/api#api')!;
    const tools = result.slices.find((slice) => slice.id === 'tools#-')!;
    expect(result.repos.find((repo) => repo.subWorkspace === 'api')!.workingRoot).toBe(worktree);
    expect(parseMaterial(result, api).workingRoot).toBe(worktree);
    expect(parseMaterial(result, tools).workingRoot).toBe(join(fx.root, 'tools'));
    expect(parseMaterial(result, tools).others).toEqual([{ slice: 'apps/api#api', workingRoot: worktree, path: 'src/a.ts' }]);
  });

  it('every absolute path in a material file shares the project root as given, even when that root is a symlink', () => {
    const fx = apiAndTools();
    const holder = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-link-')));
    roots.push(holder);
    const link = join(holder, 'project');
    symlinkSync(fx.root, link);
    const result = compute({ projectRoot: link, featureDir: join(link, 'specs', 'task-1') });
    expect(result.slices.map((slice) => slice.id).sort()).toEqual(['apps/api#api', 'tools#-']);
    // The recorded repository roots keep their own spelling: only the material text is re-based.
    expect(result.repos.find((repo) => repo.source === 'fallback')!.workingRoot).toBe(join(fx.root, 'tools'));
    for (const slice of result.slices) {
      const material = parseMaterial(result, slice);
      const absolute = [material.workingRoot, ...material.files.map((file) => file.diffFile as string), ...material.others.map((other) => other.workingRoot as string)];
      expect(absolute).toHaveLength(3);
      for (const path of absolute) expect(path === link || path.startsWith(`${link}${sep}`)).toBe(true);
      for (const file of material.files) expect(existsSync(file.diffFile as string)).toBe(true);
    }
    const api = parseMaterial(result, result.slices.find((slice) => slice.id === 'apps/api#api')!);
    expect(api.workingRoot).toBe(join(link, 'apps', 'api'));
    expect(api.others[0]!.workingRoot).toBe(join(link, 'tools'));
  });

  it('FILES lines never carry removed, even for a deleted file; only OTHER_CHANGES marks it', () => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    rmSync(join(fx.root, 'apps', 'backend', 'src', 'seed.ts'));
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    const result = scope(fx);
    const backend = parseMaterial(result, result.slices[0]!);
    expect(backend.files.map((file) => file.path)).toEqual(['apps/backend/src/seed.ts']);
    for (const file of backend.files) expect(file).not.toHaveProperty('removed');
    expect(backend.text.slice(0, backend.text.indexOf('OTHER_CHANGES'))).not.toContain('removed');
    expect(parseMaterial(result, result.slices[1]!).others).toEqual([{ slice: '.#backend', workingRoot: fx.root, path: 'apps/backend/src/seed.ts', removed: true }]);
  });

  it('a file removed from the index but still on disk is not marked removed', () => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    git(fx.root, 'rm', '-q', '--cached', 'apps/backend/src/seed.ts');
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    const result = scope(fx);
    const others = parseMaterial(result, result.slices[1]!).others;
    expect(others.map((other) => other.path)).toEqual(['apps/backend/src/seed.ts']);
    expect(others[0]).not.toHaveProperty('removed');
    expect(parseMaterial(result, result.slices[1]!).text).not.toContain('"removed":true');
  });

  it('a file emptied and removed from the index but still on disk is not marked removed', () => {
    const fx = monorepo(BACKEND_AND_WEB, ['apps/backend', 'apps/web']);
    put(join(fx.root, 'apps', 'backend', 'src', 'seed.ts'), '');
    git(fx.root, 'rm', '-q', '--cached', 'apps/backend/src/seed.ts');
    put(join(fx.root, 'apps', 'web', 'src', 'ui.ts'), 'export const ui = 1;\n');
    const result = scope(fx);
    const others = parseMaterial(result, result.slices[1]!).others;
    expect(others.map((other) => other.path)).toEqual(['apps/backend/src/seed.ts']);
    expect(others[0]).not.toHaveProperty('removed');
  });

  it('a failure writing a material file is diff_write_failed with its I/O code and a project-relative diffRoot', () => {
    const { fx } = twoSlices();
    const real = { ...nodeFs };
    mock.module('node:fs', () => ({
      ...real,
      writeFileSync: (path: string, ...rest: unknown[]) => {
        if (String(path).endsWith('files.txt')) throw Object.assign(new Error('no space left'), { code: 'ENOSPC' });
        return (real.writeFileSync as (...args: unknown[]) => void)(path, ...rest);
      },
    }));
    let error: ReviewScopeError | undefined;
    try { scope(fx); } catch (caught) { if (caught instanceof ReviewScopeError) error = caught; else throw caught; } finally { mock.module('node:fs', () => real); }
    expect(error).toMatchObject({ code: 'diff_write_failed', details: { reason: 'ENOSPC' } });
    expect(error!.details!.diffRoot).toMatch(/\.diff$/);
    expect(JSON.stringify(error!.details)).not.toContain(fx.root);
  });

  it('the bundle reports the same materialFile and material text as the source', async () => {
    const { fx, result } = twoSlices();
    // A later run deletes this run's directory, so read the source output first. Material paths are absolute in the
    // platform's spelling, so the run is masked by its id, the last segment of the POSIX `diffDir`.
    const runId = (scoped: ReviewScope): string => scoped.diffDir.split('/').at(-1)!;
    const sourceTexts = result.slices.map((slice) => parseMaterial(result, slice).text.replaceAll(runId(result), '<run>'));
    const proc = Bun.spawn([process.execPath, '--no-install', BUNDLE, '--project-root', fx.root, '--feature-dir', fx.feature], { stdout: 'pipe', stderr: 'pipe' });
    const payload = JSON.parse(await new Response(proc.stdout).text()) as ReviewScope;
    expect(await proc.exited).toBe(0);
    expect(payload.slices.map((slice) => slice.materialFile === null ? null : slice.materialFile.replace(payload.diffDir, '<run>')))
      .toEqual(result.slices.map((slice) => slice.materialFile!.replace(result.diffDir, '<run>')));
    track(payload, fx.root);
    for (const [index, slice] of payload.slices.entries()) {
      expect(parseMaterial(payload, slice).text.replaceAll(runId(payload), '<run>')).toBe(sourceTexts[index]!);
    }
  });
});
