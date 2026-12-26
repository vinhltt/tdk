import {
  Command
} from "../../chunks/diff-1q4nf3wh.js";
import {
  __require,
  parseConfig,
  detectConfig,
  getRepoRoot,
  writeAgentJson
} from "../../chunks/diff-hsqbzzbj.js";
import"../../chunks/diff-43z4hs84.js";

// .specify/scripts/ts/src/commands/util/sync-docs-helpers/sync-modes.ts
import { existsSync as existsSync2 } from "node:fs";
import { join as join2, resolve } from "node:path";

// .specify/scripts/ts/src/commands/util/sync-docs-helpers/sync-file.ts
import { existsSync, readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { dirname } from "node:path";
function makeBackupTimestamp(d = new Date) {
  const pad = (n) => String(n).padStart(2, "0");
  const YYYY = d.getFullYear();
  const MM = pad(d.getMonth() + 1);
  const DD = pad(d.getDate());
  const HH = pad(d.getHours());
  const mm = pad(d.getMinutes());
  const SS = pad(d.getSeconds());
  return `${YYYY}${MM}${DD}-${HH}${mm}${SS}`;
}
function syncFile(source, target, opts) {
  const targetDir = dirname(target);
  if (opts.dryRun) {
    process.stderr.write(`[dry-run] Would create dir: ${targetDir}
`);
  } else {
    mkdirSync(targetDir, { recursive: true });
  }
  if (existsSync(target)) {
    const srcContent = readFileSync(source);
    const tgtContent = readFileSync(target);
    if (srcContent.equals(tgtContent)) {
      process.stderr.write(`[skip] Identical: ${target}
`);
      return;
    }
    if (opts.direction === "from-parent" && !opts.force) {
      process.stderr.write(`[skip] Child has file (use --force to override): ${target}
`);
      return;
    }
    if (opts.doBackup && !opts.dryRun) {
      const ts = makeBackupTimestamp(new Date);
      const backupPath = `${target}.bak.${ts}`;
      copyFileSync(target, backupPath);
      process.stderr.write(`Backed up: ${target} -> ${backupPath}
`);
    } else if (opts.doBackup && opts.dryRun) {
      const ts = makeBackupTimestamp(new Date);
      const backupPath = `${target}.bak.${ts}`;
      process.stderr.write(`[dry-run] Would backup: ${target} -> ${backupPath}
`);
    }
  }
  if (opts.dryRun) {
    process.stderr.write(`[dry-run] Would copy: ${source} -> ${target}
`);
  } else {
    copyFileSync(source, target);
    process.stderr.write(`[sync] ${source} -> ${target}
`);
  }
}

// .specify/scripts/ts/src/commands/util/sync-docs-helpers/walk-files.ts
import { readdirSync } from "node:fs";
import { join } from "node:path";
function walkFiles(dir) {
  const entries = readdirSync(dir, { recursive: true, withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile())
      continue;
    const parentPath = entry.parentPath ?? entry.path ?? dir;
    files.push(join(parentPath, entry.name));
  }
  return files;
}

// .specify/scripts/ts/src/commands/util/sync-docs-helpers/sync-modes.ts
function resolveSubDocsPath(subFullPath, parentDocsPath) {
  const jsonConfig = join2(subFullPath, ".specify", ".specify.json");
  if (existsSync2(jsonConfig)) {
    const { config } = parseConfig(jsonConfig);
    if (config?.docs?.path)
      return config.docs.path;
  }
  return parentDocsPath;
}
function buildSyncFileOpts(direction, opts, doBackup) {
  return { dryRun: opts.dryRun, force: opts.force, direction, doBackup };
}
function exitUnknownSub(name, cfg) {
  process.stderr.write(`ERROR: Sub-workspace '${name}' not found
`);
  process.stderr.write(`Available: ${cfg.subWorkspaces.map((s) => s.name).join(", ")}
`);
  process.exit(1);
}
function syncFromSubWorkspace(subWorkspaceName, cfg, opts) {
  const sw = cfg.subWorkspaces.find((s) => s.name === subWorkspaceName);
  if (!sw)
    exitUnknownSub(subWorkspaceName, cfg);
  const subFullPath = resolve(cfg.workspaceRoot, sw.path);
  const sourceDir = join2(subFullPath, resolveSubDocsPath(subFullPath, cfg.docsPath));
  if (!existsSync2(sourceDir)) {
    process.stderr.write(`ERROR: No docs found for sub-workspace: ${subWorkspaceName}
`);
    process.stderr.write(`Expected: ${sourceDir}
`);
    process.exit(1);
  }
  const targetDir = join2(cfg.workspaceRoot, cfg.docsPath, "sub-workspaces", subWorkspaceName);
  process.stderr.write(`Syncing sub-workspace: ${subWorkspaceName}
`);
  const syncOpts = buildSyncFileOpts("from-sub", opts, cfg.docsSyncBackup);
  const files = walkFiles(sourceDir);
  for (const file of files) {
    syncFile(file, join2(targetDir, file.slice(sourceDir.length + 1)), syncOpts);
  }
  writeAgentJson({
    SUCCESS: true,
    SUB_WORKSPACE: subWorkspaceName,
    SOURCE: sourceDir,
    TARGET: targetDir,
    FILES_SYNCED: files.length,
    DRY_RUN: opts.dryRun
  });
}
function syncToSubWorkspace(subWorkspaceName, cfg, opts) {
  const sw = cfg.subWorkspaces.find((s) => s.name === subWorkspaceName);
  if (!sw)
    exitUnknownSub(subWorkspaceName, cfg);
  const subFullPath = resolve(cfg.workspaceRoot, sw.path);
  const targetDir = join2(subFullPath, resolveSubDocsPath(subFullPath, cfg.docsPath));
  const sourceDir = join2(cfg.workspaceRoot, cfg.docsPath, "sub-workspaces", subWorkspaceName);
  if (!existsSync2(sourceDir)) {
    process.stderr.write(`No shared docs found for sub-workspace: ${subWorkspaceName}
`);
    process.stderr.write(`Expected: ${sourceDir}
`);
    writeAgentJson({
      SUCCESS: true,
      DIRECTION: "to-sub-workspace",
      SUB_WORKSPACE: subWorkspaceName,
      SOURCE: sourceDir,
      TARGET: targetDir,
      FILES_SYNCED: 0,
      MESSAGE: "No shared docs found in parent",
      DRY_RUN: opts.dryRun
    });
    return;
  }
  process.stderr.write(`Syncing to sub-workspace: ${subWorkspaceName}
`);
  const syncOpts = buildSyncFileOpts("from-parent", opts, cfg.docsSyncBackup);
  const files = walkFiles(sourceDir);
  for (const file of files) {
    syncFile(file, join2(targetDir, file.slice(sourceDir.length + 1)), syncOpts);
  }
  writeAgentJson({
    SUCCESS: true,
    DIRECTION: "to-sub-workspace",
    SUB_WORKSPACE: subWorkspaceName,
    SOURCE: sourceDir,
    TARGET: targetDir,
    FILES_SYNCED: files.length,
    DRY_RUN: opts.dryRun
  });
}
function syncAllSubWorkspaces(cfg, opts) {
  if (cfg.subWorkspaces.length === 0) {
    process.stderr.write(`No sub-workspaces defined in workspace config
`);
    writeAgentJson({
      SUCCESS: true,
      DIRECTION: "all",
      MESSAGE: "No sub-workspaces defined",
      SUB_WORKSPACES_SYNCED: 0
    });
    return;
  }
  const syncOpts = buildSyncFileOpts("from-sub", opts, cfg.docsSyncBackup);
  let subWorkspacesSynced = 0;
  for (const sw of cfg.subWorkspaces) {
    const subFullPath = resolve(cfg.workspaceRoot, sw.path);
    const sourceDir = join2(subFullPath, resolveSubDocsPath(subFullPath, cfg.docsPath));
    if (!existsSync2(sourceDir)) {
      process.stderr.write(`[skip] No docs found for sub-workspace: ${sw.name}
`);
      continue;
    }
    const targetDir = join2(cfg.workspaceRoot, cfg.docsPath, "sub-workspaces", sw.name);
    process.stderr.write(`Syncing sub-workspace: ${sw.name}
`);
    for (const file of walkFiles(sourceDir)) {
      syncFile(file, join2(targetDir, file.slice(sourceDir.length + 1)), syncOpts);
    }
    subWorkspacesSynced++;
  }
  writeAgentJson({
    SUCCESS: true,
    DIRECTION: "all",
    SUB_WORKSPACES_SYNCED: subWorkspacesSynced,
    DRY_RUN: opts.dryRun
  });
}

// .specify/scripts/ts/src/commands/util/sync-docs.ts
var program = new Command().name("sync-docs").description("Sync documentation between parent workspace and sub-workspaces").option("--all", "Sync all sub-workspaces docs to parent", false).option("--from-sub-workspace <name>", "Sync specific sub-workspace docs to parent").option("--to-sub-workspace <name>", "Sync parent shared docs to sub-workspace").option("--dry-run", "Preview changes without syncing", false).option("--force", "Overwrite existing files", false).action((opts) => {
  if (!opts.all && !opts.fromSubWorkspace && !opts.toSubWorkspace) {
    process.stderr.write(`ERROR: Specify --all, --from-sub-workspace NAME, or --to-sub-workspace NAME

`);
    process.stderr.write(`Usage:
`);
    process.stderr.write(`  sync-docs --all                        # Sync all sub-workspaces to parent
`);
    process.stderr.write(`  sync-docs --from-sub-workspace NAME    # Sync specific sub-workspace to parent
`);
    process.stderr.write(`  sync-docs --to-sub-workspace NAME      # Sync parent shared docs to sub-workspace

`);
    process.stderr.write(`Options:
`);
    process.stderr.write(`  --dry-run    Preview changes without syncing
`);
    process.stderr.write(`  --force      Overwrite existing files
`);
    process.exit(1);
  }
  const cfg = detectConfig({ configAnchor: getRepoRoot(), cwd: process.cwd() });
  if (cfg.error) {
    const duplicateNames = cfg.duplicateSubWorkspaceNames === undefined ? "" : `: ${Object.keys(cfg.duplicateSubWorkspaceNames).join(", ")}`;
    process.stderr.write(`ERROR: ${cfg.error}${duplicateNames}
`);
    process.exit(1);
  }
  if (!cfg.configFound) {
    process.stderr.write(`ERROR: No .specify.yaml found
`);
    process.exit(1);
  }
  process.stderr.write(`Workspace: ${cfg.workspaceRoot} (${cfg.workspaceName})
`);
  if (opts.all) {
    syncAllSubWorkspaces(cfg, opts);
  } else if (opts.fromSubWorkspace) {
    syncFromSubWorkspace(opts.fromSubWorkspace, cfg, opts);
  } else if (opts.toSubWorkspace) {
    syncToSubWorkspace(opts.toSubWorkspace, cfg, opts);
  }
});
if (__require.main == __require.module) {
  program.parse();
}
export {
  program
};
