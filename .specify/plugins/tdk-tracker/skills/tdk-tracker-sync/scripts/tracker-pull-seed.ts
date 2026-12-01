// `pull-seed`: turn a tracker issue (fetched by the agent) into text that is safe to hand to /tdk-specify.
// Order matters: normalize, redact, neutralize option-like tokens, and only then append the source line.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { assertBelongsToTarget } from './tracker-config';
import { stop } from './tracker-errors';
import { readFrontmatter } from './tracker-markdown';
import { managedRef, markerFormOf, stripManagedBlock, type MarkerForm } from './tracker-managed-block';
import { sanitizeTrackerText } from './tracker-redaction';
import { sha256 } from './tracker-source-hash';
import { resolveId } from './tracker-units';
import type { UnitContext } from './tracker-unit-types';

const IssueSchema = z.object({
  url: z.string().regex(/^https?:\/\/\S+$/, 'url must be a single-line http(s) URL'),
  id: z.string().min(1),
  title: z.string(),
  body: z.string().nullish().transform((value) => value ?? ''),
  labels: z.array(z.string()).optional(),
  type: z.string().nullish(),
  is_pr: z.boolean().optional(),
  comments: z.array(z.object({ author: z.string(), body: z.string() })).optional(),
});

export function readIssue(path: string, tracker: TrackerConfig): z.infer<typeof IssueSchema> {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return stop('issue-invalid', `issue file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const parsed = IssueSchema.safeParse(json);
  if (!parsed.success) {
    return stop('issue-invalid', `issue file is invalid: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  }
  assertBelongsToTarget(tracker, parsed.data, 'issue');
  if (parsed.data.is_pr === true) {
    return stop('issue-is-pull-request', `${parsed.data.id} is a pull request, not an issue`, { id: parsed.data.id });
  }
  return parsed.data;
}

// Characters a reader of rendered markdown cannot see: soft hyphen, zero-width and bidi controls, and Unicode tag characters.
const INVISIBLE = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/gu;

/**
 * Remove HTML comments and delimiters until the text stops changing (one removal can reveal another). A `<!--` that
 * never closes hides the rest of the text once rendered, so it is dropped together with everything after it.
 */
function stripHtmlComments(value: string): string {
  let text = value;
  for (let previous = ''; previous !== text;) {
    previous = text;
    for (let before = ''; before !== text;) {
      before = text;
      text = text.replace(/<!--[\s\S]*?-->/g, '');
    }
    const open = text.indexOf('<!--');
    if (open !== -1) text = text.slice(0, open);
    text = text.replace(/-->/g, '');
  }
  return text;
}

/** Hidden text (HTML comments, invisible and bidi characters) can carry instructions; CRLF would change hashes. */
export function normalizeIssueText(value: string): string {
  return stripHtmlComments(value.replace(/\r\n?/g, '\n')).replace(INVISIBLE, '').trim();
}

/** /tdk-specify scans for standalone `--fast`/`--interview`; a backticked token is no longer standalone. */
export function neutralizeOptionTokens(value: string): string {
  return value.replace(/(^|\s)(-+[A-Za-z]\S*)/g, (_all, lead: string, token: string) => `${lead}\`${token}\``);
}

/** The seed ends with the one real `Source issue:` line; a line of the issue text that looks like a seed field is quoted. */
export function neutralizeSeedFieldLines(value: string): string {
  return value.replace(/^([ \t]*)((?:Source issue|Seed ref):.*)$/gm, (_all, lead: string, rest: string) => `${lead}\`${rest}\``);
}

export function buildSeed(issue: z.infer<typeof IssueSchema>, withComments: boolean, form: MarkerForm): string {
  const parts = [normalizeIssueText(issue.title), normalizeIssueText(stripManagedBlock(issue.body, form))];
  if (withComments) {
    for (const comment of issue.comments ?? []) parts.push(`Comment by ${normalizeIssueText(comment.author)}:\n${normalizeIssueText(comment.body)}`);
  }
  const clean = neutralizeSeedFieldLines(neutralizeOptionTokens(sanitizeTrackerText(parts.filter(Boolean).join('\n\n')).text));
  return `${clean}\n\nSource issue: ${issue.url}`;
}

/** Plain LCS line diff: `- old`, `+ new`, `  same`. */
export function lineDiff(before: string, after: string): string[] {
  return diffLists(before.split('\n'), after.split('\n'));
}

/** The stored input folds a blank line into one newline; every other newline became a space. */
export function storedParagraphs(stored: string): string[] {
  return stored.split('\n').filter((line) => line.trim() !== '');
}

/** The seed's paragraphs are separated by blank lines; a newline inside one reads as a space once stored. */
export function seedParagraphs(seed: string): string[] {
  return seed.split(/\n{2,}/).map((paragraph) => paragraph.replace(/\n/g, ' ')).filter((paragraph) => paragraph.trim() !== '');
}

function diffLists(a: string[], b: string[]): string[] {
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i]![j] = a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    }
  }
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push(`  ${a[i]}`); i++; j++; }
    else if (table[i + 1]![j]! >= table[i]![j + 1]!) out.push(`- ${a[i++]}`);
    else out.push(`+ ${b[j++]}`);
  }
  while (i < a.length) out.push(`- ${a[i++]}`);
  while (j < b.length) out.push(`+ ${b[j++]}`);
  return out;
}

/** `/tdk-specify` stores the seed as `User description: "<seed>"`, and YAML folding turns single newlines into spaces. */
export function stripSpecifyWrapper(input: string): string {
  const text = normalizeIssueText(input);
  return /^User description: "[\s\S]*"$/.test(text) ? text.slice('User description: "'.length, -1) : text;
}

export function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export interface PullSeedOptions {
  ctx: UnitContext;
  issuePath: string;
  withComments: boolean;
  diffAgainst?: string;
}

export function runPullSeed({ ctx, issuePath, withComments, diffAgainst }: PullSeedOptions): Record<string, unknown> {
  const issue = readIssue(issuePath, ctx.loaded.tracker);
  const form = markerFormOf(ctx.loaded.tracker.provider);
  const seed = buildSeed(issue, withComments, form);
  const epicLike = [issue.type, ...(issue.labels ?? [])].some((value) => value?.toLowerCase() === 'epic');
  const result: Record<string, unknown> = {
    schema: 1,
    seed,
    source_issue_url: issue.url,
    last_pull_hash: sha256(seed),
    epic_like: epicLike,
    managed_ref: managedRef(issue.body, form),
  };
  if (diffAgainst !== undefined) {
    const target = resolveId(ctx, diffAgainst);
    if ('error' in target) return stop('unit-resolve-failed', target.error);
    const specPath = join(target.featureDir, 'spec.md');
    if (!existsSync(specPath)) return stop('unit-resolve-failed', `${diffAgainst} has no spec.md to compare with`);
    const spec = readFileSync(specPath, 'utf8');
    const input = readFrontmatter(spec)['input'];
    const stored = stripSpecifyWrapper(typeof input === 'string' ? input : '');
    const changed = collapseWhitespace(stored) !== collapseWhitespace(seed);
    const seedLines = seedParagraphs(seed);
    result['diff'] = diffLists(changed ? storedParagraphs(stored) : seedLines, seedLines);
    result['changed'] = changed;
  }
  return result;
}
