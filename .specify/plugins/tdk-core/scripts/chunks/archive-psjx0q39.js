import {
  parsePhasesTable
} from "./archive-qz17esa4.js";
import {
  syncParentDirectory
} from "./archive-3bebd11p.js";

// .specify/scripts/ts/src/commands/util/artifact-migration-transaction.ts
import { copyFileSync, existsSync as existsSync2, mkdirSync as mkdirSync2, readFileSync as readFileSync2, readdirSync, rmSync as rmSync2 } from "node:fs";
import { createHash as createHash2 } from "node:crypto";
import { dirname as dirname2, join, relative } from "node:path";

// .specify/scripts/ts/src/commands/util/artifact-migration-atomic-file.ts
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
function hashFile(path) {
  if (!existsSync(path))
    return null;
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}
function hashContent(content) {
  return createHash("sha256").update(content).digest("hex");
}
function atomicReplaceTextFile(targetPath, content, tempPath, options = {}) {
  mkdirSync(dirname(tempPath), { recursive: true });
  rmSync(tempPath, { force: true });
  const fd = openSync(tempPath, "wx");
  try {
    writeFileSync(fd, content, "utf8");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  const expectedNewHash = hashContent(content);
  if (hashFile(tempPath) !== expectedNewHash) {
    throw new Error(`Staged write verification failed: ${targetPath}`);
  }
  if (Object.prototype.hasOwnProperty.call(options, "expectedCurrentHash") && hashFile(targetPath) !== options.expectedCurrentHash) {
    throw new Error(`Migration target changed after planning: ${targetPath}`);
  }
  renameSync(tempPath, targetPath);
  syncParentDirectory(targetPath);
  if (hashFile(targetPath) !== expectedNewHash) {
    throw new Error(`Published write verification failed: ${targetPath}`);
  }
}

// .specify/scripts/ts/src/commands/util/artifact-migration-transaction.ts
function hashFile2(path) {
  if (!existsSync2(path))
    return null;
  return createHash2("sha256").update(readFileSync2(path)).digest("hex");
}
function hashContent2(content) {
  return createHash2("sha256").update(content).digest("hex");
}
function writeManifest(path, manifest) {
  atomicReplaceTextFile(path, `${JSON.stringify(manifest, null, 2)}
`, `${path}.next`);
}
function demoteHeadings(markdown) {
  return markdown.trim().replace(/^(#{1,4})\s/gm, "##$1 ");
}
function appendToSection(markdown, section, source, relativeSource) {
  const marker = `<!-- migrated-from: ${relativeSource} -->`;
  if (markdown.includes(marker))
    return markdown;
  const block = `### Migrated from \`${relativeSource}\`

${demoteHeadings(source)}

${marker}`;
  const start = markdown.split(/\r?\n/).findIndex((line) => line.trim() === section);
  if (start < 0)
    return `${markdown.trimEnd()}

${section}

${block}
`;
  const lines = markdown.split(/\r?\n/);
  const next = lines.slice(start + 1).findIndex((line) => /^##\s+/.test(line.trim()));
  const insertAt = next < 0 ? lines.length : start + 1 + next;
  lines.splice(insertAt, 0, "", block, "");
  return lines.join(`
`);
}
function targetReference(featureDir, documentPath, ownerPath, section) {
  const anchor = section.slice(3).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (documentPath === ownerPath)
    return `#${anchor}`;
  return `${relative(dirname2(documentPath), ownerPath).replaceAll("\\", "/")}#${anchor}`;
}
function buildWrites(plan) {
  const writes = new Map;
  for (const operation of plan.operations) {
    const targetPath = operation.ownerPhasePath ?? operation.replacementPath;
    if (!targetPath || !operation.targetSection)
      continue;
    const source = readFileSync2(operation.sourcePath, "utf8");
    const affected = new Set([targetPath, ...operation.linkFiles.map((path) => join(plan.featureDir, path))]);
    for (const path of affected) {
      let markdown = writes.get(path) ?? readFileSync2(path, "utf8");
      const target = targetReference(plan.featureDir, path, targetPath, operation.targetSection);
      markdown = markdown.replaceAll(operation.relativeSource, target);
      if (path === targetPath && operation.appendSourceContent !== false) {
        markdown = appendToSection(markdown, operation.targetSection, source, operation.relativeSource);
      }
      writes.set(path, markdown);
    }
  }
  return writes;
}
function phaseStatusSignature(markdown) {
  const parsed = parsePhasesTable(markdown);
  if (parsed.errors.length > 0)
    throw new Error(`Plan phase validation failed: ${parsed.errors[0].message}`);
  return parsed.phases.map((phase) => `${phase.number}:${phase.status}`).join("|");
}
function hasLegacyMarkdownLink(markdown, relativeSource) {
  const escaped = relativeSource.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\]\\((?:\\./)?${escaped}(?:#[^)]+)?\\)`).test(markdown);
}
function backupPaths(plan, writes, transactionDir) {
  const paths = new Set([...plan.operations.map((operation) => operation.sourcePath), ...writes.keys()]);
  return [...paths].sort().map((path) => {
    const backupPath = join(transactionDir, "backups", relative(plan.featureDir, path));
    const existed = existsSync2(path);
    if (existed) {
      mkdirSync2(dirname2(backupPath), { recursive: true });
      copyFileSync(path, backupPath);
    }
    return { path, backupPath, existed, originalHash: hashFile2(path) };
  });
}
function findPendingArtifactMigration(featureDir) {
  const root = join(featureDir, ".tdk-tmp", "migrate-artifacts");
  if (!existsSync2(root))
    return null;
  for (const entry of readdirSync(root, { withFileTypes: true }).sort((a, b) => b.name.localeCompare(a.name))) {
    const path = join(root, entry.name, "manifest.json");
    if (!entry.isDirectory() || !existsSync2(path))
      continue;
    const manifest = JSON.parse(readFileSync2(path, "utf8"));
    if (manifest.state === "planned" || manifest.state === "applying" || manifest.state === "failed")
      return path;
  }
  return null;
}
function rollbackArtifactMigration(manifestPath) {
  const manifest = JSON.parse(readFileSync2(manifestPath, "utf8"));
  const currentHashes = new Map;
  for (const record of manifest.backups) {
    const currentHash = hashFile2(record.path);
    const acceptedHashes = record.appliedHash === undefined ? [record.originalHash] : [record.originalHash, record.appliedHash];
    if (!acceptedHashes.includes(currentHash)) {
      throw new Error(`Rollback conflict: ${record.path} changed after migration; refusing to overwrite user edits`);
    }
    currentHashes.set(record.path, currentHash);
  }
  for (const record of manifest.backups) {
    if (record.existed) {
      mkdirSync2(dirname2(record.path), { recursive: true });
      const rollbackTemp = join(manifest.transactionDir, "rollback-staged", relative(manifest.featureDir, record.path));
      atomicReplaceTextFile(record.path, readFileSync2(record.backupPath, "utf8"), rollbackTemp, {
        expectedCurrentHash: currentHashes.get(record.path)
      });
    } else {
      if (hashFile2(record.path) !== currentHashes.get(record.path)) {
        throw new Error(`Rollback conflict: ${record.path} changed during rollback; refusing to remove user edits`);
      }
      rmSync2(record.path, { force: true });
    }
  }
  manifest.state = "rolled_back";
  delete manifest.error;
  writeManifest(manifestPath, manifest);
  return manifest;
}
function applyArtifactMigration(plan, options) {
  if (!options.yes)
    throw new Error("Artifact deletion requires explicit confirmation (--yes)");
  if (plan.errors.length > 0)
    throw new Error(plan.errors.join("; "));
  const stamp = String(Date.now());
  const transactionDir = join(plan.featureDir, ".tdk-tmp", "migrate-artifacts", stamp);
  const manifestPath = join(transactionDir, "manifest.json");
  const writes = buildWrites(plan);
  const planPath = join(plan.featureDir, "plan.md");
  const phaseStatusesBefore = phaseStatusSignature(readFileSync2(planPath, "utf8"));
  mkdirSync2(transactionDir, { recursive: true });
  const manifest = {
    ...plan,
    transactionDir,
    state: "planned",
    backups: backupPaths(plan, writes, transactionDir)
  };
  delete manifest.dryRun;
  for (const [path, markdown] of writes) {
    manifest.backups.find((record) => record.path === path).appliedHash = hashContent2(markdown);
  }
  for (const operation of plan.operations) {
    manifest.backups.find((record) => record.path === operation.sourcePath).appliedHash = null;
  }
  writeManifest(manifestPath, manifest);
  try {
    manifest.state = "applying";
    writeManifest(manifestPath, manifest);
    if (options.interruptAfterPrepare)
      throw new Error("SIMULATED_INTERRUPT");
    for (const [path, markdown] of writes) {
      const record = manifest.backups.find((item) => item.path === path);
      const stagedPath = join(transactionDir, "staged", relative(plan.featureDir, path));
      atomicReplaceTextFile(path, markdown, stagedPath, { expectedCurrentHash: record.originalHash });
    }
    if (options.interruptAfterWrites)
      throw new Error("SIMULATED_INTERRUPT");
    for (const operation of plan.operations.filter((item) => item.ownerPhasePath || item.replacementPath)) {
      const targetPath = operation.ownerPhasePath ?? operation.replacementPath;
      const target = readFileSync2(targetPath, "utf8");
      if (operation.appendSourceContent !== false && !target.includes(`<!-- migrated-from: ${operation.relativeSource} -->`)) {
        throw new Error(`Validation failed for ${operation.relativeSource}`);
      }
      for (const linkFile of operation.linkFiles) {
        if (hasLegacyMarkdownLink(readFileSync2(join(plan.featureDir, linkFile), "utf8"), operation.relativeSource)) {
          throw new Error(`Legacy link remains in ${linkFile}: ${operation.relativeSource}`);
        }
      }
    }
    if (phaseStatusSignature(readFileSync2(planPath, "utf8")) !== phaseStatusesBefore) {
      throw new Error("Plan phase statuses changed during artifact migration");
    }
    for (const operation of plan.operations) {
      rmSync2(operation.sourcePath);
      if (hashFile2(operation.sourcePath) !== null)
        throw new Error(`Legacy artifact deletion failed: ${operation.sourcePath}`);
    }
    for (const dir of ["contracts", "checklists"]) {
      const path = join(plan.featureDir, dir);
      if (existsSync2(path) && readdirSync(path).length === 0)
        rmSync2(path, { recursive: true });
    }
    manifest.state = "committed";
    writeManifest(manifestPath, manifest);
    return manifest;
  } catch (error) {
    if (error instanceof Error && error.message === "SIMULATED_INTERRUPT")
      throw error;
    manifest.state = "failed";
    manifest.error = error instanceof Error ? error.message : String(error);
    writeManifest(manifestPath, manifest);
    rollbackArtifactMigration(manifestPath);
    throw new Error(`Migration failed and was rolled back: ${manifest.error}`);
  }
}

export { findPendingArtifactMigration, rollbackArtifactMigration, applyArtifactMigration };
