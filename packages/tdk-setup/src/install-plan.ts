import * as fs from 'node:fs';
import * as path from 'node:path';
import { sha256Buffer, sha256File } from './checksum';
import { discoverClaudeRuleFiles } from './claude-rule-files';
import { classifyFile } from './file-write-plan';
import { buildHookMerge } from './hook-merge';
import { settingsPathFor } from './install-settings';
import { planLegacyHooksJsonInspection } from './legacy-hooks-json-cleanup';
import { manifestPathFor } from './manifest-store';
import { isPluginScriptBundlePath, rewriteBundleText } from './bundle-prefix-rewrite';
import { buildPrefixRewriteMap, transformFileContent, transformTargetRelativePath } from './prefix-transform';
import { buildRuntimeAssetMap, transformRuntimeAssetContent } from './runtime-asset-transform';
import { assertSafeClaudeTargetRelativePath, normalizeTargetRelativePath, posixTargetPath } from './target-relative-path';
import { buildSkillOverridesMerge } from './skill-overrides';
import { pickPluginVersions, optionalVersionFields, readPayloadTdkVersion, readSourceTdkVersion } from './tdk-version';
import { harnessAllowedRoots, legacyOwnershipManifestPath, validateHarnessTargetPath, validateInstallPlanTargets } from './target-path-safety';
import type {
  BuildPlanInput,
  Collision,
  DiscoveredPluginFile,
  HarnessInstallManifest,
  InstallPlan,
  ManagedFile,
  PlannedRemoval,
  PlannedWrite,
  RequiredPrompt,
  TransformedPluginFile,
} from './types';

/** Legacy manifest path when it exists and is safe to remove; an unsafe path becomes a warning. */
function planLegacyManifestRemoval(consumerRoot: string, warnings: string[]): string | undefined {
  const legacyPath = legacyOwnershipManifestPath(consumerRoot);
  try {
    const stat = fs.lstatSync(legacyPath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      warnings.push('Legacy ownership manifest will be left in place: it is not a regular file');
      return undefined;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    warnings.push(`Legacy ownership manifest will be left in place: ${(error as Error).message}`);
    return undefined;
  }
  try {
    validateHarnessTargetPath({
      consumerRoot,
      targetPath: legacyPath,
      allowedRoots: harnessAllowedRoots(consumerRoot, 'claude'),
      label: 'Legacy ownership manifest',
    });
    return legacyPath;
  } catch (error) {
    warnings.push(`Legacy ownership manifest will be left in place: ${(error as Error).message}`);
    return undefined;
  }
}

function nowIso(): string { return new Date().toISOString(); }

function byTarget<T extends { targetRelativePath: string }>(a: T, b: T): number {
  return a.targetRelativePath.localeCompare(b.targetRelativePath);
}

function targetPath(consumerRoot: string, targetRelativePath: string): string {
  return path.join(consumerRoot, normalizeTargetRelativePath(targetRelativePath));
}

function verifySourceBytes(file: DiscoveredPluginFile): Buffer {
  const stat = fs.lstatSync(file.sourcePath);
  if (stat.isSymbolicLink()) throw new Error(`Refusing symlinked plugin source file: ${file.sourceRelativePath}`);
  if (!stat.isFile()) throw new Error(`Plugin source is not a file: ${file.sourceRelativePath}`);
  const content = fs.readFileSync(file.sourcePath);
  if (sha256Buffer(content) !== file.sourceChecksum) {
    throw new Error(`Source checksum mismatch for ${file.sourceRelativePath}`);
  }
  return content;
}

function previousByTarget(previous: ManagedFile[]): Map<string, ManagedFile> {
  return new Map(previous.map((file) => [file.targetRelativePath, file]));
}

function normalizePreviousManagedFiles(previous: ManagedFile[]): ManagedFile[] {
  return previous.map((file) => ({
    ...file,
    targetRelativePath: assertSafeClaudeTargetRelativePath(file.targetRelativePath, 'managed target path'),
  }));
}

function planRemovals(consumerRoot: string, previous: HarnessInstallManifest, desiredTargets: Set<string>): { removals: PlannedRemoval[]; collisions: Collision[] } {
  const removals: PlannedRemoval[] = [];
  const collisions: Collision[] = [];

  for (const oldFile of previous.managedFiles) {
    if (desiredTargets.has(oldFile.targetRelativePath)) continue;
    const currentPath = targetPath(consumerRoot, oldFile.targetRelativePath);
    if (!fs.existsSync(currentPath)) continue;
    const stat = fs.lstatSync(currentPath);
    if (!stat.isFile()) {
      collisions.push({ kind: 'directory-file-conflict', path: currentPath, message: `Managed target is not a file: ${oldFile.targetRelativePath}` });
      continue;
    }
    const currentChecksum = sha256File(currentPath);
    if (currentChecksum !== oldFile.installedChecksum) {
      collisions.push({ kind: 'managed-drift', path: currentPath, message: `Deselected managed file drifted and will not be removed: ${oldFile.targetRelativePath}` });
      continue;
    }
    removals.push({ targetPath: currentPath, targetRelativePath: oldFile.targetRelativePath, previous: oldFile });
  }

  return { removals: removals.sort(byTarget), collisions };
}

export function buildClaudeInstallPlan(input: BuildPlanInput): InstallPlan {
  const previous = input.previousManifest;
  const previousManagedFiles = normalizePreviousManagedFiles(previous.managedFiles);
  const normalizedPrevious: HarnessInstallManifest = { ...previous, managedFiles: previousManagedFiles };
  const targetDir = input.targetDir ?? '.claude';
  const claudeSettingsPath = input.settingsPath ?? posixTargetPath(targetDir, 'settings.json');
  const previousMap = previousByTarget(previousManagedFiles);
  const writes: PlannedWrite[] = [];
  const collisions: Collision[] = [];
  const prompts: RequiredPrompt[] = [];
  const warnings: string[] = [];
  const desiredTargets = new Set<string>();
  const transformSettings = {
    sourcePrefix: input.sourcePrefix ?? 'tdk-',
    targetPrefix: input.targetPrefix ?? 'tdk-',
  };
  const rewrite = input.rewrite ?? { paths: true, textFiles: true, hooks: true };
  const rewriteMap = buildPrefixRewriteMap(input.rewritePlugins ?? input.plugins, transformSettings);
  const verifiedFiles = input.plugins.flatMap((plugin) => plugin.files.map((file) => ({
    ...file,
    sourceContent: verifySourceBytes(file),
    targetRelativePath: normalizeTargetRelativePath(
      rewrite.paths ? transformTargetRelativePath(file.targetRelativePath, transformSettings) : file.targetRelativePath,
    ),
  })));
  const runtimeAssetMap = buildRuntimeAssetMap(verifiedFiles);
  const selectedPluginFiles: TransformedPluginFile[] = verifiedFiles.map((file) => {
    const runtimeContent = transformRuntimeAssetContent(file, file.sourceContent, runtimeAssetMap);
    const textSettings = rewrite.textFiles ? transformSettings : { sourcePrefix: transformSettings.sourcePrefix, targetPrefix: transformSettings.sourcePrefix };
    // Generated script bundles are branded like the .specify source they replace; skills, agents and hooks use the blanket rewrite.
    const content = isPluginScriptBundlePath(file.sourceRelativePath)
      ? Buffer.from(rewriteBundleText(runtimeContent.toString('utf-8'), textSettings), 'utf-8')
      : transformFileContent(file.sourcePath, runtimeContent, textSettings);
    if (sha256File(file.sourcePath) !== file.sourceChecksum) {
      throw new Error(`Source changed while planning: ${file.sourceRelativePath}`);
    }
    return {
      ...file,
      installedChecksum: sha256Buffer(content),
      content,
    };
  });
  const selectedFiles = [
    ...selectedPluginFiles,
    ...discoverClaudeRuleFiles(input, transformSettings, rewrite.textFiles),
  ];

  const seenTargets = new Map<string, TransformedPluginFile>();
  for (const file of selectedFiles) {
    const existing = seenTargets.get(file.targetRelativePath);
    if (existing) {
      collisions.push({
        kind: 'unmanaged-target-exists',
        path: targetPath(input.consumerRoot, file.targetRelativePath),
        plugin: file.plugin,
        message: `Duplicate transformed target path: ${file.targetRelativePath} from ${existing.plugin} and ${file.plugin}`,
      });
    } else {
      seenTargets.set(file.targetRelativePath, file);
    }
  }

  const uniqueSelectedFiles = [...seenTargets.values()];
  for (const file of uniqueSelectedFiles) {
    desiredTargets.add(file.targetRelativePath);
    const result = classifyFile({
      consumerRoot: input.consumerRoot,
      targetDir,
      file,
      previous: previousMap.get(file.targetRelativePath),
    });
    if (result.write) writes.push(result.write);
    if (result.collision) collisions.push(result.collision);
    if (result.prompt) prompts.push(result.prompt);
  }

  const removalPlan = planRemovals(input.consumerRoot, normalizedPrevious, desiredTargets);
  collisions.push(...removalPlan.collisions);
  const legacyHooksJsonPlan = planLegacyHooksJsonInspection(input, previousMap);
  collisions.push(...legacyHooksJsonPlan.collisions);
  prompts.push(...legacyHooksJsonPlan.prompts);
  warnings.push(...legacyHooksJsonPlan.warnings);

  const pluginRoots = new Map(input.plugins.map((plugin) => [plugin.name, plugin.root]));
  const hookChecksums = new Map(input.plugins
    .filter((plugin) => plugin.hookConfigChecksum)
    .map((plugin) => [plugin.name, plugin.hookConfigChecksum!]));
  const hookMerge = buildHookMerge({
    consumerRoot: input.consumerRoot,
    selectedPlugins: input.selectedPlugins,
    pluginRoots,
    previousHooks: previous.managedHooks,
    settings: input.settings,
    rewriteMap: rewrite.hooks ? rewriteMap : new Map(),
    prefixSettings: rewrite.hooks ? transformSettings : { sourcePrefix: transformSettings.sourcePrefix, targetPrefix: transformSettings.sourcePrefix },
    hookChecksums,
  });
  collisions.push(...hookMerge.collisions);
  const skillOverrides = buildSkillOverridesMerge({
    settings: hookMerge.nextSettings,
    sourceOverrides: input.skillOverrides ?? {},
    plugins: input.plugins,
    renameSkill: (name) => (rewrite.textFiles ? rewriteMap.get(name) ?? name : name),
    previousManaged: previous.managedSkillOverrides ?? [],
  });
  collisions.push(...skillOverrides.collisions);

  const managedFiles: ManagedFile[] = uniqueSelectedFiles.map((file) => ({
    plugin: file.plugin,
    sourceRelativePath: file.sourceRelativePath,
    targetRelativePath: file.targetRelativePath,
    sourceChecksum: file.sourceChecksum,
    installedChecksum: file.installedChecksum,
  })).sort(byTarget);

  const nextManifest: HarnessInstallManifest = {
    version: 1,
    harness: 'claude',
    selectedPlugins: [...input.selectedPlugins].sort(),
    installerVersion: input.installerVersion ?? readSourceTdkVersion(),
    installedAt: nowIso(),
    managedFiles,
    managedHooks: hookMerge.managedHooks,
    ...(skillOverrides.managed.length > 0 ? { managedSkillOverrides: skillOverrides.managed } : {}),
    ...optionalVersionFields({
      tdkVersion: readPayloadTdkVersion(input.consumerRoot),
      pluginVersions: pickPluginVersions(
        Object.fromEntries(input.plugins.map((plugin) => [plugin.name, plugin])),
        input.selectedPlugins,
      ),
    }),
  };
  const legacyManifestPath = planLegacyManifestRemoval(input.consumerRoot, warnings);

  const plan: InstallPlan = {
    harness: 'claude',
    consumerRoot: input.consumerRoot,
    selectedPlugins: [...input.selectedPlugins].sort(),
    targetDir,
    claudeSettingsPath,
    manifestPath: manifestPathFor(input.consumerRoot, 'claude'),
    installSettingsPath: input.installSettingsPath ?? (input.nextInstallSettings ? settingsPathFor(input.consumerRoot) : undefined),
    writes: writes.sort(byTarget),
    removals: removalPlan.removals,
    hookMutations: hookMerge.mutations,
    collisions,
    prompts,
    warnings,
    nextManifest,
    skillOverrideMutations: skillOverrides.mutations,
    nextSettings: skillOverrides.nextSettings,
    hookSettingsChanged: hookMerge.settingsChanged,
    settingsChanged: hookMerge.settingsChanged || skillOverrides.mutations.length > 0,
    nextInstallSettings: input.nextInstallSettings,
    installSettingsChanged: input.nextInstallSettings !== undefined,
    migration: input.migration,
    ...(legacyManifestPath === undefined ? {} : { legacyManifestPath }),
    operationStamp: nowIso().replace(/[:.]/g, '-'),
  };
  validateInstallPlanTargets(plan);
  return plan;
}
