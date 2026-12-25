import {
  findConfigFile,
  createResolveContext,
  hostOf,
  realpathOrSelf,
  parseConfig,
  runGit,
  gitToplevel
} from "./archive-9yq52g7m.js";

// .specify/scripts/ts/src/utils/common.ts
import { resolve, join } from "node:path";

// .specify/scripts/ts/src/utils/path-within.ts
import { relative, isAbsolute, sep } from "node:path";
function isWithin(ancestor, descendant) {
  if (ancestor === descendant)
    return true;
  const rel = relative(ancestor, descendant);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}
function toPosixPath(path) {
  return sep === "/" ? path : path.split(sep).join("/");
}
function repoRelativePath(root, target) {
  return toPosixPath(relative(root, target));
}

// .specify/scripts/ts/src/utils/common.ts
var FEATURE_ENV_DEFAULTS = {
  prefixList: "feat",
  defaultFolder: "feature",
  mainBranch: "master",
  specsRoot: ".specify",
  ticketFormat: "^([a-zA-Z]+/)?([a-zA-Z]+)-([0-9]+)$",
  hookTimeout: 30,
  hookFailBehavior: "exit",
  validationHook: ""
};
function loadFeatureEnv(configPath) {
  const path = configPath === undefined ? findConfigFile() : configPath;
  if (!path)
    return { ...FEATURE_ENV_DEFAULTS };
  const { config } = parseConfig(path);
  if (!config)
    return { ...FEATURE_ENV_DEFAULTS };
  return {
    prefixList: config.git?.prefixList ?? FEATURE_ENV_DEFAULTS.prefixList,
    defaultFolder: config.specs?.defaultFolder ?? FEATURE_ENV_DEFAULTS.defaultFolder,
    mainBranch: config.git?.mainBranch ?? FEATURE_ENV_DEFAULTS.mainBranch,
    specsRoot: config.specs?.root ?? FEATURE_ENV_DEFAULTS.specsRoot,
    ticketFormat: config.specs?.ticketFormat ?? FEATURE_ENV_DEFAULTS.ticketFormat,
    hookTimeout: config.validation?.timeout ?? FEATURE_ENV_DEFAULTS.hookTimeout,
    hookFailBehavior: config.validation?.failBehavior ?? FEATURE_ENV_DEFAULTS.hookFailBehavior,
    validationHook: config.validation?.hook ?? FEATURE_ENV_DEFAULTS.validationHook
  };
}
function readTestApiConfig(config) {
  const defaults = {
    found: false,
    outputDir: "tests/api",
    authStrategy: "bearer",
    baseUrlEnv: "API_BASE_URL",
    tokenEnv: "API_TOKEN"
  };
  const testApi = config?.test?.api;
  if (!testApi)
    return defaults;
  return {
    found: true,
    outputDir: testApi.outputDir ?? testApi.output_dir ?? defaults.outputDir,
    authStrategy: testApi.authStrategy ?? testApi.auth_strategy ?? defaults.authStrategy,
    baseUrlEnv: testApi.baseUrlEnv ?? testApi.base_url_env ?? defaults.baseUrlEnv,
    tokenEnv: testApi.tokenEnv ?? testApi.token_env ?? defaults.tokenEnv
  };
}
function getRepoRoot() {
  const ctx = createResolveContext();
  const envRaw = process.env.CLAUDE_PROJECT_DIR;
  const envPath = envRaw ? realpathOrSelf(envRaw) : null;
  const envHost = envPath === null ? null : hostOf(envPath, ctx);
  const cwdPath = realpathOrSelf(process.cwd());
  const cwdHost = hostOf(cwdPath, ctx);
  if (envHost !== null && cwdHost !== null) {
    if (envHost === cwdHost)
      return envHost;
    if (isWithin(envHost, cwdHost))
      return cwdHost;
    if (isWithin(cwdHost, envHost))
      return envHost;
    return envHost;
  }
  if (cwdHost !== null) {
    if (envPath === null)
      return cwdHost;
    return isWithin(envPath, cwdHost) ? cwdHost : envPath;
  }
  if (envHost !== null)
    return envHost;
  if (envPath !== null)
    return envPath;
  try {
    return gitToplevel(cwdPath);
  } catch {
    return process.cwd();
  }
}
function getFeaturePaths(featureDir, repoRoot, taskId) {
  let hasGit = false;
  try {
    runGit(["rev-parse", "--show-toplevel"], { cwd: repoRoot });
    hasGit = true;
  } catch {}
  return {
    repoRoot,
    taskId,
    hasGit,
    featureDir,
    featureSpec: join(featureDir, "spec.md"),
    implPlan: join(featureDir, "plan.md"),
    tasks: join(featureDir, "tasks.md"),
    research: join(featureDir, "research.md"),
    dataModel: join(featureDir, "data-model.md"),
    quickstart: join(featureDir, "quickstart.md"),
    contractsDir: join(featureDir, "contracts")
  };
}

export { isWithin, repoRelativePath, loadFeatureEnv, readTestApiConfig, getRepoRoot, getFeaturePaths };
