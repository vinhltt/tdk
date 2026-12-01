// Small markdown readers shared by unit discovery and source hashing. Deterministic text extraction only.

import { parse as parseYaml } from 'yaml';
import { readFrontmatterBlock } from '../../../../../scripts/ts/src/commands/util/phase-frontmatter';

export function stripHtmlComments(value: string): string {
  return value.replace(/<!--[\s\S]*?-->/g, '');
}

export function readFrontmatter(markdown: string): Record<string, unknown> {
  const block = readFrontmatterBlock(markdown);
  if (block === null) return {};
  try {
    const parsed: unknown = parseYaml(block);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export function frontmatterString(frontmatter: Record<string, unknown>, key: string): string | undefined {
  const value = frontmatter[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

export function firstHeading(markdown: string): string {
  return /^# +(.+?)\s*$/m.exec(stripHtmlComments(markdown).replace(/\r/g, ''))?.[1] ?? '';
}

/** Body of the first `## ` section whose heading text matches, up to the next `## ` heading. Comments removed. */
export function sectionBody(markdown: string, heading: RegExp): string {
  const lines = stripHtmlComments(markdown).replace(/\r/g, '').split('\n');
  const start = lines.findIndex((line) => /^##\s/.test(line) && heading.test(line.replace(/^##\s+/, '')));
  if (start < 0) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s/.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

export interface SeedRow {
  sliceKey: string;
  title: string;
  dependsOn: string;
  seedFile: string;
  row: string;
}

const SLICE_KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function cells(line: string): string[] {
  return line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
}

/** Rows of the `## Child Spec Seeds` table. Only well-formed rows count: the table is the manifest. */
export function parseSeedRows(markdown: string): SeedRow[] {
  const rows: SeedRow[] = [];
  const seen = new Set<string>();
  for (const line of sectionBody(markdown, /^Child Spec Seeds\b/i).split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const parts = cells(line);
    const sliceKey = (parts[1] ?? '').replace(/`/g, '');
    if (parts.length < 5 || /^#$/.test(parts[0] ?? '') || /^:?-+:?$/.test(parts[0] ?? '') || !SLICE_KEY.test(sliceKey)) continue;
    if (seen.has(sliceKey)) continue;
    seen.add(sliceKey);
    const link = /\]\(([^)]+)\)/.exec(parts[4] ?? '')?.[1] ?? (parts[4] ?? '').replace(/`/g, '');
    rows.push({ sliceKey, title: parts[2] ?? '', dependsOn: parts[3] ?? '', seedFile: link.trim(), row: parts.join(' | ') });
  }
  return rows;
}

const SOURCE_ISSUE = /^[ \t]*Source issue:[ \t]*(\S+)/gm;

function lastSourceIssue(text: string): string | undefined {
  return [...text.matchAll(SOURCE_ISSUE)].at(-1)?.[1]?.replace(/["'`.,]+$/, '');
}

/**
 * The last `Source issue: <url>` line of a spec `input:` value, whether stored as a block or a quoted scalar. The
 * seed appends the real line last and wraps any such line of the issue text, so the last match is the real one.
 */
export function sourceIssueFromInput(frontmatter: Record<string, unknown>, markdown: string): string | undefined {
  const input = typeof frontmatter['input'] === 'string' ? frontmatter['input'] : '';
  const fromValue = lastSourceIssue(input);
  if (fromValue) return fromValue;
  const block = readFrontmatterBlock(markdown) ?? '';
  return lastSourceIssue(block.replace(/\\n/g, '\n'));
}
