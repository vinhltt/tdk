// Epic and seed units from `tasks-breakdown.md` (the manifest): only listed rows count.

import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isWithin } from '../../../../../scripts/ts/src/utils/path-within';
import { stop } from './tracker-errors';
import { firstHeading, parseSeedRows, sectionBody, type SeedRow } from './tracker-markdown';
import { isSafeRelative, toPosixRelative } from './tracker-path-guard';
import { hashContent } from './tracker-source-hash';
import type { Unit } from './tracker-unit-types';

export const MANIFEST_FILE = 'tasks-breakdown.md';

function read(path: string): string {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

/** Text between the H1 and the first `##` heading. */
function leadText(markdown: string): string {
  const lines = markdown.replace(/\r/g, '').split('\n');
  const start = lines.findIndex((line) => /^# /.test(line));
  const rest = start < 0 ? [] : lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s/.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

export function epicUnit(projectRoot: string, featureDir: string, taskId: string): Unit {
  const source = ['epic-prd/prd.md', 'epic-prd.md', MANIFEST_FILE].map((name) => join(featureDir, name)).find(existsSync) ?? join(featureDir, MANIFEST_FILE);
  const markdown = read(source);
  const title = firstHeading(markdown) || taskId;
  const ledgerDir = toPosixRelative(projectRoot, featureDir);
  return {
    unit: `${ledgerDir}:epic`,
    key: 'epic',
    kind: 'epic',
    ref: taskId,
    taskId,
    title,
    artifact: toPosixRelative(projectRoot, source),
    sourceHash: hashContent({ kind: 'epic', path: toPosixRelative(projectRoot, source), title, summary: leadText(markdown) }),
    ledgerDir,
    ticket: taskId.slice(taskId.lastIndexOf('/') + 1),
    prerequisite: false,
  };
}

export function manifestRows(featureDir: string): SeedRow[] {
  return parseSeedRows(read(join(featureDir, MANIFEST_FILE)));
}

function seedFile(featureDir: string, row: SeedRow): string {
  if (!isSafeRelative(row.seedFile)) return stop('path-outside-workspace', `seed file link escapes the feature directory: ${row.seedFile}`);
  const path = resolve(featureDir, row.seedFile);
  if (existsSync(path) && !isWithin(realpathSync.native(featureDir), realpathSync.native(path))) {
    return stop('path-outside-workspace', `seed file resolves outside the feature directory: ${row.seedFile}`);
  }
  return path;
}

export function seedUnits(projectRoot: string, featureDir: string, taskId: string, epic: Unit): Unit[] {
  const ledgerDir = toPosixRelative(projectRoot, featureDir);
  return manifestRows(featureDir).map((row) => {
    const path = row.seedFile === '' ? join(featureDir, MANIFEST_FILE) : seedFile(featureDir, row);
    const markdown = read(path);
    const artifact = toPosixRelative(projectRoot, path);
    const summary = row.seedFile === '' ? '' : `${firstHeading(markdown)}\n${sectionBody(markdown, /^Boundary\b/i)}`;
    return {
      unit: `${ledgerDir}:seed:${row.sliceKey}`,
      key: `seed:${row.sliceKey}`,
      kind: 'seed' as const,
      ref: `${taskId}#${row.sliceKey}`,
      taskId,
      title: row.title,
      artifact,
      sourceHash: hashContent({ kind: 'seed', row: row.row, summary }),
      ledgerDir,
      parent: { unit: epic.unit, key: 'epic', ledgerDir },
      prerequisite: false,
    };
  });
}
