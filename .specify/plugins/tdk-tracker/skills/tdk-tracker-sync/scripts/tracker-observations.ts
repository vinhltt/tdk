// Observations: what the agent saw in the tracker for each lookup of pass 1. Untrusted input.

import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { assertBelongsToTarget } from './tracker-config';
import { stop } from './tracker-errors';

const MatchSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  by: z.enum(['label', 'marker', 'key', 'title']),
  author_is_self: z.boolean().optional(),
});

const LookupResultSchema = z.object({
  state: z.enum(['found', 'not-found', 'error']),
  matches: z.array(MatchSchema).optional(),
  status: z.string().optional(),
  error: z.string().optional(),
});

const ObservedSchema = z.object({ lookups: z.record(LookupResultSchema) });

export type Match = z.infer<typeof MatchSchema>;
export type LookupResult = z.infer<typeof LookupResultSchema>;
export type Observed = z.infer<typeof ObservedSchema>;

export function readObserved(path: string, tracker: TrackerConfig): Observed {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return stop('observation-invalid', `observed file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const parsed = ObservedSchema.safeParse(json);
  if (!parsed.success) {
    const reason = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'observed'}: ${issue.message}`).join('; ');
    return stop('observation-invalid', `observed file is invalid: ${reason}`);
  }
  for (const [lookup, result] of Object.entries(parsed.data.lookups)) {
    for (const match of result.matches ?? []) assertBelongsToTarget(tracker, match, `observation ${lookup}`);
  }
  return parsed.data;
}
