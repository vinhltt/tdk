// Cross-process lock for ledger writes. Modeled on the topology apply lock (mkdir is the atomic acquire), but it
// waits for a bounded time instead of failing on contention, because several children write one epic ledger.
// The lock directory lives under the OS temp dir: an archive blocks stray `*.lock` files inside a feature directory.

import { mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { stop } from './tracker-errors';
import { sha256 } from './tracker-source-hash';

const STALE_MS = 30_000;
const WAIT_MS = 15_000;
const POLL_MS = 25;

function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Same name for the same ledger from every process, even before the ledger file exists. */
export function lockDirFor(ledgerPath: string): string {
  const intended = join(realpathSync.native(dirname(ledgerPath)), basename(ledgerPath));
  return join(tmpdir(), `tdk-tracker-${sha256(intended).slice(0, 32)}.lock`);
}

interface LockMetadata {
  pid?: number;
  hostname?: string;
  startedAt?: number;
  nonce?: string;
}

function readMetadata(lockDir: string): LockMetadata | null {
  try {
    return JSON.parse(readFileSync(join(lockDir, 'metadata.json'), 'utf8')) as LockMetadata;
  } catch {
    return null;
  }
}

/** Stale: the owner pid is dead on this host, or the lock outlived the bound (metadata missing falls back to mtime). */
function staleNonce(lockDir: string): string | null {
  const metadata = readMetadata(lockDir);
  if (metadata) {
    const dead = metadata.hostname === hostname() && typeof metadata.pid === 'number' && !pidAlive(metadata.pid);
    const old = typeof metadata.startedAt === 'number' && Date.now() - metadata.startedAt > STALE_MS;
    return dead || old ? (metadata.nonce ?? '') : null;
  }
  try {
    return Date.now() - statSync(lockDir).mtimeMs > STALE_MS ? '' : null;
  } catch {
    return null;
  }
}

/** Move the stale directory aside atomically so only one breaker wins, then confirm it was the stale one. */
function breakStale(lockDir: string, nonce: string): boolean {
  const aside = `${lockDir}.stale-${randomUUID()}`;
  try {
    renameSync(lockDir, aside);
  } catch {
    return false;
  }
  if ((readMetadata(aside)?.nonce ?? '') !== nonce) {
    // A live owner replaced the stale lock between the check and the rename: put it back if the slot is still free.
    try { renameSync(aside, lockDir); return true; } catch { /* slot taken: the live lock lost its place; drop below */ }
  }
  rmSync(aside, { recursive: true, force: true });
  return true;
}

export function withLedgerLock<T>(ledgerPath: string, action: () => T, waitMs = WAIT_MS): T {
  const lockDir = lockDirFor(ledgerPath);
  const nonce = randomUUID();
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      mkdirSync(lockDir, { mode: 0o700 });
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    const stale = staleNonce(lockDir);
    if (stale !== null && breakStale(lockDir, stale)) continue;
    if (Date.now() > deadline) {
      const why = stale !== null ? 'its stale lock cannot be removed' : 'it is locked by another process';
      return stop('ledger-locked', `ledger is locked: ${why} (${lockDir}); retry, or remove the directory after confirming no sync is running`);
    }
    sleep(POLL_MS);
  }
  try {
    const metadata: LockMetadata = { pid: process.pid, hostname: hostname(), startedAt: Date.now(), nonce };
    try {
      writeFileSync(join(lockDir, 'metadata.json'), JSON.stringify(metadata), { mode: 0o600 });
    } catch (error) {
      // The directory was just created by this process and carries no nonce yet, so the release below cannot find it.
      rmSync(lockDir, { recursive: true, force: true });
      throw error;
    }
    return action();
  } finally {
    // Release only a lock that is still ours: a stale-break by another process may have replaced it.
    if (readMetadata(lockDir)?.nonce === nonce) rmSync(lockDir, { recursive: true, force: true });
  }
}
