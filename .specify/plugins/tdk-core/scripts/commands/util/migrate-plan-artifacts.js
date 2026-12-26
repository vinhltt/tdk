import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  parsePhasesTable
} from "../../chunks/archive-qz17esa4.js";
import {
  findPendingArtifactMigration,
  rollbackArtifactMigration,
  applyArtifactMigration
} from "../../chunks/archive-psjx0q39.js";
import {
  validateSpecificationQualityGate
} from "../../chunks/archive-t5qksaf6.js";
import"../../chunks/archive-h02zt37q.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/util/artifact-migration-planner.ts
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
function candidateFiles(featureDir) {
  const candidates = [];
  const add = (relativePath, kind, section) => {
    const path = join(featureDir, relativePath);
    if (existsSync(path))
      candidates.push({ path, relativePath, kind, section });
  };
  add("data-model.md", "data-model", "## Data Model");
  add("quickstart.md", "quickstart", "## Verification / Runbook");
  add("checklists/requirements.md", "legacy-checklist");
  const contractsDir = join(featureDir, "contracts");
  if (existsSync(contractsDir)) {
    for (const entry of readdirSync(contractsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isFile() && entry.name.endsWith(".md")) {
        add(`contracts/${entry.name}`, "prose-contract", "## Interfaces & Contracts");
      }
    }
  }
  return candidates;
}
function loadPhases(featureDir, errors) {
  const planPath = join(featureDir, "plan.md");
  if (!existsSync(planPath)) {
    errors.push("plan.md is required for artifact migration");
    return [];
  }
  const parsed = parsePhasesTable(readFileSync(planPath, "utf8"));
  if (parsed.errors.length > 0) {
    errors.push(...parsed.errors.map((error) => `plan.md:${error.line}: ${error.message}`));
    return [];
  }
  return parsed.phases.flatMap((row) => {
    const path = join(featureDir, row.file);
    if (!existsSync(path)) {
      errors.push(`Phase file does not exist: ${row.file}`);
      return [];
    }
    return [{ row, path, markdown: readFileSync(path, "utf8") }];
  });
}
function resolveOwner(candidate, phases) {
  const explicit = phases.filter(({ markdown }) => markdown.includes(candidate.relativePath) || markdown.includes(`\`${basename(candidate.relativePath)}\``));
  if (explicit.length > 0)
    return explicit;
  return phases.filter(({ markdown }) => candidate.section && markdown.includes(candidate.section));
}
function referenceFiles(featureDir, phases, relativeSource) {
  return [join(featureDir, "spec.md"), join(featureDir, "plan.md"), ...phases.map((phase) => phase.path)].filter((path) => existsSync(path) && readFileSync(path, "utf8").includes(relativeSource)).map((path) => relative(featureDir, path));
}
function planArtifactMigration(featureDir) {
  const errors = [];
  const warnings = [];
  const phases = loadPhases(featureDir, errors);
  const candidates = candidateFiles(featureDir);
  const operations = [];
  for (const candidate of candidates) {
    if (candidate.kind === "legacy-checklist") {
      const specPath = join(featureDir, "spec.md");
      const gate = existsSync(specPath) ? validateSpecificationQualityGate(readFileSync(specPath, "utf8")) : { allowed: false, mode: "blocked" };
      if (!gate.allowed || gate.mode !== "embedded") {
        errors.push("Legacy checklist cannot be removed until /tdk-clarify writes a valid embedded Specification Quality Gate");
        continue;
      }
      operations.push({
        sourcePath: candidate.path,
        relativeSource: candidate.relativePath,
        kind: candidate.kind,
        replacementPath: specPath,
        targetSection: "## Specification Quality Gate",
        appendSourceContent: false,
        linkFiles: referenceFiles(featureDir, phases, candidate.relativePath),
        validations: [
          "embedded Specification Quality Gate remains valid",
          "legacy checklist links target the embedded quality gate"
        ],
        deleteAfterValidation: true
      });
      continue;
    }
    const owners = resolveOwner(candidate, phases);
    if (owners.length !== 1) {
      errors.push(`${candidate.relativePath}: expected exactly one owner phase, found ${owners.length}`);
      continue;
    }
    const owner = owners[0];
    if (owner.row.status === "in_progress" || owner.row.status === "done") {
      errors.push(`${candidate.relativePath}: owner phase ${owner.row.number} is ${owner.row.status}; migrate manually or reset it before retrying`);
      continue;
    }
    operations.push({
      sourcePath: candidate.path,
      relativeSource: candidate.relativePath,
      kind: candidate.kind,
      ownerPhasePath: owner.path,
      ownerPhaseNumber: owner.row.number,
      ownerPhaseStatus: owner.row.status,
      targetSection: candidate.section,
      linkFiles: referenceFiles(featureDir, phases, candidate.relativePath),
      validations: [
        `owner phase contains ${candidate.section}`,
        "migration marker is present after staged write",
        "plan phase statuses remain unchanged"
      ],
      deleteAfterValidation: true
    });
  }
  if (candidates.length === 0)
    warnings.push("No legacy artifacts found; migration is already complete");
  return {
    version: 1,
    featureDir,
    generatedAt: new Date().toISOString(),
    dryRun: true,
    operations,
    errors,
    warnings
  };
}

// .specify/scripts/ts/src/commands/util/migrate-plan-artifacts.ts
var program = new Command().name("migrate-plan-artifacts").description("Dry-run or apply lean artifact migration for one feature directory").argument("<feature-dir>", "Feature directory containing spec.md and plan.md").option("--apply", "Apply the reviewed migration plan", false).option("--yes", "Confirm deletion after staged writes validate", false).option("--resume <manifest>", "Rollback an interrupted transaction, then re-plan and apply").option("--rollback <manifest>", "Rollback an interrupted transaction").option("--json", "Emit compact JSON", false).action((featureDir, options) => {
  try {
    if (options.resume && options.rollback)
      throw new Error("--resume and --rollback are mutually exclusive");
    if (options.rollback) {
      const result = rollbackArtifactMigration(options.rollback);
      return options.json ? writeAgentJson(result) : console.log(`Rolled back: ${options.rollback}`);
    }
    if (options.resume) {
      rollbackArtifactMigration(options.resume);
      options.apply = true;
    } else {
      const pending = findPendingArtifactMigration(featureDir);
      if (pending)
        throw new Error(`Interrupted migration found: ${pending}. Use --resume or --rollback.`);
    }
    const plan = planArtifactMigration(featureDir);
    if (!options.apply) {
      if (options.json)
        writeAgentJson(plan);
      else
        console.log(JSON.stringify(plan, null, 2));
      if (plan.errors.length > 0)
        process.exitCode = 1;
      return;
    }
    const result = applyArtifactMigration(plan, { yes: options.yes });
    if (options.json)
      writeAgentJson(result);
    else
      console.log(`Migration ${result.state}: ${result.transactionDir}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (options.json)
      writeAgentJson({ error: message });
    else
      process.stderr.write(`ERROR: ${message}
`);
    process.exitCode = 1;
  }
});
program.parse();
