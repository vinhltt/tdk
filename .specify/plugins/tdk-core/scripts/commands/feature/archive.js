import {
  Command
} from "../../chunks/archive-rbv83yyc.js";
import {
  findConfigFile,
  runGit
} from "../../chunks/archive-9yq52g7m.js";
import {
  __require
} from "../../chunks/archive-1tx9m5kt.js";
import {
  parsePhasesTable
} from "../../chunks/archive-pwm4dy5h.js";
import {
  normalizeLifecycleStatus,
  readFrontmatterStatus,
  derivePlanRootStatus
} from "../../chunks/archive-3b8e74a8.js";
import {
  ARCHIVE_DIR,
  collectIncomingReferences
} from "../../chunks/archive-h6e85cbd.js";
import {
  findPendingArtifactMigration
} from "../../chunks/archive-1n5yd25t.js";
import {
  syncParentDirectory
} from "../../chunks/archive-3bebd11p.js";
import {
  replaceFrontmatterStatusLine
} from "../../chunks/archive-f4ey7ee6.js";
import {
  extractFrontmatter
} from "../../chunks/archive-5c0e0018.js";
import {
  parseFeatureId,
  resolveDirIgnoreCase,
  readGitMap,
  rowStateOf,
  formatAgentJson,
  writeAgentJson
} from "../../chunks/archive-8fh1cfds.js";
import {
  loadFeatureEnv,
  getRepoRoot
} from "../../chunks/archive-7pr27nyj.js";

// .specify/scripts/ts/src/commands/feature/archive.ts
import { mkdirSync, renameSync as renameSync2, rmdirSync as rmdirSync2 } from "node:fs";
import { dirname, relative as relative2 } from "node:path";

// .specify/scripts/ts/src/commands/util/durable-atomic-file.ts
import {
  closeSync,
  fchmodSync,
  fsyncSync,
  lstatSync,
  openSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { randomUUID } from "node:crypto";
function durableAtomicWriteFileSync(path, bytes, requestedMode) {
  const temporary = `${path}.tmp-${randomUUID()}`;
  const mode = requestedMode ?? lstatSync(path).mode & 4095;
  let descriptor;
  try {
    descriptor = openSync(temporary, "wx", mode);
    fchmodSync(descriptor, mode);
    if (typeof bytes === "string")
      writeFileSync(descriptor, bytes, "utf8");
    else
      writeFileSync(descriptor, bytes);
    fsyncSync(descriptor);
    closeSync(descriptor);
    descriptor = undefined;
    renameSync(temporary, path);
    syncParentDirectory(path);
  } catch (error) {
    if (descriptor !== undefined)
      closeSync(descriptor);
    try {
      unlinkSync(temporary);
    } catch {}
    throw error;
  }
}

// .specify/scripts/ts/src/commands/feature/archive-blockers.ts
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
var BLOCKING_ROW_STATES = new Set(["realized", "realized-unverified", "cleaning"]);
var toPosix = (path) => path.split("\\").join("/");
var errorMessage = (err) => err instanceof Error ? err.message : String(err);
function findLockFiles(dir, base = dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory())
      found.push(...findLockFiles(full, base));
    else if (entry.isFile() && entry.name.endsWith(".lock"))
      found.push(toPosix(relative(base, full)));
  }
  return found;
}
function gitErrorText(err) {
  const stderr = err.stderr;
  return (typeof stderr === "string" && stderr.trim() !== "" ? stderr : errorMessage(err)).trim();
}
var firstLine = (text) => text.split(`
`).find((line) => line.trim() !== "")?.trim() ?? "unknown git error";
var IGNORED_DIRTY_PATHSPECS = [":(exclude)close-out.md", ":(exclude)sessions.jsonl"];
function dirtyPaths(featureDir, git) {
  let probe;
  try {
    probe = git(["-C", featureDir, "rev-parse", "--is-inside-work-tree"]);
  } catch (err) {
    const text = gitErrorText(err);
    return /not a git repository/i.test(text) ? { kind: "not-a-repo" } : { kind: "git-error", message: firstLine(text) };
  }
  if (probe.trim() === "false")
    return { kind: "not-a-repo" };
  let out;
  try {
    out = git(["--no-optional-locks", "-C", featureDir, "status", "--porcelain", "--", ".", ...IGNORED_DIRTY_PATHSPECS]);
  } catch (err) {
    return { kind: "git-error", message: firstLine(gitErrorText(err)) };
  }
  return { kind: "paths", paths: out.split(`
`).filter((line) => line.trim() !== "").map((line) => line.slice(3)) };
}
function collectDirBlockers(input, featureDir, from, out) {
  const { featureId, repoRoot } = input;
  const workspaceRoot = input.workspaceRoot ?? repoRoot;
  const map = readGitMap(featureDir);
  for (const row of map?.rows ?? []) {
    const state = rowStateOf(map, row.subWorkspace);
    if (!BLOCKING_ROW_STATES.has(state) || row.worktreePath === null)
      continue;
    if (!existsSync(join(workspaceRoot, row.worktreePath)))
      continue;
    out.blockers.push(`live worktree for '${row.subWorkspace}' at ${row.worktreePath} (git-map state: ${state}); ` + `run \`/tdk-repo-worktree cleanup ${featureId}\` first`);
  }
  const dirty = dirtyPaths(featureDir, input.git ?? ((args) => runGit(args, { raw: true })));
  if (dirty.kind === "not-a-repo")
    out.warnings.push("dirty-path check skipped: not a git working tree");
  else if (dirty.kind === "git-error") {
    out.blockers.push(`cannot check uncommitted changes under ${from}: git failed (${dirty.message}); ` + "fix the git error (for example add the directory to safe.directory), then rerun");
  } else if (dirty.paths.length > 0) {
    out.blockers.push(`uncommitted changes under ${from} (close-out.md and sessions.jsonl ignored): ` + `${dirty.paths.slice(0, 5).join(", ")}${dirty.paths.length > 5 ? ", ..." : ""}; commit or discard them, then rerun`);
  }
  let locks = [];
  try {
    locks = findLockFiles(featureDir);
  } catch (err) {
    out.blockers.push(`cannot scan ${from} for lock files (${errorMessage(err)}); fix the directory permissions, then rerun`);
  }
  if (locks.length > 0) {
    out.blockers.push(`lock file(s) in ${from}: ${locks.join(", ")}; make sure no TDK run is active, then remove the lock`);
  }
  const migrateFix = `rerun \`/tdk-plan ${featureId} --migrate-artifacts\` to resume or roll back`;
  try {
    const pending = findPendingArtifactMigration(featureDir);
    if (pending)
      out.blockers.push(`unfinished artifact migration (${toPosix(relative(repoRoot, pending))}); ${migrateFix}`);
  } catch (err) {
    out.blockers.push(`artifact migration manifest unreadable (${errorMessage(err)}); ${migrateFix}`);
  }
  const redTeamDir = join(featureDir, ".tdk-tmp", "red-team");
  const sessions = !existsSync(redTeamDir) ? [] : readdirSync(redTeamDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  if (sessions.length > 0) {
    out.blockers.push(`unfinished red-team session(s) in .tdk-tmp/red-team: ${sessions.join(", ")}; ` + `rerun \`/tdk-plan ${featureId} --red-team\` to recover or discard`);
  }
}
function collectLifecycleBlockers(input, ticket, featureDir, target, out) {
  const planPath = join(featureDir, "plan.md");
  const specPath = join(featureDir, "spec.md");
  const before = out.blockers.length;
  for (const [name, path] of [["plan.md", planPath], ["spec.md", specPath]]) {
    if (!existsSync(path))
      out.blockers.push(`${name} not found: ${path}`);
  }
  if (existsSync(target))
    out.blockers.push(`archive target already exists: ${target}`);
  if (!existsSync(planPath) || !existsSync(specPath))
    return null;
  const [planBytes, specBytes] = [readFileSync(planPath), readFileSync(specPath)];
  const planMd = planBytes.toString("utf-8");
  const planStatus = readFrontmatterStatus(planMd);
  const specStatus = readFrontmatterStatus(specBytes.toString("utf-8"));
  for (const [name, status] of [["plan.md", planStatus], ["spec.md", specStatus]]) {
    if (status !== null)
      continue;
    out.blockers.push(`${name} has no frontmatter 'status:' key; add \`status:\` to ${name}, ` + `then run \`update-phase-status.ts --reconcile-root ${planPath}\``);
  }
  out.references = collectIncomingReferences({
    repoRoot: input.repoRoot,
    specsRoot: input.specsRoot,
    defaultFolder: input.defaultFolder,
    featureDir,
    taskId: extractFrontmatter(planPath, ticket)?.canonical.task_id ?? null
  });
  if (planStatus === null || specStatus === null)
    return null;
  const stored = normalizeLifecycleStatus(planStatus, "plan").status;
  if (stored === "archived") {
    out.blockers.push(`feature '${input.featureId}' is already archived`);
    return null;
  }
  const parsed = parsePhasesTable(planMd);
  if (parsed.errors.length > 0) {
    out.blockers.push(`plan.md ## Phases not parseable: ${parsed.errors.map((e) => e.message).join("; ")}`);
    return null;
  }
  const derived = derivePlanRootStatus(parsed.phases, stored);
  if (derived !== "done" && derived !== "cancelled") {
    out.blockers.push(`only done or cancelled features can be archived (derived status: ${derived})`);
    return null;
  }
  out.archivedFrom = derived;
  if (out.blockers.length > before)
    return null;
  return { featureDir, target, planPath, specPath, planBytes, specBytes, derived };
}
function collectArchivePreconditions(input) {
  const { featureId, repoRoot, specsRoot, defaultFolder } = input;
  const out = {
    blockers: [],
    warnings: [],
    from: null,
    to: null,
    archivedFrom: null,
    references: { plans: [], children: [] },
    facts: null
  };
  let resolved;
  try {
    resolved = parseFeatureId(featureId, repoRoot, specsRoot, defaultFolder);
  } catch (err) {
    out.blockers.push(errorMessage(err));
    return out;
  }
  const { folder, ticket, featureDir } = resolved;
  if (folder === ARCHIVE_DIR) {
    out.blockers.push(`feature '${featureId}' is already under ${ARCHIVE_DIR}/`);
    return out;
  }
  if (!existsSync(featureDir)) {
    out.blockers.push(`feature dir not found: ${featureDir}; if the spec is already archived, ` + `run \`/tdk-archive --ingest ${featureId}\``);
    return out;
  }
  const target = resolve(repoRoot, specsRoot, ARCHIVE_DIR, folder, ticket);
  try {
    const existing = resolveDirIgnoreCase(resolve(repoRoot, specsRoot, ARCHIVE_DIR), folder, ticket);
    if (existing !== target && existsSync(existing))
      out.blockers.push(`archive target already exists: ${existing}`);
  } catch (err) {
    out.blockers.push(errorMessage(err));
  }
  out.from = toPosix(relative(repoRoot, featureDir));
  out.to = toPosix(relative(repoRoot, target));
  const facts = collectLifecycleBlockers(input, ticket, featureDir, target, out);
  collectDirBlockers(input, featureDir, out.from, out);
  if (out.blockers.length === 0)
    out.facts = facts;
  return out;
}

// .specify/scripts/ts/src/commands/feature/archive.ts
var ARCHIVED_FROM_LINE_RE = /^archived_from:[^\r\n]*/m;
var STATUS_LINE_RE = /^status:[^\r\n]*/m;
function renderArchivedFrontmatter(content, from) {
  const withStatus = replaceFrontmatterStatusLine(content, "archived");
  const bom = withStatus.startsWith("\uFEFF") ? "\uFEFF" : "";
  const body = withStatus.slice(bom.length);
  const end = /\n---\s*(?:\n|$)/.exec(body)?.index ?? -1;
  if (end < 0)
    return withStatus;
  const block = body.slice(0, end);
  const eol = block.includes(`\r
`) ? `\r
` : `
`;
  const nextBlock = ARCHIVED_FROM_LINE_RE.test(block) ? block.replace(ARCHIVED_FROM_LINE_RE, `archived_from: ${from}`) : block.replace(STATUS_LINE_RE, (line) => `${line}${eol}archived_from: ${from}`);
  return bom + nextBlock + body.slice(end);
}
function toPosix2(path) {
  return path.split("\\").join("/");
}
function removeCreatedDirs(target, created) {
  if (!created)
    return;
  for (let dir = dirname(target);; dir = dirname(dir)) {
    try {
      rmdirSync2(dir);
    } catch {
      return;
    }
    if (dir === created)
      return;
  }
}
function restoreSnapshots(snapshots) {
  return snapshots.flatMap(({ path, bytes }) => {
    try {
      durableAtomicWriteFileSync(path, bytes);
      return [];
    } catch {
      return [path];
    }
  });
}
function checkArchiveFeature(input) {
  const pre = collectArchivePreconditions(input);
  return {
    ok: pre.blockers.length === 0,
    from: pre.from,
    to: pre.to,
    archived_from: pre.archivedFrom,
    references: pre.references,
    blockers: pre.blockers,
    ...pre.warnings.length > 0 ? { warnings: pre.warnings } : {}
  };
}
function archiveFeature(input, move = renameSync2) {
  const { featureId, repoRoot } = input;
  const pre = collectArchivePreconditions(input);
  const { facts, references } = pre;
  if (!facts) {
    const [only] = pre.blockers;
    const error = pre.blockers.length === 1 && only ? only : `${pre.blockers.length} blockers:
- ${pre.blockers.join(`
- `)}`;
    return { ok: false, error, references };
  }
  for (const warning of pre.warnings)
    process.stderr.write(`[tdk-archive] WARNING: ${warning}
`);
  const { featureDir, target, planPath, specPath, planBytes, specBytes, derived } = facts;
  const [planMd, specMd] = [planBytes.toString("utf-8"), specBytes.toString("utf-8")];
  if (references.plans.length + references.children.length > 0) {
    process.stderr.write(`[tdk-archive] WARNING: ${references.plans.length} plan ref(s), ${references.children.length} child spec(s) point to '${featureId}'
`);
  }
  const rendered = [
    { path: planPath, text: renderArchivedFrontmatter(planMd, derived) },
    { path: specPath, text: renderArchivedFrontmatter(specMd, derived) }
  ];
  const unrendered = rendered.find(({ text }) => readFrontmatterStatus(text) !== "archived");
  if (unrendered) {
    return { ok: false, error: `cannot rewrite the status: line of ${unrendered.path} (expected a single-token value)`, references };
  }
  let createdParent;
  try {
    for (const file of rendered)
      durableAtomicWriteFileSync(file.path, file.text);
    createdParent = mkdirSync(dirname(target), { recursive: true });
    move(featureDir, target);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const unrestored = restoreSnapshots([{ path: planPath, bytes: planBytes }, { path: specPath, bytes: specBytes }]);
    removeCreatedDirs(target, createdParent);
    if (unrestored.length > 0) {
      return {
        ok: false,
        references,
        error: `archive failed (${message}) and restore failed for ${unrestored.join(", ")}; ` + "restore their original status: line by hand (e.g. from git) before retrying"
      };
    }
    return { ok: false, error: `archive failed, files restored: ${message}`, references };
  }
  return {
    ok: true,
    from: toPosix2(relative2(repoRoot, featureDir)),
    to: toPosix2(relative2(repoRoot, target)),
    archived_from: derived,
    references
  };
}
if (__require.main == __require.module) {
  new Command().name("feature-archive").description("Archive a done/cancelled feature: mark plan + spec archived and move the dir under archive/.").argument("<feature-id>", "Feature ID (e.g., aa-001, hotfix/aa-123)").option("--check", "Report blockers only; write nothing, exit 1 when any blocker exists", false).action((featureId, opts) => {
    const repoRoot = getRepoRoot();
    const configPath = findConfigFile(repoRoot);
    const env = loadFeatureEnv(configPath);
    const input = {
      featureId,
      repoRoot,
      specsRoot: env.specsRoot,
      defaultFolder: env.defaultFolder,
      workspaceRoot: configPath ? dirname(dirname(configPath)) : repoRoot
    };
    if (opts.check) {
      const check = checkArchiveFeature(input);
      if (check.ok)
        writeAgentJson(check);
      else {
        for (const blocker of check.blockers)
          process.stderr.write(`✗ ${blocker}
`);
        process.stdout.write(formatAgentJson(check));
        process.exit(1);
      }
      return;
    }
    const result = archiveFeature(input);
    if (!result.ok) {
      process.stderr.write(`✗ ${result.error}
`);
      process.exit(1);
    }
    writeAgentJson(result);
  }).parse();
}
export {
  archiveFeature,
  checkArchiveFeature,
  renderArchivedFrontmatter
};
