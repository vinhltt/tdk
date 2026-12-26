import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import {
  $parseDocument,
  $stringify
} from "../../chunks/archive-mhg8t2za.js";
import {
  findConfigFile,
  realpathOrSelf
} from "../../chunks/archive-s5btvtqv.js";
import {
  ARCHIVE_DIR
} from "../../chunks/archive-pazs0g4b.js";
import {
  extractFrontmatter
} from "../../chunks/archive-f7h76mtf.js";
import {
  parseFeatureId
} from "../../chunks/archive-h02zt37q.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import {
  isWithin,
  loadFeatureEnv,
  getRepoRoot,
  getFeaturePaths
} from "../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/util/setup-plan.ts
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, realpathSync } from "node:fs";
import { join, resolve, dirname, basename } from "node:path";
function physicalDestination(path) {
  const absolute = resolve(path);
  const pending = [];
  let existing = absolute;
  while (!existsSync(existing)) {
    const parent = dirname(existing);
    if (parent === existing)
      return absolute;
    pending.unshift(basename(existing));
    existing = parent;
  }
  return join(realpathSync.native(existing), ...pending);
}
var isFile = (path) => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};
function preserveMemoryGate(original, template) {
  const frontmatter = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(original);
  if (/^(?:\uFEFF)?---(?:\r?\n|$)/.test(original) && !frontmatter)
    throw new Error("Existing plan frontmatter is malformed; refusing to erase memory gate");
  let replacement = template;
  if (frontmatter) {
    const document = $parseDocument(frontmatter[1], { uniqueKeys: true });
    const parsed = document.toJS();
    if (document.errors.length || document.warnings.length || !parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error("Existing plan frontmatter is malformed; refusing to erase memory gate");
    const gate = {};
    for (const key of ["memory_gate", "memory_gate_reason", "memory_gate_at", "memory_gate_actor"]) {
      if (Object.hasOwn(parsed, key))
        gate[key] = parsed[key];
    }
    if (Object.keys(gate).length > 0) {
      const templateHeader = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(template);
      const defaults = templateHeader ? $parseDocument(templateHeader[1], { uniqueKeys: true }) : undefined;
      const metadata = defaults?.toJS() ?? {};
      if (defaults?.errors.length || defaults?.warnings.length || typeof metadata !== "object" || Array.isArray(metadata))
        throw new Error("Plan template frontmatter is malformed");
      replacement = `---
${$stringify({ ...metadata, ...gate })}---
${template.slice(templateHeader?.[0].length ?? 0)}`;
    }
  }
  const heading = /^## Memory Constraints[ \t]*\r?$/m.exec(original);
  if (heading) {
    const contentStart = heading.index + heading[0].length;
    const nextHeading = /^#{1,2}[ \t]/m.exec(original.slice(contentStart));
    const constraints = original.slice(heading.index, nextHeading ? contentStart + nextHeading.index : original.length).trimEnd();
    replacement = `${replacement.trimEnd()}

${constraints}
`;
  }
  return replacement;
}
var program = new Command().name("setup-plan").description("Ensure feature directory exists and copy plan template").argument("<task-id>", "Task ID (e.g., pref-001, feature/aa-123)").option("--json", "Output results in JSON format", false).option("--force", "Replace plan content while preserving memory gate and constraints", false).option("--template <path>", "Plan template used when the project has no .specify/templates/plan-template.md.tpl override").action((taskId, opts) => {
  const repoRoot = getRepoRoot();
  const env = loadFeatureEnv(findConfigFile(repoRoot));
  const id = taskId.toLowerCase();
  let parsedId;
  try {
    parsedId = parseFeatureId(id, repoRoot, env.specsRoot, env.defaultFolder);
  } catch (err) {
    process.stderr.write(`ERROR: ${err instanceof Error ? err.message : String(err)}
`);
    process.exit(1);
  }
  if (parsedId.folder === ARCHIVE_DIR) {
    process.stderr.write(`ERROR: Folder '${ARCHIVE_DIR}' is reserved for archived specs and cannot be planned: ${taskId}. ` + `--allow-archived is for read-only consumers of archived specs (retro skills, /tdk-archive) and does not apply to setup-plan.
`);
    process.exit(1);
  }
  const featureDirPath = parsedId.featureDir;
  const paths = getFeaturePaths(featureDirPath, repoRoot, taskId);
  const featureDir = paths["featureDir"];
  const featureSpec = paths["featureSpec"];
  const implPlan = paths["implPlan"];
  const hasGit = paths["hasGit"];
  const childFm = extractFrontmatter(featureSpec, taskId);
  if (childFm !== null) {
    const parentSpec = childFm.parsed["parent_spec"];
    if (typeof parentSpec === "string" && parentSpec.trim() !== "") {
      let parentDir;
      try {
        const parentPaths = parseFeatureId(parentSpec, repoRoot, env.specsRoot, env.defaultFolder);
        parentDir = parentPaths.featureDir;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        process.stderr.write(`ERROR: parent_spec '${parentSpec}' is invalid — ${msg}. Fix or clear parent_spec before planning.
`);
        process.exit(1);
      }
      if (!existsSync(join(parentDir, "spec.md"))) {
        process.stderr.write(`ERROR: parent_spec '${parentSpec}' not found — expected spec.md at ${join(parentDir, "spec.md")}. Demote the child (clear parent_spec) before planning, or restore the parent.
`);
        process.exit(1);
      }
    }
  }
  const physicalDest = physicalDestination(featureDir);
  const physicalPlan = physicalDestination(implPlan);
  if (!isWithin(realpathOrSelf(repoRoot), physicalDest) || !isWithin(realpathOrSelf(repoRoot), physicalPlan)) {
    process.stderr.write(`ERROR: refusing to write outside the artifact host — directory '${featureDir}' resolves to '${physicalDest}'; plan '${implPlan}' resolves to '${physicalPlan}'. Check for symlinks outside '${realpathOrSelf(repoRoot)}'.
`);
    process.exit(1);
  }
  const planExists = existsSync(implPlan);
  let templateFile;
  if (!planExists || opts.force) {
    const overrideTemplate = join(repoRoot, env.specsRoot, "templates", "plan-template.md.tpl");
    templateFile = [overrideTemplate, opts.template ? resolve(opts.template) : undefined].find((candidate) => candidate !== undefined && isFile(candidate));
    if (templateFile === undefined) {
      process.stderr.write(`ERROR: plan template not found — no project override file at '${overrideTemplate}' and no regular-file --template <path>.
`);
      process.exit(1);
    }
  }
  mkdirSync(featureDir, { recursive: true });
  if (templateFile !== undefined) {
    const original = planExists ? readFileSync(implPlan, "utf8") : undefined;
    const template = readFileSync(templateFile, "utf8");
    const replacement = original === undefined ? template : preserveMemoryGate(original, template);
    const temporary = `${implPlan}.${process.pid}.${Date.now()}.tmp`;
    try {
      writeFileSync(temporary, replacement, { flag: "wx" });
      if (original === undefined ? existsSync(implPlan) : readFileSync(implPlan, "utf8") !== original)
        throw new Error("Plan changed concurrently; refusing replacement");
      renameSync(temporary, implPlan);
    } finally {
      rmSync(temporary, { force: true });
    }
    if (!opts.json)
      console.log(`Copied plan template to ${implPlan}`);
  } else {
    if (!opts.json)
      console.log(`Plan already exists at ${implPlan} — skipping copy (use --force to overwrite)`);
  }
  if (opts.json) {
    writeAgentJson({
      taskId,
      featureSpec,
      implPlan,
      featureDir,
      hasGit,
      planExists
    });
  } else {
    console.log(`TASK_ID: ${taskId}`);
    console.log(`FEATURE_SPEC: ${featureSpec}`);
    console.log(`IMPL_PLAN: ${implPlan}`);
    console.log(`FEATURE_DIR: ${featureDir}`);
    console.log(`HAS_GIT: ${hasGit}`);
    console.log(`PLAN_EXISTS: ${planExists}`);
  }
});
program.parse();
