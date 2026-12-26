const fs = require('fs');
const path = require('path');

const SPECKIT_DEFAULTS = {
  name: '',
  architecture: { type: 'unknown' },
  docs: { path: '.specify/configurations' },
  subWorkspaces: [],
  git: { mainBranch: 'develop', prefixList: '' },
  specs: { root: '.specify', defaultFolder: 'specs', ticketFormat: '' },
  logLevel: 'Information',
  rules: { path: '.specify/rules' },
  hooks: { disabled: [] }
};

function deepCloneDefaults(cwd = process.cwd()) {
  return {
    name: path.basename(cwd),
    architecture: { ...SPECKIT_DEFAULTS.architecture },
    docs: { ...SPECKIT_DEFAULTS.docs },
    subWorkspaces: [],
    git: { ...SPECKIT_DEFAULTS.git },
    specs: { ...SPECKIT_DEFAULTS.specs },
    logLevel: SPECKIT_DEFAULTS.logLevel,
    rules: { ...SPECKIT_DEFAULTS.rules },
    hooks: { ...SPECKIT_DEFAULTS.hooks }
  };
}

function isPlainObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (isPlainObj(result[key]) && isPlainObj(source[key])) {
      result[key] = deepMerge(result[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Finds the project root containing .specify/.specify.json.
 * @param {string} [startDir] - Directory to search from. Defaults to cwd.
 * @returns {string} Project root directory path.
 * @throws {Error} If .specify.json not found (or only .yaml found).
 */
function findSpecifyConfig(startDir) {
  const dir = startDir || process.cwd();
  const jsonPath = path.join(dir, '.specify', '.specify.json');
  if (fs.existsSync(jsonPath)) return dir;
  // Check yaml for helpful error
  const yamlPath = path.join(dir, '.specify', '.specify.yaml');
  if (fs.existsSync(yamlPath)) {
    throw new Error('speckit: found .specify.yaml but .specify.json is required. Convert .specify/.specify.yaml to .specify/.specify.json (same keys, JSON syntax) and remove the yaml file.');
  }
  throw new Error('speckit: .specify/.specify.json not found.');
}

/**
 * Loads and merges .specify.json with defaults. Returns config with __workspaceRoot.
 * @param {string} [startDir] - Directory to search from. Defaults to cwd.
 * @param {{ strict?: boolean }} [options] - `strict: true` rethrows instead of
 *   returning defaults, so a caller that must not track against a wrong config
 *   can fail closed. Non-strict behavior is unchanged.
 * @returns {object} Merged config object with __workspaceRoot property.
 */
function loadSpeckitConfig(startDir = process.cwd(), { strict = false } = {}) {
  try {
    const root = findSpecifyConfig(startDir);
    const jsonPath = path.join(root, '.specify', '.specify.json');
    const content = fs.readFileSync(jsonPath, 'utf8');
    const parsed = JSON.parse(content);
    if (strict && !isPlainObj(parsed)) {
      throw new Error('speckit: .specify/.specify.json must contain a JSON object.');
    }
    return { ...deepMerge(deepCloneDefaults(root), parsed), __workspaceRoot: root };
  } catch (err) {
    if (strict) throw err;
    process.stderr.write(err.message + '\n');
    return { ...deepCloneDefaults(startDir), __workspaceRoot: path.resolve(startDir) };
  }
}

/**
 * Resolve the project root that owns configuration and specs.
 * `CLAUDE_PROJECT_DIR` wins; only an absent variable falls back to the
 * project root this process was launched from. `payload.cwd` is an activity
 * location and never selects configuration.
 * @returns {string|null} Canonical project root, or null when untrustworthy.
 */
function resolveTrustedProjectRoot() {
  const explicit = process.env.CLAUDE_PROJECT_DIR;
  const candidate = typeof explicit === 'string' && explicit.trim().length > 0
    ? explicit.trim()
    : process.cwd();

  if (!path.isAbsolute(candidate)) return null;

  try {
    const canonical = fs.realpathSync.native(candidate);
    if (!fs.statSync(canonical).isDirectory()) return null;
    if (!fs.statSync(path.join(canonical, '.specify', '.specify.json')).isFile()) return null;
    return canonical;
  } catch (_) {
    return null;
  }
}

/**
 * Canonical form of an absolute path whose tail may not exist yet (a file a Write
 * call is about to create): the deepest existing ancestor goes through realpath and
 * the missing segments are appended unchanged. Hooks compare tool and activity paths
 * with the canonical project root, and the same directory can be named through a
 * symlink or, on Windows, an 8.3 short name (C:\Users\RUNNER~1) that realpath expands.
 * @param {string} target - Absolute path.
 * @returns {string} Canonical path, or `target` unchanged when it is not absolute or cannot be resolved.
 */
function canonicalizePath(target) {
  if (typeof target !== 'string' || !path.isAbsolute(target)) return target;
  const missing = [];
  let current = path.resolve(target);
  for (;;) {
    try {
      return path.join(fs.realpathSync.native(current), ...missing);
    } catch (_) {
      const parent = path.dirname(current);
      if (parent === current) return target;
      missing.unshift(path.basename(current));
      current = parent;
    }
  }
}

/**
 * Returns the directory whose config a hook must use. The harness runs hooks in the session's
 * current directory, which can be a sub-workspace without its own `.specify/`.
 * @returns {string} Trusted project root, or cwd when there is none.
 */
function resolveHookConfigRoot() {
  return resolveTrustedProjectRoot() || process.cwd();
}

function normalizeSlashes(value) {
  return String(value || '').replace(/\\/g, '/');
}

/**
 * Detects which sub-workspace the current directory belongs to.
 * @param {string} cwd - Current working directory.
 * @param {Array<{path: string}>} [subWorkspaces] - Sub-workspace definitions from config.
 * @returns {object|null} Matching workspace object or null.
 */
function detectActiveWorkspace(cwd, subWorkspaces = []) {
  const normalizedCwd = normalizeSlashes(cwd || process.cwd());
  for (const ws of subWorkspaces) {
    const wsPath = normalizeSlashes(ws.path);
    if (!wsPath) continue;
    if (normalizedCwd.endsWith(`/${wsPath}`) || normalizedCwd.includes(`/${wsPath}/`)) {
      return ws;
    }
  }
  return null;
}

/**
 * Returns the workspace root directory from config.
 * @param {object} config - Speckit config object.
 * @param {string} [cwd] - Fallback directory. Defaults to cwd.
 * @returns {string} Workspace root path.
 */
function getWorkspaceRoot(config, cwd = process.cwd()) {
  return config.__workspaceRoot || cwd;
}

/**
 * Returns the absolute path to the specs directory.
 * @param {object} config - Speckit config object.
 * @param {string} [cwd] - Fallback directory. Defaults to cwd.
 * @returns {string} Specs directory path.
 */
function getSpecsPath(config, cwd = process.cwd()) {
  const root = getWorkspaceRoot(config, cwd);
  return path.join(root, config.specs.root, config.specs.defaultFolder);
}

/**
 * Returns the absolute path to the configurations/docs directory.
 * @param {object} config - Speckit config object.
 * @param {string} [cwd] - Fallback directory. Defaults to cwd.
 * @returns {string} Configurations directory path.
 */
function getConfigurationsPath(config, cwd = process.cwd()) {
  const root = getWorkspaceRoot(config, cwd);
  return path.join(root, config.docs.path);
}

const DEFAULT_MEMORY_PATH = '.specify/memory';
// Control characters (C0, C1, line/paragraph separators), backslash, quotes, and shell
// metacharacters are never valid in memory.path.
const FORBIDDEN_MEMORY_PATH_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\\`$"';&|<>]/;

/**
 * Returns `memory.path` exactly as configured, or the default when it is unset or unusable.
 * @param {object} config - Speckit config object.
 * @returns {string} Configured memory path, relative or absolute.
 */
function getConfiguredMemoryPath(config) {
  const configured = config && config.memory && config.memory.path;
  if (typeof configured !== 'string' || !configured.trim() || FORBIDDEN_MEMORY_PATH_CHARS.test(configured)) {
    return DEFAULT_MEMORY_PATH;
  }
  return configured;
}

/**
 * Returns the absolute path to the memory directory.
 * @param {object} config - Speckit config object.
 * @param {string} [cwd] - Fallback directory. Defaults to cwd.
 * @returns {string} Memory directory path.
 */
function getMemoryPath(config, cwd = process.cwd()) {
  const root = getWorkspaceRoot(config, cwd);
  return path.resolve(root, getConfiguredMemoryPath(config));
}

/**
 * Returns the absolute path to a sub-workspace's rules directory.
 *
 * Keyed by sub-workspace name, not path, so a sub-workspace at apps/web keeps a
 * flat docs directory named web. This mirrors subWorkspaceDocsDir() in
 * .specify/scripts/ts/src/utils/config.ts, which the hook runtime cannot import;
 * the two are pinned together by tests/utils/sub-workspace-docs-dir-parity.test.ts.
 *
 * @param {object} config - Speckit config object.
 * @param {{ name: string }} workspace - Sub-workspace definition.
 * @param {string} [cwd] - Fallback directory. Defaults to cwd.
 * @returns {string|null} Rules directory path or null if workspace has no name.
 */
function getSubWorkspaceRulesPath(config, workspace, cwd = process.cwd()) {
  if (!workspace?.name) return null;
  const root = getWorkspaceRoot(config, cwd);
  return path.join(root, config.docs.path, 'sub-workspaces', workspace.name, 'rules');
}

module.exports = {
  SPECKIT_DEFAULTS,
  findSpecifyConfig,
  findSpecifyRoot: findSpecifyConfig,  // deprecated alias
  loadSpeckitConfig,
  resolveTrustedProjectRoot,
  resolveHookConfigRoot,
  canonicalizePath,
  detectActiveWorkspace,
  getSpecsPath,
  getConfigurationsPath,
  getMemoryPath,
  getConfiguredMemoryPath,
  FORBIDDEN_MEMORY_PATH_CHARS,
  getSubWorkspaceRulesPath
};
