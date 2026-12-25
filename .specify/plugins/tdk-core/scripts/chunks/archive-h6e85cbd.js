import {
  extractFrontmatter
} from "./archive-5c0e0018.js";
import {
  parseFeatureId
} from "./archive-8fh1cfds.js";

// .specify/scripts/ts/src/commands/feature/archive-incoming-references.ts
import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
var ARCHIVE_DIR = "archive";
function toPosix(path) {
  return path.split("\\").join("/");
}
function listDirs(dir) {
  if (!existsSync(dir))
    return [];
  return readdirSync(dir).filter((name) => !name.startsWith(".") && name !== "node_modules").filter((name) => {
    try {
      return statSync(join(dir, name)).isDirectory();
    } catch {
      return false;
    }
  });
}
function listActiveFeatureDirs(specsDir) {
  const found = [];
  for (const folder of listDirs(specsDir)) {
    if (folder === ARCHIVE_DIR)
      continue;
    for (const id of listDirs(join(specsDir, folder)))
      found.push({ folder, dir: join(specsDir, folder, id) });
  }
  return found;
}
function readParentSpec(specFile) {
  const parent = extractFrontmatter(specFile, basename(dirname(specFile)))?.parsed["parent_spec"];
  return typeof parent === "string" && parent.trim() !== "" ? parent.trim() : null;
}
function resolvesTo(parentSpec, input) {
  try {
    const { repoRoot, specsRoot, defaultFolder, featureDir } = input;
    return parseFeatureId(parentSpec, repoRoot, specsRoot, defaultFolder).featureDir === featureDir;
  } catch {
    return false;
  }
}
function collectIncomingReferences(input) {
  const { repoRoot, specsRoot, featureDir, taskId } = input;
  const ids = new Set([basename(featureDir), ...taskId ? [taskId] : []]);
  const refs = { plans: [], children: [] };
  for (const { folder, dir } of listActiveFeatureDirs(resolve(repoRoot, specsRoot))) {
    if (dir === featureDir)
      continue;
    const rel = (file) => toPosix(file.slice(repoRoot.length).replace(/^[\\/]+/, ""));
    const planFile = join(dir, "plan.md");
    const frontmatter = existsSync(planFile) ? extractFrontmatter(planFile, basename(dir)) : null;
    if (frontmatter) {
      for (const field of ["blocks", "blockedBy"]) {
        for (const matched of frontmatter.canonical[field]) {
          if (ids.has(matched)) {
            refs.plans.push({ plan: frontmatter.canonical.task_id ?? basename(dir), path: rel(planFile), field, matched });
          }
        }
      }
    }
    const specFile = join(dir, "spec.md");
    const parentSpec = existsSync(specFile) ? readParentSpec(specFile) : null;
    if (parentSpec && resolvesTo(parentSpec, input)) {
      refs.children.push({ child: `${folder}/${basename(dir)}`, path: rel(specFile) });
    }
  }
  return refs;
}

export { ARCHIVE_DIR, collectIncomingReferences };
