import type { Collision, DiscoveredPlugin, PlannedSkillOverrideMutation } from './types';
import type { SkillOverrideValue } from './tdk-settings';

type PlainObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is PlainObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface SkillOverridesMerge {
  nextSettings: unknown;
  managed: string[];
  mutations: PlannedSkillOverrideMutation[];
  collisions: Collision[];
}

/** Merges source skill overrides into `.claude/settings.json`, touching only keys this installer owns. */
export function buildSkillOverridesMerge(params: {
  settings: unknown;
  sourceOverrides: Record<string, SkillOverrideValue>;
  plugins: DiscoveredPlugin[];
  renameSkill: (sourceName: string) => string;
  previousManaged: string[];
}): SkillOverridesMerge {
  const { settings, sourceOverrides, plugins, renameSkill, previousManaged } = params;
  const unchanged = (collisions: Collision[] = []): SkillOverridesMerge => ({
    nextSettings: settings, managed: previousManaged, mutations: [], collisions,
  });
  if (!isPlainObject(settings)) return unchanged();
  const current = settings.skillOverrides;
  if (current !== undefined && !isPlainObject(current)) {
    return unchanged([{
      kind: 'invalid-skill-overrides',
      message: 'Existing .claude/settings.json skillOverrides must be an object.',
    }]);
  }

  const desired = new Map<string, SkillOverrideValue>();
  for (const plugin of plugins) {
    for (const name of Object.keys(plugin.components?.skills ?? {})) {
      const value = Object.hasOwn(sourceOverrides, name) ? sourceOverrides[name] : undefined;
      if (value !== undefined && value !== 'on') desired.set(renameSkill(name), value);
    }
  }

  const next: PlainObject = { ...current };
  const mutations: PlannedSkillOverrideMutation[] = [];
  for (const key of [...previousManaged].sort()) {
    if (desired.has(key) || !Object.hasOwn(next, key)) continue;
    delete next[key];
    mutations.push({ action: 'remove', key });
  }
  for (const [key, value] of [...desired].sort(([a], [b]) => a.localeCompare(b))) {
    if (next[key] === value) continue;
    next[key] = value;
    mutations.push({ action: 'set', key, value });
  }

  const managed = [...desired.keys()].sort();
  if (mutations.length === 0) return { ...unchanged(), managed };
  const { skillOverrides: _previous, ...rest } = settings;
  return {
    nextSettings: Object.keys(next).length > 0 ? { ...settings, skillOverrides: next } : rest,
    managed,
    mutations,
    collisions: [],
  };
}
