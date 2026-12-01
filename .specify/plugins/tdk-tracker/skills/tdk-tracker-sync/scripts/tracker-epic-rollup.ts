// Epic and seed status from the child specs that were promoted out of them, active or archived.
// Children are found by the `promoted_from` value, never by the `child_spec` path of the ledger (it goes stale on archive).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { frontmatterString, readFrontmatter } from './tracker-markdown';

export interface ChildSpec {
  dir: string;
  promotedFrom: string;
}

function subdirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

/** Every `<specsRoot>/<folder>/<ticket>` and `<specsRoot>/archive/<folder>/<ticket>` that holds a `spec.md`. */
function specDirs(specsDir: string): string[] {
  const dirs: string[] = [];
  const addFolders = (base: string): void => {
    for (const folder of subdirs(base)) for (const ticket of subdirs(join(base, folder))) dirs.push(join(base, folder, ticket));
  };
  for (const top of subdirs(specsDir)) {
    if (top === 'archive') addFolders(join(specsDir, top));
    else for (const ticket of subdirs(join(specsDir, top))) dirs.push(join(specsDir, top, ticket));
  }
  return dirs.filter((dir) => existsSync(join(dir, 'spec.md')));
}

/** Specs that declare a `promoted_from`, with the raw value. */
export function promotedSpecs(specsDir: string): ChildSpec[] {
  const found: ChildSpec[] = [];
  for (const dir of specDirs(specsDir)) {
    const promotedFrom = frontmatterString(readFrontmatter(readFileSync(join(dir, 'spec.md'), 'utf8')), 'promoted_from');
    if (promotedFrom) found.push({ dir, promotedFrom });
  }
  return found;
}

const withoutArchive = (value: string): string => value.replace(/^archive\//, '');

/** The epic named by a `promoted_from`: the text before `#<slice>`, or the whole value in the older form without a slice. */
function epicPart(promotedFrom: string): string {
  const value = withoutArchive(promotedFrom.trim());
  const hash = value.lastIndexOf('#');
  return hash < 0 ? value : value.slice(0, hash);
}

/** Canonical task id (`<folder>/<ticket>`) of the epic a `promoted_from` names, or undefined when it names none. */
export type EpicResolver = (name: string) => string | undefined;

const sameEpic = (resolveEpic: EpicResolver, name: string, taskId: string): boolean => {
  const resolved = resolveEpic(name);
  return resolved !== undefined && resolved === resolveEpic(taskId);
};

/** Children of an epic. The epic part of each `promoted_from` goes through the same resolution lineage uses. */
export function childrenOfEpic(children: ChildSpec[], epicTaskId: string, resolveEpic: EpicResolver): ChildSpec[] {
  return children.filter((child) => sameEpic(resolveEpic, epicPart(child.promotedFrom), withoutArchive(epicTaskId)));
}

/** `seedRef` is `<epic-task-id>#<slice_key>`. */
export function childrenOfSeed(children: ChildSpec[], seedRef: string, resolveEpic: EpicResolver): ChildSpec[] {
  const hash = seedRef.lastIndexOf('#');
  const slice = seedRef.slice(hash + 1);
  const epicId = withoutArchive(seedRef.slice(0, hash));
  return children.filter((child) => {
    const value = withoutArchive(child.promotedFrom.trim());
    return value.endsWith(`#${slice}`) && sameEpic(resolveEpic, epicPart(value), epicId);
  });
}

const STARTED = new Set(['planned', 'in_progress', 'blocked', 'done', 'archived']);
const FINISHED = new Set(['done', 'archived', 'cancelled']);

/**
 * Epic lifecycle from its children's lifecycles: `done` when it has no unstarted manifest row and every child is
 * finished, else `in_progress` once one has started. `unstartedRows` counts manifest rows with no promoted child.
 */
export function rollupStatus(childStatuses: string[], unstartedRows = 0): 'in_progress' | 'done' | undefined {
  if (childStatuses.length === 0) return undefined;
  if (unstartedRows === 0 && childStatuses.every((status) => FINISHED.has(status))) return 'done';
  if (childStatuses.some((status) => STARTED.has(status))) return 'in_progress';
  return undefined;
}
