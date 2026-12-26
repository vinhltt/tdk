import {
  findConfigFile,
  createResolveContext,
  hostOf,
  realpathOrSelf,
  parseConfig,
  gitToplevel
} from "./status-s5btvtqv.js";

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

// .specify/scripts/ts/src/commands/util/phases-table-parser.ts
var EM_DASH = "—";
var VALID_STATUSES = new Set([
  "todo",
  "in_progress",
  "done",
  "skipped",
  "blocked",
  "cancelled"
]);
var LEGACY_STATUS_ALIASES = {
  pending: "todo",
  "in-progress": "in_progress",
  completed: "done"
};
function isEmptyCell(cell) {
  return /^[—–-]$/.test(cell);
}
function tokenizeDependencyCell(cell) {
  if (!cell || isEmptyCell(cell))
    return { values: [], issues: [] };
  const tokens = cell.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
  const values = [];
  const issues = [];
  for (const token of tokens) {
    const parsed = parseInt(token, 10);
    if (!isNaN(parsed))
      values.push(parsed);
    if (!/^\d+$/.test(token)) {
      issues.push({ token, reason: isNaN(parsed) ? "non-numeric-token" : "partial-numeric-token" });
    }
  }
  return { values, issues };
}
function isValidPath(path) {
  return /^(phases\/)?[a-z0-9-]+\.md$/.test(path);
}
function parsePhasesTable(md) {
  const lines = md.split(`
`);
  const errors = [];
  const phases = [];
  const sectionLines = [];
  for (let i = 0;i < lines.length; i++) {
    if ((lines[i] ?? "").trim() === "## Phases") {
      sectionLines.push(i + 1);
    }
  }
  if (sectionLines.length === 0) {
    errors.push({ line: 0, message: "## Phases section not found" });
    return { phases, errors };
  }
  if (sectionLines.length > 1) {
    errors.push({
      line: 0,
      message: `ambiguous: multiple ## Phases sections found (lines ${sectionLines.join(", ")})`
    });
    return { phases, errors };
  }
  const sectionLine = sectionLines[0];
  let headerLineIdx = -1;
  for (let i = sectionLine;i < lines.length; i++) {
    const trimmed = (lines[i] ?? "").trim();
    if (trimmed.startsWith("|")) {
      headerLineIdx = i;
      break;
    }
  }
  if (headerLineIdx === -1) {
    return { phases, errors };
  }
  const headerCells = splitRow(lines[headerLineIdx] ?? "");
  const expectedHeader = ["#", "File", "Status", "Blocks", "BlockedBy"];
  if (headerCells.length !== expectedHeader.length) {
    errors.push({
      line: headerLineIdx + 1,
      message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got ${headerCells.length}`
    });
  } else {
    for (let col = 0;col < expectedHeader.length; col++) {
      if ((headerCells[col] ?? "").trim() !== expectedHeader[col]) {
        errors.push({
          line: headerLineIdx + 1,
          message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got column ${col + 1} = '${(headerCells[col] ?? "").trim()}'`
        });
      }
    }
  }
  const separatorLineIdx = headerLineIdx + 1;
  if (separatorLineIdx >= lines.length) {
    return { phases, errors };
  }
  const sepLine = (lines[separatorLineIdx] ?? "").trim();
  if (!sepLine.startsWith("|") || !/^[\s|:-]+$/.test(sepLine)) {
    errors.push({
      line: separatorLineIdx + 1,
      message: `expected table separator row at line ${separatorLineIdx + 1}`
    });
    return { phases, errors };
  }
  let dataStart = separatorLineIdx + 1;
  for (let i = dataStart;i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#"))
      break;
    if (!trimmed.startsWith("|"))
      break;
    const lineNum = i + 1;
    const cells = splitRow(line);
    if (cells.length !== 5) {
      errors.push({
        line: lineNum,
        message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got ${cells.length}`
      });
      continue;
    }
    const numStr = (cells[0] ?? "").trim();
    const num = parseInt(numStr, 10);
    if (isNaN(num)) {
      errors.push({ line: lineNum, message: `invalid phase number '${numStr}'` });
      continue;
    }
    const fileCell = (cells[1] ?? "").trim();
    const linkMatch = fileCell.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!linkMatch) {
      errors.push({ line: lineNum, message: `File column must be a markdown link [label](path), got '${fileCell}'` });
      continue;
    }
    const fileLabel = linkMatch[1];
    const filePath = linkMatch[2];
    if (!isValidPath(filePath)) {
      errors.push({
        line: lineNum,
        message: `path '${filePath}' must be lowercase kebab-case (e.g., 'phases/phase-02-x.md')`
      });
    }
    const statusRaw = (cells[2] ?? "").trim();
    const statusNormalized = LEGACY_STATUS_ALIASES[statusRaw] ?? statusRaw;
    let status;
    if (VALID_STATUSES.has(statusNormalized)) {
      status = statusNormalized;
    } else {
      errors.push({
        line: lineNum,
        message: `unknown status '${statusRaw}' (did you mean 'done'? legacy vocab — re-run /tdk-plan option (a) để migrate)`
      });
      status = "todo";
    }
    const blocksRaw = (cells[3] ?? "").trim();
    const blocks = tokenizeDependencyCell(blocksRaw).values;
    const blockedByRaw = (cells[4] ?? "").trim();
    const blockedBy = tokenizeDependencyCell(blockedByRaw).values;
    phases.push({
      number: num,
      file: filePath,
      fileLabel,
      status,
      blocks,
      blockedBy,
      rowLineNumber: lineNum
    });
  }
  return { phases, errors };
}
function splitRow(line) {
  const parts = line.split("|");
  const inner = parts.slice(1, parts.length - 1);
  return inner.map((s) => s.trim());
}
function serializeTable(phases) {
  const header = `| # | File | Status | Blocks | BlockedBy |`;
  const separator = `|---|------|--------|--------|-----------|`;
  const rows = phases.map((row) => {
    const numStr = String(row.number).padStart(2, "0");
    const fileCell = `[${row.fileLabel}](${row.file})`;
    const blocksCell = row.blocks.length > 0 ? row.blocks.map((n) => String(n).padStart(2, "0")).join(", ") : EM_DASH;
    const blockedByCell = row.blockedBy.length > 0 ? row.blockedBy.map((n) => String(n).padStart(2, "0")).join(", ") : EM_DASH;
    return `| ${numStr} | ${fileCell} | ${row.status} | ${blocksCell} | ${blockedByCell} |`;
  });
  return [header, separator, ...rows].join(`
`);
}
function renderPhaseStatuses(md, statusByPhase) {
  const { phases, errors } = parsePhasesTable(md);
  const fatal = errors.filter((e) => e.message.includes("## Phases section not found") || e.message.includes("ambiguous: multiple ## Phases"));
  if (fatal.length > 0) {
    throw new Error(fatal.map((e) => e.message).join("; "));
  }
  for (const phaseNumber of statusByPhase.keys()) {
    if (!phases.some((phase) => phase.number === phaseNumber)) {
      throw new Error(`phase ${phaseNumber} not found in ## Phases table`);
    }
  }
  const mutated = phases.map((row) => statusByPhase.has(row.number) ? { ...row, status: statusByPhase.get(row.number) } : row);
  const lines = md.split(`
`);
  let headerLineIdx = -1;
  let sectionLineIdx = -1;
  for (let i = 0;i < lines.length; i++) {
    if ((lines[i] ?? "").trim() === "## Phases") {
      sectionLineIdx = i;
      break;
    }
  }
  if (sectionLineIdx === -1) {
    throw new Error("## Phases section not found");
  }
  for (let i = sectionLineIdx + 1;i < lines.length; i++) {
    if ((lines[i] ?? "").trim().startsWith("|")) {
      headerLineIdx = i;
      break;
    }
  }
  if (headerLineIdx === -1) {
    throw new Error("## Phases table header not found");
  }
  const separatorLineIdx = headerLineIdx + 1;
  let lastDataLineIdx = separatorLineIdx;
  for (let i = separatorLineIdx + 1;i < lines.length; i++) {
    const trimmed = (lines[i] ?? "").trim();
    if (trimmed === "" || trimmed.startsWith("#") || !trimmed.startsWith("|"))
      break;
    lastDataLineIdx = i;
  }
  const before = lines.slice(0, headerLineIdx);
  const after = lines.slice(lastDataLineIdx + 1);
  const newTable = serializeTable(mutated);
  return [...before, newTable, ...after].join(`
`);
}

export { isWithin, repoRelativePath, loadFeatureEnv, getRepoRoot, VALID_STATUSES, parsePhasesTable, renderPhaseStatuses };
