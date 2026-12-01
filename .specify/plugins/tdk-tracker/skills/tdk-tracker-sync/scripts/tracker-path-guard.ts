import { realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { isWithin } from '../../../../../scripts/ts/src/utils/path-within';
import { stop } from './tracker-errors';

export function realProjectRoot(input: string): string {
  try {
    return realpathSync.native(resolve(input));
  } catch {
    return stop('path-not-found', `project root does not exist: ${input}`);
  }
}

export interface InsideOptions {
  /** Also accept a path under the OS temp directory (files the agent creates with mktemp). */
  allowTmp?: boolean;
  label: string;
}

/** Resolve `input` (absolute, or relative to the project root) through realpath and require it inside the allowed roots. */
export function resolveInside(projectRoot: string, input: string, { allowTmp = false, label }: InsideOptions): string {
  const absolute = isAbsolute(input) ? input : resolve(projectRoot, input);
  let real: string;
  try {
    real = realpathSync.native(absolute);
  } catch {
    return stop('path-not-found', `${label} does not exist: ${input}`);
  }
  const roots = [projectRoot];
  if (allowTmp) roots.push(realpathSync.native(tmpdir()));
  if (!roots.some((root) => isWithin(root, real))) {
    return stop('path-outside-workspace', `${label} must resolve inside the project root: ${input}`, { label });
  }
  return real;
}

/** A file the agent made under the OS temp directory: the path resolved through realpath, or a stop. */
export function resolveTempFile(projectRoot: string, input: string, label: string): string {
  const path = resolveInside(projectRoot, input, { allowTmp: true, label });
  if (!isWithin(realpathSync.native(tmpdir()), path)) {
    return stop('path-outside-workspace', `${label} must be under the OS temp directory: ${input}`, { label });
  }
  return path;
}

/** Project-relative POSIX path, stable across machines. */
export function toPosixRelative(root: string, path: string): string {
  return relative(root, path).split(sep).join('/');
}

/** True when a relative path stays inside its base lexically (no absolute form, no `..` segment). */
export function isSafeRelative(path: string): boolean {
  if (path === '' || isAbsolute(path) || /^[A-Za-z]:/.test(path) || path.startsWith('\\')) return false;
  return !path.split(/[\\/]/).includes('..');
}
