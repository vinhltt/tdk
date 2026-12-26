import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  parsePhasesTable
} from "../../chunks/archive-qz17esa4.js";
import {
  resolvePhaseAccess
} from "../../chunks/archive-qv0cgfkd.js";
import {
  readPhaseFrontmatter,
  readParallelSafety
} from "../../chunks/archive-ypyrhsav.js";
import"../../chunks/archive-h02zt37q.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/util/validate-phase-file.ts
import { readFileSync } from "node:fs";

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
  const result = validatePhaseFile(readFileSync(phasePath, "utf8"), {
    phaseNumber: options.phaseNumber,
    planMarkdown: options.plan ? readFileSync(options.plan, "utf8") : undefined,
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
