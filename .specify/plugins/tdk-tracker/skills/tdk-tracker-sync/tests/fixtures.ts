// Shared fixtures: throwaway projects under the OS temp dir, and a runner for the CLI.

import { afterEach } from 'bun:test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const SCRIPTS = resolve(import.meta.dir, '../scripts');
export const REPO = 'sample-org/sample-repo';
export const issue = (n: number) => ({ id: `${REPO}#${n}`, url: `https://github.com/${REPO}/issues/${n}` });

const made: string[] = [];

/**
 * Removes every directory made by `tmpDir` after each test of the calling file. Call it once at the top level of every
 * test file that uses these fixtures. This module is evaluated once per test process, so a hook registered here at
 * module level would bind only to the first file that imports it, and `bun test` fires no process exit event.
 */
export function useTempDirCleanup(): void {
  afterEach(() => {
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
}

export function tmpDir(prefix = 'tdk-tracker-test-'): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

export function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

export function project(tracker: Record<string, unknown> | null = {}): string {
  const root = tmpDir();
  const block = tracker === null ? {} : { tracker: { provider: 'github', access: 'write', target: { repo: REPO }, ...tracker } };
  write(join(root, '.specify', '.specify.json'), JSON.stringify({ name: 'sample', ...block }));
  return root;
}

export interface SpecOptions {
  title?: string;
  frontmatter?: string;
  gateSource?: 'tdk-specify' | 'tdk-clarify' | null;
  summary?: string;
  criteria?: string[];
  questions?: string;
}

export function specMarkdown(o: SpecOptions = {}): string {
  const gate = o.gateSource === null ? '' : `\n## Specification Quality Gate\n\n| Field | Value |\n|---|---|\n| Status | pass |\n| Iterations | 1 |\n| Source | ${o.gateSource ?? 'tdk-specify'} |\n| Last Checked | 2026-11-28 10:00 |\n\n### Blocking Issues\n\nNone.\n`;
  return `---\ntitle: "${o.title ?? 'Sample feature'}"\nstatus: draft\n${o.frontmatter ?? ''}---\n# Feature Specification: ${o.title ?? 'Sample feature'}\n\n## 1. Problem Statement *(mandatory)*\n\n${o.summary ?? 'Sample problem.'}\n\n## 7. Success Criteria *(mandatory)*\n\n${(o.criteria ?? ['- **SC-001**: sample outcome']).join('\n')}\n\n## 9. Unresolved Questions *(mandatory)*\n\n${o.questions ?? 'None'}\n${gate}`;
}

export function spec(root: string, id: string, o: SpecOptions = {}): string {
  const dir = join(root, '.specify', 'feature', id);
  write(join(dir, 'spec.md'), specMarkdown(o));
  return dir;
}

export function epic(root: string, id: string, slices: string[]): string {
  const dir = join(root, '.specify', 'feature', id);
  const rows = slices.map((s, i) => `| 00${i + 1} | ${s} | Title of ${s} | none | [task-00${i + 1}-${s}.md](./tasks-breakdown/task-00${i + 1}-${s}.md) | |`).join('\n');
  write(join(dir, 'tasks-breakdown.md'), `---\ntask_id: "${id}"\n---\n\n# Task Breakdown\n\n## Child Spec Seeds\n\n| # | Slice key | Child spec title | Depends on | Seed file | Status |\n|---|-----------|------|---|---|---|\n${rows}\n\n## Tracker Boundary\n\nx\n`);
  write(join(dir, 'epic-prd', 'prd.md'), '# Sample epic\n\nEpic summary.\n');
  slices.forEach((s, i) => write(join(dir, 'tasks-breakdown', `task-00${i + 1}-${s}.md`), `# 00${i + 1}. Title of ${s}\n\n## Boundary\n\n### In\n\n- thing for ${s}\n`));
  return dir;
}

export function ledger(featureDir: string, entries: Record<string, Record<string, unknown>>, extra: Record<string, unknown> = {}): void {
  const full = Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, { synced_at: '2026-11-28T00:00:00Z', direction: 'push', ...v }]));
  write(join(featureDir, 'tracker-sync.json'), JSON.stringify({ schema: 1, provider: 'github', target: { repo: REPO }, entries: full, ...extra }));
}

export interface CliResult {
  code: number;
  json: Record<string, any>;
  stdout: string;
}

export function cli(args: string[], script = 'tracker-action-plan.ts'): CliResult {
  const run = Bun.spawnSync([process.execPath, '--no-install', join(SCRIPTS, script), ...args], { stdout: 'pipe', stderr: 'pipe' });
  const stdout = run.stdout.toString();
  return { code: run.exitCode ?? -1, json: stdout.trim() ? JSON.parse(stdout) : {}, stdout };
}

/** Two-pass plan with the given observation per lookup id (default: not-found for every find lookup). */
export function plan(root: string, id: string, extra: string[] = [], observe: (lookupId: string) => unknown = () => ({ state: 'not-found' })): CliResult {
  const first = cli(['plan', '--project-root', root, '--id', id, ...extra]);
  if (first.code !== 0 || first.json['phase'] !== 'lookup') return first;
  const lookups: Record<string, unknown> = {};
  for (const l of first.json['lookups'] as Array<{ id: string }>) lookups[l.id] = observe(l.id);
  const observed = join(tmpDir(), 'observed.json');
  write(observed, JSON.stringify({ lookups }));
  return cli(['plan', '--project-root', root, '--id', id, ...extra, '--observed', observed, '--expect-hash', first.json['plan_hash']]);
}

const PHASE_ROW: Record<string, string> = { planned: 'todo', in_progress: 'in_progress', blocked: 'blocked', done: 'done', cancelled: 'cancelled', archived: 'done' };

/** Gives a spec directory a `plan.md` whose phases derive the wanted lifecycle status (`archived` is stored sticky). */
export function setLifecycle(featureDir: string, status: 'planned' | 'in_progress' | 'blocked' | 'done' | 'cancelled' | 'archived'): void {
  write(join(featureDir, 'plan.md'), `---\nstatus: ${status === 'archived' ? 'archived' : 'planned'}\n---\n# Plan\n\n## Phases\n\n| # | File | Status | Blocks | BlockedBy |\n|---|---|---|---|---|\n| 1 | [phase-1-sample](phase-1-sample.md) | ${PHASE_ROW[status]} | — | — |\n`);
}

/** Observation: every status lookup sees `status` (not on the board when undefined), every find lookup is not-found. */
export function observeStatus(status?: string): (lookupId: string) => unknown {
  return (lookupId) => (lookupId.startsWith('status:') && status !== undefined ? { state: 'found', status } : { state: 'not-found' });
}
