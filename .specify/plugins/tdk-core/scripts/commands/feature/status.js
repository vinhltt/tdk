import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import {
  findConfigFile,
  detectConfig,
  runGit
} from "../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  parsePhasesTable
} from "../../chunks/archive-qz17esa4.js";
import"../../chunks/archive-vqy6sb2v.js";
import {
  readOptionalFile,
  readStoredStatuses,
  deriveFeatureLifecycleStatus,
  statusMismatchWarnings
} from "../../chunks/archive-0a99nvzv.js";
import"../../chunks/archive-n9neeh70.js";
import {
  ARCHIVE_DIR
} from "../../chunks/archive-q2gc8kqf.js";
import {
  extractFrontmatter
} from "../../chunks/archive-f7h76mtf.js";
import {
  resolveDirIgnoreCase,
  isValidBranchRef,
  readGitMap,
  probeSubWorkspaces
} from "../../chunks/archive-xgrrnbgp.js";
import {
  formatAgentJson,
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import {
  repoRelativePath,
  loadFeatureEnv,
  getRepoRoot
} from "../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/feature/status.ts
import { existsSync as existsSync3, readdirSync as readdirSync2, readFileSync as readFileSync2, statSync as statSync2 } from "node:fs";
import { join as join3 } from "node:path";

// .specify/scripts/ts/src/commands/feature/feature-retro-status.ts
import { existsSync } from "node:fs";
import { join } from "node:path";
var TERMINAL_ENTRY_STATUSES = new Set(["applied", "rejected", "blocked"]);
var ENTRY_HEADING = /^### Entry\b.*$/m;
var ENTRY_STATUS_LINE = /^- status:[ \t]*(\S+)[ \t]*$/m;
function readEntryStatuses(deltaMd) {
  return deltaMd.split(ENTRY_HEADING).slice(1).map((section) => section.match(ENTRY_STATUS_LINE)?.[1]?.toLowerCase() ?? "");
}
function deriveRetroStatus(featureDir) {
  if (!existsSync(join(featureDir, "retro-feedback.md")))
    return { retro_status: "none", blocked: 0 };
  const deltaPath = join(featureDir, "learning-delta.md");
  if (!existsSync(deltaPath))
    return { retro_status: "collected", blocked: 0 };
  const deltaMd = readOptionalFile(deltaPath);
  if (deltaMd === null)
    return { retro_status: "proposed", blocked: 0 };
  const statuses = readEntryStatuses(deltaMd);
  const blocked = statuses.filter((status) => status === "blocked").length;
  const allTerminal = statuses.length > 0 && statuses.every((status) => TERMINAL_ENTRY_STATUSES.has(status));
  return { retro_status: allTerminal ? "done" : "proposed", blocked };
}

// .specify/scripts/ts/src/commands/feature/next-action-evidence.ts
import { existsSync as existsSync2, readdirSync, readFileSync, statSync } from "node:fs";
import { join as join2 } from "node:path";
var TEST_SHAPED_HEADINGS = ["## Test Matrix", "## Tests Before", "## Tests After", "## Regression Gate"];
var UT_ARTIFACTS = ["ut-spec.md", "ut/plan.md", "coverage-analysis.md", "ut-plan.md", "coverage-report.json"];
var TEST_PATH_REF = /\.(?:test|spec)\.\w+|_test\.\w+|(?:^|[\s`'"(/])tests\/\S/m;
var VERDICTS = new Set(["pass", "pass_with_concerns", "changes_requested", "blocked"]);
var MEMORY_STATUSES = new Set(["pending", "partial", "ingested", "skipped"]);
var REVIEW_NAME_STAMP = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-/;
var SEEDS_HEADING = /^#{2,}[ \t]+(?:\d+[.)][ \t]+)?Proposed Fix Phases\b[^\n]*$/m;
function readText(path) {
  try {
    return readFileSync(path, "utf-8");
  } catch {
    return null;
  }
}
function hasTestShapedHeading(body) {
  return body.split(`
`).some((line) => TEST_SHAPED_HEADINGS.some((heading) => line.startsWith(heading)));
}
function collectTestEvidence(featureDir, testMode, rows) {
  const sources = [];
  const testPhases = [];
  let skippedTestPhases = 0;
  let weakRef = false;
  if (testMode !== "none")
    sources.push("plan_test_mode");
  let hasTestPhase = false;
  for (const row of rows) {
    const body = readText(join2(featureDir, row.file));
    if (body === null)
      continue;
    if (hasTestShapedHeading(body)) {
      testPhases.push({ file: row.file, phase_status: row.phase_status });
      if (row.phase_status === "done")
        hasTestPhase = true;
      if (row.phase_status === "skipped")
        skippedTestPhases++;
    } else if (row.phase_status === "done" && TEST_PATH_REF.test(body)) {
      weakRef = true;
    }
  }
  if (hasTestPhase)
    sources.push("test_phase");
  if (UT_ARTIFACTS.some((artifact) => existsSync2(join2(featureDir, artifact))))
    sources.push("ut_artifact");
  if (sources.length > 0)
    return { strength: "strong", sources, testPhases, skippedTestPhases };
  if (weakRef)
    return { strength: "weak", sources: ["phase_test_file_ref"], testPhases, skippedTestPhases };
  return { strength: "none", sources, testPhases, skippedTestPhases };
}
function newestPlanInputMtime(featureDir, rows) {
  let newest = 0;
  for (const file of ["plan.md", ...rows.map((row) => row.file)]) {
    try {
      newest = Math.max(newest, statSync(join2(featureDir, file)).mtimeMs);
    } catch {}
  }
  return newest;
}
function stampEpoch(name) {
  const m = REVIEW_NAME_STAMP.exec(name);
  if (!m)
    return Number.NaN;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  return new Date(y, mo - 1, d, h, mi, s).getTime();
}
function reviewEpochs(generatedAt, name) {
  const stamp = stampEpoch(name);
  const written = Date.parse(generatedAt);
  return {
    sortEpoch: Number.isNaN(written) ? stamp : written,
    staleEpoch: Number.isNaN(stamp) ? written : stamp
  };
}
function parseSeeds(content, taskId) {
  const heading = [...content.matchAll(new RegExp(SEEDS_HEADING.source, "gm"))].pop();
  if (!heading)
    return [];
  const afterHeading = content.slice(heading.index + heading[0].length);
  const next = afterHeading.search(/^## /m);
  const section = next === -1 ? afterHeading : afterHeading.slice(0, next);
  const prefix = `/tdk-plan ${taskId} "`;
  return section.split(`
`).map((text) => text.indexOf(prefix) === -1 ? "" : text.slice(text.indexOf(prefix)).trim().replace(/`+$/, "").trim()).filter((command) => command.endsWith('"'));
}
function asText(value) {
  if (value instanceof Date)
    return value.toISOString();
  return typeof value === "string" ? value : "";
}
function collectReviewSummary(featureDir, taskId, rows) {
  const reviewsDir = join2(featureDir, "reviews");
  let names = [];
  try {
    names = readdirSync(reviewsDir).filter((name) => name.endsWith(".md"));
  } catch {}
  const planMtime = newestPlanInputMtime(featureDir, rows);
  const refs = [];
  const ignored = [];
  for (const name of names) {
    const path = join2(reviewsDir, name);
    const file = `reviews/${name}`;
    const frontmatter = extractFrontmatter(path, taskId)?.parsed;
    const verdictText = asText(frontmatter?.["verdict"]);
    if (frontmatter === undefined || verdictText === "") {
      ignored.push(file);
      continue;
    }
    const verdict = VERDICTS.has(verdictText) ? verdictText : "unknown";
    const generatedAt = asText(frontmatter["generated_at"]);
    const { sortEpoch, staleEpoch } = reviewEpochs(generatedAt, name);
    const seeds = parseSeeds(readText(path) ?? "", asText(frontmatter["task_id"]) || taskId);
    refs.push({
      epoch: sortEpoch,
      ref: {
        file,
        verdict,
        scope: asText(frontmatter["scope"]),
        generatedAt,
        blockedReason: verdict === "blocked" ? asText(frontmatter["blocked_reason"]) : "",
        seedCount: seeds.length,
        seedReady: seeds.length === 1 ? seeds[0] ?? null : null,
        stale: Number.isNaN(staleEpoch) || planMtime > staleEpoch
      }
    });
  }
  refs.sort((a, b) => (Number.isNaN(a.epoch) ? 0 : a.epoch) - (Number.isNaN(b.epoch) ? 0 : b.epoch) || a.ref.file.localeCompare(b.ref.file));
  const ordered = refs.map((entry) => entry.ref);
  const full = ordered.filter((ref) => ref.scope === "full");
  return {
    count: ordered.length,
    fullCount: full.length,
    latestFull: full.at(-1) ?? null,
    latestAny: ordered.at(-1) ?? null,
    ignored: ignored.sort()
  };
}
function readMemoryStatus(featureDir) {
  const value = asText(extractFrontmatter(join2(featureDir, "close-out.md"), "")?.parsed["memory_status"]);
  return MEMORY_STATUSES.has(value) ? value : null;
}

// .specify/scripts/ts/src/commands/feature/next-action-recommendation.ts
function archivedRecommendation(taskId, retroStatus) {
  switch (retroStatus) {
    case "none":
      return { command: `/tdk-retro-collect ${taskId}`, reason: "Feature archived, no retro feedback collected yet" };
    case "collected":
      return { command: `/tdk-retro-propose ${taskId}`, reason: "Feature archived, retro feedback collected, propose learning changes" };
    case "proposed":
      return { command: `/tdk-retro-apply ${taskId}`, reason: "Feature archived, learning changes awaiting review" };
    case "done":
      return { command: "", reason: "Feature archived, retro and memory complete" };
  }
}
var nn = (row) => String(row.number).padStart(2, "0");
var reviewDate = (ref) => ref.generatedAt.slice(0, 10) || "unknown date";
var line = (command, reason) => ({ command, reason });
var rec = (rule, primary, alternative) => ({ rule, primary, ...alternative && { alternative } });
function archivedRule({ taskId, retro_status, memoryStatus }) {
  const memoryWaiting = memoryStatus === "pending" || memoryStatus === "partial";
  const ingest = `/tdk-archive --ingest ${taskId}`;
  if (retro_status !== "done") {
    const waiting = line(ingest, "memory rows waiting; ingest after retro, or now if retro is deferred");
    return rec("archived-retro", archivedRecommendation(taskId, retro_status), memoryWaiting ? waiting : undefined);
  }
  if (memoryWaiting) {
    return rec("archived-memory", line(ingest, `retro complete, memory rows not ingested (memory_status: ${memoryStatus})`));
  }
  return rec("archived-complete", archivedRecommendation(taskId, "done"));
}
function prePlanRule({ taskId, feature_status }) {
  if (feature_status === "empty")
    return rec("pre-plan", line(`/tdk-specify ${taskId}`, "No artifacts yet, start with specification"));
  if (feature_status === "draft")
    return rec("pre-plan", line(`/tdk-clarify ${taskId}`, "Spec not ready, resolve quality gate issues"));
  return rec("pre-plan", line(`/tdk-plan ${taskId}`, "Spec ready, create implementation plan"), line(`/tdk-plan ${taskId} --tdd`, "TDD: write tests first"));
}
function implementRule({ taskId, feature_status, phases }) {
  const runnable = phases.rows.filter((row) => row.phase_status === "todo" || row.phase_status === "in_progress");
  const replan = (reason) => rec("impl-none", line(`/tdk-plan ${taskId}`, reason));
  if (feature_status === "blocked")
    return replan("Phases blocked — re-evaluate dependencies in plan");
  if (runnable.length === 0) {
    return replan(feature_status === "in_progress" ? `${phases.percent}% done, remaining phases blocked — re-evaluate dependencies in plan` : "Plan has no runnable phase — re-evaluate dependencies in plan");
  }
  if (runnable.length === 1) {
    const only = runnable[0];
    const reason = only.phase_status === "in_progress" ? `resume phase ${nn(only)} (in_progress)` : `${phases.percent}% done, next phase: ${only.file}`;
    return rec("impl-next", line(`/tdk-implement ${taskId} --phase ${nn(only)}`, reason));
  }
  const current = phases.rows.find((row) => row.file === phases.currentPhase);
  const remaining = `${runnable.length} phases remaining`;
  const reason = current ? `resume phase ${nn(current)} (in_progress), ${remaining}` : `${phases.percent}% done, ${remaining}`;
  const target = phases.rows.find((row) => row.file === (phases.nextPhase || phases.currentPhase));
  const phaseOnly = target && line(`/tdk-implement ${taskId} --phase ${nn(target)}`, `Run only phase ${nn(target)}`);
  return rec("impl-all", line(`/tdk-implement ${taskId}`, reason), phaseOnly);
}
function seedLine(ref, taskId) {
  if (ref.seedCount >= 1) {
    return line(`/tdk-plan ${taskId} "${ref.file}"`, `Review requested changes; append its fix phases from ${ref.file} in one run`);
  }
  return line(`/tdk-plan ${taskId}`, `Review requested changes but no fix seeds parsed, see ${ref.file}`);
}
var BLOCKED_HINTS = {
  working_tree_changed: "working tree changed, commit or stash then re-review",
  all_reviewers_failed: "all reviewers failed, re-review",
  empty_scope: "empty scope, check the base commit then re-review",
  scope_incomplete: "scope incomplete, fix the sub-workspace listed under Scope then re-review"
};
var blockedReason = (ref) => `Last full review blocked: ${BLOCKED_HINTS[ref.blockedReason] ?? `${ref.blockedReason || "no reason recorded"}, re-review`}`;
function doneRule({ taskId, testEvidence, reviews, gitUncommitted }) {
  const review = (rule, reason, alternative) => rec(rule, line(`/tdk-review ${taskId}`, reason), alternative);
  const backfill = `/tdk-plan ${taskId} --ut-backfill`;
  if (testEvidence.strength === "none") {
    const skipped = testEvidence.skippedTestPhases;
    const reason = skipped > 0 ? `Implementation done, add tests (${skipped} test phase(s) skipped)` : "Implementation done, add tests";
    return rec("ut-missing", line(backfill, reason), line(`/tdk-review ${taskId}`, "Review without adding tests"));
  }
  const latest = reviews.latestFull;
  if (latest === null) {
    const weak = testEvidence.strength === "weak";
    const reason = [
      reviews.count > 0 ? `only phase-scoped reviews (${reviews.count})` : "All phases done, no review yet",
      ...weak ? ["tests referenced but no test matrix"] : []
    ].join("; ");
    return review("review-missing", reason, weak ? line(backfill, "Add a test matrix") : undefined);
  }
  if (latest.verdict === "blocked")
    return review("review-blocked", blockedReason(latest));
  if (latest.verdict === "unknown")
    return review("review-unknown", `Latest full review verdict is not recognised (${latest.file}), re-review`);
  if (latest.stale)
    return review("review-stale", `plan changed after review ${reviewDate(latest)}`);
  if (latest.verdict === "changes_requested") {
    return rec("review-changes", seedLine(latest, taskId), line(`/tdk-review ${taskId}`, "Re-review after applying fixes"));
  }
  const hint = gitUncommitted > 0 ? `; ${gitUncommitted} uncommitted file(s) under feature dir — commit them first, /tdk-archive blocks on uncommitted changes` : "";
  const unapplied = latest.verdict === "pass_with_concerns" && latest.seedCount >= 1 ? line(seedLine(latest, taskId).command, `fix phases proposed in ${latest.file}`) : undefined;
  const reason = `Reviewed ${reviews.fullCount}× (latest: ${latest.verdict}, ${reviewDate(latest)})${hint}`;
  return rec("archive-ready", line(`/tdk-archive ${taskId}`, reason), unapplied);
}
function recommendNextAction(input) {
  if (input.archived || input.feature_status === "archived")
    return archivedRule(input);
  switch (input.feature_status) {
    case "empty":
    case "draft":
    case "ready":
      return prePlanRule(input);
    case "planned":
    case "in_progress":
    case "blocked":
      return implementRule(input);
    case "cancelled":
      return rec("cancelled", line(`/tdk-archive ${input.taskId}`, "All phases cancelled, archive the feature"));
    case "done":
      return doneRule(input);
  }
}

// .specify/scripts/ts/src/commands/feature/status.ts
function getEpoch(file) {
  try {
    return existsSync3(file) ? Math.floor(statSync2(file).mtimeMs / 1000) : 0;
  } catch {
    return 0;
  }
}
function getModDate(file) {
  const ep = getEpoch(file);
  if (ep <= 0)
    return "none";
  try {
    return new Date(ep * 1000).toISOString().slice(0, 10);
  } catch {
    return "unknown";
  }
}
function getDaysAgo(file) {
  const ep = getEpoch(file);
  if (ep <= 0)
    return -1;
  return Math.floor((Date.now() / 1000 - ep) / 86400);
}
function artifactJson(file) {
  if (!existsSync3(file))
    return { exists: false, modified: "none", daysAgo: -1 };
  return { exists: true, modified: getModDate(file), daysAgo: getDaysAgo(file) };
}
function readPlanTestMode(planFile, fallbackTaskId) {
  const frontmatter = extractFrontmatter(planFile, fallbackTaskId);
  const value = frontmatter?.parsed["test_mode"];
  return value === "tdd" || value === "ut_backfill" ? value : "none";
}
function parsePhasesStatus(planFile) {
  if (!existsSync3(planFile)) {
    throw new Error(`plan.md not found: ${planFile}`);
  }
  const md = readFileSync2(planFile, "utf-8");
  const { phases, errors } = parsePhasesTable(md);
  const fatal = errors.filter((e) => e.message.includes("## Phases section not found") || e.message.includes("ambiguous: multiple ## Phases"));
  if (fatal.length > 0) {
    throw new Error(`## Phases parse error: ${fatal.map((e) => e.message).join("; ")}`);
  }
  const total = phases.length;
  const done = phases.filter((p) => p.status === "done").length;
  const skipped = phases.filter((p) => p.status === "skipped").length;
  const inProgress = phases.filter((p) => p.status === "in_progress").length;
  const todo = phases.filter((p) => p.status === "todo").length;
  const blocked = phases.filter((p) => p.status === "blocked").length;
  const denominator = total - skipped;
  const percent = denominator > 0 ? Math.floor(done * 100 / denominator) : 0;
  const currentPhaseRow = phases.find((p) => p.status === "in_progress");
  const nextPhaseRow = phases.find((p) => p.status === "todo");
  const rows = phases.map((row) => ({
    number: row.number,
    file: row.file,
    fileLabel: row.fileLabel,
    phase_status: row.status
  }));
  return {
    total,
    done,
    skipped,
    inProgress,
    todo,
    blocked,
    percent,
    feature_status: "empty",
    currentPhase: currentPhaseRow?.file ?? "",
    nextPhase: nextPhaseRow?.file ?? "",
    rows
  };
}
function listFeatures(activeDir, archivedDir) {
  const features = [];
  for (const [featuresDir, archived] of [[activeDir, false], [archivedDir, true]]) {
    if (!existsSync3(featuresDir))
      continue;
    for (const entry of readdirSync2(featuresDir, { withFileTypes: true })) {
      if (!entry.isDirectory())
        continue;
      const id = entry.name;
      const dir = join3(featuresDir, id);
      const specMd = readOptionalFile(join3(dir, "spec.md"));
      const planMd = readOptionalFile(join3(dir, "plan.md"));
      let phases = [];
      let phasesParseOk = false;
      if (planMd !== null) {
        const { phases: parsedPhases, errors } = parsePhasesTable(planMd);
        const fatal = errors.filter((e) => e.message.includes("## Phases section not found") || e.message.includes("ambiguous: multiple ## Phases"));
        if (fatal.length === 0) {
          phases = parsedPhases;
          phasesParseOk = true;
        }
      }
      const { status: feature_status } = deriveFeatureLifecycleStatus({
        featureDir: dir,
        specMd,
        planMd,
        phases,
        phasesParseOk
      });
      const done = phases.filter((p) => p.status === "done").length;
      const skipped = phases.filter((p) => p.status === "skipped").length;
      const total = phases.length;
      const denominator = total - skipped;
      const percent = denominator > 0 ? Math.floor(done * 100 / denominator) : 0;
      const title = specMd?.match(/^# (.+)$/m)?.[1]?.trim() ?? id;
      const retro = deriveRetroStatus(dir);
      features.push({
        id,
        title,
        feature_status,
        total,
        done,
        percent,
        archived,
        retro_status: retro.retro_status,
        retro_blocked: retro.blocked
      });
    }
  }
  writeAgentJson({ features });
}
function getGitInfo(featureDir, ticket, repoRoot, env, isMonolith) {
  const git = (args) => runGit(args, { cwd: repoRoot });
  try {
    runGit(["rev-parse", "--git-dir"], { cwd: repoRoot });
  } catch {
    return { available: false };
  }
  const branch = (() => {
    try {
      return git(["branch", "--show-current"]);
    } catch {
      return "unknown";
    }
  })();
  const spec = extractFrontmatter(join3(featureDir, "spec.md"), ticket);
  const specBranch = (key) => {
    const value = spec?.parsed[key];
    return isValidBranchRef(value) ? value : null;
  };
  const featureBranch = specBranch("feature_branch") ?? specBranch("branch") ?? `${env.defaultFolder}/${ticket}`;
  const branchExists = (() => {
    try {
      return git(["branch", "--list", featureBranch]).length > 0;
    } catch {
      return false;
    }
  })();
  const uncommitted = (() => {
    try {
      return git(["status", "--porcelain", featureDir]).split(`
`).filter(Boolean).length;
    } catch {
      return 0;
    }
  })();
  return {
    available: true,
    branch,
    rootBranch: branch,
    featureBranch,
    featureBranchExists: branchExists,
    uncommitted,
    ...isMonolith ? {
      milestone: specBranch("milestone_branch"),
      milestoneState: monolithMilestoneState(repoRoot, specBranch("milestone_branch"), featureBranch, branchExists)
    } : {}
  };
}
function monolithMilestoneState(repoRoot, milestone, featureBranch, featureBranchExists) {
  if (milestone === null || !featureBranchExists)
    return "unknown";
  try {
    runGit(["merge-base", "--is-ancestor", milestone, featureBranch], { cwd: repoRoot });
    return "matched";
  } catch {
    return "drifted";
  }
}
function resolveEffectiveMilestones(specMilestone, subWorkspaces, gitMap) {
  const fromSpec = specMilestone !== null && typeof specMilestone === "object" && !Array.isArray(specMilestone) ? specMilestone : {};
  const resolved = Object.create(null);
  for (const sub of subWorkspaces) {
    const specValue = Object.hasOwn(fromSpec, sub.name) ? fromSpec[sub.name] : undefined;
    if (isValidBranchRef(specValue)) {
      resolved[sub.name] = specValue;
      continue;
    }
    const recorded = gitMap?.rows.find((r) => r.subWorkspace === sub.name)?.milestone;
    if (recorded !== null && recorded !== undefined)
      resolved[sub.name] = recorded;
  }
  return resolved;
}
function resolveFeatureLocation(id, repoRoot, env) {
  let folder = env.defaultFolder;
  let ticket = id;
  if (id.includes("/")) {
    folder = id.slice(0, id.indexOf("/"));
    ticket = id.slice(id.indexOf("/") + 1);
  }
  const archiveRoot = join3(repoRoot, env.specsRoot, ARCHIVE_DIR);
  if (folder === ARCHIVE_DIR && ticket.includes("/")) {
    const inner = ticket.slice(0, ticket.indexOf("/"));
    const innerTicket = ticket.slice(ticket.indexOf("/") + 1);
    return { folder: inner, ticket: innerTicket, featureDir: resolveDirIgnoreCase(archiveRoot, inner, innerTicket), archived: true };
  }
  const featureDir = resolveDirIgnoreCase(join3(repoRoot, env.specsRoot), folder, ticket);
  if (!id.includes("/") && !existsSync3(featureDir)) {
    const archivedDir = resolveDirIgnoreCase(archiveRoot, env.defaultFolder, ticket);
    if (existsSync3(archivedDir))
      return { folder, ticket, featureDir: archivedDir, archived: true };
  }
  return { folder, ticket, featureDir, archived: false };
}
function detailFeature(featureId, repoRoot, env) {
  const id = featureId.toLowerCase();
  let location;
  try {
    location = resolveFeatureLocation(id, repoRoot, env);
  } catch (err) {
    process.stdout.write(formatAgentJson({ error: err instanceof Error ? err.message : String(err), featureId: id }));
    process.exit(1);
  }
  const { folder, ticket, featureDir, archived } = location;
  const taskId = archived ? `${folder}/${ticket}` : id;
  const featuresDir = join3(repoRoot, env.specsRoot, env.defaultFolder);
  if (!existsSync3(featureDir)) {
    const available = [];
    try {
      readdirSync2(featuresDir, { withFileTypes: true }).filter((e) => e.isDirectory()).forEach((e) => available.push(e.name));
    } catch {}
    process.stdout.write(formatAgentJson({ error: "Feature not found", featureId: id, available }));
    process.exit(1);
  }
  const config = detectConfig({ configAnchor: repoRoot, cwd: process.cwd() });
  if (config.error) {
    writeAgentJson({
      featureId: id,
      error: config.error,
      ...config.duplicateSubWorkspaceNames === undefined ? {} : { duplicateSubWorkspaceNames: config.duplicateSubWorkspaceNames }
    });
    return;
  }
  const hasSpec = existsSync3(join3(featureDir, "spec.md"));
  const planFile = join3(featureDir, "plan.md");
  const hasPlan = existsSync3(planFile);
  const testMode = hasPlan ? readPlanTestMode(planFile, ticket) : "none";
  const artifacts = {
    spec: artifactJson(join3(featureDir, "spec.md")),
    plan: artifactJson(planFile),
    utSpec: artifactJson(join3(featureDir, "ut-spec.md")),
    coverage: artifactJson(join3(featureDir, "coverage-report.json")),
    utPlan: artifactJson(join3(featureDir, "ut-plan.md")),
    review: artifactJson(join3(featureDir, "review-report.md")),
    testResults: artifactJson(join3(featureDir, "test-results.md"))
  };
  const hasErcspec = hasSpec || hasPlan;
  let phasesData = {
    total: 0,
    done: 0,
    skipped: 0,
    inProgress: 0,
    todo: 0,
    blocked: 0,
    percent: 0,
    feature_status: "empty",
    currentPhase: "",
    nextPhase: "",
    rows: []
  };
  let phasesParseError = null;
  let phases = [];
  if (hasPlan) {
    try {
      phasesData = parsePhasesStatus(planFile);
      phases = (() => {
        const md = readFileSync2(planFile, "utf-8");
        return parsePhasesTable(md).phases;
      })();
    } catch (err) {
      phasesParseError = err instanceof Error ? err.message : String(err);
    }
  }
  const specMd = hasSpec ? readOptionalFile(join3(featureDir, "spec.md")) : null;
  const planMd = hasPlan ? readOptionalFile(planFile) : null;
  const phasesParseOk = hasPlan && phasesParseError === null;
  const derived = deriveFeatureLifecycleStatus({ featureDir, specMd, planMd, phases, phasesParseOk });
  const feature_status = derived.status;
  phasesData.feature_status = feature_status;
  const stored_status = readStoredStatuses(specMd, planMd);
  const retro = deriveRetroStatus(featureDir);
  const testEvidence = collectTestEvidence(featureDir, testMode, phasesData.rows);
  const reviews = collectReviewSummary(featureDir, taskId, phasesData.rows);
  const memory_status = readMemoryStatus(featureDir);
  const hasTestEvidence = testEvidence.strength !== "none";
  let utState = "none";
  if (hasTestEvidence) {
    utState = "planned";
    if (existsSync3(join3(featureDir, "ut-spec.md")))
      utState = "specified";
    if (existsSync3(join3(featureDir, "coverage-report.json")))
      utState = "analyzed";
    if (existsSync3(join3(featureDir, "ut-plan.md")))
      utState = "planned";
    if (existsSync3(join3(featureDir, "review-report.md")))
      utState = "reviewed";
    if (existsSync3(join3(featureDir, "test-results.md")))
      utState = "executed";
  }
  const git = getGitInfo(featureDir, ticket, repoRoot, env, config.subWorkspaces.length === 0);
  const rec = recommendNextAction({
    taskId,
    feature_status,
    archived,
    phases: {
      rows: phasesData.rows,
      currentPhase: phasesData.currentPhase,
      nextPhase: phasesData.nextPhase,
      percent: phasesData.percent
    },
    testEvidence,
    reviews,
    retro_status: retro.retro_status,
    memoryStatus: memory_status,
    gitUncommitted: typeof git["uncommitted"] === "number" ? git["uncommitted"] : 0
  });
  const warnings = derived.warnings.map((message) => ({ level: "status_fallback", message }));
  if (!archived) {
    warnings.push(...statusMismatchWarnings({
      featureId: id,
      planPath: planFile,
      stored: stored_status,
      derived: feature_status,
      hasPlan,
      phasesParseOk
    }));
  }
  for (const artifact of ["spec.md", "plan.md", "ut-spec.md", "ut-plan.md"]) {
    const f = join3(featureDir, artifact);
    if (existsSync3(f)) {
      const age = getDaysAgo(f);
      if (age > 7)
        warnings.push({ file: artifact, days: age, level: age > 14 ? "outdated" : "stale" });
    }
  }
  const gitMap = readGitMap(featureDir);
  const specFrontmatter = extractFrontmatter(join3(featureDir, "spec.md"), ticket);
  const effectiveMilestones = resolveEffectiveMilestones(specFrontmatter?.parsed["milestone_branch"], config.subWorkspaces, gitMap);
  const subWorkspaces = probeSubWorkspaces(config.workspaceRoot, config.subWorkspaces, gitMap, effectiveMilestones);
  let title = id;
  try {
    const m = readFileSync2(join3(featureDir, "spec.md"), "utf-8").match(/^# (.+)$/m);
    if (m)
      title = m[1].trim();
  } catch {}
  const output = {
    featureId: id,
    title,
    location: repoRelativePath(repoRoot, featureDir),
    workflows: { ercspec: hasErcspec, ut: hasTestEvidence },
    feature_status,
    archived,
    retro_status: retro.retro_status,
    retro_blocked: retro.blocked,
    memory_status,
    stored_status,
    testMode,
    utState,
    testEvidence,
    reviews,
    artifacts,
    phases: {
      total: phasesData.total,
      done: phasesData.done,
      skipped: phasesData.skipped,
      inProgress: phasesData.inProgress,
      todo: phasesData.todo,
      blocked: phasesData.blocked,
      percent: phasesData.percent,
      currentPhase: phasesData.currentPhase,
      nextPhase: phasesData.nextPhase,
      rows: phasesData.rows
    },
    git,
    ...subWorkspaces.length > 0 ? { subWorkspaces } : {},
    recommendation: rec,
    warnings
  };
  if (phasesParseError) {
    output["phasesParseError"] = phasesParseError;
  }
  writeAgentJson(output);
}
var program = new Command().name("feature-status").description("Collect feature status as JSON. No arg: list all. With arg: detailed status.").argument("[feature-id]", "Feature ID (e.g., aa-001, hotfix/aa-123). Omit to list all.").action((featureId) => {
  const repoRoot = getRepoRoot();
  const env = loadFeatureEnv(findConfigFile(repoRoot));
  if (!featureId) {
    listFeatures(join3(repoRoot, env.specsRoot, env.defaultFolder), join3(repoRoot, env.specsRoot, ARCHIVE_DIR, env.defaultFolder));
  } else {
    detailFeature(featureId, repoRoot, env);
  }
});
program.parse();
export {
  parsePhasesStatus
};
