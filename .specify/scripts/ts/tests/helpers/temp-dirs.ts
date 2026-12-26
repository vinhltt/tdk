// Per-file temporary directories that never outlive the test that made them.
//
// Call `useTempDirs()` once at the top level of a test file. It registers an `afterEach` in that
// file and returns a factory: every directory the factory creates during a test is removed when the
// test ends, whether it passed or failed. Removal uses `force`, so a directory the test already
// deleted is not an error, and it runs after the test's child processes have exited (they are all
// spawned synchronously), which is what Windows needs before it lets a directory go.

import { afterEach } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Creates `<os tmpdir>/<prefix>XXXXXX` and returns its path. */
export type TempDirFactory = (prefix: string) => string;

export function useTempDirs(): TempDirFactory {
  const created: string[] = [];
  afterEach(() => {
    for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
  return (prefix: string): string => {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    created.push(dir);
    return dir;
  };
}
