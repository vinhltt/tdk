// Makes a path unreadable or a directory unwritable for the current user, on every OS.
//
// chmod cannot do this on Windows: Node maps a mode to the read-only attribute only, which leaves
// a file readable and a directory writable. There an explicit deny ACE for Everyone (applied with
// icacls, honoured for administrators too) creates the same condition, so the code path under
// test runs on both platforms.

import { chmodSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const IS_WINDOWS = process.platform === 'win32';
const EVERYONE_SID = '*S-1-1-0';

function icacls(args: string[]): void {
  const result = spawnSync('icacls', args, { encoding: 'utf-8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`icacls ${args.join(' ')} exited ${result.status}: ${result.stdout}${result.stderr}`);
  }
}

function deny(path: string, rights: string, posixMode: number, restoreMode: number): () => void {
  if (IS_WINDOWS) {
    icacls([path, '/deny', `${EVERYONE_SID}:(${rights})`]);
    return () => icacls([path, '/remove:d', EVERYONE_SID]);
  }
  chmodSync(path, posixMode);
  return () => chmodSync(path, restoreMode);
}

/** A file whose content cannot be read, or a directory that cannot be listed. Returns the undo. */
export function denyRead(path: string, restoreMode: number): () => void {
  // RD is "read data" on a file and "list folder" on a directory; attributes stay readable, so the path still exists.
  return deny(path, 'RD', 0o000, restoreMode);
}

/** A directory in which no file or subdirectory can be created. Returns the undo. */
export function denyCreateIn(dir: string, restoreMode: number): () => void {
  // WD is "create files" and AD "create folders" on a directory.
  return deny(dir, 'WD,AD', 0o500, restoreMode);
}
