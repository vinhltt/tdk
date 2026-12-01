import { createHash } from 'node:crypto';

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** JSON with object keys sorted at every depth, so equal data always serializes to equal bytes. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(record).sort().map((key) => [key, sortKeys(record[key])]));
  }
  return value;
}

/** CRLF to LF, trimmed lines, no leading or trailing blank lines. */
export function normalizeText(value: string): string {
  return value.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim()).join('\n').trim();
}

export function hashContent(parts: Record<string, string | string[]>): string {
  const normalized = Object.fromEntries(Object.entries(parts).map(([key, value]) => [
    key,
    Array.isArray(value) ? value.map(normalizeText) : normalizeText(value),
  ]));
  return sha256(canonicalJson(normalized));
}
