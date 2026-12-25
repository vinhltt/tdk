import {
  Command
} from "./chunks/archive-rbv83yyc.js";
import {
  stringType,
  unknownType,
  arrayType,
  objectType,
  SubWorkspaceSchema,
  ArchitectureSchema,
  SpecifyConfigSchema,
  findConfigFile,
  hostOf,
  parseConfig,
  parseConfigRaw,
  subWorkspaceDocsDir,
  detectConfig,
  runGit
} from "./chunks/archive-9yq52g7m.js";
import"./chunks/archive-1tx9m5kt.js";
import {
  parsePhasesTable
} from "./chunks/archive-pwm4dy5h.js";
import {
  readPhaseFrontmatter
} from "./chunks/archive-yeyth31e.js";
import {
  syncParentDirectory
} from "./chunks/archive-3bebd11p.js";
import {
  readPhaseFrontmatterStatus
} from "./chunks/archive-f4ey7ee6.js";
import {
  parseFeatureId,
  formatAgentJson,
  writeAgentJson,
  writeStderrLine
} from "./chunks/archive-8fh1cfds.js";
import {
  loadFeatureEnv,
  readTestApiConfig,
  getRepoRoot
} from "./chunks/archive-7pr27nyj.js";

// .specify/scripts/ts/src/commands/config/index.ts
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
function scanMdFiles(dir, base = dir) {
  if (!existsSync(dir))
    return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...scanMdFiles(fullPath, base));
    } else if (entry.name.endsWith(".md")) {
      const relPath = relative(base, fullPath);
      if (relPath === "document-manager.md" || relPath === "custom-document-manager.md")
        continue;
      const stat = statSync(fullPath);
      results.push({ path: relPath, size: stat.size, modified: Math.floor(stat.mtimeMs / 1000) });
    }
  }
  return results;
}
function createConfigIndexCommand() {
  return new Command("index").description("Scan docs directory and output file list").option("--sub-workspace <name>", "Target sub-workspace").option("--full", "Full rebuild mode", false).action((opts) => {
    const config = detectConfig({ configAnchor: getRepoRoot(), cwd: process.cwd(), subWorkspace: opts.subWorkspace });
    if (config.error === "sub_workspace_not_found") {
      process.stderr.write(`Error: Sub-workspace '${config.requestedSubWorkspace}' not found
`);
      process.exit(1);
    }
    const outputRoot = config.targetSubWorkspace?.root ?? config.workspaceRoot;
    const docsDir = config.targetSubWorkspace?.docsPath ?? join(config.workspaceRoot, config.docsPath);
    const managerFile = join(docsDir, "document-manager.md");
    if (!existsSync(docsDir)) {
      process.stderr.write(`Error: Docs directory not found: ${docsDir}
`);
      process.exit(1);
    }
    const hasManager = existsSync(managerFile);
    const files = scanMdFiles(docsDir);
    let mode = "create";
    if (hasManager) {
      mode = opts.full ? "full_rebuild" : "incremental";
    }
    const output = {
      docsDir,
      managerFile,
      hasManager,
      mode,
      fullRebuild: opts.full,
      fileCount: files.length,
      files,
      outputRoot,
      subWorkspaceName: opts.subWorkspace ?? "",
      subWorkspaces: config.subWorkspaces
    };
    writeAgentJson(output);
  });
}
if (false) {}

// .specify/scripts/ts/src/commands/config/diff.ts
import { existsSync as existsSync2, readdirSync as readdirSync2, readFileSync } from "node:fs";
import { join as join2, relative as relative2 } from "node:path";
import { execFileSync } from "node:child_process";
var GIT_REF_REGEX = /^[a-zA-Z0-9._/~^@{}\-]+$/;
function validateGitRef(ref) {
  return GIT_REF_REGEX.test(ref) && !ref.includes("..") && ref.length < 256;
}
function findMdFiles(dir, base = dir) {
  if (!existsSync2(dir))
    return [];
  const results = [];
  for (const entry of readdirSync2(dir, { withFileTypes: true })) {
    const fullPath = join2(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findMdFiles(fullPath, base));
    } else if (entry.name.endsWith(".md")) {
      results.push(relative2(base, fullPath));
    }
  }
  return results;
}
function createConfigDiffCommand() {
  return new Command("diff").description("Compare docs between workspace and sub-workspace").requiredOption("--sub-workspace <name>", "Target sub-workspace").option("--detailed", "Include diff content", false).option("--base <ref>", "Git ref for base comparison").action((opts) => {
    if (opts.base && !validateGitRef(opts.base)) {
      process.stderr.write(`Error: Invalid git ref format: ${opts.base}
`);
      process.exit(1);
    }
    const config = detectConfig({ configAnchor: getRepoRoot(), cwd: process.cwd(), subWorkspace: opts.subWorkspace });
    if (config.error === "sub_workspace_not_found") {
      process.stderr.write(`Error: Sub-workspace '${config.requestedSubWorkspace}' not found
`);
      process.exit(1);
    }
    if (!config.targetSubWorkspace) {
      process.stderr.write(`Error: Could not determine sub-workspace root
`);
      process.exit(1);
    }
    const workspaceDocs = join2(config.workspaceRoot, config.docsPath);
    const swDocs = config.targetSubWorkspace.docsPath;
    if (!existsSync2(swDocs)) {
      process.stderr.write(`Error: Sub-workspace docs not found: ${swDocs}
`);
      process.exit(1);
    }
    const wsFiles = new Set(findMdFiles(workspaceDocs).filter((f) => !f.startsWith("sub-workspaces/") && f !== "document-manager.md" && f !== "custom-document-manager.md"));
    const swFiles = new Set(findMdFiles(swDocs).filter((f) => f !== "document-manager.md" && f !== "custom-document-manager.md"));
    const allFiles = new Set([...wsFiles, ...swFiles]);
    const files = [];
    let countNew = 0, countModified = 0, countIdentical = 0, countWsOnly = 0;
    for (const filePath of allFiles) {
      const wsFile = join2(workspaceDocs, filePath);
      const swFile = join2(swDocs, filePath);
      const inWs = wsFiles.has(filePath);
      const inSw = swFiles.has(filePath);
      let status, details;
      if (inSw && !inWs) {
        status = "new";
        details = "Sub-workspace only";
        countNew++;
      } else if (inWs && !inSw) {
        status = "workspace_only";
        details = "Workspace only";
        countWsOnly++;
      } else {
        const wsContent = readFileSync(wsFile, "utf-8");
        const swContent = readFileSync(swFile, "utf-8");
        if (wsContent === swContent) {
          status = "identical";
          details = "No changes";
          countIdentical++;
        } else {
          status = "modified";
          const wsLines = wsContent.split(`
`);
          const swLines = swContent.split(`
`);
          details = `+${Math.max(0, swLines.length - wsLines.length)} -${Math.max(0, wsLines.length - swLines.length)} lines`;
          countModified++;
        }
      }
      const entry = { path: filePath, status, details };
      if (opts.detailed && status === "modified") {
        try {
          const diff = execFileSync("diff", ["-u", wsFile, swFile], { encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] });
          entry.diff = diff.slice(0, 2000);
        } catch (e) {
          const err = e;
          entry.diff = (err.stdout ?? "").slice(0, 2000);
        }
      }
      files.push(entry);
    }
    const output = {
      subWorkspaceName: opts.subWorkspace,
      workspaceDocs,
      subWorkspaceDocs: swDocs,
      detailed: opts.detailed,
      summary: {
        new: countNew,
        modified: countModified,
        identical: countIdentical,
        workspaceOnly: countWsOnly,
        total: countNew + countModified + countIdentical + countWsOnly
      },
      files
    };
    writeAgentJson(output);
  });
}
if (false) {}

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
  existsSync as existsSync3,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync as readFileSync2,
  realpathSync
} from "node:fs";
import { dirname, isAbsolute, join as join3, relative as relative3, resolve } from "node:path";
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
  const rel = relative3(rootRealPath, candidateRealPath);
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
  while (!existsSync3(current)) {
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
  const rel = relative3(rootResolved, candidateResolved);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new CliExitError(`${label} escapes workspace: ${candidate}`, EXIT_VALIDATION, "path-containment");
  }
  const segments = rel.split(/[\\/]/).filter(Boolean);
  let current = rootResolved;
  assertNoSymlink(current, "workspace root");
  for (const segment of segments.slice(0, -1)) {
    current = join3(current, segment);
    if (existsSync3(current)) {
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
      bytes: readFileSync2(fd),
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
    const specifyDir = join3(current, ".specify");
    const configJson = join3(specifyDir, ".specify.json");
    const configYaml = join3(specifyDir, ".specify.yaml");
    if (existsSync3(configJson)) {
      return {
        workspaceRoot: current,
        workspaceRootRealPath: realpathSync.native(current),
        configPath: configJson
      };
    }
    if (existsSync3(configYaml)) {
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
  return join3(target.workspaceRoot, ...WORKSPACE_LAYOUT_DIR);
}
function legacyTopologyDir(target) {
  return join3(target.workspaceRoot, ...LEGACY_TOPOLOGY_DIR);
}
function defaultTopologyPath(target) {
  const layoutPath = join3(workspaceLayoutDir(target), WORKSPACE_LAYOUT_FILE);
  if (existsSync3(layoutPath)) {
    return layoutPath;
  }
  const legacyPath = join3(legacyTopologyDir(target), LEGACY_TOPOLOGY_FILE);
  if (existsSync3(legacyPath)) {
    return legacyPath;
  }
  return layoutPath;
}
function findEligibleTopologyDir(target, topologyRealPath) {
  for (const dir of [workspaceLayoutDir(target), legacyTopologyDir(target)]) {
    if (!existsSync3(dir)) {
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
  if (!existsSync3(resolvedTopologyPath)) {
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
  const backupsDir = join3(topologyDir, "backups");
  const paths = {
    workspaceRoot: target.workspaceRoot,
    workspaceRootRealPath: target.workspaceRootRealPath,
    topologyDir,
    topologyDirRealPath,
    configPath: target.configPath,
    tempPath: `${target.configPath}.${runId}.tmp`,
    backupsDir,
    backupPath: join3(backupsDir, `${runId}-specify.json.bak`),
    reportPath: join3(topologyDir, "topology-apply-report.md"),
    lockDir: join3(topologyDir, ".topology-apply.lock")
  };
  for (const [label, candidate] of Object.entries(paths)) {
    if (typeof candidate !== "string" || label.endsWith("RealPath") || label === "workspaceRoot") {
      continue;
    }
    assertExistingParentsNoSymlink(target.workspaceRoot, candidate, label);
    const existingPath = existsSync3(candidate) ? realpathSync.native(candidate) : realpathSync.native(nearestExistingAncestor(dirname(candidate)));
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
  existsSync as existsSync4,
  fchmodSync,
  fsyncSync,
  lstatSync as lstatSync2,
  mkdirSync,
  openSync as openSync2,
  readdirSync as readdirSync3,
  readFileSync as readFileSync3,
  realpathSync as realpathSync2,
  renameSync,
  rmSync,
  statSync as statSync3,
  writeFileSync
} from "node:fs";
import { hostname as hostname2 } from "node:os";
import { basename, join as join4, relative as relative4, sep } from "node:path";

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
    const parsed = JSON.parse(readFileSync3(path, "utf-8"));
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
    return hashBytes(readFileSync3(fd));
  } finally {
    closeSync2(fd);
  }
}
function tryBreakDeadLock(lockDir, expectedRawBeforeHash, targetPath) {
  const metadata = readJson(join4(lockDir, "metadata.json"));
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
    if (expectedHash && existsSync4(paths.lockDir) && tryBreakDeadLock(paths.lockDir, expectedHash, paths.configPath)) {
      mkdirSync(paths.lockDir, { mode: 448 });
    } else {
      const existingMetadata = existsSync4(paths.lockDir) ? readFileSync3(join4(paths.lockDir, "metadata.json"), "utf-8") : "metadata unavailable";
      throw new CliExitError(`Topology apply lock exists at ${paths.lockDir}. Metadata: ${existingMetadata}. Manual cleanup after verifying no apply is running: rm -rf "${paths.lockDir}"`, EXIT_FAIL_CLOSED, "apply-lock");
    }
  }
  writeFileSync(join4(paths.lockDir, "metadata.json"), JSON.stringify({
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
  const targetRelative = relative4(repoRoot, targetRealPath);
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
  const gitignore = join4(backupsDir, ".gitignore");
  if (!existsSync4(gitignore)) {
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
  if (!existsSync4(backupsDir)) {
    return;
  }
  const currentName = currentBackupPath ? basename(currentBackupPath) : undefined;
  const backups = readdirSync3(backupsDir).filter((name) => name.endsWith("-specify.json.bak")).map((name) => {
    const path = join4(backupsDir, name);
    return { name, path, mtimeMs: statSync3(path).mtimeMs };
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
if (false) {}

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
if (false) {}

// .specify/scripts/ts/src/commands/ut/backfill/auto.ts
import { existsSync as existsSync5, mkdirSync as mkdirSync2 } from "node:fs";
import { join as join5 } from "node:path";

// .specify/scripts/ts/src/commands/ut/cli-error-handler.ts
function handleCliError(config, opts) {
  if (config.error?.startsWith("parse_error:")) {
    return { error: "parse_error", message: config.error };
  }
  if (config.error === "sub_workspace_not_found") {
    return {
      error: "sub_workspace_not_found",
      message: `Sub-workspace '${config.requestedSubWorkspace}' not found.`,
      availableSubWorkspaces: config.availableSubWorkspaces ?? []
    };
  }
  if (config.error === "module_not_found") {
    return {
      error: "module_not_found",
      message: `Module not found in sub-workspace "${config.targetSubWorkspace?.name ?? "(unknown)"}".`,
      availableModules: config.availableModules ?? []
    };
  }
  if (opts.module && !config.targetSubWorkspace) {
    return {
      error: "sub_workspace_required",
      message: `--module requires --sub-workspace. Pass both flags explicitly.`,
      availableSubWorkspaces: (config.subWorkspaces ?? []).map((s) => s.name)
    };
  }
  return null;
}

// .specify/scripts/ts/src/commands/ut/backfill/auto.ts
function createAutoCommand() {
  return new Command("auto").description("Validate environment for UT auto command").argument("<feature-id>", "Feature ID (e.g., aa-001)").option("--sub-workspace <name>", "Target sub-workspace").option("--module <name>", "Target module").option("--skip-run", "Skip running tests", false).option("--plan-only", "Only create plan", false).option("--force", "Force overwrite", false).action((featureId, opts) => {
    const repoRoot = getRepoRoot();
    const env = loadFeatureEnv(findConfigFile(repoRoot));
    featureId = featureId.toLowerCase();
    let feature;
    try {
      feature = parseFeatureId(featureId, repoRoot, env.specsRoot, env.defaultFolder);
    } catch (err) {
      process.stdout.write(formatAgentJson({ error: err instanceof Error ? err.message : String(err), featureId }));
      process.exit(1);
    }
    const config = detectConfig({ configAnchor: repoRoot, cwd: process.cwd(), subWorkspace: opts.subWorkspace, module: opts.module });
    const cliError = handleCliError(config, opts);
    if (cliError) {
      process.stdout.write(formatAgentJson(cliError));
      process.exit(1);
    }
    let createdFeatureDir = false;
    if (!existsSync5(feature.featureDir)) {
      mkdirSync2(feature.featureDir, { recursive: true });
      createdFeatureDir = true;
      process.stderr.write(`Created feature directory: ${feature.featureDir}
`);
    }
    const specFile = join5(feature.featureDir, "spec.md");
    const planFile = join5(feature.featureDir, "ut", "plan.md");
    const output = {
      workspaceRoot: config.workspaceRoot || repoRoot,
      featureId,
      featureDir: feature.featureDir,
      specFile,
      planFile,
      createdFeatureDir,
      hasSpec: existsSync5(specFile),
      hasPlan: existsSync5(planFile),
      skipRun: opts.skipRun,
      planOnly: opts.planOnly,
      force: opts.force,
      subWorkspaceName: opts.subWorkspace ?? "",
      subWorkspaces: (config.subWorkspaces ?? []).map((sw) => ({
        ...sw,
        hasModules: sw.hasModules ?? (sw.modules?.length ?? 0) > 0
      }))
    };
    if (config.targetModule) {
      output.moduleName = config.targetModule.name;
    }
    writeAgentJson(output);
  });
}
if (false) {}

// .specify/scripts/ts/src/commands/ut/backfill/impl.ts
import { existsSync as existsSync6 } from "node:fs";
import { join as join6 } from "node:path";
function createImplCommand() {
  return new Command("impl").description("Validate environment for UT code generation").argument("<feature-id>", "Feature ID (e.g., aa-001)").option("--sub-workspace <name>", "Target sub-workspace").option("--module <name>", "Target module").action((featureId, opts) => {
    const repoRoot = getRepoRoot();
    const env = loadFeatureEnv(findConfigFile(repoRoot));
    featureId = featureId.toLowerCase();
    let feature;
    try {
      feature = parseFeatureId(featureId, repoRoot, env.specsRoot, env.defaultFolder);
    } catch (err) {
      process.stdout.write(formatAgentJson({ error: err instanceof Error ? err.message : String(err), featureId }));
      process.exit(1);
    }
    const config = detectConfig({ configAnchor: repoRoot, cwd: process.cwd(), subWorkspace: opts.subWorkspace, module: opts.module });
    const cliError = handleCliError(config, opts);
    if (cliError) {
      process.stdout.write(formatAgentJson(cliError));
      process.exit(1);
    }
    if (!existsSync6(feature.featureDir)) {
      process.stderr.write(`Error: Feature directory not found: ${feature.featureDir}
`);
      process.exit(1);
    }
    const planFile = join6(feature.featureDir, "ut", "plan.md");
    if (!existsSync6(planFile)) {
      process.stderr.write(`Error: legacy UT plan not found: ${planFile}
`);
      process.exit(1);
    }
    const testSpecFile = join6(feature.featureDir, "ut-spec.md");
    const coverageFile = join6(feature.featureDir, "coverage-analysis.md");
    const output = {
      workspaceRoot: config.workspaceRoot || repoRoot,
      featureId,
      featureDir: feature.featureDir,
      planFile,
      testSpecFile,
      coverageFile,
      hasTestSpec: existsSync6(testSpecFile),
      hasCoverage: existsSync6(coverageFile),
      subWorkspaceName: opts.subWorkspace ?? "",
      subWorkspaces: (config.subWorkspaces ?? []).map((sw) => ({
        ...sw,
        hasModules: sw.hasModules ?? (sw.modules?.length ?? 0) > 0
      }))
    };
    if (config.targetModule) {
      output.moduleName = config.targetModule.name;
    }
    writeAgentJson(output);
  });
}
if (false) {}

// .specify/scripts/ts/src/commands/ut/backfill/index.ts
function createBackfillCommandGroup() {
  return new Command("backfill").description("Backfill workflow: retrofit unit tests onto existing code").addCommand(createAutoCommand()).addCommand(createImplCommand());
}
if (false) {}

// .specify/scripts/ts/src/commands/ut/index.ts
function createUtCommandGroup() {
  return new Command("ut").description("Unit-test commands (backfill workflow)").addCommand(createBackfillCommandGroup());
}
if (false) {}

// .specify/scripts/ts/src/commands/scout/index.ts
import { statSync as statSync6 } from "node:fs";
import { posix as posix3 } from "node:path";

// .specify/scripts/ts/src/commands/scout/args-validator.ts
import { existsSync as existsSync7 } from "node:fs";
import { resolve as resolve2, basename as basename2 } from "node:path";
var DEFAULT_TASK_HINT = "general codebase navigation";
var DEFAULT_SAMPLE_BUDGET = 10;
var SAMPLE_BUDGET_MIN = 1;
var SAMPLE_BUDGET_MAX = 50;
function validateArgs(opts) {
  const hasScope = !!opts.scope;
  const hasFromPack = !!opts.fromPack;
  if (hasScope && hasFromPack) {
    throw new Error("--scope and --from-pack are mutually exclusive");
  }
  if (!hasScope && !hasFromPack) {
    throw new Error("exactly one of --scope or --from-pack is required");
  }
  if (hasFromPack && (opts.include !== undefined || opts.ignore !== undefined)) {
    throw new Error("--include/--ignore cannot be combined with --from-pack: the pack is already built, " + "so filtering it has no effect. Re-pack with --scope <dir> --include/--ignore, " + "or narrow the existing pack via --scope instead.");
  }
  const sampleBudget = parseSampleBudget(opts.sampleBudget);
  const taskHint = opts.taskHint?.trim() || DEFAULT_TASK_HINT;
  const forceRefresh = !!opts.forceRefresh;
  if (hasScope) {
    const scope = resolve2(opts.scope);
    return {
      mode: "scope",
      scope,
      taskHint,
      sampleBudget,
      output: opts.output,
      forceRefresh,
      scopeKey: deriveScopeKey(scope),
      include: parsePatterns(opts.include),
      ignore: parsePatterns(opts.ignore)
    };
  }
  const packPath = resolve2(opts.fromPack);
  if (!existsSync7(packPath)) {
    throw new Error(`pack file not found: ${packPath}`);
  }
  return {
    mode: "from-pack",
    packPath,
    taskHint,
    sampleBudget,
    output: opts.output,
    forceRefresh,
    scopeKey: basename2(packPath, ".md")
  };
}
function parseSampleBudget(raw) {
  if (raw === undefined || raw === "")
    return DEFAULT_SAMPLE_BUDGET;
  const n = typeof raw === "number" ? raw : Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) {
    throw new Error(`--sample-budget must be a number, got: ${String(raw)}`);
  }
  if (n < SAMPLE_BUDGET_MIN || n > SAMPLE_BUDGET_MAX) {
    throw new Error(`--sample-budget must be between ${SAMPLE_BUDGET_MIN} and ${SAMPLE_BUDGET_MAX}`);
  }
  return n;
}
function parsePatterns(raw) {
  if (raw === undefined)
    return;
  const patterns = raw.split(",").map((p) => p.trim()).filter((p) => p.length > 0);
  return patterns.length > 0 ? patterns : undefined;
}
function deriveScopeKey(scopePath) {
  const base = basename2(scopePath);
  return base.replace(/[^\w.-]/g, "_") || "root";
}

// .specify/scripts/ts/src/commands/scout/cache-resolver.ts
import { existsSync as existsSync9, mkdirSync as mkdirSync3, readFileSync as readFileSync4, statSync as statSync5 } from "node:fs";
import { join as join8, resolve as resolve3 } from "node:path";

// .specify/scripts/ts/src/commands/manifest/find-project-root.ts
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
function findProjectRoot(start) {
  try {
    const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
      encoding: "utf-8",
      cwd: start,
      stdio: ["pipe", "pipe", "pipe"]
    });
    if (result.status === 0 && result.stdout.trim()) {
      return result.stdout.trim();
    }
  } catch {}
  let current = fs.realpathSync(start);
  while (true) {
    const specifyPath = path.join(current, ".specify");
    if (fs.existsSync(specifyPath) && fs.statSync(specifyPath).isDirectory()) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current)
      break;
    current = parent;
  }
  return fs.realpathSync(start);
}

// .specify/scripts/ts/src/commands/scout/types.ts
var TIER1_VERSION = 2;
var MAX_SCOUT_FILES = 800;
var MAX_AGGREGATED_BYTES = 50000;

// .specify/scripts/ts/src/commands/scout/cache-resolver.ts
var CACHE_REL = ".specify/cache/tdk-scout";
function resolveCachePaths(opts) {
  const cwd = opts.cwd ?? process.cwd();
  let projectRoot;
  try {
    projectRoot = findProjectRoot(cwd);
  } catch {
    projectRoot = resolve3(cwd);
  }
  const cacheRoot = join8(projectRoot, CACHE_REL);
  mkdirSync3(cacheRoot, { recursive: true });
  const packPath = opts.packPathOverride ? resolve3(opts.packPathOverride) : join8(cacheRoot, `${opts.scopeKey}.md`);
  const tier1JsonPath = join8(cacheRoot, `${opts.scopeKey}-tier1.json`);
  const outputPath = opts.outputPathOverride ? resolve3(opts.outputPathOverride) : join8(cacheRoot, `${opts.scopeKey}.md`);
  return { cacheRoot, packPath, tier1JsonPath, outputPath };
}
function readTier1Cache(tier1JsonPath, packPath) {
  if (!existsSync9(tier1JsonPath) || !existsSync9(packPath))
    return;
  const jsonStat = statSync5(tier1JsonPath);
  const packStat = statSync5(packPath);
  if (jsonStat.mtimeMs < packStat.mtimeMs)
    return;
  try {
    const cached = JSON.parse(readFileSync4(tier1JsonPath, "utf-8"));
    return cached?.tier1Version === TIER1_VERSION ? cached : undefined;
  } catch {
    return;
  }
}

// .specify/scripts/ts/src/commands/scout/repomix-runner.ts
import { spawnSync as spawnSync2 } from "node:child_process";
import { mkdirSync as mkdirSync4 } from "node:fs";
import { dirname as dirname3 } from "node:path";
function buildRepomixArgs(opts) {
  const args = [opts.scope, "--style", "markdown", "-o", opts.outputPath];
  if (opts.include && opts.include.length > 0)
    args.push("--include", opts.include.join(","));
  if (opts.ignore && opts.ignore.length > 0)
    args.push("--ignore", opts.ignore.join(","));
  return args;
}
function ensureRepomixOnPath() {
  const probe = spawnSync2("repomix", ["--version"], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf-8"
  });
  if (probe.status !== 0) {
    throw new Error(`repomix binary not found on PATH.
` + "Install: npm install -g repomix (or brew install repomix)");
  }
}
function runRepomix(opts) {
  ensureRepomixOnPath();
  mkdirSync4(dirname3(opts.outputPath), { recursive: true });
  const result = spawnSync2("repomix", buildRepomixArgs(opts), { stdio: ["ignore", "pipe", "pipe"], encoding: "utf-8" });
  if (result.stdout)
    process.stderr.write(result.stdout);
  if (result.stderr)
    process.stderr.write(result.stderr);
  if (result.status !== 0) {
    throw new Error(`repomix exited with status ${result.status} (scope: ${opts.scope})`);
  }
  return opts.outputPath;
}

// .specify/scripts/ts/src/commands/scout/extract.ts
import { readFileSync as readFileSync5, writeFileSync as writeFileSync2, renameSync as renameSync2, mkdirSync as mkdirSync5 } from "node:fs";
import { dirname as dirname4, basename as basename3 } from "node:path";

// .specify/scripts/ts/src/commands/scout/pack-splitter.ts
var MD_HEADER_RE = /^## File: (.+)$/gm;
var EQ_HEADER_RE = /^={2,}\nFile: (.+?)\n={2,}\n?/gm;
function splitPack(content) {
  const headers = collectHeaders(content);
  if (headers.length === 0)
    return [];
  headers.sort((a, b) => a.headerStart - b.headerStart);
  const blocks = [];
  for (let i = 0;i < headers.length; i++) {
    const cur = headers[i];
    const next = headers[i + 1];
    if (!cur || !cur.path)
      continue;
    const end = next ? next.headerStart : content.length;
    const raw = content.slice(cur.bodyStart, end);
    blocks.push({ path: cur.path, body: stripFencedBody(raw) });
  }
  return blocks;
}
function collectHeaders(content) {
  const headers = [];
  for (const m of content.matchAll(MD_HEADER_RE)) {
    if (m.index === undefined)
      continue;
    headers.push({
      path: (m[1] ?? "").trim(),
      headerStart: m.index,
      bodyStart: m.index + m[0].length + 1
    });
  }
  for (const m of content.matchAll(EQ_HEADER_RE)) {
    if (m.index === undefined)
      continue;
    headers.push({
      path: (m[1] ?? "").trim(),
      headerStart: m.index,
      bodyStart: m.index + m[0].length
    });
  }
  return headers;
}
function stripFencedBody(raw) {
  const lines = raw.split(`
`);
  while (lines.length > 0 && lines[lines.length - 1] === "")
    lines.pop();
  if (lines.length >= 2) {
    const first = (lines[0] ?? "").trimStart();
    if (/^```[\w-]*$/.test(first)) {
      const last = lines[lines.length - 1] ?? "";
      if (last.trim() === "```") {
        return lines.slice(1, -1).join(`
`);
      }
      return lines.slice(1).join(`
`);
    }
  }
  return lines.join(`
`);
}

// .specify/scripts/ts/src/commands/scout/tree-builder.ts
var MAX_DEPTH = 8;
var MAX_SIBLINGS = 50;
function buildTree(paths) {
  const root = {};
  for (const p of paths) {
    if (!p)
      continue;
    const parts = p.split("/").filter(Boolean);
    insertPath(root, parts, 0);
  }
  return summarize(root);
}
function insertPath(node, parts, depth) {
  if (parts.length === 0)
    return;
  if (depth >= MAX_DEPTH) {
    const bucket = node["__truncated__"] ?? [];
    bucket.push(parts.join("/"));
    node["__truncated__"] = bucket;
    return;
  }
  const head = parts[0];
  if (head === undefined)
    return;
  if (parts.length === 1) {
    const files = node["__files__"] ?? [];
    files.push(head);
    node["__files__"] = files;
    return;
  }
  const existing = node[head];
  let child;
  if (existing && !Array.isArray(existing)) {
    child = existing;
  } else {
    child = {};
    node[head] = child;
  }
  insertPath(child, parts.slice(1), depth + 1);
}
function summarize(node) {
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === "__files__" && Array.isArray(v)) {
      out["__files__"] = v.length > MAX_SIBLINGS ? [...v.slice(0, MAX_SIBLINGS), `_more: ${v.length - MAX_SIBLINGS}`] : v;
    } else if (k === "__truncated__" && Array.isArray(v)) {
      out[k] = v;
    } else if (!Array.isArray(v)) {
      out[k] = summarize(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

// .specify/scripts/ts/src/commands/scout/tokens.ts
function estimateTokens(body) {
  return Math.ceil(body.length / 4);
}

// .specify/scripts/ts/src/commands/scout/language-parsers/ts-js.ts
var IMPORT_ESM_RE = /^\s*import\s+[\s\S]+?\s+from\s+['"]([^'"]+)['"]/gm;
var IMPORT_BARE_RE = /^\s*import\s+['"]([^'"]+)['"]/gm;
var REQUIRE_RE = /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g;
var EXPORT_NAMED_RE = /^\s*export\s+(?:default\s+)?(?:async\s+)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/gm;
var EXPORT_DEFAULT_NAMED_RE = /^\s*export\s+default\s+(?:async\s+)?(?:function|class)\s+(\w+)/gm;
var EXPORT_REEXPORT_RE = /^\s*export\s+\{\s*([^}]+)\}/gm;
var SYMBOL_RE = /^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/gm;
function uniq(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}
function collectGroup(re, body, group = 1) {
  return Array.from(body.matchAll(re), (m) => m[group] ?? "").filter(Boolean);
}
var tsJsParser = {
  extractImports(body) {
    const items = [];
    items.push(...collectGroup(IMPORT_ESM_RE, body));
    items.push(...collectGroup(IMPORT_BARE_RE, body));
    items.push(...collectGroup(REQUIRE_RE, body));
    return uniq(items);
  },
  extractExports(body) {
    const items = [];
    items.push(...collectGroup(EXPORT_NAMED_RE, body));
    items.push(...collectGroup(EXPORT_DEFAULT_NAMED_RE, body));
    for (const m of body.matchAll(EXPORT_REEXPORT_RE)) {
      const inner = (m[1] ?? "").split(",").map((s) => s.trim().split(/\s+as\s+/)[0]?.trim()).filter(Boolean);
      items.push(...inner);
    }
    return uniq(items);
  },
  extractSymbols(body) {
    return uniq(collectGroup(SYMBOL_RE, body));
  }
};

// .specify/scripts/ts/src/commands/scout/language-parsers/python.ts
var IMPORT_RE = /^\s*(?:from\s+([\w.]+)\s+)?import\s+([^\n#]+)/gm;
var DEF_RE = /^\s*(?:async\s+)?def\s+(\w+)/gm;
var CLASS_RE = /^\s*class\s+(\w+)/gm;
function uniq2(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}
var pythonParser = {
  extractImports(body) {
    const items = [];
    for (const m of body.matchAll(IMPORT_RE)) {
      const from = (m[1] ?? "").trim();
      const tail = (m[2] ?? "").trim();
      if (from) {
        items.push(from);
      } else {
        for (const part of tail.split(",")) {
          const name = part.trim().split(/\s+as\s+/)[0]?.trim();
          if (name)
            items.push(name);
        }
      }
    }
    return uniq2(items);
  },
  extractExports(body) {
    const items = [];
    for (const m of body.matchAll(DEF_RE)) {
      const name = m[1];
      if (name && !name.startsWith("_"))
        items.push(name);
    }
    for (const m of body.matchAll(CLASS_RE)) {
      const name = m[1];
      if (name && !name.startsWith("_"))
        items.push(name);
    }
    return uniq2(items);
  },
  extractSymbols(body) {
    const items = [];
    items.push(...Array.from(body.matchAll(DEF_RE), (m) => m[1] ?? ""));
    items.push(...Array.from(body.matchAll(CLASS_RE), (m) => m[1] ?? ""));
    return uniq2(items);
  }
};

// .specify/scripts/ts/src/commands/scout/language-parsers/go.ts
var IMPORT_SINGLE_RE = /^\s*import\s+(?:\w+\s+)?["']([^"']+)["']/gm;
var IMPORT_GROUP_RE = /^\s*import\s*\(([\s\S]*?)\)/gm;
var FUNC_RE = /^\s*func\s+(?:\([^)]+\)\s+)?(\w+)/gm;
var TYPE_RE = /^\s*type\s+(\w+)/gm;
var QUOTED_PATH_RE = /(?:\w+\s+)?["']([^"']+)["']/;
function uniq3(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}
var goParser = {
  extractImports(body) {
    const items = [];
    for (const m of body.matchAll(IMPORT_SINGLE_RE)) {
      if (m[1])
        items.push(m[1]);
    }
    for (const m of body.matchAll(IMPORT_GROUP_RE)) {
      const inner = m[1] ?? "";
      for (const line of inner.split(`
`)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("//"))
          continue;
        const match = QUOTED_PATH_RE.exec(trimmed);
        if (match && match[1])
          items.push(match[1]);
      }
    }
    return uniq3(items);
  },
  extractExports(body) {
    const items = [];
    for (const m of body.matchAll(FUNC_RE)) {
      const name = m[1];
      if (name && /^[A-Z]/.test(name))
        items.push(name);
    }
    for (const m of body.matchAll(TYPE_RE)) {
      const name = m[1];
      if (name && /^[A-Z]/.test(name))
        items.push(name);
    }
    return uniq3(items);
  },
  extractSymbols(body) {
    const items = [];
    items.push(...Array.from(body.matchAll(FUNC_RE), (m) => m[1] ?? ""));
    items.push(...Array.from(body.matchAll(TYPE_RE), (m) => m[1] ?? ""));
    return uniq3(items);
  }
};

// .specify/scripts/ts/src/commands/scout/language-parsers/index.ts
var EXT_MAP = {
  ".ts": tsJsParser,
  ".tsx": tsJsParser,
  ".js": tsJsParser,
  ".jsx": tsJsParser,
  ".mjs": tsJsParser,
  ".cjs": tsJsParser,
  ".py": pythonParser,
  ".go": goParser
};
function getParser(filePath) {
  const lower = filePath.toLowerCase();
  for (const [ext, parser] of Object.entries(EXT_MAP)) {
    if (lower.endsWith(ext))
      return parser;
  }
  return null;
}

// .specify/scripts/ts/src/commands/scout/dir-aggregator.ts
import { posix as posix2 } from "node:path";
var MAX_REPRESENTATIVE_FILES = 50;
var MAX_ENTRY_POINTS = 3;
var JS_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"];
var ENTRY_POINT = /^(?:(?:index|main|app|server|cli|mod)\.(?:[cm]?[jt]sx?|py|go|rs)|__(?:init|main)__\.py)$/i;
function bytes(value) {
  return Buffer.byteLength(JSON.stringify(value), "utf-8");
}
function groupPath(directory, depth) {
  return depth === 0 || directory.parts.length === 0 ? "." : directory.parts.slice(0, depth).join("/");
}
function aggregateTier1(result, blocks) {
  const unparsed = new Set(result.unparsed);
  const directories = new Map;
  let maxDepth = 0;
  const entries = result.files.map((file) => {
    const path = posix2.dirname(posix2.normalize(file.path));
    let directory = directories.get(path);
    if (!directory) {
      directory = { path, parts: path === "." ? [] : path.split("/") };
      directories.set(path, directory);
      maxDepth = Math.max(maxDepth, directory.parts.length);
    }
    const fileBytes = bytes(file);
    const unparsedBytes = unparsed.has(file.path) ? bytes(file.path) : 0;
    return { file, directory, entryPoint: ENTRY_POINT.test(posix2.basename(file.path)), fileBytes, unparsedBytes };
  });
  entries.sort((a, b) => Number(b.entryPoint) - Number(a.entryPoint) || comparePaths(a.file.path, b.file.path));
  const dependencies = resolveDependencies(entries, blocks);
  const atDepth = (depth) => {
    const groups = new Map;
    const directoryGroups = new Map;
    for (const directory of directories.values())
      directoryGroups.set(directory.path, groupPath(directory, depth));
    const candidates = new Map;
    for (const entry of entries) {
      const path = directoryGroups.get(entry.directory.path);
      let group = groups.get(path);
      if (!group) {
        group = { path, fileCount: 0, totalLoc: 0, totalTokens: 0, entryPoints: [], imports: [] };
        groups.set(path, group);
      }
      group.fileCount++;
      group.totalLoc += entry.file.loc;
      group.totalTokens += entry.file.tokens;
      let groupEntries = candidates.get(path);
      if (!groupEntries)
        candidates.set(path, groupEntries = []);
      groupEntries.push(entry);
    }
    if (groups.size > MAX_REPRESENTATIVE_FILES)
      return;
    const edges = new Map;
    for (const entry of entries) {
      const source = directoryGroups.get(entry.directory.path);
      const targets = new Set;
      for (const target of dependencies.get(entry) ?? []) {
        const group = directoryGroups.get(target);
        if (group !== source)
          targets.add(group);
      }
      if (targets.size === 0)
        continue;
      let imports = edges.get(source);
      if (!imports)
        edges.set(source, imports = new Map);
      for (const target of targets)
        imports.set(target, (imports.get(target) ?? 0) + 1);
    }
    for (const [source, imports] of edges) {
      groups.get(source).imports = [...imports].sort(([a], [b]) => comparePaths(a, b)).map(([path, fileCount]) => ({ path, fileCount }));
    }
    const bounded = {
      ...result,
      files: [],
      tree: {},
      unparsed: [],
      unparsedCount: result.unparsed.length,
      aggregated: [...groups.values()].sort((a, b) => comparePaths(a.path, b.path)),
      aggregationDepth: depth
    };
    for (const smallest of [false, true]) {
      bounded.files = [];
      bounded.unparsed = [];
      for (const [path, groupEntries] of candidates) {
        let representative = groupEntries[0];
        if (smallest) {
          let representativeBytes = representative.fileBytes + representative.unparsedBytes + bytes(representative.file.path) + bytes(buildTree([representative.file.path]));
          for (const entry of groupEntries) {
            const viewBytes = entry.fileBytes + entry.unparsedBytes + bytes(entry.file.path) + bytes(buildTree([entry.file.path]));
            if (viewBytes < representativeBytes) {
              representative = entry;
              representativeBytes = viewBytes;
            }
          }
        }
        bounded.files.push(representative.file);
        if (representative.unparsedBytes)
          bounded.unparsed.push(representative.file.path);
        groups.get(path).entryPoints = [representative.file.path];
      }
      bounded.tree = buildTree(bounded.files.map((file) => file.path));
      if (bytes(bounded) <= MAX_AGGREGATED_BYTES)
        break;
      if (smallest)
        return;
    }
    let serializedBytes = bytes(bounded);
    const selected = new Set(bounded.files.map((file) => file.path));
    for (const entry of entries) {
      if (bounded.files.length >= MAX_REPRESENTATIVE_FILES)
        break;
      if (selected.has(entry.file.path))
        continue;
      const group = groups.get(groupPath(entry.directory, depth));
      const anchorDelta = group.entryPoints.length < MAX_ENTRY_POINTS ? bytes(entry.file.path) + 1 : 0;
      const fileDelta = entry.fileBytes + 1;
      const unparsedDelta = entry.unparsedBytes + (entry.unparsedBytes && bounded.unparsed.length ? 1 : 0);
      if (serializedBytes + fileDelta + unparsedDelta + anchorDelta > MAX_AGGREGATED_BYTES)
        continue;
      const addition = treeAddition(bounded.tree, buildTree([entry.file.path]));
      if (serializedBytes + fileDelta + unparsedDelta + anchorDelta + addition.bytes > MAX_AGGREGATED_BYTES)
        continue;
      addition.apply();
      bounded.files.push(entry.file);
      selected.add(entry.file.path);
      if (entry.unparsedBytes)
        bounded.unparsed.push(entry.file.path);
      if (anchorDelta)
        group.entryPoints.push(entry.file.path);
      serializedBytes += fileDelta + unparsedDelta + anchorDelta + addition.bytes;
    }
    if (bytes(bounded) > MAX_AGGREGATED_BYTES)
      return;
    return bounded;
  };
  let bounded = atDepth(maxDepth);
  if (!bounded) {
    let low = 0;
    let high = maxDepth;
    bounded = atDepth(0);
    if (!bounded) {
      throw new Error(`directory summary cannot fit ${MAX_AGGREGATED_BYTES} UTF-8 bytes with an original representative per group. ` + "Re-run with --scope <subdir> or --include <patterns> to narrow the scope.");
    }
    while (low + 1 < high) {
      const depth = Math.floor((low + high) / 2);
      const candidate = atDepth(depth);
      if (candidate) {
        low = depth;
        bounded = candidate;
      } else {
        high = depth;
      }
    }
  }
  return bounded;
}
function comparePaths(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function treeAddition(tree, singleton) {
  let target = tree;
  let source = singleton;
  while (true) {
    const [key, value] = Object.entries(source)[0];
    const existing = target[key];
    if (existing === undefined) {
      const parent = target;
      return {
        bytes: bytes(key) + 1 + bytes(value) + (Object.keys(parent).length ? 1 : 0),
        apply: () => {
          parent[key] = value;
        }
      };
    }
    if (Array.isArray(existing) && Array.isArray(value)) {
      const item = value[0];
      return { bytes: bytes(item) + (existing.length ? 1 : 0), apply: () => {
        existing.push(item);
      } };
    }
    if (Array.isArray(existing) || Array.isArray(value)) {
      throw new Error("conflicting file and directory paths in pack; narrow the scope or rebuild the pack.");
    }
    target = existing;
    source = value;
  }
}
function resolveDependencies(entries, blocks) {
  const byPath = new Map;
  const goDirectories = new Set;
  for (const entry of entries) {
    const path = posix2.normalize(entry.file.path);
    byPath.set(path, byPath.has(path) ? null : entry);
    if (path.endsWith(".go"))
      goDirectories.add(entry.directory.path);
  }
  const goModules = new Map;
  for (const block of blocks) {
    if (posix2.basename(block.path) !== "go.mod")
      continue;
    const match = /^\s*module\s+(?:"([^"]+)"|([^\s]+))/m.exec(block.body);
    const module = match?.[1] ?? match?.[2];
    if (module)
      goModules.set(module, goModules.has(module) ? null : posix2.dirname(posix2.normalize(block.path)));
  }
  const uniqueFile = (paths) => {
    let found;
    for (const path of paths) {
      const entry = byPath.get(path);
      if (entry === null || entry && found)
        return;
      if (entry)
        found = entry;
    }
    return found;
  };
  const dependencies = new Map;
  for (const entry of entries) {
    const extension = posix2.extname(entry.file.path).toLowerCase();
    const targets = new Set;
    for (const specifier of entry.file.imports) {
      let directory;
      if (JS_EXTENSIONS.includes(extension) && /^(?:\.?\.)(?:\/|$)/.test(specifier)) {
        const path = posix2.normalize(posix2.join(entry.directory.path, specifier));
        if (path === ".." || path.startsWith("../") || posix2.isAbsolute(path))
          continue;
        const exact = byPath.get(path);
        if (exact)
          directory = exact.directory.path;
        else if (exact !== null) {
          const ext = posix2.extname(path);
          if (!ext) {
            const directPaths = JS_EXTENSIONS.map((suffix) => path + suffix);
            const directExists = directPaths.some((candidate) => byPath.has(candidate));
            directory = uniqueFile(directExists ? directPaths : JS_EXTENSIONS.map((suffix) => `${path}/index${suffix}`))?.directory.path;
          } else if ([".js", ".jsx", ".mjs", ".cjs"].includes(ext)) {
            const replacements = ext === ".mjs" ? [".mts"] : ext === ".cjs" ? [".cts"] : [".ts", ".tsx"];
            directory = uniqueFile(replacements.map((suffix) => path.slice(0, -ext.length) + suffix))?.directory.path;
          }
        }
      } else if (extension === ".py" && /^[\w.]+$/.test(specifier)) {
        const leading = /^\.+/.exec(specifier)?.[0].length ?? 0;
        let base = ".";
        if (leading) {
          if (entry.directory.parts.length < leading)
            continue;
          base = entry.directory.parts.slice(0, entry.directory.parts.length - leading + 1).join("/");
        }
        const module = specifier.slice(leading).replaceAll(".", "/");
        const path = posix2.join(base, module);
        directory = uniqueFile(module ? [`${path}.py`, `${path}/__init__.py`] : [`${path}/__init__.py`])?.directory.path;
      } else if (extension === ".go") {
        let path;
        if (/^\.\.?\//.test(specifier)) {
          path = posix2.normalize(posix2.join(entry.directory.path, specifier));
        } else {
          let prefix = specifier;
          while (prefix) {
            if (goModules.has(prefix)) {
              const root = goModules.get(prefix);
              if (root !== null && root !== undefined)
                path = posix2.join(root, specifier.slice(prefix.length));
              break;
            }
            const slash = prefix.lastIndexOf("/");
            prefix = slash < 0 ? "" : prefix.slice(0, slash);
          }
        }
        if (path && path !== ".." && !path.startsWith("../") && goDirectories.has(path))
          directory = path;
      }
      if (directory !== undefined)
        targets.add(directory);
    }
    if (targets.size)
      dependencies.set(entry, [...targets]);
  }
  return dependencies;
}

// .specify/scripts/ts/src/commands/scout/extract.ts
function extractPack(packPath, outputPath, opts = {}) {
  const content = readFileSync5(packPath, "utf-8");
  const blocks = splitPack(content);
  const files = [];
  const unparsed = [];
  let totalLoc = 0;
  let totalTokens = 0;
  for (const block of blocks) {
    const loc = block.body ? block.body.split(`
`).length : 0;
    const tokens = estimateTokens(block.body);
    const parser = getParser(block.path);
    let imports = [];
    let exports = [];
    let symbols = [];
    if (parser) {
      try {
        imports = parser.extractImports(block.body);
        exports = parser.extractExports(block.body);
        symbols = parser.extractSymbols(block.body);
      } catch {
        unparsed.push(block.path);
      }
    }
    files.push({ path: block.path, loc, tokens, imports, exports, symbols });
    totalLoc += loc;
    totalTokens += tokens;
  }
  const needsAggregation = files.length > MAX_SCOUT_FILES;
  let result = {
    tier1Version: TIER1_VERSION,
    scope: opts.scope ?? basename3(packPath, ".md"),
    totalFiles: files.length,
    totalLoc,
    totalTokens,
    tier1GeneratedAt: new Date().toISOString(),
    files,
    tree: needsAggregation ? {} : buildTree(files.map((f) => f.path)),
    unparsed
  };
  if (needsAggregation)
    result = aggregateTier1(result, blocks);
  mkdirSync5(dirname4(outputPath), { recursive: true });
  const tmp = `${outputPath}.tmp`;
  writeFileSync2(tmp, JSON.stringify(result, null, needsAggregation ? undefined : 2), "utf-8");
  renameSync2(tmp, outputPath);
  return result;
}

// .specify/scripts/ts/src/commands/scout/index.ts
var PACK_SIZE_WARN_BYTES = 1e6;
function runScout(args, deps = {}) {
  const repomix = deps.runRepomix ?? runRepomix;
  const extract = deps.extractPack ?? extractPack;
  const readCache = deps.readTier1Cache ?? readTier1Cache;
  const packPathOverride = args.mode === "from-pack" ? args.packPath : undefined;
  const paths = resolveCachePaths({
    scopeKey: args.scopeKey,
    packPathOverride,
    outputPathOverride: args.output
  });
  let packPath;
  if (args.mode === "scope") {
    process.stderr.write(`[tdk-scout] running repomix on ${args.scope}
`);
    packPath = repomix({
      scope: args.scope,
      outputPath: paths.packPath,
      include: args.include,
      ignore: args.ignore
    });
  } else {
    packPath = paths.packPath;
  }
  warnOnLargePack(packPath);
  let cacheHit = false;
  const cached = args.forceRefresh ? undefined : readCache(paths.tier1JsonPath, packPath);
  if (cached !== undefined) {
    assertCachedTier1(cached, paths.tier1JsonPath);
    process.stderr.write(`[tdk-scout] tier 1 cache hit
`);
    cacheHit = true;
  } else {
    process.stderr.write(`[tdk-scout] running tier 1 extract
`);
    extract(packPath, paths.tier1JsonPath, { scope: args.scopeKey });
  }
  return {
    packPath,
    tier1JsonPath: paths.tier1JsonPath,
    outputPath: paths.outputPath,
    taskHint: args.taskHint,
    sampleBudget: args.sampleBudget,
    cacheHit
  };
}
function warnOnLargePack(packPath) {
  const packBytes = statSync6(packPath).size;
  if (packBytes <= PACK_SIZE_WARN_BYTES)
    return;
  process.stderr.write(`[tdk-scout] warning: pack is ${packBytes} bytes (> ${PACK_SIZE_WARN_BYTES}); ` + `tier 1 uses bounded directory aggregation above ${MAX_SCOUT_FILES} files. ` + `Pack bytes alone do not determine report size.
`);
}
function assertCachedTier1(tier1, path) {
  const recovery = "Re-run with --force-refresh to rebuild it.";
  if (typeof tier1.totalFiles !== "number" || !Number.isSafeInteger(tier1.totalFiles) || tier1.totalFiles < 0) {
    throw new Error(`cached tier 1 JSON has no usable totalFiles: ${path}. ${recovery}`);
  }
  let valid = tier1.tier1Version === TIER1_VERSION && typeof tier1.scope === "string" && tier1.scope.length > 0 && typeof tier1.tier1GeneratedAt === "string" && tier1.tier1GeneratedAt.length > 0 && Number.isSafeInteger(tier1.totalLoc) && tier1.totalLoc >= 0 && Number.isSafeInteger(tier1.totalTokens) && tier1.totalTokens >= 0 && Array.isArray(tier1.files) && isStringArray(tier1.unparsed) && tier1.tree !== null && typeof tier1.tree === "object" && !Array.isArray(tier1.tree);
  let filePaths;
  if (valid) {
    valid = tier1.files.every((file) => file !== null && typeof file === "object" && typeof file.path === "string" && file.path.length > 0 && Number.isSafeInteger(file.loc) && file.loc >= 0 && Number.isSafeInteger(file.tokens) && file.tokens >= 0 && isStringArray(file.imports) && isStringArray(file.exports) && isStringArray(file.symbols));
    if (valid) {
      filePaths = new Set(tier1.files.map((file) => file.path));
      valid = filePaths.size === tier1.files.length && tier1.unparsed.every((file) => filePaths.has(file));
    }
    if (tier1.totalFiles <= MAX_SCOUT_FILES) {
      valid &&= tier1.aggregated === undefined && tier1.files.length === tier1.totalFiles;
    } else {
      const groups = tier1.aggregated;
      valid &&= tier1.files.length > 0 && tier1.files.length <= MAX_REPRESENTATIVE_FILES && typeof tier1.aggregationDepth === "number" && Number.isSafeInteger(tier1.aggregationDepth) && tier1.aggregationDepth >= 0 && typeof tier1.unparsedCount === "number" && Number.isSafeInteger(tier1.unparsedCount) && tier1.unparsedCount >= tier1.unparsed.length && tier1.unparsedCount <= tier1.totalFiles && Array.isArray(groups) && groups.length > 0 && statSync6(path).size <= MAX_AGGREGATED_BYTES;
      if (valid && groups) {
        const groupPaths = new Set;
        const fileGroups = new Map;
        for (const file of tier1.files) {
          const parent = posix3.dirname(posix3.normalize(file.path));
          const group = tier1.aggregationDepth === 0 || parent === "." ? "." : parent.split("/").slice(0, tier1.aggregationDepth).join("/");
          fileGroups.set(file.path, group);
        }
        let totalFiles = 0;
        let totalLoc = 0;
        let totalTokens = 0;
        for (const group of groups) {
          if (group === null || typeof group !== "object" || typeof group.path !== "string" || !group.path || groupPaths.has(group.path) || !Number.isSafeInteger(group.fileCount) || group.fileCount <= 0 || !Number.isSafeInteger(group.totalLoc) || group.totalLoc < 0 || !Number.isSafeInteger(group.totalTokens) || group.totalTokens < 0 || !Array.isArray(group.entryPoints) || group.entryPoints.length === 0 || !group.entryPoints.every((entry) => typeof entry === "string" && fileGroups.get(entry) === group.path) || !Array.isArray(group.imports)) {
            valid = false;
            break;
          }
          groupPaths.add(group.path);
          totalFiles += group.fileCount;
          totalLoc += group.totalLoc;
          totalTokens += group.totalTokens;
        }
        valid &&= totalFiles === tier1.totalFiles && totalLoc === tier1.totalLoc && totalTokens === tier1.totalTokens && [...fileGroups.values()].every((group) => groupPaths.has(group));
        if (valid) {
          for (const group of groups) {
            const targets = new Set;
            for (const edge of group.imports) {
              if (edge === null || typeof edge !== "object" || !groupPaths.has(edge.path) || edge.path === group.path || targets.has(edge.path) || !Number.isSafeInteger(edge.fileCount) || edge.fileCount <= 0 || edge.fileCount > group.fileCount) {
                valid = false;
                break;
              }
              targets.add(edge.path);
            }
            if (!valid)
              break;
          }
        }
      }
    }
  }
  if (!valid)
    throw new Error(`cached tier 1 JSON has an unusable tier ${TIER1_VERSION} schema: ${path}. ${recovery}`);
}
function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function createScoutCommand() {
  return new Command("scout").description("Codebase navigation: pre-process repomix pack into Tier 1 JSON for tdk-scout-runner agent").option("--scope <dir>", "directory to scout (XOR with --from-pack)").option("--from-pack <file>", "reuse existing repomix pack (XOR with --scope)").option("--task-hint <str>", "bias agent file scoring").option("--sample-budget <n>", "max files for tier 2 to sample (1-50)", "10").option("--output <path>", "output report path (default: cache dir)").option("--force-refresh", "rebuild tier 1 even if cache fresh", false).option("--include <patterns>", "comma-separated glob patterns passed through to repomix (scope mode only)").option("--ignore <patterns>", "comma-separated glob patterns passed through to repomix as exclusions (scope mode only)").action((opts) => {
    try {
      const args = validateArgs({
        scope: opts["scope"],
        fromPack: opts["fromPack"],
        taskHint: opts["taskHint"],
        sampleBudget: opts["sampleBudget"],
        output: opts["output"],
        forceRefresh: opts["forceRefresh"],
        include: opts["include"],
        ignore: opts["ignore"]
      });
      const result = runScout(args);
      writeAgentJson(result);
    } catch (err) {
      process.stderr.write(`[tdk-scout] error: ${err.message}
`);
      process.exit(1);
    }
  });
}
if (false) {}

// .specify/scripts/ts/src/commands/sub-workspace/docs.ts
import { existsSync as existsSync10, readdirSync as readdirSync4 } from "node:fs";
import { join as join9, resolve as resolve4 } from "node:path";

// .specify/scripts/ts/src/commands/sub-workspace/types.ts
var EXPECTED_DOC_FILES = [
  "README.md",
  "architecture.md",
  "interfaces.md",
  "data-flow.md",
  "engineering.md"
];

class DocsError extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = "DocsError";
  }
}

// .specify/scripts/ts/src/commands/sub-workspace/repomix-pack.ts
import { spawnSync as spawnSync3 } from "node:child_process";
import { mkdirSync as mkdirSync6 } from "node:fs";
import { dirname as dirname5 } from "node:path";
function ensureRepomixOnPath2() {
  const probe = spawnSync3("repomix", ["--version"], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf-8"
  });
  if (probe.status !== 0) {
    throw new DocsError("MISSING_BIN", "repomix not found on PATH. Install: npm install -g repomix");
  }
}
function parseTokenCount(output) {
  const match = output.match(/Total\s+Tokens?\s*:\s*([\d,]+)/i);
  if (!match)
    return -1;
  const num = parseInt((match[1] ?? "").replace(/,/g, ""), 10);
  return Number.isFinite(num) ? num : -1;
}
function runRepomixPack(opts) {
  mkdirSync6(dirname5(opts.outputPath), { recursive: true });
  const result = spawnSync3("repomix", [opts.scope, "--style", "markdown", "--token-count-tree", "-o", opts.outputPath], { stdio: ["ignore", "pipe", "pipe"], encoding: "utf-8" });
  const combined = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (combined)
    process.stderr.write(combined);
  if (result.status !== 0) {
    throw new DocsError("MISSING_PATH", `repomix failed for ${opts.scope} (status ${result.status})`);
  }
  return {
    packedFile: opts.outputPath,
    tokenCount: parseTokenCount(combined)
  };
}

// .specify/scripts/ts/src/commands/sub-workspace/docs.ts
function validateDocsArgs(args) {
  const hasName = typeof args.subWorkspace === "string" && args.subWorkspace.length > 0;
  const hasAll = !!args.all;
  if (hasName && hasAll) {
    throw new DocsError("INVALID_ARGS", "--sub-workspace and --all are mutually exclusive");
  }
  if (!hasName && !hasAll) {
    throw new DocsError("NO_ARGS", "one of --sub-workspace <name> or --all is required");
  }
  if (hasName) {
    return { mode: "single", name: args.subWorkspace, force: !!args.force };
  }
  return { mode: "all", force: !!args.force };
}
function resolveTargets(resolved, cwd) {
  const cfg = detectConfig({ configAnchor: hostOf(cwd ?? process.cwd()) ?? undefined, cwd });
  if (!cfg.configFound) {
    throw new DocsError("CONFIG_NOT_FOUND", "No .specify config found in ancestor directories");
  }
  const list = cfg.subWorkspaces;
  if (list.length === 0) {
    throw new DocsError("EMPTY_CONFIG", "No sub-workspaces configured. Run /tdk-sub-workspace-init first.");
  }
  const selected = resolved.mode === "all" ? list : (() => {
    const found = list.find((sw) => sw.name === resolved.name);
    if (!found) {
      const available = list.map((s) => s.name).join(", ");
      throw new DocsError("UNKNOWN_SW", `Sub-workspace "${resolved.name}" not found. Available: ${available}`);
    }
    return [found];
  })();
  const targets = selected.map((sw) => {
    const absRoot = resolve4(cfg.workspaceRoot, sw.path);
    if (!existsSync10(absRoot)) {
      throw new DocsError("MISSING_PATH", `Sub-workspace "${sw.name}" path "${sw.path}" does not exist on disk`);
    }
    const outputDir = subWorkspaceDocsDir(cfg.workspaceRoot, cfg.docsPath, sw.name);
    return { name: sw.name, wsPath: sw.path, absRoot, outputDir };
  });
  return { workspaceRoot: cfg.workspaceRoot, docsPath: cfg.docsPath, targets };
}
function scanExistingDocs(outputDir) {
  if (!existsSync10(outputDir))
    return [];
  const entries = readdirSync4(outputDir, { withFileTypes: true });
  const present = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
  return EXPECTED_DOC_FILES.filter((f) => present.has(f));
}
function computeMode(existingFiles, force) {
  if (force)
    return "force";
  return existingFiles.length === 0 ? "init" : "update";
}
function runDocs(args, deps = {}, cwd) {
  let resolved;
  try {
    resolved = validateDocsArgs(args);
  } catch (e) {
    if (e instanceof DocsError)
      return { ok: false, error: e.message, code: e.code };
    throw e;
  }
  let plan;
  try {
    plan = resolveTargets(resolved, cwd);
  } catch (e) {
    if (e instanceof DocsError)
      return { ok: false, error: e.message, code: e.code };
    throw e;
  }
  const ensureBin = deps.ensureBin ?? ensureRepomixOnPath2;
  const pack = deps.pack ?? runRepomixPack;
  try {
    ensureBin();
  } catch (e) {
    if (e instanceof DocsError)
      return { ok: false, error: e.message, code: e.code };
    throw e;
  }
  const cacheDir = resolve4(plan.workspaceRoot, ".specify/cache/tdk-docs");
  const targets = [];
  const warnings = [];
  for (const t of plan.targets) {
    const packedFile = join9(cacheDir, `${t.name}.md`);
    let tokenCount = -1;
    try {
      const r = pack({ scope: t.absRoot, outputPath: packedFile });
      tokenCount = r.tokenCount;
    } catch (e) {
      if (e instanceof DocsError)
        return { ok: false, error: e.message, code: e.code };
      throw e;
    }
    if (tokenCount > 1e5) {
      warnings.push(`${t.name}: pack >${1e5} tokens (${tokenCount}); consider narrowing the sub-workspace root, or pack a subset with 'tdk scout --scope <dir> --include <patterns>'`);
    }
    const existingFiles = scanExistingDocs(t.outputDir);
    targets.push({
      name: t.name,
      wsPath: t.wsPath,
      outputDir: t.outputDir,
      packedFile,
      tokenCount,
      mode: computeMode(existingFiles, resolved.force),
      existingFiles
    });
  }
  return {
    ok: true,
    targets,
    cleanupCandidates: [cacheDir],
    warnings
  };
}
function createDocsCommand() {
  return new Command("docs").description("Pack each target sub-workspace via repomix and emit JSON plan for tdk-docs-writer agent.").option("--sub-workspace <name>", "target single sub-workspace by name").option("--all", "target every entry in config.subWorkspaces[]", false).option("--force", "force overwrite mode for all targets", false).action((opts) => {
    const envelope = runDocs({
      subWorkspace: opts["subWorkspace"],
      all: opts["all"],
      force: opts["force"]
    });
    writeAgentJson(envelope);
    if (!envelope.ok)
      process.exit(1);
  });
}
if (false) {}

// .specify/scripts/ts/src/commands/routing/delegate.ts
import { existsSync as existsSync12, readFileSync as readFileSync6, writeFileSync as writeFileSync3 } from "node:fs";
import { dirname as dirname6, join as join11, resolve as resolve6 } from "node:path";

// .specify/scripts/ts/src/utils/delegate-routing.ts
import { createHash as createHash2 } from "node:crypto";
import { existsSync as existsSync11 } from "node:fs";
import { isAbsolute as isAbsolute3, join as join10, relative as relative5, resolve as resolve5 } from "node:path";

// .specify/scripts/ts/src/utils/delegate-routing-proposal.ts
var AUTO_DETECTED_DOMAINS = ["research", "implement", "test", "database", "design"];
var EXPLICIT_DOMAINS = ["review", "epic-review"];

class RoutingProposalError extends Error {
  constructor(message) {
    super(message);
    this.name = "RoutingProposalError";
  }
}
function asRecord(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RoutingProposalError(`${label} must be an object`);
  }
  return value;
}
function normalizePlainToken(value, label) {
  if (typeof value !== "string") {
    throw new RoutingProposalError(`${label} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) {
    throw new RoutingProposalError(`${label} must be a single non-empty line`);
  }
  return trimmed;
}
function normalizeSkillName(value) {
  const trimmed = normalizePlainToken(value, "skill");
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (!/^\/[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(withSlash)) {
    throw new RoutingProposalError(`invalid skill name: ${trimmed}`);
  }
  return withSlash;
}
function normalizeAgentName(value) {
  const trimmed = normalizePlainToken(value, "agent");
  if (!/^@[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(trimmed)) {
    throw new RoutingProposalError(`invalid agent name: ${trimmed}`);
  }
  return trimmed;
}
function normalizeDelegate(value) {
  const trimmed = normalizePlainToken(value, "delegate");
  return trimmed.startsWith("@") ? normalizeAgentName(trimmed) : normalizeSkillName(trimmed);
}
function normalizeRoutingDomain(value) {
  const domain = normalizePlainToken(value, "domain");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(domain)) {
    throw new RoutingProposalError(`invalid domain: ${domain}`);
  }
  return domain;
}
function normalizeSubWorkspace(value) {
  const subWorkspace = normalizePlainToken(value, "subWorkspace");
  if (subWorkspace.startsWith("#")) {
    throw new RoutingProposalError(`invalid subWorkspace: ${subWorkspace}`);
  }
  return subWorkspace;
}
function normalizeDelegates(value) {
  const rawDelegates = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : null;
  if (!rawDelegates) {
    throw new RoutingProposalError("delegates must be an array or comma-separated string");
  }
  const normalized = [];
  for (const raw of rawDelegates) {
    const delegate = normalizeDelegate(raw);
    if (!normalized.includes(delegate))
      normalized.push(delegate);
  }
  if (normalized.length === 0) {
    throw new RoutingProposalError("delegates must contain at least one delegate");
  }
  return normalized;
}
function normalizeOperation(value) {
  if (value === undefined)
    return "register";
  if (value === "add" || value === "update" || value === "register")
    return value;
  throw new RoutingProposalError("operation must be add, update, or register");
}
function normalizeEntry(raw, index, warnings) {
  const entry = asRecord(raw, `entries[${index}]`);
  const domain = normalizeRoutingDomain(entry.domain);
  if (!AUTO_DETECTED_DOMAINS.includes(domain) && !EXPLICIT_DOMAINS.includes(domain)) {
    warnings.push(`Domain '${domain}' is outside the auto-detected set (research, implement, test, database, design); no lookup will resolve it.`);
  }
  const normalized = {
    subWorkspace: normalizeSubWorkspace(entry.subWorkspace),
    domain,
    delegates: normalizeDelegates(entry.delegates),
    operation: normalizeOperation(entry.operation)
  };
  if (entry.reason !== undefined) {
    normalized.reason = normalizePlainToken(entry.reason, `entries[${index}].reason`);
  }
  return normalized;
}
function validateRoutingProposal(raw) {
  const proposal = asRecord(raw, "proposal");
  const rawEntries = proposal.entries ?? proposal.routes;
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) {
    throw new RoutingProposalError("proposal entries must be a non-empty array");
  }
  const version = proposal.version ?? 1;
  if (version !== 1) {
    throw new RoutingProposalError("proposal version must be 1");
  }
  const warnings = [];
  const normalized = {
    version: 1,
    entries: rawEntries.map((entry, index) => normalizeEntry(entry, index, warnings))
  };
  if (proposal.sourceRecommendation !== undefined) {
    normalized.sourceRecommendation = normalizePlainToken(proposal.sourceRecommendation, "sourceRecommendation");
  }
  return { proposal: normalized, warnings };
}

// .specify/scripts/ts/src/utils/delegate-routing.ts
var ROUTING_RELATIVE_PATH = ["custom-workflow", "delegate-routing.md"];
var DEFAULT_DELEGATE_PLACEHOLDER = "(default - no delegate)";

class DelegateRoutingError extends Error {
  constructor(message) {
    super(message);
    this.name = "DelegateRoutingError";
  }
}
function resolveDelegateRoutingPath(projectRoot) {
  const root = resolve5(projectRoot);
  const configPath = join10(root, ".specify", ".specify.json");
  if (!existsSync11(configPath)) {
    throw new Error(`Missing config: ${configPath}`);
  }
  const { config, error } = parseConfig(configPath);
  if (error || !config) {
    throw new Error(error ?? `Unable to parse config: ${configPath}`);
  }
  const docsPath = config.docs?.path ?? ".specify/configurations";
  const docsRoot = isAbsolute3(docsPath) ? resolve5(docsPath) : resolve5(root, docsPath);
  const rel = relative5(root, docsRoot);
  if (rel.startsWith("..") || isAbsolute3(rel)) {
    throw new DelegateRoutingError(`docs.path must resolve inside project root: ${docsPath}`);
  }
  return join10(docsRoot, ...ROUTING_RELATIVE_PATH);
}
function splitMarkdown(markdown) {
  const normalized = markdown.replace(/\r\n/g, `
`);
  const trailingNewline = normalized.endsWith(`
`);
  const body = trailingNewline ? normalized.slice(0, -1) : normalized;
  const allCrlf = markdown.includes(`\r
`) && !markdown.replace(/\r\n/g, "").includes(`
`);
  return {
    lines: body.length === 0 ? [] : body.split(`
`),
    trailingNewline,
    newline: allCrlf ? `\r
` : `
`
  };
}
function isHtmlCommentLine(line) {
  return line.trimStart().startsWith("<!--");
}
function isDefaultPlaceholder(value) {
  const normalized = value.trim().toLowerCase();
  return normalized.length === 0 || normalized === "none" || normalized === "n/a" || normalized.includes("default") && normalized.includes("no special skill") || normalized.includes("default") && normalized.includes("no delegate");
}
function parseRouteDelegates(value) {
  if (isDefaultPlaceholder(value))
    return [];
  const delegates = [];
  for (const raw of value.split(",")) {
    const trimmed = raw.trim();
    if (!trimmed || isDefaultPlaceholder(trimmed))
      continue;
    try {
      const delegate = normalizeDelegate(trimmed);
      if (!delegates.includes(delegate))
        delegates.push(delegate);
    } catch {
      if (!delegates.includes(trimmed))
        delegates.push(trimmed);
    }
  }
  return delegates;
}
function parseDelegateRouting(markdown) {
  const { lines, trailingNewline, newline } = splitMarkdown(markdown);
  const sections = [];
  const routes = [];
  let current;
  lines.forEach((line, lineIndex) => {
    if (!isHtmlCommentLine(line)) {
      const heading = /^##\s+(.+?)\s*$/.exec(line);
      if (heading?.[1]) {
        current = { name: heading[1].trim(), headingLine: lineIndex, routes: [] };
        sections.push(current);
        return;
      }
    }
    if (!current || isHtmlCommentLine(line))
      return;
    const route = /^\s*-\s*([^:]+?)\s*:\s*(.*?)\s*$/.exec(line);
    if (!route?.[1])
      return;
    const activeRoute = {
      section: current.name,
      domain: route[1].trim(),
      delegates: parseRouteDelegates(route[2] ?? ""),
      lineIndex,
      raw: line
    };
    current.routes.push(activeRoute);
    routes.push(activeRoute);
  });
  return { lines, trailingNewline, newline, sections, routes };
}
function formatDelegateRouting(document) {
  const body = document.lines.join(document.newline);
  return document.trailingNewline ? `${body}${document.newline}` : body;
}
function routeKey(section, domain) {
  return `${section.toLowerCase()}\x00${domain.toLowerCase()}`;
}
function delegatesKey(delegates) {
  return delegates.join("\x00");
}
function renderRoute(domain, delegates) {
  const value = delegates.length > 0 ? delegates.join(", ") : DEFAULT_DELEGATE_PLACEHOLDER;
  return `- ${domain}: ${value}`;
}
function findSection(document, section) {
  const wanted = section.toLowerCase();
  return document.sections.find((candidate) => candidate.name.toLowerCase() === wanted);
}
function findRoute(section, domain) {
  const wanted = domain.toLowerCase();
  return section?.routes.find((route) => route.domain.toLowerCase() === wanted);
}
function checkDelegateRouting(document) {
  const seen = new Map;
  const warnings = [];
  const errors = [];
  for (const route of document.routes) {
    const key = routeKey(route.section, route.domain);
    const previous = seen.get(key);
    if (!previous) {
      seen.set(key, route);
      continue;
    }
    if (delegatesKey(previous.delegates) === delegatesKey(route.delegates)) {
      warnings.push(`Duplicate route '${route.domain}' in '${route.section}' has identical delegates.`);
    } else {
      errors.push(`Conflicting route '${route.domain}' in '${route.section}' has multiple delegate lists.`);
    }
  }
  return { warnings, errors };
}
function assertNoRouteConflicts(document) {
  const check = checkDelegateRouting(document);
  if (check.errors.length > 0) {
    throw new DelegateRoutingError(`Cannot use routing proposal while route file has conflicts: ${check.errors.join("; ")}`);
  }
}
function enforceProposalOperation(entry, operation) {
  if (entry.operation === "register" || operation.type === "noop")
    return;
  if (entry.operation !== operation.type) {
    throw new DelegateRoutingError(`Proposal operation '${entry.operation}' cannot ${operation.type} route '${entry.domain}' in '${entry.subWorkspace}'.`);
  }
}
function operationForEntry(document, entry) {
  const section = findSection(document, entry.subWorkspace);
  const route = findRoute(section, entry.domain);
  let operation;
  if (!route) {
    operation = {
      type: "add",
      section: section?.name ?? entry.subWorkspace,
      domain: entry.domain,
      to: entry.delegates,
      reason: entry.reason
    };
  } else if (delegatesKey(route.delegates) === delegatesKey(entry.delegates)) {
    operation = {
      type: "noop",
      section: route.section,
      domain: route.domain,
      from: route.delegates,
      to: entry.delegates,
      reason: entry.reason
    };
  } else {
    operation = {
      type: "update",
      section: route.section,
      domain: route.domain,
      from: route.delegates,
      to: entry.delegates,
      reason: entry.reason
    };
  }
  enforceProposalOperation(entry, operation);
  return operation;
}
function diffRoutingProposal(document, proposal) {
  assertNoRouteConflicts(document);
  const operations = proposal.entries.map((entry) => operationForEntry(document, entry));
  const warnings = [];
  for (const entry of proposal.entries) {
    if (entry.subWorkspace.toLowerCase() === "global")
      continue;
    if (!findSection(document, entry.subWorkspace)) {
      warnings.push(`Proposal targets new routing section '${entry.subWorkspace}'. Verify the sub-workspace name before register.`);
    }
  }
  return { operations, warnings };
}
function insertRoute(document, entry) {
  const section = findSection(document, entry.subWorkspace);
  const rendered = renderRoute(entry.domain, entry.delegates);
  if (!section) {
    if (document.lines.length > 0 && document.lines[document.lines.length - 1]?.trim() !== "") {
      document.lines.push("");
    }
    document.lines.push(`## ${entry.subWorkspace}`, "", rendered);
    return;
  }
  const lastRoute = section.routes[section.routes.length - 1];
  const insertAt = lastRoute ? lastRoute.lineIndex + 1 : section.headingLine + 1;
  document.lines.splice(insertAt, 0, rendered);
}
function registerRoutingProposal(markdown, proposal) {
  let currentMarkdown = markdown;
  const operations = [];
  for (const entry of proposal.entries) {
    const document = parseDelegateRouting(currentMarkdown);
    assertNoRouteConflicts(document);
    const operation = operationForEntry(document, entry);
    operations.push(operation);
    if (operation.type === "noop")
      continue;
    const section = findSection(document, entry.subWorkspace);
    const route = findRoute(section, entry.domain);
    if (operation.type === "update" && route) {
      document.lines[route.lineIndex] = renderRoute(entry.domain, entry.delegates);
    } else {
      insertRoute(document, entry);
    }
    currentMarkdown = formatDelegateRouting(document);
  }
  const changed = currentMarkdown !== markdown;
  return { markdown: currentMarkdown, operations, changed };
}
function verifyRoutingProposal(document, proposal) {
  assertNoRouteConflicts(document);
  const diff = diffRoutingProposal(document, proposal);
  return {
    verified: diff.operations.every((operation) => operation.type === "noop"),
    operations: diff.operations,
    warnings: diff.warnings
  };
}
function routingApprovalDigest(proposal, routeBytes) {
  const canonicalProposal = JSON.stringify(proposal);
  const hash = createHash2("sha256").update(`${Buffer.byteLength(canonicalProposal)}:`);
  hash.update(canonicalProposal);
  if (routeBytes === undefined) {
    hash.update("missing");
  } else {
    hash.update(`present:${routeBytes.length}:`).update(routeBytes);
  }
  return hash.digest("hex");
}

// .specify/scripts/ts/src/commands/routing/delegate.ts
var LEGACY_ROUTING_WARNING = "Legacy routing file detected; rename to delegate-routing.md and migrate @agent syntax";
function projectRootFrom(options) {
  return resolve6(options.projectRoot ?? process.cwd());
}
function fail(message) {
  writeStderrLine(`Error: ${message}`);
  process.exit(1);
}
function writeFailedPayload(payload) {
  process.stdout.write(formatAgentJson({ ok: false, ...payload }));
  process.exit(1);
}
function handleActionError(error) {
  if (error instanceof DelegateRoutingError || error instanceof RoutingProposalError) {
    writeFailedPayload({ status: "error", errors: [error.message] });
  }
  throw error;
}
function missingFileHint(routingFile) {
  return `Routing file not found at ${routingFile}. Copy .specify/templates/plan/delegate-routing-template.tpl to that path, then rerun diff.`;
}
function collectWarnings(document, proposalWarnings, operationWarnings = []) {
  return [...checkDelegateRouting(document).warnings, ...proposalWarnings, ...operationWarnings];
}
function readProposal(path) {
  if (!path)
    fail("Need --proposal <path>");
  const proposalPath = resolve6(path);
  if (!existsSync12(proposalPath))
    fail(`Proposal not found: ${proposalPath}`);
  try {
    const { proposal, warnings } = validateRoutingProposal(JSON.parse(readFileSync6(proposalPath, "utf-8")));
    return { proposalPath, proposal, warnings };
  } catch (error) {
    if (error instanceof RoutingProposalError)
      fail(error.message);
    if (error instanceof SyntaxError)
      fail(`Invalid proposal JSON: ${error.message}`);
    throw error;
  }
}
function readRoutingFile(projectRoot) {
  const routingFile = resolveDelegateRoutingPath(projectRoot);
  if (!existsSync12(routingFile))
    return { routingFile };
  const bytes = readFileSync6(routingFile);
  return { routingFile, markdown: bytes.toString("utf-8"), bytes };
}
function createDelegateRoutingCommand() {
  const command = new Command("delegate").description("Manage {docs.path}/custom-workflow/delegate-routing.md");
  command.command("diff").description("Compare a routing proposal with the current route file").option("--project-root <root>", "project root", process.cwd()).requiredOption("--proposal <path>", "delegate-routing-proposal.json path").action((opts) => {
    try {
      const projectRoot = projectRootFrom(opts);
      const { proposalPath, proposal, warnings: proposalWarnings } = readProposal(opts.proposal);
      const { routingFile, markdown, bytes } = readRoutingFile(projectRoot);
      const document = parseDelegateRouting(markdown ?? "");
      const diff = diffRoutingProposal(document, proposal);
      const legacyFile = join11(dirname6(routingFile), "plan-skill-routing.md");
      const warnings = [
        ...markdown === undefined ? [missingFileHint(routingFile), ...existsSync12(legacyFile) ? [LEGACY_ROUTING_WARNING] : []] : [],
        ...collectWarnings(document, proposalWarnings, diff.warnings)
      ];
      writeAgentJson({
        ok: true,
        status: markdown === undefined ? "missing" : "present",
        routingFile,
        proposalPath,
        approvalDigest: routingApprovalDigest(proposal, bytes),
        operations: diff.operations,
        warnings
      });
    } catch (error) {
      handleActionError(error);
    }
  });
  command.command("register").description("Apply a reviewed routing proposal; requires --yes, --approval and an existing route file").option("--project-root <root>", "project root", process.cwd()).requiredOption("--proposal <path>", "delegate-routing-proposal.json path").option("--yes", "confirm route file mutation", false).option("--approval <digest>", "approvalDigest from the reviewed diff").action((opts) => {
    try {
      const projectRoot = projectRootFrom(opts);
      const { proposalPath, proposal, warnings: proposalWarnings } = readProposal(opts.proposal);
      const { routingFile, markdown, bytes } = readRoutingFile(projectRoot);
      if (!opts.yes) {
        writeFailedPayload({ status: "confirmation_required", routingFile, proposalPath });
      }
      if (!opts.approval) {
        writeFailedPayload({ status: "approval_required", routingFile, proposalPath });
      }
      if (opts.approval !== routingApprovalDigest(proposal, bytes)) {
        writeFailedPayload({
          status: "stale_approval",
          routingFile,
          proposalPath,
          errors: ["Proposal or route file changed since diff; rerun diff and review."]
        });
      }
      if (markdown === undefined) {
        writeFailedPayload({
          status: "missing",
          routingFile,
          proposalPath,
          errors: [missingFileHint(routingFile)]
        });
      }
      const document = parseDelegateRouting(markdown);
      const result = registerRoutingProposal(markdown, proposal);
      if (result.changed)
        writeFileSync3(routingFile, result.markdown, "utf-8");
      writeAgentJson({
        ok: true,
        status: result.changed ? "registered" : "noop",
        routingFile,
        proposalPath,
        operations: result.operations,
        warnings: collectWarnings(document, proposalWarnings)
      });
    } catch (error) {
      handleActionError(error);
    }
  });
  command.command("verify").description("Verify that a proposal is already reflected in the route file").option("--project-root <root>", "project root", process.cwd()).requiredOption("--proposal <path>", "delegate-routing-proposal.json path").action((opts) => {
    try {
      const projectRoot = projectRootFrom(opts);
      const { proposalPath, proposal, warnings: proposalWarnings } = readProposal(opts.proposal);
      const { routingFile, markdown } = readRoutingFile(projectRoot);
      if (markdown === undefined) {
        writeFailedPayload({ status: "missing", scope: "route-equality", routingFile, proposalPath });
      }
      const document = parseDelegateRouting(markdown);
      const result = verifyRoutingProposal(document, proposal);
      const payload = {
        status: result.verified ? "verified" : "mismatch",
        scope: "route-equality",
        routingFile,
        proposalPath,
        operations: result.operations,
        warnings: collectWarnings(document, proposalWarnings, result.warnings)
      };
      if (!result.verified)
        writeFailedPayload(payload);
      writeAgentJson({ ok: true, ...payload });
    } catch (error) {
      handleActionError(error);
    }
  });
  return command;
}
if (false) {}

// .specify/scripts/ts/src/commands/routing/phase-delegates.ts
import { existsSync as existsSync13, readFileSync as readFileSync8, realpathSync as realpathSync4, writeFileSync as writeFileSync4 } from "node:fs";
import { dirname as dirname7, isAbsolute as isAbsolute4, join as join12, relative as relative6, resolve as resolve7, sep as sep2 } from "node:path";

// .specify/scripts/ts/src/utils/phase-delegates.ts
import { createHash as createHash3 } from "node:crypto";
import { lstatSync as lstatSync3, readFileSync as readFileSync7 } from "node:fs";
import { posix as posix4 } from "node:path";
var ROUTING_DOMAIN_KEYWORDS = [
  { keywords: ["test", "ut", "spec"], domains: ["test"] },
  { keywords: ["database", "schema", "migration"], domains: ["database"] },
  { keywords: ["ui", "component", "screen", "mockup"], domains: ["design", "implement"] },
  { keywords: ["api", "endpoint", "service"], domains: ["implement"] },
  { keywords: ["research", "exploration"], domains: ["research"] }
];

class PhaseDelegatesError extends Error {
  status;
  details;
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = "PhaseDelegatesError";
  }
}
function sha256(bytes) {
  return createHash3("sha256").update(bytes).digest("hex");
}
function classifyRouteFile(path) {
  try {
    const bytes = readFileSync7(path);
    const markdown = bytes.toString("utf-8");
    const populated = parseDelegateRouting(markdown).routes.some((route) => route.delegates.length > 0);
    return { state: populated ? "present-populated" : "present-empty", sha: sha256(bytes), bytes, markdown };
  } catch (error) {
    if (error.code === "ENOENT") {
      try {
        lstatSync3(path);
      } catch (statError) {
        if (statError.code === "ENOENT")
          return { state: "missing", sha: null };
      }
    }
    return { state: "unreadable", sha: null, error: error instanceof Error ? error.message : String(error) };
  }
}
function detectDomains(title, overview = "", paths = []) {
  const text = [title, overview, ...paths].join(`
`);
  const domains = [];
  for (const row of ROUTING_DOMAIN_KEYWORDS) {
    if (!row.keywords.some((keyword) => new RegExp(`(?:^|[^a-z0-9])${keyword}s?(?=$|[^a-z0-9])`, "i").test(text)))
      continue;
    for (const domain of row.domains)
      if (!domains.includes(domain))
        domains.push(domain);
  }
  return domains.length > 0 ? domains : ["implement"];
}
function normalizedPath(path) {
  return posix4.normalize(path.replace(/\\/g, "/").replace(/^\.\//, "")).replace(/\/$/, "");
}
function resolveExpected(document, subWorkspaces, paths, domains, testMode) {
  const depthOf = (workspace) => {
    const prefix = normalizedPath(workspace.path);
    return prefix === "." ? 0 : prefix.split("/").length;
  };
  const matches = (workspace, path) => {
    const prefix = normalizedPath(workspace.path);
    const candidate = normalizedPath(path);
    return prefix === "." || candidate === prefix || candidate.startsWith(`${prefix}/`);
  };
  const matchedNames = new Set;
  const ownerNames = new Set;
  for (const path of paths) {
    const matching = subWorkspaces.filter((workspace) => matches(workspace, path));
    const deepest = Math.max(...matching.map(depthOf));
    for (const workspace of matching) {
      matchedNames.add(workspace.name.toLowerCase());
      if (depthOf(workspace) === deepest)
        ownerNames.add(workspace.name.toLowerCase());
    }
  }
  const matchedSectionNames = new Set;
  const matchedSections = document.sections.filter((section) => {
    const name = section.name.toLowerCase();
    if (!matchedNames.has(name) || matchedSectionNames.has(name))
      return false;
    matchedSectionNames.add(name);
    return true;
  });
  const global = findSection(document, "global");
  const sections = matchedSections.length > 0 ? matchedSections : [global];
  const orderedDomains = testMode === "ut_backfill" ? ["test"] : testMode === "tdd" ? ["test", ...domains] : domains;
  const delegates = [];
  for (const domain of new Set(orderedDomains)) {
    for (const section of sections) {
      const localRoute = findRoute(section, domain);
      const route = localRoute?.delegates.length || !ownerNames.has(section?.name.toLowerCase() ?? "") ? localRoute : findRoute(global, domain);
      for (const delegate of route?.delegates ?? [])
        if (!delegates.includes(delegate))
          delegates.push(delegate);
    }
    if (matchedSectionNames.size > 0 && [...ownerNames].some((name) => !matchedSectionNames.has(name))) {
      for (const delegate of findRoute(global, domain)?.delegates ?? [])
        if (!delegates.includes(delegate))
          delegates.push(delegate);
    }
  }
  return {
    skills: delegates.filter((delegate) => !delegate.startsWith("@")),
    agents: delegates.filter((delegate) => delegate.startsWith("@"))
  };
}
function rawLines(markdown) {
  return markdown.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}
function lineText(line) {
  return line.replace(/\r?\n$/, "");
}
function scanPhaseMarkdown(lines) {
  const prose = [];
  const sections = [];
  let title;
  let current;
  let fence;
  let ambiguousFence;
  for (let i = 0;i < lines.length; i++) {
    const text = lineText(lines[i]);
    const marker = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(text);
    prose.push(false);
    if (fence) {
      if (marker && marker[2][0] === fence.character && marker[2].length >= fence.length && /^[ \t]*$/.test(marker[3])) {
        fence.closingIndentation = marker[1].length;
        if (fence.indentation > 0 && fence.closingIndentation !== fence.indentation)
          ambiguousFence ??= fence;
        fence = undefined;
      }
      continue;
    }
    if (marker && (marker[2][0] !== "`" || !marker[3].includes("`"))) {
      fence = { character: marker[2][0], length: marker[2].length, indentation: marker[1].length, line: i + 1 };
      continue;
    }
    prose[i] = true;
    if (/^# /.test(text)) {
      title ??= text.slice(2);
      if (current)
        current.end = i;
      current = undefined;
    } else if (/^## /.test(text)) {
      if (current)
        current.end = i;
      current = { start: i, end: lines.length, heading: text };
      sections.push(current);
    }
  }
  if (fence && fence.indentation > 0)
    ambiguousFence ??= fence;
  return { title: title ?? "", prose, sections, openFence: fence, ambiguousFence };
}
function delegateSections(sections) {
  const ranges = [];
  for (const section of sections) {
    if (section.heading !== "## Delegate Skills" && section.heading !== "## Delegate Agents")
      continue;
    ranges.push({ start: section.start, end: section.end, group: section.heading === "## Delegate Skills" ? "skills" : "agents" });
  }
  return ranges;
}
function bulletToken(line, group) {
  const bullet = /^\s*-\s+(.+?)\s*$/.exec(lineText(line));
  if (!bullet?.[1] || /[{}]|your-|\(default/i.test(bullet[1]))
    return;
  const prefix = group === "skills" ? "/" : "@";
  const quoted = new RegExp("`(" + prefix + "[^`\\s]+)`").exec(bullet[1]);
  const raw = new RegExp("(?:^|\\s)(" + prefix + "[^\\s`]+)").exec(bullet[1]);
  return quoted?.[1] ?? raw?.[1] ?? bullet[1];
}
function parsePhaseDelegates(markdown) {
  const lines = rawLines(markdown);
  const { prose, sections } = scanPhaseMarkdown(lines);
  const groups = { skills: [], agents: [] };
  for (const section of delegateSections(sections)) {
    for (let i = section.start + 1;i < section.end; i++) {
      if (!prose[i])
        continue;
      const token = bulletToken(lines[i], section.group);
      if (token && !groups[section.group].includes(token))
        groups[section.group].push(token);
    }
  }
  return groups;
}
function extractPhaseRoutingInput(markdown) {
  const lines = rawLines(markdown);
  const { title, prose, sections } = scanPhaseMarkdown(lines);
  const sectionBody = (heading) => {
    const section = sections.find((section) => section.heading === `## ${heading}`);
    if (!section)
      return [];
    const body = [];
    for (let i = section.start + 1;i < section.end; i++)
      if (prose[i])
        body.push(lineText(lines[i]));
    return body;
  };
  const paths = [];
  for (const line of sectionBody("Related Code Files")) {
    const quoted = [...line.matchAll(/`([^`]+)`/g)];
    const candidates = quoted.length > 0 ? quoted.map((match) => match[1]) : [/^\s*-\s+(?:(?:Create|Modify|Read|Delete)\s*:\s*)?(\S+)/i.exec(line)?.[1]].filter((value) => !!value);
    for (const candidate of candidates)
      if (!paths.includes(candidate))
        paths.push(candidate);
  }
  return { title, overview: sectionBody("Overview").join(`
`), paths };
}
function rewriteDelegateSections(markdown, expected, anchor) {
  const original = rawLines(markdown);
  const purposes = { skills: new Map, agents: new Map };
  const { sections, ambiguousFence } = scanPhaseMarkdown(original);
  const ranges = delegateSections(sections);
  const existing = { skills: [], agents: [] };
  for (const section of ranges) {
    const heading = `## Delegate ${section.group === "skills" ? "Skills" : "Agents"}`;
    const tokens = [];
    for (let i = section.start + 1;i < section.end; i++) {
      const text = lineText(original[i]);
      if (text.trim() === "")
        continue;
      if (/^\s*(?:`{3,}|~{3,})/.test(text)) {
        throw new PhaseDelegatesError("delegate_section_in_fence", `Cannot rewrite ${heading}: fence content on line ${i + 1} is not a managed delegate bullet; clean the section manually.`);
      }
      const token = bulletToken(original[i], section.group);
      if (!text.startsWith("-") || !token?.startsWith(section.group === "skills" ? "/" : "@")) {
        throw new PhaseDelegatesError("delegate_section_not_clean", `Cannot rewrite ${heading}: content on line ${i + 1} is not a managed delegate bullet; clean the section manually.`);
      }
      tokens.push(token);
      if (!purposes[section.group].has(token))
        purposes[section.group].set(token, text);
    }
    existing[section.group].push({ section, tokens });
  }
  const lines = [...original];
  for (let i = ranges.length - 1;i >= 0; i--) {
    const section = ranges[i];
    lines.splice(section.start, section.end - section.start);
  }
  const newline = /\r\n|\n/.exec(markdown)?.[0] ?? `
`;
  const block = [];
  for (const group of ["skills", "agents"]) {
    if (expected[group].length === 0)
      continue;
    if (block.length > 0 && !block[block.length - 1].endsWith(`
`))
      block.push(newline);
    const previous = existing[group];
    if (previous.length === 1 && previous[0].tokens.length === expected[group].length && previous[0].tokens.every((token, index) => token === expected[group][index])) {
      const { start, end } = previous[0].section;
      block.push(...original.slice(start, end));
      continue;
    }
    block.push(`## Delegate ${group === "skills" ? "Skills" : "Agents"}${newline}`);
    for (const token of expected[group])
      block.push(`${purposes[group].get(token) ?? `- \`${token}\``}${newline}`);
    block.push(newline);
  }
  const heading = anchor === "key-insights" ? "## Key Insights" : "## Test Quality Gate";
  let anchorFence;
  if (block.length > 0) {
    const remaining = scanPhaseMarkdown(lines);
    const anchorSection = remaining.sections.find((section) => section.heading === heading);
    if (!anchorSection)
      throw new PhaseDelegatesError("anchor_missing", `Missing ${heading} delegate anchor; add the ${heading} section and rerun check.`);
    const insertAt = anchorSection.end;
    anchorFence = insertAt === lines.length ? remaining.openFence : undefined;
    if (insertAt < lines.length && !block[block.length - 1].endsWith(`
`))
      block.push(newline);
    if (insertAt > 0 && !lines[insertAt - 1].endsWith(`
`))
      block.unshift(newline);
    lines.splice(insertAt, 0, ...block);
  }
  const rewritten = lines.join("");
  if (rewritten !== markdown) {
    if (ambiguousFence) {
      const closing = ambiguousFence.closingIndentation === undefined ? "is unclosed" : `closes with ${ambiguousFence.closingIndentation} leading spaces`;
      throw new PhaseDelegatesError("fence_container_ambiguous", `Cannot change delegates: the fence on line ${ambiguousFence.line} opens with ${ambiguousFence.indentation} leading spaces and ${closing}; CommonMark list-container boundaries may differ. Align opener/closer indentation or close the fence manually, then rerun check.`);
    }
    if ((expected.skills.length > 0 || expected.agents.length > 0) && anchorFence) {
      throw new PhaseDelegatesError("anchor_in_fence", `Cannot insert delegates after ${heading}: the anchor ends inside an unclosed ${anchorFence.character.repeat(anchorFence.length)} fence.`);
    }
  }
  return rewritten;
}
function phaseSnapshotDigest(routeBytes, planBytes, configBytes, phases) {
  const hash = createHash3("sha256");
  const add = (bytes) => {
    hash.update(`${bytes.length}:`).update(bytes);
  };
  hash.update(routeBytes === undefined ? "missing:" : "present:");
  if (routeBytes !== undefined)
    add(routeBytes);
  add(planBytes);
  add(configBytes);
  for (const phase of [...phases].sort((a, b) => a.path.localeCompare(b.path, "en"))) {
    add(Buffer.from(phase.path));
    add(phase.bytes);
  }
  return hash.digest("hex");
}

// .specify/scripts/ts/src/commands/routing/phase-delegates.ts
function writeFailure(error) {
  const payload = error instanceof PhaseDelegatesError ? { status: error.status, ...error.details, errors: [error.message] } : { status: "error", errors: [error instanceof Error ? error.message : String(error)] };
  process.stdout.write(formatAgentJson({ ok: false, ...payload }));
  process.exit(1);
}
function containedPhasePath(planDirectory, canonicalDirectory, file) {
  const path = resolve7(planDirectory, file);
  const lexical = relative6(planDirectory, path);
  if (!lexical || lexical === ".." || lexical.startsWith(`..${sep2}`) || isAbsolute4(lexical)) {
    throw new PhaseDelegatesError("path_outside_plan", `Phase path escapes the plan directory: ${file}`, { file });
  }
  const canonicalPath = realpathSync4(path);
  const canonical = relative6(canonicalDirectory, canonicalPath);
  if (!canonical || canonical === ".." || canonical.startsWith(`..${sep2}`) || isAbsolute4(canonical)) {
    throw new PhaseDelegatesError("path_outside_plan", `Phase realpath escapes the canonical plan directory: ${file}`, { file });
  }
  return { path, canonicalPath };
}
function collectSnapshot(options) {
  const projectRoot = resolve7(options.projectRoot ?? process.cwd());
  const plan = resolve7(options.plan);
  const planDirectory = dirname7(plan);
  const canonicalDirectory = realpathSync4(planDirectory);
  const routingFile = resolveDelegateRoutingPath(projectRoot);
  const route = classifyRouteFile(routingFile);
  if (route.state === "unreadable") {
    throw new PhaseDelegatesError("unreadable", `Cannot read routing file: ${route.error}`, { routingFile, state: route.state });
  }
  const warnings = [];
  if (route.state === "missing" && existsSync13(join12(dirname7(routingFile), "plan-skill-routing.md"))) {
    warnings.push("Legacy routing file detected; rename to delegate-routing.md and migrate @agent syntax");
  }
  const document = parseDelegateRouting(route.markdown ?? "");
  const routeCheck = checkDelegateRouting(document);
  warnings.push(...routeCheck.warnings);
  if (routeCheck.errors.length > 0)
    throw new PhaseDelegatesError("error", routeCheck.errors.join("; "), { routingFile });
  const configPath = join12(projectRoot, ".specify", ".specify.json");
  const configBytes = readFileSync8(configPath);
  const { config, error } = parseConfig(configPath);
  if (!config || error)
    throw new PhaseDelegatesError("error", error ?? `Cannot read config: ${configPath}`);
  const planBytes = readFileSync8(plan);
  const planMarkdown = planBytes.toString("utf-8");
  const frontmatter = readPhaseFrontmatter(planMarkdown);
  if (frontmatter.error)
    throw new PhaseDelegatesError("error", frontmatter.error);
  const rawMode = frontmatter.metadata.test_mode;
  const testMode = rawMode === "tdd" || rawMode === "ut_backfill" ? rawMode : "none";
  const parsed = parsePhasesTable(planMarkdown);
  if (parsed.errors.length > 0)
    throw new PhaseDelegatesError("error", parsed.errors.map((entry) => `Line ${entry.line}: ${entry.message}`).join("; "));
  const numbers = parsed.phases.map((row) => row.number);
  if (new Set(numbers).size !== numbers.length)
    throw new PhaseDelegatesError("error", "Duplicate phase numbers in the plan table.");
  const selectedNumbers = [...new Set(options.phase.map((value) => {
    const number = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < 0 || !numbers.includes(number)) {
      throw new PhaseDelegatesError("error", `Unknown or invalid phase selector: ${value}`);
    }
    return number;
  }))].sort((a, b) => a - b);
  const rows = parsed.phases.filter((row) => selectedNumbers.length === 0 || selectedNumbers.includes(row.number));
  const canonicalTargets = new Set;
  const phaseFiles = rows.map((row) => {
    const { path, canonicalPath } = containedPhasePath(planDirectory, canonicalDirectory, row.file);
    if (canonicalTargets.has(canonicalPath))
      throw new PhaseDelegatesError("error", `Multiple phase rows resolve to the same file: ${row.file}`);
    canonicalTargets.add(canonicalPath);
    return { row, path, canonicalPath, bytes: readFileSync8(canonicalPath) };
  });
  const snapshotDigest = phaseSnapshotDigest(route.bytes, planBytes, configBytes, phaseFiles.map((phase) => ({ path: phase.row.file, bytes: phase.bytes })));
  if (options.snapshot !== undefined && options.snapshot !== snapshotDigest) {
    throw new PhaseDelegatesError("stale", "Routing, plan, config, phase bytes or the selected phase set changed since check; rerun check and review.");
  }
  const phases = phaseFiles.map(({ row, path, canonicalPath, bytes }) => {
    const markdown = bytes.toString("utf-8");
    let frontmatterStatus;
    try {
      frontmatterStatus = readPhaseFrontmatterStatus(markdown, row.file);
    } catch (error) {
      throw new PhaseDelegatesError("status_mismatch", `Phase ${row.number}: table status ${row.status}; ${error instanceof Error ? error.message : String(error)}`, {
        phase: row.number,
        tableStatus: row.status,
        frontmatterStatus: null
      });
    }
    if (frontmatterStatus !== row.status) {
      throw new PhaseDelegatesError("status_mismatch", `Phase ${row.number}: table status ${row.status} does not match frontmatter status ${frontmatterStatus}.`, {
        phase: row.number,
        tableStatus: row.status,
        frontmatterStatus
      });
    }
    const input = extractPhaseRoutingInput(markdown);
    const domains = detectDomains(input.title, input.overview, input.paths);
    const expected = route.state === "missing" || route.state === "present-empty" ? { skills: [], agents: [] } : resolveExpected(document, config.subWorkspaces ?? [], input.paths, domains, testMode);
    const actual = parsePhaseDelegates(markdown);
    const anchor = testMode === "none" || readPhaseFrontmatter(markdown).metadata.phase_type === "spike" ? "key-insights" : "test-quality-gate";
    let rewritten = bytes;
    let rewriteError;
    if (route.state !== "missing") {
      try {
        const encodedExpected = {
          skills: expected.skills.map((token) => Buffer.from(token).toString("latin1")),
          agents: expected.agents.map((token) => Buffer.from(token).toString("latin1"))
        };
        rewritten = Buffer.from(rewriteDelegateSections(bytes.toString("latin1"), encodedExpected, anchor), "latin1");
      } catch (error) {
        if (error instanceof PhaseDelegatesError) {
          const phaseError = new PhaseDelegatesError(error.status, `Phase ${row.number} (${row.file}): ${error.message}`, { phase: row.number, file: row.file });
          if (error.status !== "anchor_missing" && error.status !== "anchor_in_fence" && error.status !== "delegate_section_in_fence" && error.status !== "delegate_section_not_clean" && error.status !== "fence_container_ambiguous")
            throw phaseError;
          rewriteError = phaseError;
          warnings.push(`[${error.status}] ${phaseError.message}`);
        } else {
          throw error;
        }
      }
    }
    return {
      row,
      path,
      canonicalPath,
      bytes,
      rewritten,
      rewriteError,
      report: {
        number: row.number,
        file: row.file,
        path,
        status: row.status,
        eligible: row.status === "todo" && rewriteError === undefined,
        ...rewriteError ? { excludedReason: `[${rewriteError.status}] ${rewriteError.message}` } : row.status !== "todo" ? { excludedReason: `Phase status is ${row.status}; only todo phases are eligible.` } : {},
        expected,
        actual,
        domains,
        drift: rewriteError !== undefined || !rewritten.equals(bytes),
        optOut: route.state === "missing",
        anchor,
        phaseSha256: sha256(bytes)
      }
    };
  });
  return {
    phases,
    rows: parsed.phases,
    planDirectory,
    canonicalDirectory,
    payload: { ok: true, plan, routingFile, state: route.state, testMode, routeSha256: route.sha, snapshotDigest, warnings, phases: phases.map((phase) => phase.report) }
  };
}
function applySnapshot(options, snapshot) {
  const rewriteError = snapshot.phases.find((phase) => phase.row.status === "todo" && phase.rewriteError)?.rewriteError;
  if (rewriteError)
    throw rewriteError;
  if (options.phase.length > 0) {
    const excluded = snapshot.phases.filter((phase) => !phase.report.eligible).map((phase) => phase.row.number);
    if (excluded.length > 0)
      throw new PhaseDelegatesError("excluded", `Explicitly selected phases are not todo: ${excluded.join(", ")}.`, { phases: excluded });
  }
  if (options.allowInProgressPlan && options.phase.length === 0) {
    throw new PhaseDelegatesError("excluded", "--allow-in-progress-plan requires explicitly selected todo phases.");
  }
  if (!options.allowInProgressPlan && snapshot.rows.some((row) => row.status === "in_progress")) {
    throw new PhaseDelegatesError("in_progress", "The plan contains an in_progress phase; routing refresh cannot mutate it.");
  }
  const targets = snapshot.phases.filter((phase) => phase.report.eligible && phase.report.drift);
  const assertCurrent = (phase) => {
    const current = containedPhasePath(snapshot.planDirectory, snapshot.canonicalDirectory, phase.row.file);
    if (current.canonicalPath !== phase.canonicalPath || !readFileSync8(current.canonicalPath).equals(phase.bytes)) {
      throw new PhaseDelegatesError("stale", `Phase ${phase.row.number} changed before writing.`);
    }
  };
  for (const phase of targets)
    assertCurrent(phase);
  const attempted = [];
  try {
    for (const phase of targets) {
      assertCurrent(phase);
      attempted.push(phase);
      writeFileSync4(phase.canonicalPath, phase.rewritten);
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const phase of attempted.reverse()) {
      try {
        const target = containedPhasePath(snapshot.canonicalDirectory, snapshot.canonicalDirectory, relative6(snapshot.canonicalDirectory, phase.canonicalPath));
        if (target.canonicalPath !== phase.canonicalPath)
          throw new Error(`Rollback target changed: ${phase.row.file}`);
        if (!readFileSync8(target.canonicalPath).equals(phase.bytes))
          writeFileSync4(target.canonicalPath, phase.bytes);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError instanceof Error ? rollbackError.message : String(rollbackError));
      }
    }
    if (rollbackErrors.length > 0)
      throw new PhaseDelegatesError("rollback_failed", `Phase write failed and rollback could not restore all bytes: ${rollbackErrors.join("; ")}`, { cause: error instanceof Error ? error.message : String(error) });
    if (error instanceof PhaseDelegatesError)
      throw error;
    throw new PhaseDelegatesError("write_failed", `Phase write failed; original phase bytes restored: ${error instanceof Error ? error.message : String(error)}`);
  }
  return targets.map((phase) => phase.row.number);
}
function executePhaseDelegates(action, options) {
  if (action === "apply" && options.snapshot === undefined) {
    throw new PhaseDelegatesError("stale", "Apply requires the snapshotDigest from a matching check.");
  }
  const snapshot = collectSnapshot(options);
  const changedPhases = action === "apply" ? applySnapshot(options, snapshot) : [];
  return { ...snapshot.payload, status: action === "check" ? "checked" : "applied", ...action === "apply" ? { changedPhases } : {} };
}
function createPhaseDelegatesCommand() {
  const command = new Command("phase-delegates").description("Check and approval-bound refresh of phase delegate sections");
  command.command("domains").description("Detect the ordered routing domains from purpose and trigger text").requiredOption("--text <text>", "purpose and trigger text").action((options) => writeAgentJson({ ok: true, domains: detectDomains(options.text) }));
  command.command("resolve").description("Resolve routed delegates for an explicit domain and paths; the domain is never injected into phases (used by /tdk-review)").option("--project-root <root>", "project root", process.cwd()).requiredOption("--domain <domain>", "routing domain, e.g. review").requiredOption("--path <paths...>", "workspace-relative paths that select sub-workspace sections").action((options) => {
    try {
      const projectRoot = resolve7(options.projectRoot);
      const route = classifyRouteFile(resolveDelegateRoutingPath(projectRoot));
      if (route.state === "unreadable")
        throw new PhaseDelegatesError("unreadable", `Cannot read routing file: ${route.error}`);
      const { config, error } = parseConfig(join12(projectRoot, ".specify", ".specify.json"));
      if (!config || error)
        throw new PhaseDelegatesError("error", error ?? "Cannot read config");
      const delegates = resolveExpected(parseDelegateRouting(route.markdown ?? ""), config.subWorkspaces ?? [], options.path, [options.domain], "none");
      writeAgentJson({ ok: true, domain: options.domain, state: route.state, ...delegates });
    } catch (error) {
      writeFailure(error);
    }
  });
  for (const action of ["check", "apply"]) {
    const operation = command.command(action).description(action === "check" ? "Preview phase delegates and snapshot the selected phase set" : "Apply an approved snapshot to eligible phase files").option("--project-root <root>", "project root", process.cwd()).requiredOption("--plan <path>", "plan.md path").option("--phase <number>", "phase to report; repeat to select the approval scope", (value, previous) => {
      previous.push(value);
      return previous;
    }, []);
    if (action === "apply")
      operation.requiredOption("--snapshot <digest>", "snapshotDigest from the matching check").option("--allow-in-progress-plan", "allow owned, explicitly selected todo phases in an active plan", false);
    operation.action((options) => {
      try {
        writeAgentJson(executePhaseDelegates(action, options));
      } catch (error) {
        writeFailure(error);
      }
    });
  }
  return command;
}
if (false)
  ;

// .specify/scripts/ts/src/commands/routing/index.ts
function createRoutingCommandGroup() {
  const command = new Command("routing").description("Routing file management commands");
  command.addCommand(createDelegateRoutingCommand());
  command.addCommand(createPhaseDelegatesCommand());
  return command;
}

// .specify/scripts/ts/src/index.ts
var program = new Command().name("tdk").description("TDK specification toolkit CLI").version("0.1.0");
var configGroup = new Command("config").description("Configuration management commands");
configGroup.addCommand(createDetectConfigCommand());
configGroup.addCommand(createConfigIndexCommand());
configGroup.addCommand(createConfigDiffCommand());
var topologyGroup = new Command("topology").description("Workspace topology commands");
topologyGroup.addCommand(createConfigTopologyApplyCommand());
configGroup.addCommand(topologyGroup);
program.addCommand(configGroup);
program.addCommand(createUtCommandGroup());
program.addCommand(createScoutCommand());
program.addCommand(createRoutingCommandGroup());
var subWsGroup = new Command("sub-workspace").description("Sub-workspace doc generation and management");
subWsGroup.addCommand(createDocsCommand());
program.addCommand(subWsGroup);
program.parse();
