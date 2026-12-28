import { z } from 'zod';
import { validateSafeSegment } from './install-settings-paths';

export interface PluginDependencyPolicy {
  version: 1;
  requiredPlugins: string[];
  dependencies: Record<string, string[]>;
}

export interface ResolvedPluginSelection {
  requiredBasePlugins: string[];
  optionalPlugins: string[];
  requestedPlugins: string[];
  resolvedPlugins: string[];
}

const PolicySchema = z.object({
  version: z.literal(1),
  requiredPlugins: z.array(z.string()),
  dependencies: z.record(z.string(), z.array(z.string())),
}).strict();

function sortedUnique(values: string[], label: string): string[] {
  const seen = new Set<string>();
  for (const value of values) {
    validateSafeSegment(value, label);
    if (seen.has(value)) throw new Error(`Duplicate ${label}: ${value}`);
    seen.add(value);
  }
  return [...seen].sort();
}

function validateManifestPluginNames(manifestPluginNames: string[]): string[] {
  return sortedUnique(manifestPluginNames, 'manifest plugin id');
}

function validateGraph(policy: PluginDependencyPolicy, manifestPluginNames: string[]): void {
  const manifestIds = new Set(validateManifestPluginNames(manifestPluginNames));
  for (const plugin of policy.requiredPlugins) {
    if (!manifestIds.has(plugin)) throw new Error(`Required plugin is missing from .specify/plugins/manifest.json: ${plugin}`);
  }

  for (const [plugin, dependencies] of Object.entries(policy.dependencies).sort(([a], [b]) => a.localeCompare(b))) {
    validateSafeSegment(plugin, 'dependency plugin id');
    if (!manifestIds.has(plugin)) throw new Error(`Dependency plugin is missing from .specify/plugins/manifest.json: ${plugin}`);
    for (const dependency of dependencies) {
      if (!manifestIds.has(dependency)) throw new Error(`Dependency is missing from .specify/plugins/manifest.json: ${plugin} -> ${dependency}`);
      if (dependency === plugin) throw new Error(`Plugin dependency cannot reference itself: ${plugin}`);
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (plugin: string, chain: string[]): void => {
    if (visiting.has(plugin)) throw new Error(`Plugin dependency cycle: ${[...chain, plugin].join(' -> ')}`);
    if (visited.has(plugin)) return;
    visiting.add(plugin);
    for (const dependency of policy.dependencies[plugin] ?? []) {
      visit(dependency, [...chain, plugin]);
    }
    visiting.delete(plugin);
    visited.add(plugin);
  };
  for (const plugin of [...manifestIds].sort()) visit(plugin, []);
}

export function parsePluginDependencyPolicy(input: unknown, manifestPluginNames: string[]): PluginDependencyPolicy {
  const parsed = PolicySchema.safeParse(input);
  if (!parsed.success) throw new Error(`Invalid plugin dependency policy: ${parsed.error.message}`);
  const policy: PluginDependencyPolicy = {
    version: parsed.data.version,
    requiredPlugins: sortedUnique(parsed.data.requiredPlugins, 'required plugin id'),
    dependencies: Object.fromEntries(Object.entries(parsed.data.dependencies).map(([plugin, dependencies]) => [
      plugin,
      sortedUnique(dependencies, `dependency of ${plugin}`),
    ])),
  };
  validateGraph(policy, manifestPluginNames);
  return policy;
}

function dependencyClosure(policy: PluginDependencyPolicy, roots: string[]): string[] {
  const visited = new Set<string>();
  const worklist = [...roots].sort();
  for (let index = 0; index < worklist.length; index += 1) {
    const plugin = worklist[index]!;
    if (visited.has(plugin)) continue;
    visited.add(plugin);
    for (const dependency of policy.dependencies[plugin] ?? []) {
      if (!visited.has(dependency)) worklist.push(dependency);
    }
  }
  return [...visited].sort();
}

export function resolvePluginSelection(
  policy: PluginDependencyPolicy,
  manifestPluginNames: string[],
  requestedPlugins: string[],
): ResolvedPluginSelection {
  const manifestIds = validateManifestPluginNames(manifestPluginNames);
  const validatedPolicy = parsePluginDependencyPolicy(policy, manifestIds);
  const manifestSet = new Set(manifestIds);
  const requested = sortedUnique(requestedPlugins, 'requested plugin id');
  for (const plugin of requested) {
    if (!manifestSet.has(plugin)) throw new Error(`Requested plugin is missing from .specify/plugins/manifest.json: ${plugin}`);
  }

  const requiredBasePlugins = dependencyClosure(validatedPolicy, validatedPolicy.requiredPlugins);
  const base = new Set(requiredBasePlugins);
  const requestedOptionalPlugins = requested.filter((plugin) => !base.has(plugin));
  return {
    requiredBasePlugins,
    optionalPlugins: manifestIds.filter((plugin) => !base.has(plugin)),
    requestedPlugins: requestedOptionalPlugins,
    resolvedPlugins: dependencyClosure(validatedPolicy, [...requiredBasePlugins, ...requestedOptionalPlugins]),
  };
}
