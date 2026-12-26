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

// .specify/scripts/ts/src/commands/config/diff.ts
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";
var GIT_REF_REGEX = /^[a-zA-Z0-9._/~^@{}\-]+$/;
function validateGitRef(ref) {
  return GIT_REF_REGEX.test(ref) && !ref.includes("..") && ref.length < 256;
}
function findMdFiles(dir, base = dir) {
  if (!existsSync(dir))
    return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findMdFiles(fullPath, base));
    } else if (entry.name.endsWith(".md")) {
      results.push(relative(base, fullPath));
    }
  }
  return results;
}
function createConfigDiffCommand() {
  return new Command("diff").description("Compare docs between workspace and sub-workspace").requiredOption("--sub-workspace <name>", "Target sub-workspace").option("--detailed", "Include diff content", false).option("--base <ref>", "Git ref for base comparison").action((opts) => {
    if (opts.base && !validateGitRef(opts.base)) {
      process.stderr.write(`Error: Invalid git ref format: ${opts.base}
`);
      process.exit(1);
    }
    const config = detectConfig({ configAnchor: getRepoRoot(), cwd: process.cwd(), subWorkspace: opts.subWorkspace });
    if (config.error === "sub_workspace_not_found") {
      process.stderr.write(`Error: Sub-workspace '${config.requestedSubWorkspace}' not found
`);
      process.exit(1);
    }
    if (!config.targetSubWorkspace) {
      process.stderr.write(`Error: Could not determine sub-workspace root
`);
      process.exit(1);
    }
    const workspaceDocs = join(config.workspaceRoot, config.docsPath);
    const swDocs = config.targetSubWorkspace.docsPath;
    if (!existsSync(swDocs)) {
      process.stderr.write(`Error: Sub-workspace docs not found: ${swDocs}
`);
      process.exit(1);
    }
    const wsFiles = new Set(findMdFiles(workspaceDocs).filter((f) => !f.startsWith("sub-workspaces/") && f !== "document-manager.md" && f !== "custom-document-manager.md"));
    const swFiles = new Set(findMdFiles(swDocs).filter((f) => f !== "document-manager.md" && f !== "custom-document-manager.md"));
    const allFiles = new Set([...wsFiles, ...swFiles]);
    const files = [];
    let countNew = 0, countModified = 0, countIdentical = 0, countWsOnly = 0;
    for (const filePath of allFiles) {
      const wsFile = join(workspaceDocs, filePath);
      const swFile = join(swDocs, filePath);
      const inWs = wsFiles.has(filePath);
      const inSw = swFiles.has(filePath);
      let status, details;
      if (inSw && !inWs) {
        status = "new";
        details = "Sub-workspace only";
        countNew++;
      } else if (inWs && !inSw) {
        status = "workspace_only";
        details = "Workspace only";
        countWsOnly++;
      } else {
        const wsContent = readFileSync(wsFile, "utf-8");
        const swContent = readFileSync(swFile, "utf-8");
        if (wsContent === swContent) {
          status = "identical";
          details = "No changes";
          countIdentical++;
        } else {
          status = "modified";
          const wsLines = wsContent.split(`
`);
          const swLines = swContent.split(`
`);
          details = `+${Math.max(0, swLines.length - wsLines.length)} -${Math.max(0, wsLines.length - swLines.length)} lines`;
          countModified++;
        }
      }
      const entry = { path: filePath, status, details };
      if (opts.detailed && status === "modified") {
        try {
          const diff = execFileSync("diff", ["-u", wsFile, swFile], { encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] });
          entry.diff = diff.slice(0, 2000);
        } catch (e) {
          const err = e;
          entry.diff = (err.stdout ?? "").slice(0, 2000);
        }
      }
      files.push(entry);
    }
    const output = {
      subWorkspaceName: opts.subWorkspace,
      workspaceDocs,
      subWorkspaceDocs: swDocs,
      detailed: opts.detailed,
      summary: {
        new: countNew,
        modified: countModified,
        identical: countIdentical,
        workspaceOnly: countWsOnly,
        total: countNew + countModified + countIdentical + countWsOnly
      },
      files
    };
    writeAgentJson(output);
  });
}
if (__require.main == __require.module) {
  createConfigDiffCommand().parse();
}
export {
  createConfigDiffCommand
};
