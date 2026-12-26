import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import {
  findConfigFile
} from "../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  ARCHIVE_DIR
} from "../../chunks/archive-q2gc8kqf.js";
import"../../chunks/archive-f7h76mtf.js";
import {
  parseFeatureId,
  resolveDirIgnoreCase
} from "../../chunks/archive-xgrrnbgp.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import {
  isWithin,
  loadFeatureEnv,
  getRepoRoot,
  getFeaturePaths
} from "../../chunks/archive-g3aphvrc.js";
import {
  __require
} from "../../chunks/archive-trqrc1pr.js";

// .specify/scripts/ts/src/commands/util/check-prerequisites.ts
import { existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
var isArchiveFolder = (folder) => folder.toLowerCase() === ARCHIVE_DIR;
var isDirectory = (path) => existsSync(path) && statSync(path).isDirectory();
function isPathInput(input, specsRoot) {
  return input.startsWith("./") || isAbsolute(input) || input.startsWith(`${specsRoot.replace(/\/+$/, "")}/`);
}
function requireFeatureDocs(target, input) {
  const hasDocs = ["spec.md", "plan.md"].some((name) => existsSync(resolve(target.featureDir, name)));
  return hasDocs ? target : { error: `Not a feature directory (no spec.md or plan.md in ${target.featureDir}): ${input}` };
}
function resolveArchivedPath(input, env) {
  const specsAbs = resolve(env.repoRoot, env.specsRoot);
  const inputAbs = resolve(env.repoRoot, input);
  let specsReal;
  let inputReal;
  try {
    specsReal = realpathSync(specsAbs);
    inputReal = realpathSync(inputAbs);
  } catch {
    return { error: `Feature path not found or unreadable: ${input}` };
  }
  if (inputReal === specsReal || !isWithin(specsReal, inputReal)) {
    return { error: `Feature path escapes the specs root '${specsAbs}': ${input}` };
  }
  const segments = relative(specsReal, inputReal).split(/[\\/]/);
  const archived = isArchiveFolder(segments[0] ?? "");
  const [folder, ticket, ...extra] = archived ? segments.slice(1) : segments;
  if (!folder || !ticket || extra.length > 0 || archived && isArchiveFolder(folder) || !isDirectory(inputReal)) {
    return { error: `Not a feature directory (expected <folder>/<ticket> or archive/<folder>/<ticket> under the specs root): ${input}` };
  }
  const featureDir = resolve(specsAbs, ...archived ? [ARCHIVE_DIR] : [], folder, ticket);
  return { featureDir, taskId: `${folder}/${ticket}`, archived };
}
function resolveArchivedId(input, env) {
  const { repoRoot, specsRoot, defaultFolder } = env;
  const parsed = parseFeatureId(input, repoRoot, specsRoot, defaultFolder);
  if (isArchiveFolder(parsed.folder)) {
    const inner = parseFeatureId(parsed.ticket, repoRoot, specsRoot, defaultFolder);
    if (isArchiveFolder(inner.folder))
      return { error: `Invalid feature ID: '${input}' (nested archive folder)` };
    const featureDir = resolveDirIgnoreCase(resolve(repoRoot, specsRoot, ARCHIVE_DIR), inner.folder, inner.ticket);
    if (!isDirectory(featureDir))
      return { error: `Archived feature not found: ${featureDir}` };
    return { featureDir, taskId: `${inner.folder}/${inner.ticket}`, archived: true };
  }
  const archiveDir = resolveDirIgnoreCase(resolve(repoRoot, specsRoot, ARCHIVE_DIR), parsed.folder, parsed.ticket);
  const hasArchive = isDirectory(archiveDir);
  const hasActive = isDirectory(parsed.featureDir);
  if (hasArchive && hasActive) {
    return { error: `Ambiguous feature '${input}' exists both archived and active:
  ${archiveDir}
  ${parsed.featureDir}
Pass an explicit path to choose one.` };
  }
  if (!hasArchive && !hasActive) {
    return { error: `Feature not found (checked archived and active):
  ${archiveDir}
  ${parsed.featureDir}` };
  }
  return { featureDir: hasArchive ? archiveDir : parsed.featureDir, taskId: parsed.branchName, archived: hasArchive };
}
function resolvePrerequisiteTarget(input, env, { allowArchived }) {
  try {
    if (allowArchived) {
      const target = isPathInput(input, env.specsRoot) ? resolveArchivedPath(input, env) : resolveArchivedId(input, env);
      return "error" in target ? target : requireFeatureDocs(target, input);
    }
    const parsed = parseFeatureId(input, env.repoRoot, env.specsRoot, env.defaultFolder);
    if (isArchiveFolder(parsed.folder)) {
      return { error: `Folder '${ARCHIVE_DIR}' is reserved for archived specs and cannot be used here: ${input}` };
    }
    return { featureDir: parsed.featureDir, taskId: parsed.branchName, archived: false };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}
var program = new Command().name("check-prerequisites").description("Validate feature directory and required docs exist before workflow steps").argument("<task-id>", "Task ID (e.g., pref-001, feature/aa-123)").option("--json", "Output in JSON format", false).option("--require-tasks", "[deprecated] Require tasks.md to exist (for implementation phase)", false).option("--include-tasks", "[deprecated] Include tasks.md in available docs list", false).option("--paths-only", "Only output path variables, no validation", false).option("--allow-archived", "For retro skills and /tdk-archive (read-only consumers of archived specs): also resolve archived specs (id or path); the directory must hold spec.md or plan.md", false).action((inputId, opts) => {
  const repoRoot = getRepoRoot();
  const env = loadFeatureEnv(findConfigFile(repoRoot));
  const target = resolvePrerequisiteTarget(inputId, { repoRoot, ...env }, { allowArchived: opts.allowArchived });
  if ("error" in target) {
    process.stderr.write(`ERROR: ${target.error}
`);
    process.exit(1);
  }
  const taskId = opts.allowArchived ? target.taskId : inputId;
  const archivedField = opts.allowArchived ? { archived: target.archived } : {};
  const paths = getFeaturePaths(target.featureDir, repoRoot, taskId);
  const featureDir = paths["featureDir"];
  const featureSpec = paths["featureSpec"];
  const implPlan = paths["implPlan"];
  const tasks = paths["tasks"];
  if (opts.pathsOnly) {
    if (opts.json) {
      writeAgentJson({ taskId, ...archivedField, repoRoot, featureDir, featureSpec, implPlan, tasks });
    } else {
      console.log(`TASK_ID: ${taskId}`);
      if (opts.allowArchived)
        console.log(`ARCHIVED: ${target.archived}`);
      console.log(`REPO_ROOT: ${repoRoot}`);
      console.log(`FEATURE_DIR: ${featureDir}`);
      console.log(`FEATURE_SPEC: ${featureSpec}`);
      console.log(`IMPL_PLAN: ${implPlan}`);
      console.log(`TASKS: ${tasks}`);
    }
    return;
  }
  if (!existsSync(featureDir)) {
    process.stderr.write(`ERROR: Feature directory not found: ${featureDir}
`);
    process.stderr.write(`Run /tdk-specify first to create the feature structure.
`);
    process.exit(1);
  }
  if (!existsSync(featureSpec)) {
    process.stderr.write(`ERROR: spec.md not found in ${featureDir}
`);
    process.stderr.write(`Run /tdk-specify first to create the specification.
`);
    process.exit(1);
  }
  if (!existsSync(implPlan)) {
    process.stderr.write(`ERROR: plan.md not found in ${featureDir}
`);
    process.stderr.write(`Run /tdk-plan first to create the implementation plan.
`);
    process.exit(1);
  }
  if (opts.requireTasks && !existsSync(tasks)) {
    process.stderr.write(`ERROR: tasks.md not found in ${featureDir}
`);
    process.stderr.write(`[deprecated] Run /tdk-tasks first (legacy) or /tdk-plan to create plan.md with ## Phases table.
`);
    process.exit(1);
  }
  const docs = [];
  try {
    const entries = readdirSync(featureDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.name.startsWith("."))
        continue;
      if (entry.isDirectory()) {
        docs.push(`${entry.name}/`);
      } else if (entry.name.endsWith(".md")) {
        if (entry.name === "tasks.md" && !opts.includeTasks)
          continue;
        docs.push(entry.name);
      }
    }
  } catch {}
  if (opts.json) {
    writeAgentJson({ taskId, ...archivedField, featureDir, availableDocs: docs });
  } else {
    console.log(`TASK_ID: ${taskId}`);
    if (opts.allowArchived)
      console.log(`ARCHIVED: ${target.archived}`);
    console.log(`FEATURE_DIR: ${featureDir}`);
    console.log("AVAILABLE_DOCS:");
    if (docs.length === 0)
      console.log("  (none)");
    for (const doc of docs)
      console.log(`  ✓ ${doc}`);
  }
});
if (__require.main == __require.module)
  program.parse();
export {
  resolvePrerequisiteTarget
};
