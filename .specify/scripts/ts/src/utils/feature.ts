// Feature ID parsing with path traversal protection
// Replaces: parse_feature_id() from common-env.sh

import { readdirSync, statSync, type Dirent } from 'node:fs';
import { isAbsolute, join, resolve, relative, win32 } from 'node:path';

export interface FeatureIdResult {
  folder: string;
  ticket: string;
  featureDir: string;
  branchName: string;
}

/**
 * Parse feature ID into folder, ticket, directory, and branch name.
 * @example parseFeatureId('test/aa-123', '/repo', '.specify', 'feature')
 *          → { folder: 'test', ticket: 'aa-123', featureDir: '/repo/.specify/test/aa-123', branchName: 'test/aa-123' }
 */
export function parseFeatureId(
  featureId: string,
  repoRoot: string,
  specsRoot: string,
  defaultFolder: string,
): FeatureIdResult {
  if (!featureId) {
    throw new Error('Feature ID is required');
  }

  let folder: string;
  let ticket: string;

  if (featureId.includes('/')) {
    const idx = featureId.indexOf('/');
    folder = featureId.slice(0, idx);
    ticket = featureId.slice(idx + 1);
  } else {
    folder = defaultFolder;
    ticket = featureId;
  }

  // Path traversal validation. Windows also reads `d:\x`, `d:x` and `\\host\share` as absolute or
  // drive-relative, so a drive colon or a leading backslash is refused on every OS.
  for (const component of [folder, ticket]) {
    if (
      component.includes('..') || component.includes('\0') || component.includes(':')
      || component.startsWith('/') || component.startsWith('\\') || win32.isAbsolute(component)
    ) {
      throw new Error(`Invalid feature ID component: '${component}' (path traversal detected)`);
    }
  }

  const featureDir = resolveDirIgnoreCase(resolve(repoRoot, specsRoot), folder, ticket);

  // Verify resolved path stays within repo
  const rel = relative(resolve(repoRoot), featureDir);
  // On Windows, relative() across drives returns the absolute target instead of a '..' path.
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error(`Feature dir escapes repo root: '${featureDir}'`);
  }

  return { folder, ticket, featureDir, branchName: `${folder}/${ticket}` };
}


/**
 * Task ids arrive lowercased, but a spec folder keeps the case it was created with. Walk `segments`
 * below `base` and, at each level, take the directory that exists on disk under that name ignoring
 * case. An exact-case match wins. A segment with no match keeps the name it was given, so a path that
 * does not exist yet is the one to create, in the case the caller passed.
 * @throws when several directories differ from a segment only by case and none matches exactly.
 */
export function resolveDirIgnoreCase(base: string, ...segments: string[]): string {
  let dir = base;
  for (const segment of segments) {
    dir = resolve(dir, matchDirName(dir, segment));
  }
  return dir;
}

function matchDirName(parent: string, name: string): string {
  // A segment with a separator (`archive/<folder>/<ticket>` passed as one ticket) is resolved as written.
  if (name.includes('/') || name.includes('\\')) return name;
  const wanted = name.toLowerCase();
  let matches: string[];
  try {
    // Filter by name first: only candidates are stat'ed, never unrelated sibling links.
    matches = readdirSync(parent, { withFileTypes: true })
      .filter(e => e.name.toLowerCase() === wanted && isDirEntry(parent, e))
      .map(e => e.name);
  } catch {
    return name;
  }
  if (matches.includes(name)) return name;
  if (matches.length > 1) {
    throw new Error(`Ambiguous feature folder '${name}' in ${parent}: ${matches.join(', ')} differ only by case. Rename or merge them.`);
  }
  return matches[0] ?? name;
}

/** A directory, or a symlink that points at one. */
function isDirEntry(parent: string, entry: Dirent): boolean {
  if (entry.isDirectory()) return true;
  if (!entry.isSymbolicLink()) return false;
  try {
    return statSync(join(parent, entry.name)).isDirectory();
  } catch {
    return false; // dangling, looping or unreadable link
  }
}
