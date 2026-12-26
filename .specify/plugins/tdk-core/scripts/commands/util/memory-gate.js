import {
  $parse
} from "../../chunks/archive-mhg8t2za.js";
import {
  realpathOrSelf,
  runGit
} from "../../chunks/archive-s5btvtqv.js";
import {
  __require
} from "../../chunks/archive-trqrc1pr.js";

// .specify/scripts/ts/src/commands/util/memory-gate.ts
import { existsSync, lstatSync, readFileSync, statSync } from "node:fs";
import { readFile, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
function memoryPrecondition(input) {
  if (!input || typeof input.initialized !== "boolean" || typeof input.fast !== "boolean" || typeof input.specPresent !== "boolean" || typeof input.interactive !== "boolean" || input.coverage !== null && (!Number.isInteger(input.coverage) || input.coverage < 0) || input.impactCount !== null && (!Number.isInteger(input.impactCount) || input.impactCount < 1) || input.decision !== undefined && typeof input.decision !== "string" || input.answer !== undefined && input.answer !== "skip" && input.answer !== "validate") {
    return { action: "not-checked", reason: "invalid precondition input" };
  }
  if (!input.initialized)
    return { action: "skip", reason: "memory uninitialized" };
  if (input.coverage === 0)
    return { action: "skip", reason: "no binding evidence" };
  if (input.fast)
    return { action: "skip", reason: "fast mode" };
  if (input.decision === "disabled")
    return { action: "skip", reason: "task disabled" };
  if (!input.specPresent)
    return { action: "skip", reason: "no spec.md" };
  if (input.decision !== "enabled") {
    if (input.answer === "skip")
      return { action: "skip", reason: "user declined validation" };
    if (!input.answer && input.interactive)
      return { action: "ask", reason: "task decision absent or invalid" };
    if (!input.answer && input.impactCount === 1)
      return { action: "skip", reason: "single impact noninteractive default" };
  }
  if (input.coverage === null || !Number.isInteger(input.coverage) || input.coverage < 0) {
    return { action: "not-checked", reason: "binding coverage unknown or invalid" };
  }
  return { action: "validate", reason: "memory validation selected" };
}
function contained(root, target) {
  const rel = relative(root, target);
  return rel === "" || !isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${sep}`);
}
var GIT_ENTRY = ".git";
var DEFAULT_MEMORY_PATH = ".specify/memory";
var MAX_CONFIG_BYTES = 1048576;
var FORBIDDEN_MEMORY_PATH_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\\`$"';&|<>]/;
var FORBIDDEN_LOCATION_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029`$"]/;
function hasForbiddenLocationCharacter(value, platform = process.platform) {
  return FORBIDDEN_LOCATION_CHARS.test(value) || platform !== "win32" && value.includes("\\");
}
function lstatOrUndefined(path) {
  try {
    return lstatSync(path);
  } catch {
    return;
  }
}
function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}
function discoverWorkspace(start) {
  const origin = realpathOrSelf(start);
  for (let dir = origin;; dir = dirname(dir)) {
    if (lstatOrUndefined(join(dir, GIT_ENTRY)) || lstatOrUndefined(join(dir, ".specify")))
      return dir;
    if (dirname(dir) === dir)
      return origin;
  }
}
function mainWorktreeRoot(workspace) {
  try {
    if (!lstatSync(join(workspace, GIT_ENTRY)).isFile())
      return workspace;
    const listing = runGit(["worktree", "list", "--porcelain"], { cwd: workspace, timeout: 1e4 });
    const lines = (listing.split(/\r?\n\r?\n/)[0] ?? "").split(/\r?\n/);
    const main = lines.find((line) => line.startsWith("worktree "));
    return main && !lines.includes("bare") ? realpathOrSelf(main.slice("worktree ".length)) : workspace;
  } catch {
    return workspace;
  }
}
function configuredRootPath(workspace, memoryPath) {
  if (isAbsolute(memoryPath))
    return resolve(memoryPath);
  const base = mainWorktreeRoot(workspace);
  const viaMainWorktree = resolve(base, memoryPath);
  return contained(base, viaMainWorktree) ? resolve(workspace, memoryPath) : viaMainWorktree;
}
function canonicalFromNearestExisting(path) {
  let current = resolve(path);
  const tail = [];
  while (!existsSync(current) && dirname(current) !== current) {
    tail.unshift(basename(current));
    current = dirname(current);
  }
  return resolve(realpathOrSelf(current), ...tail);
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readGateConfig(workspace) {
  const configPath = join(workspace, ".specify", ".specify.json");
  const info = lstatOrUndefined(configPath);
  if (info === undefined)
    return { invalid: false, allowExternal: false };
  const invalid = (shown = DEFAULT_MEMORY_PATH) => ({ invalid: true, shown });
  if (!info.isFile() || info.size > MAX_CONFIG_BYTES)
    return invalid();
  let raw;
  try {
    raw = JSON.parse(readFileSync(configPath, "utf8"));
  } catch {
    return invalid();
  }
  if (!isRecord(raw) || raw.memory !== undefined && !isRecord(raw.memory))
    return invalid();
  const memory = raw.memory ?? {};
  let path;
  if (memory.path !== undefined) {
    if (typeof memory.path !== "string" || memory.path.trim() === "")
      return invalid();
    if (FORBIDDEN_MEMORY_PATH_CHARS.test(memory.path))
      return invalid(memory.path);
    path = memory.path;
  }
  if (memory.allowExternal !== undefined && typeof memory.allowExternal !== "boolean")
    return invalid(path);
  return { invalid: false, ...path === undefined ? {} : { path }, allowExternal: memory.allowExternal === true };
}
function markerKind(root, name) {
  const info = lstatOrUndefined(join(root, name));
  return info === undefined ? "other" : info.isSymbolicLink() ? "symlink" : info.isFile() ? "file" : "other";
}
function memoryRootProblem(start, memoryRoot) {
  const workspace = discoverWorkspace(start);
  const problem = (code, shown) => `${code} — ${shown.replace(new RegExp(FORBIDDEN_MEMORY_PATH_CHARS, "g"), "?")}`;
  const config = readGateConfig(workspace);
  if (config.invalid)
    return problem("config-invalid", config.shown);
  const configured = config.path;
  let shown = configured ?? DEFAULT_MEMORY_PATH;
  let root;
  if (configured !== undefined)
    root = configuredRootPath(workspace, configured);
  else {
    const found = [DEFAULT_MEMORY_PATH, "memory"].filter((candidate) => isDirectory(join(workspace, candidate)));
    if (found.length > 1)
      return problem("ambiguous-default", shown);
    shown = found[0] ?? (lstatOrUndefined(join(workspace, ".specify")) ? DEFAULT_MEMORY_PATH : "memory");
    root = join(workspace, shown);
  }
  const canonical = canonicalFromNearestExisting(root);
  if (hasForbiddenLocationCharacter(canonical) || hasForbiddenLocationCharacter(workspace))
    return problem("containment", shown);
  const lexicallyInside = contained(workspace, root);
  const external = !(lexicallyInside && contained(workspace, canonical));
  if (dirname(canonical) === canonical || contained(canonical, workspace))
    return problem("containment", shown);
  if (external && !(configured !== undefined && config.allowExternal)) {
    return problem(lexicallyInside ? "containment" : "external-not-allowed", shown);
  }
  if (!isDirectory(root))
    return problem("root-missing", shown);
  const markers = [markerKind(canonical, "memory.yaml"), markerKind(canonical, "memory-index.md")];
  if (markers.includes("symlink"))
    return problem("containment", shown);
  if (markers.some((kind) => kind !== "file"))
    return problem("memory-incomplete", shown);
  return canonicalFromNearestExisting(memoryRoot) === canonical ? null : problem("containment", shown);
}
var TYPES = {
  "domain-overview": true,
  services: true,
  "business-rules": true,
  flow: true,
  "data-model": true,
  screen: true,
  "screen-flow": true,
  "integration-contract": true,
  "operations-runbook": true,
  "quality-requirement": true,
  "decision-record": true,
  "report-spec": true,
  "risk-debt": true,
  "decision-table": true,
  "state-machine": true,
  capability: true,
  "stakeholder-role": true,
  "glossary-term": true
};
async function evidenceExists(citation, memoryRoot) {
  const hash = citation.lastIndexOf("#");
  if (hash < 1 || hash === citation.length - 1)
    return false;
  const root = await realpath(memoryRoot);
  const filePart = citation.slice(0, hash);
  const anchor = citation.slice(hash + 1);
  if (filePart.split(/[\\/]/).some((part) => part === ".."))
    return false;
  const workspaceCandidate = resolve(filePart);
  const lexicalBase = [resolve(memoryRoot), root].find((base) => contained(base, workspaceCandidate));
  const base = lexicalBase ?? root;
  const candidate = lexicalBase === undefined ? resolve(root, filePart) : workspaceCandidate;
  if (!contained(base, candidate))
    return false;
  const path = await realpath(candidate);
  if (!contained(root, path))
    return false;
  const parts = [...relative(base, candidate).split(sep), ...relative(root, path).split(sep)];
  if (parts.some((part) => ["_templates", "_deprecated", "arc42", "memory-architect", "assets", ".obsidian", ".trash"].includes(part)))
    return false;
  const text = await readFile(path, "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match)
    return false;
  const metadata = $parse(match[1]);
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata) || typeof metadata.type !== "string" || TYPES[metadata.type] !== true || metadata.binding !== true || metadata.authority !== "memory" || metadata.status !== "active")
    return false;
  const body = text.slice(match[0].length).replace(/<!--[\s\S]*?(?:-->|$)/g, "").replace(/<(pre|script|style)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi, "");
  let fence;
  for (const line of body.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence.character && marker[1].length >= fence.length && !marker[2].trim())
        fence = undefined;
      continue;
    }
    if (marker) {
      fence = { character: marker[1][0], length: marker[1].length };
      continue;
    }
    if (/^(?: {4}|\t)/.test(line))
      continue;
    if (anchor.startsWith("^")) {
      if (line.trimEnd().endsWith(` ${anchor}`) || line.trim() === anchor)
        return true;
    } else {
      const heading = /^ {0,3}#{1,6}[ \t]+(.+?)[ \t]*#*$/.exec(line);
      if (heading && heading[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-") === anchor.toLowerCase())
        return true;
    }
  }
  return false;
}
async function validateGuardianReport(output, exitCode, memoryRoot, workspace) {
  const invalid = (reason) => ({ state: "not-checked", reason });
  if (exitCode !== 0)
    return invalid(`agent exited ${exitCode}`);
  const rootProblem = workspace === undefined ? null : memoryRootProblem(workspace, memoryRoot);
  if (rootProblem !== null)
    return invalid(rootProblem);
  const text = output.replace(/\r\n/g, `
`);
  const starts = [...text.matchAll(/^=== GUARDIAN REPORT ===$/gm)];
  const ends = [...text.matchAll(/^=== END GUARDIAN REPORT ===$/gm)];
  if (starts.length !== 1 || ends.length !== 1)
    return invalid("missing or duplicate report delimiters");
  const start = starts[0].index;
  const end = ends[0].index;
  if (end <= start)
    return invalid("report delimiter order invalid");
  const report = text.slice(start, end);
  for (const field of ["Feature", "Domains reviewed", "Memory files checked", "Date"]) {
    const matches = [...report.matchAll(new RegExp(`^${field}: (.+)$`, "gm"))];
    if (matches.length !== 1 || !matches[0][1].trim())
      return invalid(`missing or duplicate ${field}`);
  }
  const headers = [...report.matchAll(/^## (CONFLICTS|WARNINGS|OK|NOT CHECKED|Summary)(?: \([^\n]*\))?\s*$/gm)];
  if ((report.match(/^## /gm) ?? []).length !== 5 || headers.map((m) => m[1]).join("|") !== "CONFLICTS|WARNINGS|OK|NOT CHECKED|Summary")
    return invalid("missing, unexpected, duplicated, or reordered sections");
  const sections = headers.map((m, i) => report.slice(m.index + m[0].length, headers[i + 1]?.index ?? report.length).trim());
  for (let i = 0;i < sections.length; i++) {
    const findings = [...sections[i].matchAll(/^### (.*)$/gm)];
    if (i >= 2 && findings.length > 0)
      return invalid("finding heading outside finding section");
    const expectedKind = i === 0 ? "CONFLICT" : "WARN";
    const identifiers = new Set;
    for (const finding of findings) {
      if (!new RegExp(`^${expectedKind}-\\d+$`).test(finding[1]) || identifiers.has(finding[1]))
        return invalid("misplaced or duplicate finding");
      identifiers.add(finding[1]);
    }
  }
  const summary = sections[4];
  const actions = [...text.matchAll(/^Action required: (.+)$/gm)];
  if (actions.length !== 1 || !/^Action required: (CLEAR|REVIEW|BLOCK_IMPL)$/m.test(summary))
    return invalid("missing, duplicate, or misplaced action");
  const action = actions[0][1];
  const counts = /^CONFLICTS: (\d+) \| WARNINGS: (\d+) \| OK: (\d+) \| NOT CHECKED: (\d+)$/m.exec(summary);
  const total = /^Total claims checked: (\d+)$/m.exec(summary);
  if (!counts || !total || (summary.match(/^CONFLICTS:/gm) ?? []).length !== 1 || (summary.match(/^Total claims checked:/gm) ?? []).length !== 1)
    return invalid("invalid summary counts");
  const expected = counts.slice(1).map(Number);
  if (!expected.every(Number.isSafeInteger) || Number(total[1]) !== expected.reduce((a, b) => a + b, 0))
    return invalid("inconsistent total claims");
  for (let i = 0;i < 4; i++) {
    const body = sections[i];
    const entries = i < 2 ? [...body.matchAll(new RegExp(`^### ${i === 0 ? "CONFLICT" : "WARN"}-\\d+`, "gm"))].length : [...body.matchAll(/^[-*] \S/gm)].length;
    if (entries !== expected[i] || entries === 0 && !/^None(?: found)?\.?$/i.test(body) || entries > 0 && /^None(?: found)?\.?$/im.test(body))
      return invalid("section entries disagree with summary");
  }
  const [conflicts, warnings, ok] = expected;
  if (conflicts + warnings + ok === 0)
    return invalid("no claims verified");
  if (action === "CLEAR" && (conflicts !== 0 || warnings !== 0) || action === "REVIEW" && (conflicts !== 0 || warnings === 0) || action === "BLOCK_IMPL" && conflicts === 0)
    return invalid("action contradicts counts");
  if (conflicts > 0) {
    const entries = sections[0].split(/^### CONFLICT-\d+.*$/m).slice(1);
    for (const entry of entries) {
      const citations = [...entry.matchAll(/^(?:- )?Evidence: (\S+)\s*$/gm)];
      if (citations.length !== 1)
        return invalid("conflict requires one evidence citation");
      try {
        if (!await evidenceExists(citations[0][1], memoryRoot))
          return invalid("conflict evidence is not active binding memory with a real anchor");
      } catch {
        return invalid("conflict evidence unreadable or malformed");
      }
    }
  }
  return { state: action === "BLOCK_IMPL" ? "block-impl" : action.toLowerCase(), reason: `validated ${action} report` };
}
function implementationGate(metadata) {
  if (metadata.memory_gate === undefined)
    return ["memory_gate_reason", "memory_gate_at", "memory_gate_actor"].some((key) => Object.hasOwn(metadata, key)) ? "block" : "allow";
  if (typeof metadata.memory_gate !== "string")
    return "block";
  if (typeof metadata.memory_gate_reason !== "string" || !metadata.memory_gate_reason.trim() || typeof metadata.memory_gate_at !== "string" || !/^\d{4}-\d\d-\d\dT/.test(metadata.memory_gate_at) || Number.isNaN(Date.parse(metadata.memory_gate_at)))
    return "block";
  if (["clear", "review", "skipped"].includes(metadata.memory_gate))
    return "allow";
  if (metadata.memory_gate === "authorized" && metadata.memory_gate_actor === "user")
    return "confirm";
  return "block";
}
if (__require.main == __require.module) {
  try {
    const [command, input, root, rawExit = "0"] = process.argv.slice(2);
    if (!input)
      throw new Error("Usage: memory-gate.ts report <stdout-file> <memory-root> [agent-exit] | precondition <input.json> | implement <plan.md>");
    if (command === "report") {
      if (!root || !/^-?\d+$/.test(rawExit))
        throw new Error("report requires memory root and numeric agent exit");
      const result = await validateGuardianReport(await readFile(input, "utf8"), Number(rawExit), root, process.cwd());
      console.log(JSON.stringify(result));
      process.exitCode = result.state === "not-checked" ? 1 : result.state === "block-impl" ? 2 : 0;
    } else if (command === "precondition") {
      console.log(JSON.stringify(memoryPrecondition(JSON.parse(await readFile(input, "utf8")))));
    } else if (command === "implement") {
      const text = await readFile(input, "utf8");
      const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
      if (!match)
        throw new Error("plan frontmatter missing or malformed");
      const metadata = $parse(match[1]);
      if (!metadata || typeof metadata !== "object" || Array.isArray(metadata))
        throw new Error("plan frontmatter must be an object");
      const decision = implementationGate(metadata);
      console.log(JSON.stringify({ decision }));
      process.exitCode = decision === "allow" ? 0 : 2;
    } else
      throw new Error("unknown memory gate command");
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
export {
  FORBIDDEN_MEMORY_PATH_CHARS,
  hasForbiddenLocationCharacter,
  implementationGate,
  memoryPrecondition,
  validateGuardianReport
};
