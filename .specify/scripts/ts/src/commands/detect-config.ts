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
const TRACKER_FORMAT_ERROR =
  'tracker is now a free-text declaration; rewrite it as a string, for example "use skill gh-community:gh-cli — repo sample-org/sample-repo"';

/**
 * Tracker declaration as the raw file states it. The main schema parses an invalid value as absent,
 * so the error has to come from the raw value or a broken declaration would look like no declaration.
 */
function readTrackerEnvelope(configFile: string | null): { trackerConfig: string | null; trackerConfigError: string | null } {
  const raw = configFile ? parseConfigRaw(configFile).raw : null;
  if (!raw || typeof raw !== 'object' || !('tracker' in raw)) return { trackerConfig: null, trackerConfigError: null };
  const declaration = raw.tracker;
  if (typeof declaration === 'string' && declaration.trim().length > 0) {
    return { trackerConfig: declaration, trackerConfigError: null };
  }
  return { trackerConfig: null, trackerConfigError: TRACKER_FORMAT_ERROR };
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
