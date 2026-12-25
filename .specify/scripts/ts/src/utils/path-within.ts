import { relative, isAbsolute, sep } from 'node:path';

/** True when `descendant` is `ancestor` itself or nested inside it. Both must already be real paths. */
export function isWithin(ancestor: string, descendant: string): boolean {
  if (ancestor === descendant) return true;
  const rel = relative(ancestor, descendant);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

/**
 * A native relative path with `/` separators, the form every repo-relative path in TDK output uses.
 * On Windows `relative()` and `join()` separate with backslashes; on POSIX this returns its input unchanged.
 */
export function toPosixPath(path: string): string {
  return sep === '/' ? path : path.split(sep).join('/');
}

/** `target` relative to `root`, `/`-separated: the documented form of a repo-relative path on every OS. */
export function repoRelativePath(root: string, target: string): string {
  return toPosixPath(relative(root, target));
}
