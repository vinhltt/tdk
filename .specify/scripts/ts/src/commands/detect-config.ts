// CLI: Config detection — thin wrapper over tdk
// Replaces: detect-config.sh (294L)

import { Command } from 'commander';
import {
  detectConfig,
  findConfigFile,
  parseConfig,
  parseConfigRaw,
  loadFeatureEnv,
  readTestApiConfig,
  formatAgentJson,
  writeAgentJson,
  getRepoRoot,
} from '../utils/index';
import { TrackerConfigSchema, type TrackerConfig } from '../utils/types';

/**
 * Tracker block as the raw file states it. The main schema parses an invalid block as absent, so
 * the reason has to come from the raw value or a broken block would look the same as no block.
 */
function readTrackerEnvelope(configFile: string | null): { trackerConfig: TrackerConfig | null; trackerConfigError: string | null } {
  const raw = configFile ? parseConfigRaw(configFile).raw : null;
  if (!raw || typeof raw !== 'object' || !('tracker' in raw)) return { trackerConfig: null, trackerConfigError: null };
  const parsed = TrackerConfigSchema.safeParse(raw.tracker);
  if (parsed.success) return { trackerConfig: parsed.data, trackerConfigError: null };
  const reason = parsed.error.issues
    .map((issue) => `${['tracker', ...issue.path].join('.')}: ${issue.message}`)
    .join('; ');
  return { trackerConfig: null, trackerConfigError: reason };
}

/** Create detect-config command for CLI registration */
export function createDetectConfigCommand(): Command {
  return new Command('detect')
    .description('Detect .specify config and resolve workspace/module')
    .option('--sub-workspace <name>', 'Target sub-workspace')
    .option('--module <name>', 'Target module within sub-workspace')
    .action((opts) => {
      // One root for the whole invocation: config discovery, the feature env and the reported
      // workspace all have to name the same artifact host, or the caller writes under one root
      // while reading under another.
      const root = getRepoRoot();
      const result = detectConfig({
        configAnchor: root,
        cwd: process.cwd(),
        subWorkspace: opts.subWorkspace,
        module: opts.module,
      });
      const configFile = findConfigFile(root);
      const { config } = configFile ? parseConfig(configFile) : { config: null };
      const output = {
        ...result,
        featureEnv: loadFeatureEnv(configFile ?? undefined),
        testConfig: readTestApiConfig(config ?? undefined),
        ...readTrackerEnvelope(configFile),
      };
      if (result.error) {
        process.stdout.write(formatAgentJson(output));
        process.exit(1);
      }
      writeAgentJson(output);
    });
}

// Standalone mode: bun src/commands/detect-config.ts
if (import.meta.main) {
  createDetectConfigCommand().parse();
}
