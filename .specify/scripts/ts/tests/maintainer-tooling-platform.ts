import { describe } from 'bun:test';

/**
 * Maintainer tooling (distribute.sh, bootstrap.sh, tdk-bump, sync-docs and the tdk-memory subtree
 * guard) is supported on Linux and WSL only. Consumer-run code is tested on every CI platform, so
 * only suites that exercise that tooling go through this helper.
 */
export const MAINTAINER_TOOLING_SKIP_REASON =
  'maintainer tooling (distribute.sh, bootstrap.sh, tdk-bump, sync-docs, subtree guard) is supported on Linux and WSL only';

export const maintainerToolingSupported = process.platform === 'linux';

/** A `describe` for a maintainer-tooling suite. Off Linux it is skipped and says why. */
export function describeMaintainerTooling(name: string, fn: () => void): void {
  if (!maintainerToolingSupported) console.warn(`skip "${name}": ${MAINTAINER_TOOLING_SKIP_REASON}`);
  describe.skipIf(!maintainerToolingSupported)(name, fn);
}
