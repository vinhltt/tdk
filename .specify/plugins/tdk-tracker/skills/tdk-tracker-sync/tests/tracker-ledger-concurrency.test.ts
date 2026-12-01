import { expect, it, mock } from 'bun:test';
import * as realFs from 'node:fs';
import { chmodSync, existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lockDirFor, withLedgerLock } from '../scripts/tracker-ledger-lock';
import { cli, issue, project, SCRIPTS, spec, tmpDir, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

const FEATURE = '.specify/feature/sample-epic';

function entryFile(n: number): string {
  const file = join(tmpDir(), `entry-${n}.json`);
  write(file, JSON.stringify({ ...issue(n), synced_at: '2026-11-28T00:00:00Z', direction: 'push' }));
  return file;
}

function spawnRecord(root: string, key: string, n: number) {
  return Bun.spawn([process.execPath, '--no-install', join(SCRIPTS, 'tracker-action-plan.ts'), 'record', '--project-root', root, '--feature-dir', FEATURE, '--key', key, '--entry', entryFile(n)], { stdout: 'pipe', stderr: 'pipe' });
}

it('two real processes recording different keys into one ledger both survive', async () => {
  for (let round = 0; round < 3; round++) {
    const root = project();
    spec(root, 'sample-epic');
    const keys = ['seed:alpha', 'seed:beta', 'seed:gamma', 'seed:delta'];
    const procs = keys.map((key, i) => spawnRecord(root, key, i + 1));
    const results = await Promise.all(procs.map(async (p) => ({ code: await p.exited, out: await new Response(p.stdout).text() })));
    for (const r of results) expect(r.code, r.out).toBe(0);
    const ledger = JSON.parse(readFileSync(join(root, '.specify/feature/sample-epic/tracker-sync.json'), 'utf8'));
    expect(Object.keys(ledger.entries).sort()).toEqual([...keys].sort());
  }
});

it('breaks a stale lock whose owner is gone', () => {
  const root = project();
  const dir = spec(root, 'sample-epic');
  const lock = lockDirFor(join(dir, 'tracker-sync.json'));
  mkdirSync(lock);
  writeFileSync(join(lock, 'metadata.json'), JSON.stringify({ pid: 2 ** 22 + 12345, hostname: require('node:os').hostname(), startedAt: Date.now(), nonce: 'dead' }));
  expect(cli(['record', '--project-root', root, '--feature-dir', FEATURE, '--key', 'epic', '--entry', entryFile(1)]).code).toBe(0);
});

it('breaks an old lock that never wrote metadata', () => {
  const root = project();
  const dir = spec(root, 'sample-epic');
  const lock = lockDirFor(join(dir, 'tracker-sync.json'));
  mkdirSync(lock);
  const old = new Date(Date.now() - 120_000);
  utimesSync(lock, old, old);
  expect(cli(['record', '--project-root', root, '--feature-dir', FEATURE, '--key', 'epic', '--entry', entryFile(1)]).code).toBe(0);
});

it('names the lock from the intended ledger path, outside the feature directory', () => {
  const root = project();
  const dir = spec(root, 'sample-epic');
  const lock = lockDirFor(join(dir, 'tracker-sync.json'));
  expect(lock.startsWith(require('node:os').tmpdir())).toBe(true);
  expect(lock.startsWith(dir)).toBe(false);
});

it('stops with ledger-locked when a live owner holds the lock past the wait bound', () => {
  const root = project();
  const dir = spec(root, 'sample-epic');
  const path = join(dir, 'tracker-sync.json');
  const { withLedgerLock } = require('../scripts/tracker-ledger-lock');
  let inner: unknown;
  withLedgerLock(path, () => {
    try { withLedgerLock(path, () => 'never', 150); } catch (error) { inner = error; }
  });
  expect((inner as { code?: string }).code).toBe('ledger-locked');
});

it('stops at its deadline when a stale lock cannot be removed', () => {
  if (process.getuid?.() === 0) return;
  const root = project();
  const dir = spec(root, 'sample-epic');
  const scratch = tmpDir();
  const previous = process.env['TMPDIR'];
  process.env['TMPDIR'] = scratch;
  try {
    const lock = lockDirFor(join(dir, 'tracker-sync.json'));
    mkdirSync(lock);
    writeFileSync(join(lock, 'metadata.json'), JSON.stringify({ pid: 2 ** 22 + 12345, hostname: require('node:os').hostname(), startedAt: 0, nonce: 'dead' }));
    chmodSync(scratch, 0o555);
    const started = Date.now();
    expect(() => withLedgerLock(join(dir, 'tracker-sync.json'), () => 'ran', 300)).toThrow(/stale lock cannot be removed/);
    expect(Date.now() - started).toBeLessThan(5_000);
  } finally {
    chmodSync(scratch, 0o755);
    if (previous === undefined) delete process.env['TMPDIR'];
    else process.env['TMPDIR'] = previous;
  }
});

it('does not remove a lock that another process now holds', () => {
  const root = project();
  const dir = spec(root, 'sample-epic');
  const path = join(dir, 'tracker-sync.json');
  const lock = lockDirFor(path);
  withLedgerLock(path, () => {
    writeFileSync(join(lock, 'metadata.json'), JSON.stringify({ pid: process.pid, hostname: require('node:os').hostname(), startedAt: Date.now(), nonce: 'someone-else' }));
  });
  expect(require('node:fs').existsSync(lock)).toBe(true);
  require('node:fs').rmSync(lock, { recursive: true, force: true });
});

it('removes its own lock when the metadata cannot be written', () => {
  const root = project();
  const dir = spec(root, 'sample-epic');
  const ledgerFile = join(dir, 'tracker-sync.json');
  const lock = lockDirFor(ledgerFile);
  const real = { ...realFs };
  let failing = true;
  mock.module('node:fs', () => ({
    ...real,
    writeFileSync: (path: string, ...rest: unknown[]) => {
      if (failing && String(path).endsWith('metadata.json')) throw new Error('disk full');
      return (real.writeFileSync as (...args: unknown[]) => void)(path, ...rest);
    },
  }));
  try {
    expect(() => withLedgerLock(ledgerFile, () => 'ran')).toThrow('disk full');
    expect(existsSync(lock)).toBe(false);
  } finally {
    failing = false;
    mock.module('node:fs', () => real);
  }
  expect(withLedgerLock(ledgerFile, () => 'ran')).toBe('ran');
});
