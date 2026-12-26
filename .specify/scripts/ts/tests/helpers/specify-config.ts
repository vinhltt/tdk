// Typed .specify.json values for tests.
//
// `SpecifyConfig` is the schema's parsed shape, where defaulted fields such as `memory` and
// `logLevel` are always present. A test that writes a config file states the raw input instead
// (`SpecifyConfigInput`). A test that hands an in-memory config to a function that expects a parsed
// one builds it with `specifyConfig`, which fills the schema defaults without validating the
// fields the test supplies, so it can still pass a value the schema would reject.

import type { z } from 'zod';
import { SpecifyConfigSchema, type SpecifyConfig } from '../../src/utils/types';

/** A .specify.json value as written on disk, before schema defaults apply. */
export type SpecifyConfigInput = z.input<typeof SpecifyConfigSchema>;

/** A parsed-shape config: schema defaults, overridden by `fields`. */
export function specifyConfig(fields: Partial<SpecifyConfig> & Pick<SpecifyConfig, 'name'>): SpecifyConfig {
  return { ...SpecifyConfigSchema.parse({ name: fields.name }), ...fields };
}
