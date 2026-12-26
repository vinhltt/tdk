import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import"../../chunks/archive-s5btvtqv.js";
import {
  VALID_STATUSES,
  parsePhasesTable
} from "../../chunks/archive-qz17esa4.js";
import {
  normalizeLifecycleStatus,
  readFrontmatterStatus,
  renderPlanStatuses,
  renderSpecLifecycleStatus
} from "../../chunks/archive-vqy6sb2v.js";
import {
  durableAtomicWriteFileSync
} from "../../chunks/archive-k2btn3bf.js";
import {
  renderPhaseFrontmatterStatus,
  readPhaseFrontmatterStatus
} from "../../chunks/archive-n9neeh70.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/util/parallel-phase-status-reconciler.ts
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
function context(projectRoot, planPath, featureDir) {
  const rootRelative = relative(resolve(projectRoot), resolve(featureDir));
  if (rootRelative.startsWith("..") || isAbsolute(rootRelative) || resolve(planPath) !== resolve(featureDir, "plan.md")) {
    throw new Error("status paths are outside the owned project/feature context");
  }
  const plan = readFileSync(planPath, "utf8");
  const parsed = parsePhasesTable(plan);
  if (parsed.errors.length)
    throw new Error(parsed.errors.map((item) => item.message).join("; "));
  const paths = new Map(parsed.phases.map((row) => {
    const path = resolve(featureDir, row.file);
    const pathRelative = relative(resolve(featureDir), path);
    if (!pathRelative || pathRelative.startsWith("..") || isAbsolute(pathRelative)) {
      throw new Error(`phase ${row.number} path escapes the owned feature directory`);
    }
    return [row.number, path];
  }));
  return { plan, rows: parsed.phases, paths };
}
function inspectParallelPhaseStatuses(projectRoot, planPath, featureDir) {
  const data = context(projectRoot, planPath, featureDir);
  const rows = data.rows.map((row) => ({
    phase: row.number,
    planStatus: row.status,
    frontmatterStatus: readPhaseFrontmatterStatus(readFileSync(data.paths.get(row.number), "utf8"), data.paths.get(row.number))
  }));
  return {
    rows,
    mismatches: rows.filter((row) => row.planStatus !== row.frontmatterStatus).map((row) => row.phase),
    stale: rows.filter((row) => row.planStatus === "in_progress").map((row) => row.phase)
  };
}
function requireTransitions(input, data) {
  if (input.waveId) {
    if (input.transitions.length < 1 || input.transitions.length > 4)
      throw new Error("wave transition requires one to four phases");
    if (input.transitions.some(({ from, to }) => from !== "in_progress" || to !== "done")) {
      throw new Error("wave transition requires in_progress to done for every phase");
    }
  } else if (input.transitions.length !== 1)
    throw new Error("single transition requires exactly one phase");
  const numbers = input.transitions.map(({ phase }) => phase);
  if (numbers.some((value, index) => index > 0 && numbers[index - 1] >= value))
    throw new Error("phases must be unique and sorted");
  for (const item of input.transitions) {
    const row = data.rows.find(({ number }) => number === item.phase);
    const path = data.paths.get(item.phase);
    if (!row || !path || row.status !== item.from || readPhaseFrontmatterStatus(readFileSync(path, "utf8"), path) !== item.from)
      throw new Error(`phase ${item.phase} status drift`);
  }
}
function specPayload(featureDir, status, warnings) {
  const path = resolve(featureDir, "spec.md");
  if (!existsSync(path)) {
    warnings.push(`spec.md not found in ${featureDir}; spec status not mirrored`);
    return null;
  }
  const before = readFileSync(path, "utf8");
  const { specMd, hasStatusKey } = renderSpecLifecycleStatus(before, status);
  if (!hasStatusKey) {
    warnings.push(`${path} has no frontmatter status: key; spec status not mirrored`);
    return null;
  }
  return specMd === before ? null : { path, before, after: specMd };
}
function requireNotArchived(plan) {
  const storedRoot = readFrontmatterStatus(plan);
  if (storedRoot !== null && normalizeLifecycleStatus(storedRoot, "plan").status === "archived") {
    throw new Error("plan is archived");
  }
}
function transitionParallelPhaseStatuses(input) {
  const data = context(input.projectRoot, input.planPath, input.featureDir);
  requireNotArchived(data.plan);
  requireTransitions(input, data);
  const updates = new Map(input.transitions.map(({ phase, to }) => [phase, to]));
  const { planMd: planAfter, status, changed } = renderPlanStatuses(data.plan, updates);
  const warnings = [];
  const spec = changed ? specPayload(input.featureDir, status, warnings) : null;
  const payloads = input.transitions.map((item) => {
    const path = data.paths.get(item.phase);
    const before = readFileSync(path, "utf8");
    return { item, path, before, after: renderPhaseFrontmatterStatus(before, item.to, path) };
  });
  if (readFileSync(input.planPath, "utf8") !== data.plan || payloads.some(({ path, before }) => readFileSync(path, "utf8") !== before) || spec && readFileSync(spec.path, "utf8") !== spec.before) {
    throw new Error("status bytes drifted before write");
  }
  durableAtomicWriteFileSync(input.planPath, planAfter);
  for (const payload of payloads)
    durableAtomicWriteFileSync(payload.path, payload.after);
  if (readFileSync(input.planPath, "utf8") !== planAfter || payloads.some(({ path, after }) => readFileSync(path, "utf8") !== after) || inspectParallelPhaseStatuses(input.projectRoot, input.planPath, input.featureDir).mismatches.length) {
    throw new Error("status verification failed");
  }
  if (spec) {
    const fix = `run the update-phase-status script with --reconcile-root "${input.planPath}"`;
    try {
      durableAtomicWriteFileSync(spec.path, spec.after);
    } catch (error) {
      throw new Error(`spec status write failed (${error instanceof Error ? error.message : String(error)}); ${fix}`);
    }
    if (readFileSync(spec.path, "utf8") !== spec.after)
      throw new Error(`spec status verification failed; ${fix}`);
  }
  return { status, changed, warnings };
}

// .specify/scripts/ts/src/commands/util/transition-phase-status.ts
var collect = (value, previous) => [...previous, value];
var run = (action) => {
  try {
    writeAgentJson(action());
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Error: ${message}
`);
    writeAgentJson({ error: message });
    process.exitCode = 1;
  }
};
var program = new Command().name("transition-phase-status").description("Lease-free phase status transitions across plan.md and phase frontmatter").requiredOption("--project-root <path>").requiredOption("--plan <path>").requiredOption("--feature-dir <path>").option("--phase <n>", "phase number (repeatable)", collect, []).option("--to <status>", "target status (repeatable)", collect, []).option("--wave-id <id>", "wave id gating a 1-4 phase in_progress→done batch").action((options) => run(() => {
  if (options.phase.length === 0 || options.phase.length !== options.to.length) {
    throw new Error("--phase and --to must repeat in matching pairs");
  }
  const status = inspectParallelPhaseStatuses(options.projectRoot, options.plan, options.featureDir);
  const transitions = options.phase.map((phaseStr, index) => {
    const phase = Number(phaseStr);
    const row = status.rows.find((entry) => entry.phase === phase);
    if (!row)
      throw new Error(`phase ${phase} not found in ## Phases table`);
    const to = options.to[index];
    if (!VALID_STATUSES.has(to))
      throw new Error(`invalid status '${to}' — expected one of: ${[...VALID_STATUSES].join(", ")}`);
    return { phase, from: row.planStatus, to };
  });
  const { warnings } = transitionParallelPhaseStatuses({
    projectRoot: options.projectRoot,
    planPath: options.plan,
    featureDir: options.featureDir,
    waveId: options.waveId,
    transitions
  });
  for (const warning of warnings)
    process.stderr.write(`Warning: ${warning}
`);
  return { ok: true, phases: transitions.map(({ phase }) => phase) };
}));
program.command("inspect-status").action(() => run(() => {
  const options = program.opts();
  return inspectParallelPhaseStatuses(options.projectRoot, options.plan, options.featureDir);
}));
program.parse();
