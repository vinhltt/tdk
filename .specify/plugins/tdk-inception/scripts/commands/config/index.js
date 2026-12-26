import {
  Command
} from "../../chunks/diff-1q4nf3wh.js";
import {
  __require,
  detectConfig,
  getRepoRoot,
  writeAgentJson
} from "../../chunks/diff-hsqbzzbj.js";
import"../../chunks/diff-43z4hs84.js";

// .specify/scripts/ts/src/commands/config/index.ts
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
function scanMdFiles(dir, base = dir) {
  if (!existsSync(dir))
    return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...scanMdFiles(fullPath, base));
    } else if (entry.name.endsWith(".md")) {
      const relPath = relative(base, fullPath);
      if (relPath === "document-manager.md" || relPath === "custom-document-manager.md")
        continue;
      const stat = statSync(fullPath);
      results.push({ path: relPath, size: stat.size, modified: Math.floor(stat.mtimeMs / 1000) });
    }
  }
  return results;
}
function createConfigIndexCommand() {
  return new Command("index").description("Scan docs directory and output file list").option("--sub-workspace <name>", "Target sub-workspace").option("--full", "Full rebuild mode", false).action((opts) => {
    const config = detectConfig({ configAnchor: getRepoRoot(), cwd: process.cwd(), subWorkspace: opts.subWorkspace });
    if (config.error === "sub_workspace_not_found") {
      process.stderr.write(`Error: Sub-workspace '${config.requestedSubWorkspace}' not found
`);
      process.exit(1);
    }
    const outputRoot = config.targetSubWorkspace?.root ?? config.workspaceRoot;
    const docsDir = config.targetSubWorkspace?.docsPath ?? join(config.workspaceRoot, config.docsPath);
    const managerFile = join(docsDir, "document-manager.md");
    if (!existsSync(docsDir)) {
      process.stderr.write(`Error: Docs directory not found: ${docsDir}
`);
      process.exit(1);
    }
    const hasManager = existsSync(managerFile);
    const files = scanMdFiles(docsDir);
    let mode = "create";
    if (hasManager) {
      mode = opts.full ? "full_rebuild" : "incremental";
    }
    const output = {
      docsDir,
      managerFile,
      hasManager,
      mode,
      fullRebuild: opts.full,
      fileCount: files.length,
      files,
      outputRoot,
      subWorkspaceName: opts.subWorkspace ?? "",
      subWorkspaces: config.subWorkspaces
    };
    writeAgentJson(output);
  });
}
if (__require.main == __require.module) {
  createConfigIndexCommand().parse();
}
export {
  createConfigIndexCommand
};
