import {
  readPhaseFrontmatter,
  readParallelSafety
} from "./archive-yeyth31e.js";

// .specify/scripts/ts/src/commands/util/check-phase-write-disjointness-core.ts
import { spawnSync } from "node:child_process";
import { lstatSync, realpathSync } from "node:fs";
import { dirname, join, relative as pathRelative } from "node:path";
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
  const absolutePath = join(projectRoot, gitRelativePath);
  const cwd = findNearestExistingAncestor(projectRoot, pathRelative(projectRoot, dirname(absolutePath)));
  const result = spawnSync("git", ["check-ignore", "-q", "--", pathRelative(cwd, absolutePath)], { cwd, stdio: "pipe" });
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

export { findNearestExistingAncestor, checkWriteAuthorization, validateOneAccessPath, resolvePhaseAccess };
