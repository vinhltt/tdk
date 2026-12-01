// The shared fixtures make throwaway projects under the OS temp dir and remove them only for test files that register
// the cleanup hook, so every file that imports them must register it.

import { expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

it('every test file that imports the fixtures registers the temp-dir cleanup', () => {
  const files = readdirSync(import.meta.dir).filter((file) => file.endsWith('.test.ts'));
  const users = files.filter((file) => /^import [^\n]* from '\.\/fixtures';$/m.test(readFileSync(join(import.meta.dir, file), 'utf8')));
  expect(users.length).toBeGreaterThan(0);
  for (const file of users) expect(readFileSync(join(import.meta.dir, file), 'utf8'), file).toMatch(/^useTempDirCleanup\(\);$/m);
});
