// Makes a path unreadable or a directory unwritable for the current user, on every OS.
//
// chmod cannot do this on Windows: Node maps a mode to the read-only attribute only, which leaves
// a file readable and a directory writable. There an explicit deny ACE for Everyone (applied with
// icacls) creates the same condition, so the code path under test runs on both platforms. The
// helper then checks that the condition really holds, so a test never passes without exercising it.

import { chmodSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const IS_WINDOWS = process.platform === 'win32';
const EVERYONE_SID = '*S-1-1-0';

function run(command: string, args: string[]): { status: number | null; output: string } {
  const result = spawnSync(command, args, { encoding: 'utf-8' });
  if (result.error) throw result.error;
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function icacls(args: string[]): void {
  const { status, output } = run('icacls', args);
  if (status !== 0) throw new Error(`icacls ${args.join(' ')} exited ${status}: ${output}`);
}

/** True when `attempt` throws, i.e. the OS refused the operation. */
function refused(attempt: () => void): boolean {
  try {
    attempt();
    return false;
  } catch {
    return true;
  }
}

function deny(path: string, rights: string, posixMode: number, restoreMode: number, attempt: () => void): () => void {
  if (!IS_WINDOWS) {
    chmodSync(path, posixMode);
    return () => chmodSync(path, restoreMode);
  }
  icacls([path, '/deny', `${EVERYONE_SID}:(${rights})`]);
  const restore = (): void => icacls([path, '/remove:d', EVERYONE_SID]);
  if (!refused(attempt)) {
    const acl = run('icacls', [path]).output;
    const privileges = run('whoami', ['/priv']).output;
    restore();
    throw new Error(`a deny ACE (${rights}) on ${path} did not stop the operation\n${acl}\n${privileges}`);
  }
  return restore;
}

/** A file whose content cannot be read, or a directory that cannot be listed. Returns the undo. */
export function denyRead(path: string, restoreMode: number): () => void {
  const isDirectory = statSync(path).isDirectory();
  // RD is "read data" on a file and "list folder" on a directory; attributes stay readable, so the path still exists.
  return deny(path, 'RD', 0o000, restoreMode, () => {
    if (isDirectory) readdirSync(path);
    else readFileSync(path);
  });
}

/** A directory in which no file or subdirectory can be created. Returns the undo. */
export function denyCreateIn(dir: string, restoreMode: number): () => void {
  const probe = join(dir, '.deny-access-probe');
  // WD is "create files" and AD "create folders" on a directory.
  return deny(dir, 'WD,AD', 0o500, restoreMode, () => {
    writeFileSync(probe, '');
    rmSync(probe, { force: true });
  });
}
