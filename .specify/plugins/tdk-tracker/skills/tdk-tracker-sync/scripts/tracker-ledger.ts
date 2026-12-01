// The per-feature ledger `<FEATURE_DIR>/tracker-sync.json`: which tracker issue each unit maps to.
// It is committed with the feature directory, so everything read from it is untrusted input.

import { existsSync, lstatSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { durableAtomicWriteFileSync } from '../../../../../scripts/ts/src/commands/util/durable-atomic-file';
import type { TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { TRACKER_PROVIDERS } from '../../../../../scripts/ts/src/utils/types';
import { assertBelongsToTarget, identityOf, trackerIdentity } from './tracker-config';
import { stop } from './tracker-errors';
import { withLedgerLock } from './tracker-ledger-lock';
import { isSafeRelative } from './tracker-path-guard';

export const LEDGER_FILE = 'tracker-sync.json';
export const LEDGER_KEY = /^(?:epic|spec|seed:[A-Za-z0-9][A-Za-z0-9._-]*)$/;

const iso = z.string().min(1);

export const LedgerEntrySchema = z.object({
  id: z.string().min(1),
  url: z.string().regex(/^https?:\/\/\S+$/i, 'url must be a single-line http(s) URL'),
  child_spec: z.string().min(1).refine(isSafeRelative, 'child_spec must be a relative path without ..').optional(),
  parent_id: z.string().min(1).optional(),
  linked_at: iso.optional(),
  synced_at: iso,
  direction: z.enum(['push', 'pull']),
  fetched_at: iso.optional(),
  last_pull_hash: z.string().optional(),
  last_status_set: z.string().optional(),
  last_status_commented: z.string().optional(),
  last_comment_hash: z.string().optional(),
  last_push_hash: z.string().optional(),
  closed_at: iso.optional(),
}).passthrough();
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

const LedgerSchema = z.object({
  schema: z.literal(1),
  provider: z.enum(TRACKER_PROVIDERS),
  target: z.record(z.unknown()),
  entries: z.record(z.string().regex(LEDGER_KEY), LedgerEntrySchema),
});
export type Ledger = z.infer<typeof LedgerSchema>;

export function ledgerPath(featureDir: string): string {
  return join(featureDir, LEDGER_FILE);
}

export function emptyLedger(tracker: TrackerConfig): Ledger {
  return { schema: 1, provider: tracker.provider, target: tracker.target, entries: {} };
}

/** Null when the ledger does not exist yet. Stops on malformed content, a different tracker, or foreign issues. */
export function readLedger(featureDir: string, tracker: TrackerConfig): Ledger | null {
  const path = ledgerPath(featureDir);
  if (!existsSync(path)) return null;
  if (lstatSync(path).isSymbolicLink()) return stop('path-outside-workspace', `${LEDGER_FILE} must not be a symlink: ${path}`);
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return stop('ledger-invalid', `${LEDGER_FILE} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`, { path });
  }
  const parsed = LedgerSchema.safeParse(json);
  if (!parsed.success) {
    const reason = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'ledger'}: ${issue.message}`).join('; ');
    return stop('ledger-invalid', `${LEDGER_FILE} is invalid: ${reason}`, { path });
  }
  const ledger = parsed.data;
  if (identityOf(ledger.provider, ledger.target) !== trackerIdentity(tracker)) {
    return stop('ledger-mismatch', `${LEDGER_FILE} was written for a different tracker than the configured one`, { path });
  }
  for (const [key, entry] of Object.entries(ledger.entries)) assertBelongsToTarget(tracker, entry, `ledger entry ${key}`);
  return ledger;
}

export interface RecordResult {
  key: string;
  id: string;
  replaced: boolean;
}

/** A writer that died between creating the temporary file and renaming it leaves `tracker-sync.json.tmp-*` behind. */
function removeAbandonedTemporaries(featureDir: string): void {
  for (const name of readdirSync(featureDir)) {
    if (!name.startsWith(`${LEDGER_FILE}.tmp-`)) continue;
    const file = join(featureDir, name);
    if (Date.now() - statSync(file).mtimeMs > 60_000) rmSync(file, { force: true });
  }
}

/** Lock, re-read, compare-and-set, merge exactly one key, write atomically. */
export function recordEntry(
  featureDir: string,
  tracker: TrackerConfig,
  key: string,
  entry: LedgerEntry,
  replace: boolean,
): RecordResult {
  if (!LEDGER_KEY.test(key)) return stop('invalid-argument', `--key must be epic, spec or seed:<slice_key>, got ${key}`);
  assertBelongsToTarget(tracker, entry, `entry ${key}`);
  const path = ledgerPath(featureDir);
  return withLedgerLock(path, () => {
    removeAbandonedTemporaries(featureDir);
    const ledger = readLedger(featureDir, tracker) ?? emptyLedger(tracker);
    const existing = ledger.entries[key];
    if (existing && existing.id !== entry.id && !replace) {
      return stop('ledger-key-conflict', `${key} already points at ${existing.id}; pass --replace to overwrite it with ${entry.id}`, { key, existing: existing.id });
    }
    const next: Ledger = { ...ledger, entries: { ...ledger.entries, [key]: entry } };
    const mode = existsSync(path) ? lstatSync(path).mode & 0o7777 : 0o644;
    durableAtomicWriteFileSync(path, `${JSON.stringify(next, null, 2)}\n`, mode);
    return { key, id: entry.id, replaced: existing !== undefined && existing.id !== entry.id };
  });
}
