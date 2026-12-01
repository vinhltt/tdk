// The write guard hook is plain CommonJS with no access to the TypeScript schema, so it keeps its own copy of the
// provider list and the access levels. This test keeps both copies equal to the schema enums.

import { describe, expect, it } from 'bun:test';
import { createRequire } from 'node:module';
import { TRACKER_ACCESS_LEVELS, TRACKER_PROVIDERS } from '../../../../../scripts/ts/src/utils/types';

const require = createRequire(import.meta.url);
const guardConfig = require('../../../hooks/tracker-guard-config.cjs') as {
  PROVIDERS: string[];
  ACCESS_RANK: Record<string, number>;
};

describe('hook guard enums match the tracker config schema', () => {
  it('knows exactly the schema providers, in schema order', () => {
    expect(guardConfig.PROVIDERS).toEqual([...TRACKER_PROVIDERS]);
  });

  it('ranks exactly the schema access levels, lowest first', () => {
    const byRank = Object.entries(guardConfig.ACCESS_RANK).sort(([, a], [, b]) => a - b).map(([level]) => level);
    expect(byRank).toEqual([...TRACKER_ACCESS_LEVELS]);
  });

  it('gives every access level a distinct rank that counts up from zero', () => {
    expect(TRACKER_ACCESS_LEVELS.map((level) => guardConfig.ACCESS_RANK[level])).toEqual(TRACKER_ACCESS_LEVELS.map((_, i) => i));
  });
});
