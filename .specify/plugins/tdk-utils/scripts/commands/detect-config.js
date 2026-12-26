import {
  __require,
  Command,
  findConfigFile,
  parseConfig,
  parseConfigRaw,
  detectConfig,
  loadFeatureEnv,
  readTestApiConfig,
  getRepoRoot,
  formatAgentJson,
  writeAgentJson
} from "../chunks/detect-config-78yy05b5.js";

// .specify/scripts/ts/src/commands/detect-config.ts
var TRACKER_FORMAT_ERROR = 'tracker is now a free-text declaration; rewrite it as a string, for example "use skill gh-community:gh-cli — repo sample-org/sample-repo"';
function readTrackerEnvelope(configFile) {
  const raw = configFile ? parseConfigRaw(configFile).raw : null;
  if (!raw || typeof raw !== "object" || !("tracker" in raw))
    return { trackerConfig: null, trackerConfigError: null };
  const declaration = raw.tracker;
  if (typeof declaration === "string" && declaration.trim().length > 0) {
    return { trackerConfig: declaration, trackerConfigError: null };
  }
  return { trackerConfig: null, trackerConfigError: TRACKER_FORMAT_ERROR };
}
function createDetectConfigCommand() {
  return new Command("detect").description("Detect .specify config and resolve workspace/module").option("--sub-workspace <name>", "Target sub-workspace").option("--module <name>", "Target module within sub-workspace").action((opts) => {
    const root = getRepoRoot();
    const result = detectConfig({
      configAnchor: root,
      cwd: process.cwd(),
      subWorkspace: opts.subWorkspace,
      module: opts.module
    });
    const configFile = findConfigFile(root);
    const { config } = configFile ? parseConfig(configFile) : { config: null };
    const output = {
      ...result,
      featureEnv: loadFeatureEnv(configFile ?? undefined),
      testConfig: readTestApiConfig(config ?? undefined),
      ...readTrackerEnvelope(configFile)
    };
    if (result.error) {
      process.stdout.write(formatAgentJson(output));
      process.exit(1);
    }
    writeAgentJson(output);
  });
}
if (__require.main == __require.module) {
  createDetectConfigCommand().parse();
}
export {
  createDetectConfigCommand
};
