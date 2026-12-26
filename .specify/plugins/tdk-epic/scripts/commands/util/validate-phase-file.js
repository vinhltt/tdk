import {
  Command,
  writeAgentJson
} from "../../chunks/status-br39yb94.js";
import"../../chunks/status-s5btvtqv.js";
import"../../chunks/status-q2edcj72.js";
import {
  parsePhasesTable
} from "../../chunks/status-vj1sr72g.js";
import"../../chunks/status-12s4cr30.js";
import {
  readPhaseFrontmatter,
  readParallelSafety
} from "../../chunks/status-sthke2es.js";

// .specify/scripts/ts/src/commands/util/validate-phase-file.ts
import { readFileSync as readFileSync2 } from "node:fs";

// .specify/scripts/ts/src/commands/util/check-phase-write-disjointness-core.ts
import { spawnSync } from "node:child_process";
import { lstatSync, realpathSync } from "node:fs";
import { join, posix, relative as pathRelative, sep } from "node:path";
var DRIVE_LETTER_RE = /^[A-Za-z]:/;
var UNC_RE = /^\/\/[^/]/;
function canonicalizeAccessPath(realProjectRoot, rawPath) {
  if (rawPath.trim().length === 0)
    return { ok: false, reason: "empty-path" };
  if (DRIVE_LETTER_RE.test(rawPath))
    return { ok: false, reason: "drive-letter-path" };
  if (UNC_RE.test(rawPath))
    return { ok: false, reason: "unc-path" };
  if (rawPath.includes("\\"))
    return { ok: false, reason: "backslash-path" };
  const hadTrailingSeparator = rawPath.length > 1 && rawPath.endsWith("/");
  let relative;
  if (rawPath.startsWith("/")) {
    const rel = pathRelative(realProjectRoot, rawPath);
    if (rel === "" || rel.startsWith(".."))
      return { ok: false, reason: "root-escape" };
    relative = rel;
  } else {
    const segments = rawPath.split("/").filter((s) => s.length > 0 && s !== ".");
    const normalized = [];
    for (const seg of segments) {
      if (seg === "..") {
        if (normalized.length === 0)
          return { ok: false, reason: "root-escape" };
        normalized.pop();
      } else {
        normalized.push(seg);
      }
    }
    relative = normalized.join("/");
  }
  if (relative.length === 0)
    return { ok: false, reason: "root-escape" };
  return { ok: true, relativePath: relative, hadTrailingSeparator };
}
function walkProjectPath(projectRoot, relativePath) {
  const segments = relativePath.split("/").filter((s) => s.length > 0);
  let current = projectRoot;
  let isDirectory = false;
  for (const segment of segments) {
    current = join(current, segment);
    let stat;
    try {
      stat = lstatSync(current);
    } catch {
      return { exists: false, isDirectory: false, symlinkComponent: false };
    }
    if (stat.isSymbolicLink())
      return { exists: true, isDirectory: false, symlinkComponent: true };
    isDirectory = stat.isDirectory();
  }
  return { exists: true, isDirectory, symlinkComponent: false };
}
function findNearestExistingAncestor(projectRoot, relativePath) {
  const segments = relativePath.split("/").filter((s) => s.length > 0);
  let current = projectRoot;
  for (const segment of segments) {
    const next = join(current, segment);
    try {
      lstatSync(next);
    } catch {
      return current;
    }
    current = next;
  }
  return current;
}
function checkGitIgnoredWrite(projectRoot, gitRelativePath) {
  const cwd = findNearestExistingAncestor(projectRoot, posix.dirname(gitRelativePath));
  const pathspec = pathRelative(cwd, join(projectRoot, gitRelativePath)).split(sep).join("/");
  const result = spawnSync("git", ["check-ignore", "-q", "--", pathspec], { cwd, stdio: "pipe" });
  if (result.error)
    return "error";
  if (result.status === 0)
    return "ignored";
  if (result.status === 1)
    return "not-ignored";
  return "error";
}
var ROOT_SHARED_WRITE_DENY_NAMES = new Set([
  "package.json",
  "pnpm-workspace.yaml",
  "bunfig.toml",
  "deno.json",
  "deno.jsonc",
  "turbo.json",
  "nx.json",
  "lerna.json",
  "Cargo.toml",
  "go.mod",
  "go.work",
  "pyproject.toml",
  "Pipfile",
  "Gemfile",
  "composer.json",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "settings.gradle",
  "settings.gradle.kts",
  "gradle.properties",
  "Directory.Build.props",
  "Directory.Build.targets",
  "Directory.Packages.props",
  "global.json",
  "NuGet.Config"
]);
var ROOT_SHARED_WRITE_DENY_PATTERNS = [/^requirements[^/]*\.txt$/i];
var LOCK_FILE_EXACT_NAMES_LOWER = new Set([
  "bun.lockb",
  "package-lock.json",
  "npm-shrinkwrap.json",
  "pnpm-lock.yaml",
  "go.sum",
  "package.resolved"
]);
function isLockFileName(basename) {
  const lower = basename.toLowerCase();
  return lower.endsWith(".lock") || LOCK_FILE_EXACT_NAMES_LOWER.has(lower);
}
function includesConsecutivePair(segments, first, second) {
  for (let i = 0;i < segments.length - 1; i++) {
    if (segments[i] === first && segments[i + 1] === second)
      return true;
  }
  return false;
}
function underSpecifyChild(segments, child) {
  const idx = segments.indexOf(".specify");
  return idx !== -1 && segments[idx + 1] === child;
}
function specifyExactSuffixFrom(segments, anchor, suffix) {
  const idx = segments.indexOf(anchor);
  if (idx === -1)
    return false;
  const tail = segments.slice(idx + 1);
  return tail.length === suffix.length && tail.every((s, i) => s === suffix[i]);
}
function specifyExactSuffix(segments, suffix) {
  return specifyExactSuffixFrom(segments, ".specify", suffix);
}
function specifyDepsCacheBasename(segments, basename) {
  return segments.includes(".specify") && basename.startsWith(".deps-cache.json");
}
function findFixedDenyReason(relativePath) {
  const segments = relativePath.split("/");
  const basename = segments[segments.length - 1] ?? "";
  if (segments.includes(".git"))
    return "git-segment";
  if (segments.includes("migrations"))
    return "migrations-segment";
  if (includesConsecutivePair(segments, "db", "migrate") || includesConsecutivePair(segments, "database", "migrate")) {
    return "migrate-sequence";
  }
  if (isLockFileName(basename))
    return "lock-file";
  if (segments.includes(".github") || segments.includes(".gitlab") || segments.includes(".circleci"))
    return "ci-control-tree";
  if (segments.length === 1 && /^tsconfig.*\.json$/.test(basename))
    return "root-tsconfig";
  if (basename === ".gitignore" || basename === ".gitattributes" || basename === "AGENTS.md" || basename === "CLAUDE.md") {
    return "git-control-file";
  }
  if (segments.length === 1 && ROOT_SHARED_WRITE_DENY_NAMES.has(basename))
    return "root-shared-file";
  if (segments.length === 1 && ROOT_SHARED_WRITE_DENY_PATTERNS.some((re) => re.test(basename)))
    return "root-shared-pattern";
  if (segments[0] === ".claude" || segments[0] === ".codex" || segments[0] === ".agents")
    return "harness-control-tree";
  if (underSpecifyChild(segments, "codex-plugins"))
    return "tdk-specify-generated";
  if (specifyExactSuffix(segments, ["release-manifest.json"]))
    return "tdk-specify-generated";
  if (specifyDepsCacheBasename(segments, basename))
    return "tdk-specify-generated";
  if (underSpecifyChild(segments, "state"))
    return "tdk-specify-generated";
  if (specifyExactSuffix(segments, ["plugins", "manifest.json"]))
    return "tdk-specify-generated";
  if (specifyExactSuffix(segments, ["plugins", "tdk-settings.json"]))
    return "tdk-specify-generated";
  if (specifyExactSuffix(segments, [".specify.json"]))
    return "tdk-specify-generated";
  if (basename === "distribute.json")
    return "tdk-generated-file";
  if (specifyExactSuffixFrom(segments, ".claude-plugin", ["marketplace.json"]))
    return "tdk-generated-file";
  return null;
}
function checkWriteAuthorization(canonicalPath, realRoot) {
  const diagnostics = [];
  const denyReason = findFixedDenyReason(canonicalPath);
  if (denyReason) {
    diagnostics.push({ code: "DENIED_WRITE_PATH", message: `write to '${canonicalPath}' is denied (${denyReason})`, path: canonicalPath });
  }
  const gitResult = checkGitIgnoredWrite(realRoot, canonicalPath);
  if (gitResult === "ignored") {
    diagnostics.push({ code: "GIT_IGNORED_WRITE_PATH", message: `write to '${canonicalPath}' is git-ignored`, path: canonicalPath });
  } else if (gitResult === "error") {
    diagnostics.push({ code: "GIT_CHECK_IGNORE_FAILED", message: `git check-ignore failed for '${canonicalPath}'`, path: canonicalPath });
  }
  return diagnostics;
}
var GLOB_CHARS_RE = /[*?]/;
var PLACEHOLDER_CHARS_RE = /[[\]<>]/;
function fail(code, message, path) {
  return { ok: false, diagnostic: path === undefined ? { code, message } : { code, message, path } };
}
function validateOneAccessPath(realRoot, action, rawPath, seenPaths) {
  if (GLOB_CHARS_RE.test(rawPath))
    return fail("GLOB_ACCESS_PATH", `access path must not contain a glob: '${rawPath}'`);
  if (PLACEHOLDER_CHARS_RE.test(rawPath))
    return fail("PLACEHOLDER_ACCESS_PATH", `access path looks like an unedited placeholder: '${rawPath}'`);
  const canonical = canonicalizeAccessPath(realRoot, rawPath);
  if (!canonical.ok || !canonical.relativePath)
    return fail("INVALID_ACCESS_PATH", `access path '${rawPath}' is invalid: ${canonical.reason}`);
  const canonicalPath = canonical.relativePath;
  const previousAction = seenPaths.get(canonicalPath);
  if (previousAction !== undefined) {
    const code = previousAction === action ? "DUPLICATE_ACCESS_PATH" : "CROSS_ACTION_ACCESS_PATH";
    return fail(code, `'${canonicalPath}' already declared under ${previousAction}`, canonicalPath);
  }
  seenPaths.set(canonicalPath, action);
  if (action === "Create") {
    if (canonical.hadTrailingSeparator)
      return fail("ACCESS_TARGET_TRAILING_SEPARATOR", `Create target must not end in a separator: '${canonicalPath}'`, canonicalPath);
    const walk = walkProjectPath(realRoot, canonicalPath);
    if (walk.symlinkComponent)
      return fail("ACCESS_PATH_SYMLINK_COMPONENT", `'${canonicalPath}' has a symlink component`, canonicalPath);
    if (walk.exists)
      return fail("ACCESS_TARGET_ALREADY_EXISTS", `Create target already exists: '${canonicalPath}'`, canonicalPath);
    return { ok: true, canonicalPath };
  }
  const walk = walkProjectPath(realRoot, canonicalPath);
  if (walk.symlinkComponent)
    return fail("ACCESS_PATH_SYMLINK_COMPONENT", `'${canonicalPath}' has a symlink component`, canonicalPath);
  if (!walk.exists)
    return fail("ACCESS_TARGET_NOT_FOUND", `target does not exist: '${canonicalPath}'`, canonicalPath);
  if (walk.isDirectory)
    return fail("ACCESS_TARGET_IS_DIRECTORY", `target is a directory, not a file: '${canonicalPath}'`, canonicalPath);
  return { ok: true, canonicalPath };
}
var SECTION_HEADING = "## Related Code Files";
var BULLET_PREFIX_RE = /^-\s+(.*)$/;
var CANONICAL_ACTIONS = new Set(["Read", "Modify", "Create", "Delete"]);
var BACKTICKED_PATH_RE = /^`([^`]+)`$/;
function findSectionBodyLines(lines) {
  const headingIndexes = [];
  for (let i = 0;i < lines.length; i++) {
    if ((lines[i] ?? "").trim() === SECTION_HEADING)
      headingIndexes.push(i);
  }
  if (headingIndexes.length !== 1)
    return { bodyLines: [], sectionCount: headingIndexes.length };
  const start = headingIndexes[0] + 1;
  const bodyLines = [];
  for (let i = start;i < lines.length; i++) {
    const trimmed = (lines[i] ?? "").trim();
    if (trimmed.startsWith("#"))
      break;
    bodyLines.push(lines[i] ?? "");
  }
  return { bodyLines, sectionCount: 1 };
}
function parseBulletLine(line) {
  const trimmed = line.trim();
  const dashMatch = BULLET_PREFIX_RE.exec(trimmed);
  if (!dashMatch)
    return { errorCode: "UNRECOGNIZED_ACCESS_BULLET" };
  const body = dashMatch[1];
  const colonIdx = body.indexOf(":");
  if (colonIdx === -1)
    return { errorCode: "UNRECOGNIZED_ACCESS_BULLET" };
  const actionPart = body.slice(0, colonIdx).trim();
  const remainder = body.slice(colonIdx + 1).trim();
  if (actionPart.includes(","))
    return { errorCode: "COMBINED_ACTION" };
  if (!CANONICAL_ACTIONS.has(actionPart))
    return { errorCode: "UNRECOGNIZED_ACCESS_BULLET" };
  const pathMatch = BACKTICKED_PATH_RE.exec(remainder);
  if (!pathMatch)
    return { errorCode: "UNBACKTICKED_ACCESS_PATH" };
  return { action: actionPart, rawPath: pathMatch[1] };
}
function extractPhaseAccess(markdown, projectRoot) {
  const realRoot = realpathSync.native(projectRoot);
  const errors = [];
  const reads = [];
  const writes = [];
  const lines = markdown.split(`
`);
  const { bodyLines, sectionCount } = findSectionBodyLines(lines);
  if (sectionCount === 0) {
    errors.push({ code: "MISSING_ACCESS_SECTION", message: `${SECTION_HEADING} section not found` });
    return { reads, writes, errors };
  }
  if (sectionCount > 1) {
    errors.push({ code: "DUPLICATE_ACCESS_SECTION", message: `multiple ${SECTION_HEADING} sections found` });
    return { reads, writes, errors };
  }
  const seenPaths = new Map;
  for (const rawLine of bodyLines) {
    if (rawLine.trim().length === 0)
      continue;
    const parsed = parseBulletLine(rawLine);
    if ("errorCode" in parsed) {
      errors.push({ code: parsed.errorCode, message: `malformed access bullet: '${rawLine.trim()}'` });
      continue;
    }
    const { action, rawPath } = parsed;
    const result = validateOneAccessPath(realRoot, action, rawPath, seenPaths);
    if (!result.ok) {
      errors.push(result.diagnostic);
      continue;
    }
    if (action === "Read")
      reads.push(result.canonicalPath);
    else
      writes.push({ action, path: result.canonicalPath });
  }
  return { reads, writes, errors };
}
function resolvePhaseAccess(markdown, projectRoot) {
  const { metadata } = readPhaseFrontmatter(markdown);
  const { parallelSafe } = readParallelSafety(metadata);
  const access = extractPhaseAccess(markdown, projectRoot);
  const errors = [...access.errors];
  if (parallelSafe === "auto" && access.writes.length === 0) {
    errors.push({ code: "AUTO_PHASE_REQUIRES_WRITE", message: "parallel_safe: auto requires at least one Modify/Create/Delete write" });
  }
  const realRoot = realpathSync.native(projectRoot);
  for (const entry of access.writes) {
    errors.push(...checkWriteAuthorization(entry.path, realRoot));
  }
  return { reads: access.reads, writes: access.writes, errors };
}

// .specify/scripts/ts/src/commands/util/phase-file-validator.ts
var SPIKE_SECTIONS = [
  "## Spike Objective",
  "## Experiment",
  "## Deliverables",
  "## Decision Gate",
  "## Spike Result"
];
function sectionBody(markdown, heading) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start < 0)
    return null;
  const next = lines.slice(start + 1).findIndex((line) => /^##\s+/.test(line.trim()));
  return lines.slice(start + 1, next < 0 ? lines.length : start + 1 + next).join(`
`).trim();
}
function isPlaceholder(body) {
  const compact = body.replace(/<!--([\s\S]*?)-->/g, "").trim();
  return compact.length < 8 || /^(pending|todo|tbd|n\/a|none)[.!]?$/i.test(compact) || /\[(?:describe|add|todo|tbd)[^\]]*\]/i.test(compact);
}
function validateSpikeSections(markdown, requireResult, errors) {
  for (const heading of SPIKE_SECTIONS) {
    const body = sectionBody(markdown, heading);
    if (body === null) {
      errors.push(`Spike phase missing required section: ${heading}`);
      continue;
    }
    if (heading === "## Spike Result" && !requireResult && /\bStatus\s*[:|]\s*pending\b/i.test(body))
      continue;
    if (isPlaceholder(body))
      errors.push(`Spike phase has placeholder content: ${heading}`);
  }
  const experiment = sectionBody(markdown, "## Experiment") ?? "";
  if (!/\b(command|steps?|procedure|prototype|input|expected|reproduce)\b/i.test(experiment)) {
    errors.push("Spike Experiment must define a reproducible command, steps, procedure, prototype, input, or expected result");
  }
  const decision = sectionBody(markdown, "## Decision Gate") ?? "";
  if (!/\bapprove\b/i.test(decision) || !/\breplan\b/i.test(decision)) {
    errors.push("Spike Decision Gate must define both approve and replan paths");
  }
  if (requireResult) {
    const result = sectionBody(markdown, "## Spike Result") ?? "";
    if (!/\bStatus\s*[:|]\s*(proposed|approved|replan-required)\b/i.test(result) || !/\b(evidence|result|observation)\b/i.test(result)) {
      errors.push("Spike Result must record non-pending evidence before the decision gate");
    }
  }
}
function validatePhaseFile(markdown, options = {}) {
  const validationMode = options.validationMode ?? "serial";
  const parsedFrontmatter = readPhaseFrontmatter(markdown);
  const metadata = parsedFrontmatter.metadata;
  const rawType = metadata["phase_type"];
  const errors = [];
  const warnings = [];
  const dependentPhases = [];
  if (parsedFrontmatter.error)
    errors.push(parsedFrontmatter.error);
  if (validationMode === "parallel" && !options.projectRoot) {
    errors.push("projectRoot is required when validationMode is parallel");
  }
  const safety = readParallelSafety(metadata);
  if (validationMode === "parallel")
    errors.push(...safety.errors);
  else
    warnings.push(...safety.errors);
  if (validationMode === "parallel" && options.projectRoot && safety.parallelSafe === "auto") {
    const access = resolvePhaseAccess(markdown, options.projectRoot);
    errors.push(...access.errors.map(({ code, message }) => `${code}: ${message}`));
  }
  if (rawType !== undefined && rawType !== "normal" && rawType !== "spike") {
    errors.push(`Unknown phase_type: ${String(rawType)}; expected spike or omit the field for normal phases`);
  }
  const phaseType = rawType === "spike" ? "spike" : "normal";
  const title = typeof metadata["title"] === "string" ? metadata["title"] : "";
  if (phaseType === "normal" && /^(research|investigate|evaluate)\b/i.test(title) && !markdown.includes("## Implementation Steps") && !markdown.includes("## Deliverables")) {
    errors.push("Research-only phases must use phase_type: spike and define executable deliverables");
  }
  if (phaseType === "spike") {
    validateSpikeSections(markdown, options.requireResult ?? false, errors);
    if (!options.planMarkdown || options.phaseNumber === undefined) {
      errors.push("Spike validation requires plan.md and the numeric phase number");
    } else {
      const parsed = parsePhasesTable(options.planMarkdown);
      if (parsed.errors.length > 0) {
        errors.push(...parsed.errors.map((error) => `plan.md:${error.line}: ${error.message}`));
      } else {
        const row = parsed.phases.find((phase) => phase.number === options.phaseNumber);
        if (!row)
          errors.push(`Spike phase ${options.phaseNumber} is missing from plan.md`);
        const spikeResult = sectionBody(markdown, "## Spike Result") ?? "";
        const approvalResume = row?.status === "in_progress" && /\bStatus\s*[:|]\s*approved\b/i.test(spikeResult);
        for (const dependent of parsed.phases.filter((phase) => phase.blockedBy.includes(options.phaseNumber))) {
          dependentPhases.push(dependent.number);
          const resumeTodo = approvalResume && dependent.status === "todo";
          if (dependent.status !== "blocked" && !resumeTodo) {
            errors.push(`Dependent phase ${dependent.number} must remain blocked until the spike decision is approved`);
          }
          if (resumeTodo) {
            const unresolved = dependent.blockedBy.filter((number) => number !== options.phaseNumber).filter((number) => {
              const blocker = parsed.phases.find((phase) => phase.number === number);
              return !blocker || blocker.status !== "done" && blocker.status !== "skipped";
            });
            if (unresolved.length > 0) {
              errors.push(`Dependent phase ${dependent.number} was unblocked while other blockers remain unresolved`);
            }
          }
          if (row && !row.blocks.includes(dependent.number)) {
            errors.push(`Spike phase ${row.number} Blocks column must include dependent phase ${dependent.number}`);
          }
        }
        if (dependentPhases.length === 0)
          errors.push("Spike phase must block at least one downstream phase");
      }
    }
  } else if (rawType === undefined) {
    warnings.push("phase_type absent; treated as a legacy-compatible normal phase");
  }
  return { valid: errors.length === 0, phaseType, errors, warnings, dependentPhases };
}

// .specify/scripts/ts/src/commands/util/validate-phase-file.ts
var program = new Command().name("validate-phase-file").description("Validate normal and spike phase contracts").argument("<phase-path>", "Path to phase-NN-*.md").requiredOption("--phase-number <number>", "Numeric phase number", Number).option("--plan <path>", "Path to plan.md; required for spike phases").option("--require-result", "Require a non-pending Spike Result", false).option("--mode <mode>", "Validation mode: serial or parallel", "serial").option("--project-root <path>", "Project root; required when --mode parallel").option("--json", "Emit compact JSON", false).action((phasePath, options) => {
  if (options.mode !== "serial" && options.mode !== "parallel") {
    process.stderr.write(`Error: --mode must be 'serial' or 'parallel', got '${options.mode}'
`);
    process.exit(1);
  }
  const result = validatePhaseFile(readFileSync2(phasePath, "utf8"), {
    phaseNumber: options.phaseNumber,
    planMarkdown: options.plan ? readFileSync2(options.plan, "utf8") : undefined,
    requireResult: options.requireResult,
    validationMode: options.mode,
    projectRoot: options.projectRoot
  });
  if (options.json)
    writeAgentJson(result);
  else
    console.log(JSON.stringify(result, null, 2));
  if (!result.valid)
    process.exitCode = 1;
});
program.parse();
