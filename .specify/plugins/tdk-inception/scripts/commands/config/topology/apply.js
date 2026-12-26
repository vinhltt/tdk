import {
  Command
} from "../../../chunks/diff-1q4nf3wh.js";
import {
  __require,
  stringType,
  unknownType,
  arrayType,
  objectType,
  SubWorkspaceSchema,
  ArchitectureSchema,
  SpecifyConfigSchema,
  runGit,
  getRepoRoot,
  writeAgentJson
} from "../../../chunks/diff-hsqbzzbj.js";

// .specify/scripts/ts/src/commands/config/topology/apply.ts
import { randomUUID as randomUUID2 } from "node:crypto";

// .specify/scripts/ts/src/utils/exit-codes.ts
var EXIT_SUCCESS = 0;
var EXIT_VALIDATION = 1;
var EXIT_STALE_PLAN = 2;
var EXIT_FAIL_CLOSED = 3;

class CliExitError extends Error {
  exitCode;
  failureGate;
  constructor(message, exitCode = EXIT_VALIDATION, failureGate) {
    super(message);
    this.name = "CliExitError";
    this.exitCode = exitCode;
    this.failureGate = failureGate;
  }
}
function getExitCode(error) {
  if (error instanceof CliExitError) {
    return error.exitCode;
  }
  return EXIT_VALIDATION;
}

// .specify/scripts/ts/src/commands/config/topology/apply-plan.ts
import { createHash, randomUUID } from "node:crypto";
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function hashBytes(value) {
  return createHash("sha256").update(value).digest("hex");
}
function canonicalize(value) {
  return JSON.stringify(sortForCanonicalJson(value));
}
function sortForCanonicalJson(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => sortForCanonicalJson(entry));
  }
  if (!isRecord(value)) {
    return value ?? null;
  }
  return Object.keys(value).sort().reduce((acc, key) => {
    acc[key] = sortForCanonicalJson(value[key]);
    return acc;
  }, {});
}
function findRawSubWorkspaceByName(rawSubWorkspaces, name) {
  if (!Array.isArray(rawSubWorkspaces)) {
    return;
  }
  const target = name.toLocaleLowerCase();
  return rawSubWorkspaces.find((entry) => isRecord(entry) && typeof entry.name === "string" && entry.name.toLocaleLowerCase() === target);
}
function mergeSubWorkspace(rawBefore, schemaSubWorkspace) {
  const rawSubWorkspace = findRawSubWorkspaceByName(rawBefore.subWorkspaces, schemaSubWorkspace.name);
  return {
    ...rawSubWorkspace ?? {},
    ...schemaSubWorkspace
  };
}
function mergeArchitecture(rawBefore, schemaAfter) {
  if (schemaAfter.architecture === undefined) {
    return isRecord(rawBefore.architecture) ? { ...rawBefore.architecture } : undefined;
  }
  return {
    ...isRecord(rawBefore.architecture) ? rawBefore.architecture : {},
    ...schemaAfter.architecture
  };
}
function mergeDerivedConfigIntoRawConfig(rawBefore, schemaAfter) {
  if (!isRecord(rawBefore)) {
    throw new Error("Raw config must be a JSON object");
  }
  const writeConfig = { ...rawBefore };
  const architecture = mergeArchitecture(rawBefore, schemaAfter);
  if (architecture === undefined) {
    delete writeConfig.architecture;
  } else {
    writeConfig.architecture = architecture;
  }
  if (schemaAfter.subWorkspaces !== undefined) {
    writeConfig.subWorkspaces = schemaAfter.subWorkspaces.map((entry) => mergeSubWorkspace(rawBefore, entry));
  } else {
    delete writeConfig.subWorkspaces;
  }
  return writeConfig;
}
function computePlanHash(input) {
  return hashBytes(canonicalize({
    rawBeforeHash: input.rawBeforeHash,
    writeConfig: input.writeConfig,
    topologyContentHash: input.topologyContentHash,
    topologyRealPath: input.topologyRealPath,
    workspaceRootRealPath: input.workspaceRootRealPath,
    configRealPath: input.configRealPath
  }));
}
function buildApplyPlan(input) {
  const rawBeforeHash = hashBytes(input.rawBeforeText);
  const writeConfig = mergeDerivedConfigIntoRawConfig(input.rawBefore, input.schemaAfter);
  const planHash = computePlanHash({
    rawBeforeHash,
    writeConfig,
    topologyContentHash: input.topologyContentHash,
    topologyRealPath: input.topologyRealPath,
    workspaceRootRealPath: input.workspaceRootRealPath,
    configRealPath: input.configRealPath
  });
  return {
    runId: input.runId ?? randomUUID(),
    planHash,
    rawBeforeHash,
    workspaceRootRealPath: input.workspaceRootRealPath,
    configPath: input.configPath,
    configRealPath: input.configRealPath,
    topologyPath: input.topologyPath,
    topologyRealPath: input.topologyRealPath,
    topologyContentHash: input.topologyContentHash,
    applyEligible: input.applyEligible,
    rawBefore: input.rawBefore,
    rawBeforeText: input.rawBeforeText,
    before: input.before,
    schemaAfter: input.schemaAfter,
    writeConfig,
    warnings: input.warnings,
    requiresConfirmation: input.requiresConfirmation,
    confirmationFindings: input.confirmationFindings,
    targetStat: input.targetStat
  };
}

// .specify/scripts/ts/src/commands/config/topology/apply-security.ts
import {
  constants,
  closeSync,
  existsSync,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  realpathSync
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { hostname } from "node:os";
var MAX_SEARCH_DEPTH = 20;
var WORKSPACE_LAYOUT_DIR = [".specify", "configurations", "workspace-layout"];
var WORKSPACE_LAYOUT_FILE = "workspace-layout-proposal.json";
var LEGACY_TOPOLOGY_DIR = [".specify", "configurations", "workspace-topology"];
var LEGACY_TOPOLOGY_FILE = "workspace-topology.json";
var SENSITIVE_KEY_PATTERN = /(token|secret|password|credential|auth|private[_-]?key|api[_-]?key|access[_-]?key)/i;
var SECRET_VALUE_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/i,
  /\bBasic\s+[A-Za-z0-9+/=-]+/i,
  /_authToken\s*=/i,
  /:\/\/[^/\s:@]+:[^/\s@]+@/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\b[A-Z0-9_]*SECRET\s*=/i
];
function isRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isInside(rootRealPath, candidateRealPath) {
  const rel = relative(rootRealPath, candidateRealPath);
  return rel === "" || !rel.startsWith("..") && !isAbsolute(rel);
}
function assertInside(rootRealPath, candidateRealPath, label) {
  if (!isInside(rootRealPath, candidateRealPath)) {
    throw new CliExitError(`${label} escapes workspace: ${candidateRealPath}`, EXIT_VALIDATION, "path-containment");
  }
}
function assertNoSymlink(path, label) {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) {
    throw new CliExitError(`${label} must not be a symlink: ${path}`, EXIT_VALIDATION, "symlink-gate");
  }
  return stat;
}
function nearestExistingAncestor(path) {
  let current = path;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) {
      return current;
    }
    current = parent;
  }
  return current;
}
function assertExistingParentsNoSymlink(root, candidate, label) {
  const rootResolved = resolve(root);
  const candidateResolved = resolve(candidate);
  const rel = relative(rootResolved, candidateResolved);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new CliExitError(`${label} escapes workspace: ${candidate}`, EXIT_VALIDATION, "path-containment");
  }
  const segments = rel.split(/[\\/]/).filter(Boolean);
  let current = rootResolved;
  assertNoSymlink(current, "workspace root");
  for (const segment of segments.slice(0, -1)) {
    current = join(current, segment);
    if (existsSync(current)) {
      assertNoSymlink(current, `${label} parent`);
    }
  }
}
function readNoFollow(path, label) {
  assertExistingParentsNoSymlink(dirname(dirname(path)), path, label);
  const beforeOpenStat = assertNoSymlink(path, label);
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const fdStat = fstatSync(fd);
    if (fdStat.dev !== beforeOpenStat.dev || fdStat.ino !== beforeOpenStat.ino) {
      throw new CliExitError(`${label} changed while being opened: ${path}`, EXIT_VALIDATION, "safe-read");
    }
    return {
      bytes: readFileSync(fd),
      stat: fdStat,
      realPath: realpathSync.native(path)
    };
  } finally {
    closeSync(fd);
  }
}
function resolveJsonConfigTarget(startDir) {
  let current = resolve(startDir);
  for (let i = 0;i < MAX_SEARCH_DEPTH; i++) {
    const specifyDir = join(current, ".specify");
    const configJson = join(specifyDir, ".specify.json");
    const configYaml = join(specifyDir, ".specify.yaml");
    if (existsSync(configJson)) {
      return {
        workspaceRoot: current,
        workspaceRootRealPath: realpathSync.native(current),
        configPath: configJson
      };
    }
    if (existsSync(configYaml)) {
      throw new CliExitError("YAML config is not applyable. Migrate .specify/.specify.yaml to .specify/.specify.json before topology apply.", EXIT_VALIDATION, "json-config-required");
    }
    const parent = dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  throw new CliExitError("Missing .specify/.specify.json. First-time config creation is deferred; create or migrate JSON config before topology apply.", EXIT_VALIDATION, "json-config-required");
}
function validateConfigTargetBeforeRead(target) {
  assertExistingParentsNoSymlink(target.workspaceRoot, target.configPath, "config target");
  const read = readNoFollow(target.configPath, "config target");
  assertInside(target.workspaceRootRealPath, read.realPath, "config target");
  return {
    configPath: target.configPath,
    configRealPath: read.realPath,
    rawBytes: read.bytes,
    rawText: read.bytes.toString("utf-8"),
    rawHash: hashBytes(read.bytes),
    stat: read.stat
  };
}
function workspaceLayoutDir(target) {
  return join(target.workspaceRoot, ...WORKSPACE_LAYOUT_DIR);
}
function legacyTopologyDir(target) {
  return join(target.workspaceRoot, ...LEGACY_TOPOLOGY_DIR);
}
function defaultTopologyPath(target) {
  const layoutPath = join(workspaceLayoutDir(target), WORKSPACE_LAYOUT_FILE);
  if (existsSync(layoutPath)) {
    return layoutPath;
  }
  const legacyPath = join(legacyTopologyDir(target), LEGACY_TOPOLOGY_FILE);
  if (existsSync(legacyPath)) {
    return legacyPath;
  }
  return layoutPath;
}
function findEligibleTopologyDir(target, topologyRealPath) {
  for (const dir of [workspaceLayoutDir(target), legacyTopologyDir(target)]) {
    if (!existsSync(dir)) {
      continue;
    }
    const realPath = realpathSync.native(dir);
    if (isInside(realPath, topologyRealPath)) {
      return { dir, realPath };
    }
  }
  return;
}
function resolveTopologyForApply(target, topologyPath) {
  const resolvedTopologyPath = resolve(target.workspaceRoot, topologyPath ?? defaultTopologyPath(target));
  if (!existsSync(resolvedTopologyPath)) {
    throw new CliExitError(`Workspace layout/topology file not found: ${resolvedTopologyPath}`, EXIT_VALIDATION, "topology-read");
  }
  const topologyRead = readNoFollow(resolvedTopologyPath, "topology file");
  const applyEligible = findEligibleTopologyDir(target, topologyRead.realPath) !== undefined;
  return {
    topologyPath: resolvedTopologyPath,
    topologyRealPath: topologyRead.realPath,
    rawBytes: topologyRead.bytes,
    rawText: topologyRead.bytes.toString("utf-8"),
    contentHash: hashBytes(topologyRead.bytes),
    applyEligible
  };
}
function buildSafeTopologyApplyPaths(target, runId, topologyRealPath) {
  const eligibleDir = findEligibleTopologyDir(target, topologyRealPath);
  if (eligibleDir === undefined) {
    throw new CliExitError("Selected layout/topology file is not under an apply-eligible configuration directory.", EXIT_VALIDATION, "topology-eligibility");
  }
  const topologyDir = eligibleDir.dir;
  const topologyDirRealPath = eligibleDir.realPath;
  assertInside(target.workspaceRootRealPath, topologyDirRealPath, "topology apply directory");
  assertExistingParentsNoSymlink(target.workspaceRoot, topologyDir, "topology apply directory");
  assertNoSymlink(topologyDir, "topology apply directory");
  const backupsDir = join(topologyDir, "backups");
  const paths = {
    workspaceRoot: target.workspaceRoot,
    workspaceRootRealPath: target.workspaceRootRealPath,
    topologyDir,
    topologyDirRealPath,
    configPath: target.configPath,
    tempPath: `${target.configPath}.${runId}.tmp`,
    backupsDir,
    backupPath: join(backupsDir, `${runId}-specify.json.bak`),
    reportPath: join(topologyDir, "topology-apply-report.md"),
    lockDir: join(topologyDir, ".topology-apply.lock")
  };
  for (const [label, candidate] of Object.entries(paths)) {
    if (typeof candidate !== "string" || label.endsWith("RealPath") || label === "workspaceRoot") {
      continue;
    }
    assertExistingParentsNoSymlink(target.workspaceRoot, candidate, label);
    const existingPath = existsSync(candidate) ? realpathSync.native(candidate) : realpathSync.native(nearestExistingAncestor(dirname(candidate)));
    assertInside(target.workspaceRootRealPath, existingPath, label);
  }
  return paths;
}
function shouldRedactValue(value) {
  return SECRET_VALUE_PATTERNS.some((pattern) => pattern.test(value));
}
function redactConfigForOutput(value, keyHint = "") {
  if (typeof value === "string") {
    return shouldRedactValue(value) ? "[REDACTED]" : value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactConfigForOutput(entry, keyHint));
  }
  if (!isRecord2(value)) {
    return value;
  }
  return Object.entries(value).reduce((acc, [key, entry]) => {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      acc[key] = "[REDACTED]";
      return acc;
    }
    acc[key] = redactConfigForOutput(entry, key);
    return acc;
  }, {});
}
function buildAuditRecord(input) {
  return {
    runId: input.runId,
    action: "apply",
    status: input.status,
    exitCode: input.exitCode,
    changedFiles: input.changedFiles ?? [],
    timestamp: (input.now ?? new Date).toISOString(),
    failureGate: input.failureGate,
    message: input.message,
    host: hostname()
  };
}
function writeFailureAudit(record) {
  process.stderr.write(`AUDIT_JSON ${JSON.stringify(redactConfigForOutput(record))}
`);
}

// .specify/scripts/ts/src/commands/config/topology/guarded-writer.ts
import {
  chmodSync,
  chownSync,
  closeSync as closeSync2,
  constants as constants2,
  existsSync as existsSync2,
  fchmodSync,
  fsyncSync,
  lstatSync as lstatSync2,
  mkdirSync,
  openSync as openSync2,
  readdirSync,
  readFileSync as readFileSync2,
  realpathSync as realpathSync2,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from "node:fs";
import { hostname as hostname2 } from "node:os";
import { basename, join as join2, relative as relative2, sep } from "node:path";

// .specify/scripts/ts/src/commands/util/parent-directory-sync.ts
import {
  closeSync as nodeCloseSync,
  fsyncSync as nodeFsyncSync,
  openSync as nodeOpenSync
} from "node:fs";
import { dirname as dirname2 } from "node:path";
function syncParentDirectory(targetPath, options = {}) {
  const platform = options.platform ?? process.platform;
  const openDirectory = options.openSync ?? ((directoryPath) => nodeOpenSync(directoryPath, "r"));
  const syncDirectory = options.fsyncSync ?? nodeFsyncSync;
  const closeDirectory = options.closeSync ?? nodeCloseSync;
  const descriptor = openDirectory(dirname2(targetPath));
  let syncError;
  try {
    syncDirectory(descriptor);
  } catch (error) {
    syncError = error;
  }
  closeDirectory(descriptor);
  const isUnsupportedWindowsDirectorySync = platform === "win32" && syncError?.code === "EPERM";
  if (syncError && !isUnsupportedWindowsDirectorySync) {
    throw syncError;
  }
}

// .specify/scripts/ts/src/commands/config/topology/patch.ts
import { posix } from "node:path";
function stableStringify(value) {
  return JSON.stringify(value ?? null);
}
function dedupeWarnings(warnings) {
  return Array.from(new Set(warnings));
}
function findExistingSubWorkspace(existing, topologySubWorkspace) {
  const target = topologySubWorkspace.name.toLocaleLowerCase();
  return existing.find((entry) => entry.name.toLocaleLowerCase() === target);
}
function createRuntimeSubWorkspace(topologySubWorkspace, existing) {
  const providedFields = ["path"];
  let next = {
    ...existing ?? {},
    name: existing?.name ?? topologySubWorkspace.name,
    path: topologySubWorkspace.path
  };
  if (topologySubWorkspace.modules !== undefined) {
    providedFields.push("modules");
    next = {
      ...next,
      modules: topologySubWorkspace.modules,
      hasModules: topologySubWorkspace.modules.length > 0
    };
  }
  return { subWorkspace: SubWorkspaceSchema.parse(next), providedFields };
}
function getConfirmationFields(existing, next, providedFields) {
  return providedFields.filter((field) => stableStringify(existing[field]) !== stableStringify(next[field]));
}
function addConfirmationFinding(findings, name, fields) {
  const existing = findings.find((entry) => entry.name === name);
  if (!existing) {
    findings.push({ name, fields: Array.from(new Set(fields)) });
    return;
  }
  existing.fields = Array.from(new Set([...existing.fields, ...fields]));
}
function normalizeRuntimePath(path) {
  return posix.normalize(path.replace(/\\/g, "/")).replace(/\/$/, "").toLocaleLowerCase();
}
function applyArchitecture(config, topology, warnings, confirmationFindings) {
  const type = topology.architecture?.type;
  if (type === undefined) {
    return config;
  }
  const parsedType = ArchitectureSchema.shape.type.safeParse(type);
  if (!parsedType.success) {
    warnings.push(`Unsupported architecture type ignored: ${type}`);
    return config;
  }
  if (config.architecture?.type !== undefined && config.architecture.type !== parsedType.data) {
    addConfirmationFinding(confirmationFindings, "architecture", ["architecture.type"]);
  }
  return {
    ...config,
    architecture: {
      ...config.architecture ?? {},
      type: parsedType.data
    }
  };
}
function deriveSpecifyConfig(existing, topology, warnings = []) {
  const before = SpecifyConfigSchema.parse(existing);
  const nextWarnings = [...warnings];
  const confirmationFindings = [];
  let next = applyArchitecture(before, topology, nextWarnings, confirmationFindings);
  const existingSubWorkspaces = before.subWorkspaces ?? [];
  const derivedSubWorkspaces = [];
  for (const topologySubWorkspace of topology.subWorkspaces) {
    const existingSubWorkspace = findExistingSubWorkspace(existingSubWorkspaces, topologySubWorkspace);
    const { subWorkspace, providedFields } = createRuntimeSubWorkspace(topologySubWorkspace, existingSubWorkspace);
    derivedSubWorkspaces.push(subWorkspace);
    if (existingSubWorkspace) {
      const fields = getConfirmationFields(existingSubWorkspace, subWorkspace, providedFields);
      if (fields.length > 0) {
        addConfirmationFinding(confirmationFindings, existingSubWorkspace.name, fields);
      }
    }
  }
  const mentionedNames = new Set(topology.subWorkspaces.map((entry) => entry.name.toLocaleLowerCase()));
  const preservedSubWorkspaces = existingSubWorkspaces.filter((entry) => !mentionedNames.has(entry.name.toLocaleLowerCase()));
  if (topology.subWorkspaces.length > 0 || before.subWorkspaces !== undefined) {
    next = {
      ...next,
      subWorkspaces: [...derivedSubWorkspaces, ...preservedSubWorkspaces]
    };
  }
  const pathOwners = new Map;
  for (const subWorkspace of next.subWorkspaces ?? []) {
    const normalizedPath = normalizeRuntimePath(subWorkspace.path);
    const existingOwner = pathOwners.get(normalizedPath);
    if (existingOwner && existingOwner.toLocaleLowerCase() !== subWorkspace.name.toLocaleLowerCase()) {
      addConfirmationFinding(confirmationFindings, subWorkspace.name, ["pathCollision"]);
      addConfirmationFinding(confirmationFindings, existingOwner, ["pathCollision"]);
    } else {
      pathOwners.set(normalizedPath, subWorkspace.name);
    }
  }
  return {
    config: SpecifyConfigSchema.parse(next),
    warnings: dedupeWarnings(nextWarnings),
    requiresConfirmation: confirmationFindings.length > 0,
    confirmationFindings
  };
}
function formatJson(value) {
  return JSON.stringify(value, null, 2);
}
function formatTopologyDiff(before, after) {
  const beforeJson = formatJson(before);
  const afterJson = formatJson(after);
  const lines = [
    "--- .specify/.specify.json (current)",
    "+++ .specify/.specify.json (dry-run)"
  ];
  if (beforeJson === afterJson) {
    return [...lines, "@@", " no changes"].join(`
`);
  }
  return [
    ...lines,
    "@@",
    ...beforeJson.split(`
`).map((line) => `- ${line}`),
    ...afterJson.split(`
`).map((line) => `+ ${line}`)
  ].join(`
`);
}

// .specify/scripts/ts/src/commands/config/topology/guarded-writer.ts
var BACKUP_RETENTION_COUNT = 10;
var BACKUP_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
function toPosixPath(path) {
  return path.split(sep).join("/");
}
function gitInWorkspace(workspaceRootRealPath, args) {
  return runGit(["-C", workspaceRootRealPath, ...args]);
}
function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
function readJson(path) {
  try {
    const parsed = JSON.parse(readFileSync2(path, "utf-8"));
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return;
  }
}
function readTargetHashNoFollow(targetPath) {
  const stat = lstatSync2(targetPath);
  if (stat.isSymbolicLink()) {
    throw new CliExitError(`Config target became a symlink: ${targetPath}`, EXIT_STALE_PLAN, "final-stale-check");
  }
  const fd = openSync2(targetPath, constants2.O_RDONLY | constants2.O_NOFOLLOW);
  try {
    return hashBytes(readFileSync2(fd));
  } finally {
    closeSync2(fd);
  }
}
function tryBreakDeadLock(lockDir, expectedRawBeforeHash, targetPath) {
  const metadata = readJson(join2(lockDir, "metadata.json"));
  if (!metadata) {
    return false;
  }
  const pid = typeof metadata.pid === "number" ? metadata.pid : undefined;
  const lockHost = typeof metadata.hostname === "string" ? metadata.hostname : undefined;
  if (pid === undefined || lockHost !== hostname2() || isProcessAlive(pid)) {
    return false;
  }
  if (readTargetHashNoFollow(targetPath) !== expectedRawBeforeHash) {
    return false;
  }
  rmSync(lockDir, { recursive: true, force: true });
  return true;
}
function acquireApplyLock(paths, metadata) {
  try {
    mkdirSync(paths.lockDir, { mode: 448 });
  } catch (error) {
    const expectedHash = typeof metadata.expectedRawBeforeHash === "string" ? metadata.expectedRawBeforeHash : "";
    if (expectedHash && existsSync2(paths.lockDir) && tryBreakDeadLock(paths.lockDir, expectedHash, paths.configPath)) {
      mkdirSync(paths.lockDir, { mode: 448 });
    } else {
      const existingMetadata = existsSync2(paths.lockDir) ? readFileSync2(join2(paths.lockDir, "metadata.json"), "utf-8") : "metadata unavailable";
      throw new CliExitError(`Topology apply lock exists at ${paths.lockDir}. Metadata: ${existingMetadata}. Manual cleanup after verifying no apply is running: rm -rf "${paths.lockDir}"`, EXIT_FAIL_CLOSED, "apply-lock");
    }
  }
  writeFileSync(join2(paths.lockDir, "metadata.json"), JSON.stringify({
    ...metadata,
    pid: process.pid,
    hostname: hostname2(),
    startedAt: new Date().toISOString()
  }, null, 2), { mode: 384 });
  return {
    lockDir: paths.lockDir,
    release: () => rmSync(paths.lockDir, { recursive: true, force: true })
  };
}
function assessRecoverability(workspaceRootRealPath, targetRealPath) {
  let repoRoot;
  try {
    repoRoot = realpathSync2.native(gitInWorkspace(workspaceRootRealPath, ["rev-parse", "--show-toplevel"]));
  } catch {
    return { kind: "non-git" };
  }
  const targetRelative = relative2(repoRoot, targetRealPath);
  if (targetRelative.startsWith("..") || targetRelative === "" || targetRelative.startsWith(`..${sep}`)) {
    return { kind: "non-git" };
  }
  const relativeTarget = toPosixPath(targetRelative);
  try {
    gitInWorkspace(workspaceRootRealPath, ["ls-files", "--error-unmatch", "--", relativeTarget]);
  } catch {
    return { kind: "git-untracked-present", repoRoot, relativeTarget };
  }
  try {
    gitInWorkspace(workspaceRootRealPath, ["rev-parse", "--verify", "HEAD"]);
  } catch {
    return { kind: "git-untracked-present", repoRoot, relativeTarget };
  }
  const status = gitInWorkspace(workspaceRootRealPath, ["status", "--porcelain", "--", relativeTarget]);
  if (status.length > 0) {
    return { kind: "git-tracked-dirty", repoRoot, relativeTarget };
  }
  const gitDiff = gitInWorkspace(workspaceRootRealPath, ["diff", "--no-color", "HEAD", "--", relativeTarget]);
  return { kind: "git-tracked-clean", repoRoot, relativeTarget, gitDiff };
}
function atomicWriteJson(plan, paths) {
  const serialized = `${JSON.stringify(plan.writeConfig, null, 2)}
`;
  const afterHash = hashBytes(serialized);
  const targetMode = plan.targetStat.mode & 511 || 384;
  let fd;
  try {
    fd = openSync2(paths.tempPath, constants2.O_WRONLY | constants2.O_CREAT | constants2.O_EXCL | constants2.O_NOFOLLOW, targetMode);
    writeFileSync(fd, serialized, "utf-8");
    fchmodSync(fd, targetMode);
    try {
      chownSync(paths.tempPath, plan.targetStat.uid, plan.targetStat.gid);
    } catch {}
    fsyncSync(fd);
  } finally {
    if (fd !== undefined) {
      closeSync2(fd);
    }
  }
  const currentHash = readTargetHashNoFollow(paths.configPath);
  const currentStat = lstatSync2(paths.configPath);
  if (currentHash !== plan.rawBeforeHash || currentStat.dev !== plan.targetStat.dev || currentStat.ino !== plan.targetStat.ino) {
    rmSync(paths.tempPath, { force: true });
    throw new CliExitError("Config changed after dry-run preview; rerun dry-run and apply with the new planHash.", EXIT_STALE_PLAN, "final-stale-check");
  }
  renameSync(paths.tempPath, paths.configPath);
  chmodSync(paths.configPath, targetMode);
  syncParentDirectory(paths.configPath);
  return afterHash;
}
function ensureSelfIgnoringBackupsDir(backupsDir) {
  mkdirSync(backupsDir, { recursive: true, mode: 448 });
  const gitignore = join2(backupsDir, ".gitignore");
  if (!existsSync2(gitignore)) {
    writeFileSync(gitignore, `*
`, { mode: 384 });
  }
}
function writeRawBackup(paths, rawBeforeText) {
  try {
    ensureSelfIgnoringBackupsDir(paths.backupsDir);
    writeFileSync(paths.backupPath, rawBeforeText, { mode: 384 });
    return paths.backupPath;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new CliExitError(`Could not create rollback backup before writing config: ${message}`, EXIT_FAIL_CLOSED, "backup");
  }
}
function pruneBackups(backupsDir, currentBackupPath, now = new Date) {
  if (!existsSync2(backupsDir)) {
    return;
  }
  const currentName = currentBackupPath ? basename(currentBackupPath) : undefined;
  const backups = readdirSync(backupsDir).filter((name) => name.endsWith("-specify.json.bak")).map((name) => {
    const path = join2(backupsDir, name);
    return { name, path, mtimeMs: statSync(path).mtimeMs };
  }).sort((a, b) => b.mtimeMs - a.mtimeMs);
  backups.forEach((backup, index) => {
    if (backup.name === currentName) {
      return;
    }
    const tooMany = index >= BACKUP_RETENTION_COUNT;
    const tooOld = now.getTime() - backup.mtimeMs > BACKUP_RETENTION_MS;
    if (tooMany || tooOld) {
      rmSync(backup.path, { force: true });
    }
  });
}
function manualRevertCommand(recoverability, configPath, backupPath) {
  if (backupPath) {
    return `cp "${backupPath}" "${configPath}"`;
  }
  if (recoverability.kind === "git-tracked-clean") {
    return `git -C "${recoverability.repoRoot}" checkout -- "${recoverability.relativeTarget}"`;
  }
  return "No automatic rollback command available";
}
function renderReport(input) {
  const redactedBefore = redactConfigForOutput(input.plan.before);
  const redactedAfter = redactConfigForOutput(input.plan.schemaAfter);
  return [
    "# Topology Apply Report",
    "",
    `- runId: ${input.plan.runId}`,
    `- timestamp: ${input.now.toISOString()}`,
    `- topology: ${input.plan.topologyPath}`,
    `- config: ${input.plan.configPath}`,
    `- beforeHash: ${input.plan.rawBeforeHash}`,
    `- afterHash: ${input.afterHash}`,
    `- recoverability: ${input.recoverability.kind}`,
    `- backupPath: ${input.backupPath ?? "none"}`,
    `- manualRevert: ${manualRevertCommand(input.recoverability, input.plan.configPath, input.backupPath)}`,
    "",
    "## Redacted Diff",
    "",
    "```diff",
    formatTopologyDiff(redactedBefore, redactedAfter),
    "```",
    ""
  ].join(`
`);
}
function writeReport(paths, report) {
  writeFileSync(paths.reportPath, report, { mode: 384 });
  return paths.reportPath;
}
function applyPlan(plan, paths, opts = {}) {
  const warnings = [];
  const now = opts.now?.() ?? new Date;
  const recoverability = assessRecoverability(plan.workspaceRootRealPath, plan.configRealPath);
  const backupPath = recoverability.kind === "git-tracked-clean" ? undefined : writeRawBackup(paths, plan.rawBeforeText);
  const afterHash = atomicWriteJson(plan, paths);
  let reportPath;
  try {
    reportPath = writeReport(paths, renderReport({ plan, recoverability, backupPath, afterHash, now }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`topology-apply-report.md could not be written after config apply: ${message}`);
  }
  try {
    pruneBackups(paths.backupsDir, backupPath, now);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`backup retention pruning failed: ${message}`);
  }
  return {
    mode: "apply",
    runId: plan.runId,
    status: "applied",
    changedFiles: [{
      path: plan.configPath,
      action: "write",
      beforeHash: plan.rawBeforeHash,
      afterHash
    }],
    backupPath,
    reportPath,
    recoverability: recoverability.kind,
    warnings,
    exitCode: 0
  };
}

// .specify/scripts/ts/src/commands/config/topology/schema.ts
import { isAbsolute as isAbsolute2, win32 } from "node:path";
var reportOnlyFields = ["boundaryType", "owner", "contracts", "allowedDependencies", "routing"];
var shellLikePattern = /(&&|\|\||;|`|\$\(|\||>|<|\r|\n)/;
var TopologyModuleSchema = objectType({
  name: stringType().min(1),
  path: stringType().min(1)
});
var TopologySubWorkspaceSchema = objectType({
  name: stringType().min(1),
  path: stringType().min(1),
  owner: unknownType().optional(),
  contracts: unknownType().optional(),
  allowedDependencies: unknownType().optional(),
  routing: unknownType().optional(),
  modules: arrayType(TopologyModuleSchema).optional()
});
var WorkspaceTopologySchema = objectType({
  architecture: objectType({
    type: stringType().optional(),
    boundaryType: unknownType().optional()
  }).optional(),
  subWorkspaces: arrayType(TopologySubWorkspaceSchema).default([])
});
function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}
function isRecord3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function dedupeWarnings2(warnings) {
  return Array.from(new Set(warnings));
}
function validateRelativePath(label, value) {
  if (value.trim().length === 0) {
    throw new Error(`Empty path not allowed for ${label}`);
  }
  if (value.includes("\x00")) {
    throw new Error(`Null byte path not allowed for ${label}`);
  }
  if (isAbsolute2(value) || win32.isAbsolute(value)) {
    throw new Error(`absolute paths are not allowed for ${label}`);
  }
  const segments = value.replace(/\\/g, "/").split("/").filter(Boolean);
  if (segments.includes("..")) {
    throw new Error(`path traversal not allowed for ${label}`);
  }
}
function validateUniqueName(seen, label, name) {
  const key = name.toLocaleLowerCase();
  if (seen.has(key)) {
    throw new Error(`Duplicate ${label}: ${name}`);
  }
  seen.add(key);
}
function hasShellLikeRouting(value) {
  if (typeof value === "string") {
    return shellLikePattern.test(value);
  }
  if (Array.isArray(value)) {
    return value.some((entry) => hasShellLikeRouting(entry));
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).some((entry) => hasShellLikeRouting(entry));
  }
  return false;
}
function pushReportOnlyWarning(warnings, scope, field) {
  warnings.push(`${scope}.${field} is report-only and ignored for runtime config`);
}
function failOnShellLikeRouting(value, scope) {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => failOnShellLikeRouting(entry, `${scope}[${index}]`));
    return;
  }
  if (!isRecord3(value)) {
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    const entryScope = `${scope}.${key}`;
    if (key === "routing" && hasShellLikeRouting(entry)) {
      throw new Error(`shell-like routing value not allowed in ${entryScope}`);
    }
    failOnShellLikeRouting(entry, entryScope);
  }
}
function warnReportOnlyFields(warnings, scope, value) {
  if (!isRecord3(value)) {
    return;
  }
  for (const field of reportOnlyFields) {
    if (hasOwn(value, field)) {
      pushReportOnlyWarning(warnings, scope, field);
    }
  }
}
function scanRawReportOnlyFields(raw, warnings) {
  warnReportOnlyFields(warnings, "topology", raw);
  if (!isRecord3(raw)) {
    return;
  }
  warnReportOnlyFields(warnings, "architecture", raw.architecture);
  if (Array.isArray(raw.subWorkspaces)) {
    for (const [index, entry] of raw.subWorkspaces.entries()) {
      const name = isRecord3(entry) && typeof entry.name === "string" ? entry.name : String(index);
      warnReportOnlyFields(warnings, `subWorkspaces.${name}`, entry);
    }
  }
}
function validateTopologyPathsAndNames(topology) {
  const subWorkspaceNames = new Set;
  for (const subWorkspace of topology.subWorkspaces) {
    validateUniqueName(subWorkspaceNames, "sub-workspace name", subWorkspace.name);
    validateRelativePath(`subWorkspaces.${subWorkspace.name}.path`, subWorkspace.path);
    const moduleNames = new Set;
    for (const module of subWorkspace.modules ?? []) {
      validateUniqueName(moduleNames, "module name", module.name);
      validateRelativePath(`subWorkspaces.${subWorkspace.name}.modules.${module.name}.path`, module.path);
    }
  }
}
function parseWorkspaceTopology(raw) {
  const warnings = [];
  failOnShellLikeRouting(raw, "topology");
  scanRawReportOnlyFields(raw, warnings);
  const topology = WorkspaceTopologySchema.parse(raw);
  validateTopologyPathsAndNames(topology);
  return { topology, warnings: dedupeWarnings2(warnings) };
}

// .specify/scripts/ts/src/commands/config/topology/apply.ts
function parseRawConfig(rawText) {
  const raw = JSON.parse(rawText);
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new CliExitError(".specify/.specify.json must contain a JSON object", EXIT_VALIDATION, "config-parse");
  }
  return raw;
}
function buildPlanFromCurrentInputs(input) {
  const target = resolveJsonConfigTarget(input.configAnchor);
  const safeConfig = validateConfigTargetBeforeRead(target);
  const rawConfig = parseRawConfig(safeConfig.rawText);
  const before = SpecifyConfigSchema.parse(rawConfig);
  const topology = resolveTopologyForApply(target, input.topology);
  const parsedTopology = parseWorkspaceTopology(JSON.parse(topology.rawText));
  const derived = deriveSpecifyConfig(before, parsedTopology.topology, parsedTopology.warnings);
  return buildApplyPlan({
    runId: input.runId,
    rawBeforeText: safeConfig.rawText,
    rawBefore: rawConfig,
    before,
    schemaAfter: derived.config,
    workspaceRootRealPath: target.workspaceRootRealPath,
    configPath: target.configPath,
    configRealPath: safeConfig.configRealPath,
    topologyPath: topology.topologyPath,
    topologyRealPath: topology.topologyRealPath,
    topologyContentHash: topology.contentHash,
    applyEligible: topology.applyEligible,
    warnings: derived.warnings,
    requiresConfirmation: derived.requiresConfirmation,
    confirmationFindings: derived.confirmationFindings,
    targetStat: safeConfig.stat
  });
}
function writeDryRun(plan) {
  writeAgentJson({
    mode: "dry-run",
    topologyPath: plan.topologyPath,
    configPath: plan.configPath,
    runId: plan.runId,
    rawBeforeHash: plan.rawBeforeHash,
    planHash: plan.planHash,
    workspaceRootRealPath: plan.workspaceRootRealPath,
    configRealPath: plan.configRealPath,
    topologyRealPath: plan.topologyRealPath,
    topologyContentHash: plan.topologyContentHash,
    applyEligible: plan.applyEligible,
    changes: {
      before: redactConfigForOutput(plan.before),
      after: redactConfigForOutput(plan.writeConfig)
    },
    warnings: plan.warnings,
    requiresConfirmation: plan.requiresConfirmation,
    confirmationFindings: plan.confirmationFindings,
    diff: formatTopologyDiff(plan.before, plan.schemaAfter)
  });
}
function rejectInvalidFlagCombinations(opts, command) {
  const dryRunWasExplicit = command.getOptionValueSource("dryRun") === "cli";
  if (opts.yes && dryRunWasExplicit) {
    throw new CliExitError("--dry-run and --yes cannot be combined. Run dry-run first, then apply with --yes --expect-hash <planHash>.", EXIT_VALIDATION, "flag-validation");
  }
  if (opts.yes && opts.reconcile) {
    throw new CliExitError("--reconcile apply is not supported. Reconcile remains report-only; run without --yes.", EXIT_VALIDATION, "flag-validation");
  }
  if (opts.yes && !opts.expectHash) {
    throw new CliExitError("--yes requires --expect-hash <planHash>. Run dry-run first and parse planHash from the JSON output.", EXIT_VALIDATION, "expect-hash-required");
  }
}
function runApply(opts) {
  const runId = randomUUID2();
  const configAnchor = getRepoRoot();
  const preLockPlan = buildPlanFromCurrentInputs({ topology: opts.topology, runId, configAnchor });
  if (!preLockPlan.applyEligible) {
    throw new CliExitError("--yes requires layout/topology under .specify/configurations/workspace-layout/ or .specify/configurations/workspace-topology/. External layout/topology dry-runs are not apply-eligible.", EXIT_VALIDATION, "topology-eligibility");
  }
  const target = resolveJsonConfigTarget(configAnchor);
  const paths = buildSafeTopologyApplyPaths(target, runId, preLockPlan.topologyRealPath);
  const lock = acquireApplyLock(paths, {
    runId,
    target: target.configPath,
    expectedPlanHash: opts.expectHash,
    expectedRawBeforeHash: preLockPlan.rawBeforeHash
  });
  try {
    const plan = buildPlanFromCurrentInputs({ topology: opts.topology, runId, configAnchor });
    if (!plan.applyEligible) {
      throw new CliExitError("--yes requires layout/topology under .specify/configurations/workspace-layout/ or .specify/configurations/workspace-topology/. External layout/topology dry-runs are not apply-eligible.", EXIT_VALIDATION, "topology-eligibility");
    }
    if (plan.planHash !== opts.expectHash) {
      throw new CliExitError("Stale topology apply preview. Rerun dry-run and apply with the new planHash.", EXIT_STALE_PLAN, "stale-plan");
    }
    if (plan.requiresConfirmation && !opts.acceptOverwrites) {
      process.stderr.write(`Confirmation required before overwrite/collision apply: ${JSON.stringify(plan.confirmationFindings)}
`);
      throw new CliExitError("--accept-overwrites is required for confirmation findings after explicit user approval.", EXIT_VALIDATION, "confirmation");
    }
    const result = applyPlan(plan, paths);
    const audit = buildAuditRecord({
      runId: plan.runId,
      status: "success",
      exitCode: EXIT_SUCCESS,
      changedFiles: result.changedFiles
    });
    writeAgentJson({ ...result, audit });
  } finally {
    lock.release();
  }
}
function createConfigTopologyApplyCommand() {
  return new Command("apply").description("Preview or apply .specify/.specify.json changes from workspace layout proposal JSON").option("--topology <path>", "Path to workspace-layout-proposal.json or legacy workspace-topology.json").option("--dry-run", "Preview changes without writing files").option("--yes", "Apply the previously previewed topology patch").option("--expect-hash <hash>", "Plan hash emitted by a prior dry-run").option("--accept-overwrites", "Allow confirmation findings after explicit approval").option("--reconcile", "Report-only brownfield reconciliation notes").action((opts, command) => {
    try {
      rejectInvalidFlagCombinations(opts, command);
      if (opts.yes) {
        runApply(opts);
        return;
      }
      writeDryRun(buildPlanFromCurrentInputs({ topology: opts.topology, configAnchor: getRepoRoot() }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const exitCode = getExitCode(error);
      writeFailureAudit(buildAuditRecord({
        status: "failure",
        exitCode,
        failureGate: error instanceof CliExitError ? error.failureGate : undefined,
        message
      }));
      process.stderr.write(`Error: ${message}
`);
      process.exit(exitCode);
    }
  });
}
if (__require.main == __require.module) {
  createConfigTopologyApplyCommand().parse();
}
export {
  createConfigTopologyApplyCommand
};
