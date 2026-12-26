import { afterAll, beforeEach } from 'bun:test';
import { cleanupTempRoots } from './fixtures';

// Test files run one after another, so when a test starts, every temp root owned by an
// earlier file is no longer in use: remove those, then whatever is left when the run ends.
// Only paths the fixtures created are removed. Never sweep os.tmpdir() by name pattern:
// another run of this suite, from another checkout, can share the same temp directory.
beforeEach(() => cleanupTempRoots(Bun.main));
afterAll(() => cleanupTempRoots());
