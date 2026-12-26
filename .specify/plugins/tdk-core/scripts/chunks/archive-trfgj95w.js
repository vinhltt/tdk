import {
  runGit
} from "./archive-9yq52g7m.js";
import {
  $parse
} from "./archive-1tx9m5kt.js";
import {
  isWithin
} from "./archive-7pr27nyj.js";
// .specify/scripts/ts/src/utils/feature.ts
import { readdirSync, statSync } from "node:fs";
import { isAbsolute, join, resolve, relative, win32 } from "node:path";
function parseFeatureId(featureId, repoRoot, specsRoot, defaultFolder) {
  if (!featureId) {
    throw new Error("Feature ID is required");
  }
  let folder;
  let ticket;
  if (featureId.includes("/")) {
    const idx = featureId.indexOf("/");
    folder = featureId.slice(0, idx);
    ticket = featureId.slice(idx + 1);
  } else {
    folder = defaultFolder;
    ticket = featureId;
  }
  for (const component of [folder, ticket]) {
    if (component.includes("..") || component.includes("\x00") || component.includes(":") || component.startsWith("/") || component.startsWith("\\") || win32.isAbsolute(component)) {
      throw new Error(`Invalid feature ID component: '${component}' (path traversal detected)`);
    }
  }
  const featureDir = resolveDirIgnoreCase(resolve(repoRoot, specsRoot), folder, ticket);
  const rel = relative(resolve(repoRoot), featureDir);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error(`Feature dir escapes repo root: '${featureDir}'`);
  }
  return { folder, ticket, featureDir, branchName: `${folder}/${ticket}` };
}
function resolveDirIgnoreCase(base, ...segments) {
  let dir = base;
  for (const segment of segments) {
    dir = resolve(dir, matchDirName(dir, segment));
  }
  return dir;
}
function matchDirName(parent, name) {
  if (name.includes("/") || name.includes("\\"))
    return name;
  const wanted = name.toLowerCase();
  let matches;
  try {
    matches = readdirSync(parent, { withFileTypes: true }).filter((e) => e.name.toLowerCase() === wanted && isDirEntry(parent, e)).map((e) => e.name);
  } catch {
    return name;
  }
  if (matches.includes(name))
    return name;
  if (matches.length > 1) {
    throw new Error(`Ambiguous feature folder '${name}' in ${parent}: ${matches.join(", ")} differ only by case. Rename or merge them.`);
  }
  return matches[0] ?? name;
}
function isDirEntry(parent, entry) {
  if (entry.isDirectory())
    return true;
  if (!entry.isSymbolicLink())
    return false;
  try {
    return statSync(join(parent, entry.name)).isDirectory();
  } catch {
    return false;
  }
}
// .specify/scripts/ts/src/utils/git-map.ts
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join as join2, isAbsolute as isAbsolute2, relative as relative2 } from "node:path";
var FRONTMATTER_RE = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/;
var BRANCH_ALLOWLIST = /^[A-Za-z0-9._/-]+$/;
function isValidBranchRef(value) {
  if (typeof value !== "string" || !BRANCH_ALLOWLIST.test(value))
    return false;
  return !value.split("/").includes("..");
}
function isValidObjectName(value) {
  return typeof value === "string" && (/^[0-9a-f]{40}$/.test(value) || /^[0-9a-f]{64}$/.test(value));
}
function cell(value) {
  const trimmed = (value ?? "").trim();
  if (trimmed === "" || trimmed === "-")
    return null;
  return trimmed;
}
function validBranch(value) {
  return isValidBranchRef(value) ? value : null;
}
function validWorktreePath(value) {
  if (value === null)
    return null;
  if (!value.startsWith("_worktrees/"))
    return null;
  const segments = value.split("/");
  if (segments.length !== 3)
    return null;
  if (segments.some((segment) => segment === "" || segment === ".." || segment === "."))
    return null;
  return value;
}
var HEADERS = {
  current6: ["Sub-workspace", "Repo path", "Milestone", "Branch", "Base ref", "Worktree path"],
  legacy5: ["Sub-workspace", "Repo path", "Branch", "Base ref", "Worktree path"]
};
function splitRow(trimmed) {
  return trimmed.slice(1, trimmed.endsWith("|") ? -1 : undefined).split("|").map((c) => c.trim());
}
function matchHeader(cells) {
  for (const [layout, expected] of Object.entries(HEADERS)) {
    if (cells.length === expected.length && expected.every((name, i) => cells[i] === name)) {
      return layout;
    }
  }
  return null;
}
function stringMap(value) {
  const out = Object.create(null);
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return out;
  for (const [name, raw] of Object.entries(value)) {
    if (typeof raw === "string")
      out[name] = raw;
  }
  return out;
}
function objectMap(value) {
  const out = Object.create(null);
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return out;
  for (const [name, raw] of Object.entries(value))
    out[name] = raw;
  return out;
}
function readBaseCommits(value) {
  const out = Object.create(null);
  for (const [name, raw] of Object.entries(objectMap(value))) {
    out[name] = isValidObjectName(raw) ? raw : { invalid: true, raw, reason: "not a full object name (40 or 64 hex characters)" };
  }
  return out;
}
function readGitMap(featureDir) {
  const file = join2(featureDir, "git-map.md");
  if (!existsSync(file))
    return null;
  let content;
  try {
    content = readFileSync(file, "utf-8");
  } catch {
    return null;
  }
  const match = FRONTMATTER_RE.exec(content);
  if (!match)
    return null;
  let parsed;
  try {
    const value = $parse(match[1] ?? "");
    if (!value || typeof value !== "object")
      return null;
    parsed = value;
  } catch {
    return null;
  }
  const rawMilestone = parsed["milestone_branch"];
  const frontmatter = {
    taskId: typeof parsed["task_id"] === "string" ? parsed["task_id"] : "",
    featureBranch: validBranch(parsed["feature_branch"]),
    milestoneBranch: validBranch(rawMilestone),
    milestoneByRepo: stringMap(rawMilestone),
    baseCommitByRepo: readBaseCommits(parsed["base_commit_by_repo"]),
    cleaningByRepo: objectMap(parsed["cleaning_by_repo"]),
    cleanedByRepo: stringMap(parsed["cleaned_by_repo"]),
    migrationPending: typeof parsed["migration_pending"] === "string" ? parsed["migration_pending"] : null
  };
  const rows = [];
  let layout = null;
  let inFence = false;
  for (const line of content.slice(match[0].length).split(`
`)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !trimmed.startsWith("|"))
      continue;
    const cells = splitRow(trimmed);
    if (/^:?-{3,}:?$/.test(cells[0] ?? ""))
      continue;
    if (layout === null) {
      layout = matchHeader(cells) ?? "malformed";
      if (layout === "malformed")
        break;
      continue;
    }
    const at = (name) => {
      const index = HEADERS[layout].indexOf(name);
      return index === -1 ? null : cell(cells[index]);
    };
    const subWorkspace = at("Sub-workspace");
    const repoPath = at("Repo path");
    if (!subWorkspace || !repoPath)
      continue;
    rows.push({
      subWorkspace,
      repoPath,
      milestone: layout === "current6" ? validBranch(at("Milestone")) : undefined,
      branch: validBranch(at("Branch")),
      baseRef: validBranch(at("Base ref")),
      worktreePath: validWorktreePath(at("Worktree path"))
    });
  }
  return {
    ...frontmatter,
    layout: layout ?? "malformed",
    rows: layout === "malformed" ? [] : rows
  };
}
function baseCommitIssue(map, sub, repositoryRoot) {
  const value = map.baseCommitByRepo[sub];
  if (value === undefined)
    return null;
  if (typeof value !== "string")
    return value;
  if (repositoryRoot === undefined)
    return null;
  try {
    runGit(["-C", repositoryRoot, "cat-file", "-e", `${value}^{commit}`], {
      env: { GIT_NO_LAZY_FETCH: "1" }
    });
    return null;
  } catch {
    return { invalid: true, raw: value, reason: "does not name a commit in this repository" };
  }
}
function rowStateOf(map, sub, repositoryRoot) {
  const base = map.baseCommitByRepo[sub];
  if (baseCommitIssue(map, sub, repositoryRoot) !== null)
    return "invalid-base-commit";
  if (map.featureBranch === null)
    return "seed";
  if (map.cleaningByRepo[sub] !== undefined)
    return "cleaning";
  if (map.cleanedByRepo[sub] !== undefined)
    return "cleaned";
  const row = map.rows.find((r) => r.subWorkspace === sub);
  if (row === undefined || row.branch === null)
    return "pending";
  return base === undefined ? "realized-unverified" : "realized";
}
function classifySubWorkspaceRepo(workspaceRoot, repositoryRoot) {
  try {
    const top = realpathSync.native(runGit(["-C", repositoryRoot, "rev-parse", "--show-toplevel"]));
    if (top === realpathSync.native(repositoryRoot))
      return { kind: "own", top };
    const workspaceReal = realpathSync.native(workspaceRoot);
    if (top !== workspaceReal && isWithin(workspaceReal, top))
      return { kind: "inner", top };
    return { kind: "plain", top };
  } catch {
    return { kind: "none", top: null };
  }
}
function probeBranch(workspaceRoot, subWorkspaces, repositoryRoot, workingRoot = repositoryRoot) {
  const repo = classifySubWorkspaceRepo(workspaceRoot, repositoryRoot);
  if (repo.kind === "none")
    return { branch: null, note: "not a git working tree" };
  if (repo.kind === "plain")
    return { branch: null, note: "not a separate git repository" };
  if (repo.kind === "inner") {
    if (workingRoot !== repositoryRoot) {
      const group = innerWorktreeRoot(workspaceRoot, subWorkspaces, repo.top, repositoryRoot, workingRoot);
      if (!group.ok)
        return { branch: null, note: INNER_WORKTREE_NOTES[group.reason] };
    }
  } else {
    let repoCommonDir;
    try {
      repoCommonDir = commonDirOf(repositoryRoot);
    } catch {
      return { branch: null, note: "not a git working tree" };
    }
    if (workingRoot !== repositoryRoot) {
      if (!isRegisteredWorktree(repositoryRoot, workingRoot, repoCommonDir)) {
        return { branch: null, note: "worktree path is not a worktree of this repository" };
      }
    }
  }
  let branch;
  try {
    branch = runGit(["-C", workingRoot, "branch", "--show-current"]);
  } catch {
    return { branch: null, note: "not a git working tree" };
  }
  return branch.length > 0 ? { branch } : { branch: null, note: "detached HEAD" };
}
function isRegisteredWorktree(repositoryRoot, workingRoot, repoCommonDir) {
  let workingCommonDir;
  try {
    workingCommonDir = commonDirOf(workingRoot);
  } catch {
    return false;
  }
  if (workingCommonDir !== repoCommonDir)
    return false;
  let listed;
  try {
    listed = runGit(["-C", repositoryRoot, "worktree", "list", "--porcelain"]);
  } catch {
    return false;
  }
  const target = realpathSync.native(workingRoot);
  return listed.split(`
`).filter((line) => line.startsWith("worktree ")).some((line) => {
    try {
      return realpathSync.native(line.slice("worktree ".length)) === target;
    } catch {
      return false;
    }
  });
}
var INNER_WORKTREE_NOTES = {
  "no-own-sub": "nested worktree without a repo-level sub-workspace",
  "not-registered": "worktree path is not a worktree of this repository"
};
function innerWorktreeRoot(workspaceRoot, subWorkspaces, top, subRoot, worktreeRoot) {
  const realTop = realpathSync.native(top);
  const hasOwnSub = subWorkspaces.some((sub) => {
    try {
      return realpathSync.native(join2(workspaceRoot, sub.path)) === realTop;
    } catch {
      return false;
    }
  });
  if (!hasOwnSub)
    return { ok: false, reason: "no-own-sub" };
  let realWorktree;
  try {
    realWorktree = realpathSync.native(worktreeRoot);
  } catch {
    return { ok: false, reason: "not-registered" };
  }
  if (realWorktree === realTop)
    return { ok: false, reason: "not-registered" };
  let registered = false;
  try {
    registered = isRegisteredWorktree(realTop, worktreeRoot, commonDirOf(realTop));
  } catch {}
  if (!registered)
    return { ok: false, reason: "not-registered" };
  const prefix = relative2(realTop, realpathSync.native(subRoot)).replace(/\\/g, "/");
  return { ok: true, top: realTop, prefix };
}
function commonDirOf(root) {
  const reported = runGit(["-C", root, "rev-parse", "--git-common-dir"]);
  return realpathSync.native(isAbsolute2(reported) ? reported : join2(root, reported));
}
function probeSubWorkspaces(workspaceRoot, subWorkspaces, gitMap, effectiveMilestones = Object.create(null)) {
  if (subWorkspaces.length === 0)
    return [];
  const rowsByName = new Map((gitMap?.rows ?? []).map((row) => [row.subWorkspace, row]));
  const results = [];
  for (const sub of subWorkspaces) {
    const row = rowsByName.get(sub.name);
    const worktreePath = row?.worktreePath ?? null;
    const expectedBranch = row?.branch ?? null;
    const repositoryRoot = join2(workspaceRoot, sub.path);
    const recordedWorktree = worktreePath === null ? null : join2(workspaceRoot, worktreePath);
    const worktreeMissing = recordedWorktree !== null && !existsSync(recordedWorktree);
    const workingRoot = worktreeMissing || recordedWorktree === null ? repositoryRoot : recordedWorktree;
    const probe = probeBranch(workspaceRoot, subWorkspaces, repositoryRoot, workingRoot);
    let state;
    if (probe.branch === null)
      state = "unknown";
    else if (expectedBranch === null)
      state = "not-created";
    else
      state = probe.branch === expectedBranch ? "matched" : "drifted";
    const milestone = effectiveMilestones[sub.name] ?? row?.milestone ?? null;
    const note = worktreeMissing ? "recorded worktree is missing" : probe.note;
    results.push({
      name: sub.name,
      path: sub.path,
      expectedBranch,
      actualBranch: probe.branch,
      worktreePath,
      state,
      baseRef: row?.baseRef ?? null,
      milestone,
      milestoneState: milestoneStateOf(gitMap, sub.name, milestone, repositoryRoot),
      ...note ? { note } : {}
    });
  }
  const configured = new Set(subWorkspaces.map((sub) => sub.name));
  for (const row of gitMap?.rows ?? []) {
    if (configured.has(row.subWorkspace))
      continue;
    results.push({
      name: row.subWorkspace,
      path: row.repoPath,
      expectedBranch: row.branch,
      actualBranch: null,
      worktreePath: row.worktreePath,
      state: "unknown",
      baseRef: row.baseRef,
      milestone: row.milestone ?? null,
      milestoneState: "unknown",
      note: "not in config"
    });
  }
  return results;
}
function milestoneStateOf(gitMap, sub, effectiveMilestone, repositoryRoot) {
  if (gitMap === null)
    return "unknown";
  const state = rowStateOf(gitMap, sub, repositoryRoot);
  if (state === "invalid-base-commit")
    return "invalid";
  if (state === "seed" || state === "pending" || state === "cleaning" || state === "cleaned")
    return "unknown";
  const row = gitMap.rows.find((r) => r.subWorkspace === sub);
  const recorded = row?.milestone ?? null;
  if (effectiveMilestone !== null && recorded !== null && effectiveMilestone !== recorded)
    return "drifted";
  if (state === "realized-unverified")
    return "unverified";
  const baseCommit = gitMap.baseCommitByRepo[sub];
  const branch = row?.branch;
  if (typeof baseCommit !== "string" || branch === null || branch === undefined)
    return "unknown";
  return isAncestor(repositoryRoot, baseCommit, branch) ? "matched" : "drifted";
}
function isAncestor(repositoryRoot, commit, branch) {
  try {
    runGit(["-C", repositoryRoot, "merge-base", "--is-ancestor", commit, branch]);
    return true;
  } catch {
    return false;
  }
}
// .specify/scripts/ts/src/utils/agent-output.ts
function formatAgentJson(value) {
  return `${JSON.stringify(value)}
`;
}
function writeAgentJson(value) {
  process.stdout.write(formatAgentJson(value));
}
function writeStderrLine(message) {
  process.stderr.write(`${message}
`);
}
export { parseFeatureId, resolveDirIgnoreCase, isValidBranchRef, readGitMap, rowStateOf, probeSubWorkspaces, formatAgentJson, writeAgentJson, writeStderrLine };
