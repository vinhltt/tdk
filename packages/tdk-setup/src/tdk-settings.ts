import * as fs from 'node:fs';
import * as path from 'node:path';
import { z } from 'zod';
import { sha256Buffer } from './checksum';
import { parsePluginDependencyPolicy, type PluginDependencyPolicy } from './plugin-dependencies';

export const TDK_SETTINGS_RELATIVE_PATH = '.specify/plugins/tdk-settings.json';
export const SKILL_OVERRIDE_VALUES = ['on', 'name-only', 'user-invocable-only', 'off'] as const;
export type SkillOverrideValue = (typeof SKILL_OVERRIDE_VALUES)[number];

const TdkSettingsSchema = z.object({
  version: z.literal(1),
  plugins: z.object({}).passthrough(),
  harnesses: z.object({
    claude: z.object({
      skillOverrides: z.record(z.string(), z.enum(SKILL_OVERRIDE_VALUES)).optional(),
    }).passthrough().optional(),
  }).passthrough().optional(),
}).passthrough();
const ReleaseManifestSchema = z.object({
  algorithm: z.literal('sha256'),
  files: z.record(z.string(), z.object({
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    size: z.number().int().nonnegative(),
  }).passthrough()),
}).passthrough();

export interface TdkSettings {
  policy: PluginDependencyPolicy;
  claudeSkillOverrides: Record<string, SkillOverrideValue>;
}

export function loadTdkSettings(consumerRoot: string, manifestPluginNames: string[]): TdkSettings {
  const settingsPath = path.join(consumerRoot, TDK_SETTINGS_RELATIVE_PATH);
  const releaseManifestPath = path.join(consumerRoot, '.specify', 'release-manifest.json');
  if (!fs.existsSync(settingsPath) || !fs.existsSync(releaseManifestPath)) {
    throw new Error(`Missing TDK settings integrity data at ${settingsPath}. Rerun distribute.sh to sync the consumer payload.`);
  }

  let releaseManifest: z.infer<typeof ReleaseManifestSchema>;
  try {
    releaseManifest = ReleaseManifestSchema.parse(JSON.parse(fs.readFileSync(releaseManifestPath, 'utf-8')));
  } catch (error) {
    throw new Error(`Invalid release manifest at ${releaseManifestPath}: ${(error as Error).message}`);
  }
  const expected = releaseManifest.files[TDK_SETTINGS_RELATIVE_PATH];
  if (!expected) {
    throw new Error(`Release manifest is missing integrity data for ${TDK_SETTINGS_RELATIVE_PATH}. Rerun distribute.sh to sync the consumer payload.`);
  }

  const bytes = fs.readFileSync(settingsPath);
  if (bytes.length !== expected.size || sha256Buffer(bytes) !== expected.sha256) {
    throw new Error(`TDK settings checksum mismatch at ${settingsPath}. Rerun distribute.sh to sync the consumer payload.`);
  }
  try {
    const data = TdkSettingsSchema.parse(JSON.parse(bytes.toString('utf-8')));
    return {
      policy: parsePluginDependencyPolicy({ version: 1, ...data.plugins }, manifestPluginNames),
      claudeSkillOverrides: { ...(data.harnesses?.claude?.skillOverrides ?? {}) },
    };
  } catch (error) {
    throw new Error(`Invalid TDK settings at ${settingsPath}: ${(error as Error).message}`);
  }
}
