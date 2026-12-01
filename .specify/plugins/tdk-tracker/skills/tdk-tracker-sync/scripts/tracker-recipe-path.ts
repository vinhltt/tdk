// Where the sync recipe and the authoring templates come from. Config paths are untrusted: they must stay inside
// the project, and authoring templates must never be a dotenv file.

import { basename, join } from 'node:path';
import type { TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { stop } from './tracker-errors';
import { resolveInside } from './tracker-path-guard';

export const EXPERIMENTAL_PROVIDERS = ['gitlab', 'jira', 'backlog'] as const;

const DOTENV_PREFIX = '.env';

export interface RecipeInfo {
  path: string;
  /** True only for a bundled recipe that is not yet verified against a live tracker. */
  experimental: boolean;
  source: 'config' | 'provider';
}

/** `recipe` overrides every provider; `custom` has no bundled recipe. `skillRoot` is derived from the script location. */
export function resolveRecipe(tracker: TrackerConfig, projectRoot: string, skillRoot: string): RecipeInfo {
  if (tracker.recipe) {
    return { path: resolveInside(projectRoot, tracker.recipe, { label: 'tracker.recipe' }), experimental: false, source: 'config' };
  }
  if (tracker.provider === 'custom') {
    return stop('custom-missing-recipe', 'provider custom needs tracker.recipe: there is no bundled recipe for it');
  }
  return {
    path: join(skillRoot, 'references', 'providers', `${tracker.provider}.md`),
    experimental: (EXPERIMENTAL_PROVIDERS as readonly string[]).includes(tracker.provider),
    source: 'provider',
  };
}

const AUTHORING_KEYS = ['epic', 'seed', 'spec'] as const;

export function resolveAuthoring(tracker: TrackerConfig, projectRoot: string): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const key of AUTHORING_KEYS) {
    const configured = tracker.authoring?.[key];
    if (configured === undefined) continue;
    const label = `tracker.authoring.${key}`;
    if (basename(configured).startsWith(DOTENV_PREFIX)) {
      stop('authoring-env-file', `${label} must not be a dotenv file: ${configured}`);
    }
    const real = resolveInside(projectRoot, configured, { label });
    if (basename(real).startsWith(DOTENV_PREFIX)) {
      stop('authoring-env-file', `${label} resolves to a dotenv file: ${configured}`);
    }
    resolved[key] = real;
  }
  return resolved;
}
