import {
  Command
} from "../../chunks/diff-1q4nf3wh.js";
import {
  __require,
  hostOf,
  subWorkspaceDocsDir,
  detectConfig,
  writeAgentJson
} from "../../chunks/diff-hsqbzzbj.js";
import"../../chunks/diff-43z4hs84.js";

// .specify/scripts/ts/src/commands/sub-workspace/docs.ts
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

// .specify/scripts/ts/src/commands/sub-workspace/types.ts
var EXPECTED_DOC_FILES = [
  "README.md",
  "architecture.md",
  "interfaces.md",
  "data-flow.md",
  "engineering.md"
];

class DocsError extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = "DocsError";
  }
}

// .specify/scripts/ts/src/commands/sub-workspace/repomix-pack.ts
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
function ensureRepomixOnPath() {
  const probe = spawnSync("repomix", ["--version"], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf-8"
  });
  if (probe.status !== 0) {
    throw new DocsError("MISSING_BIN", "repomix not found on PATH. Install: npm install -g repomix");
  }
}
function parseTokenCount(output) {
  const match = output.match(/Total\s+Tokens?\s*:\s*([\d,]+)/i);
  if (!match)
    return -1;
  const num = parseInt((match[1] ?? "").replace(/,/g, ""), 10);
  return Number.isFinite(num) ? num : -1;
}
function runRepomixPack(opts) {
  mkdirSync(dirname(opts.outputPath), { recursive: true });
  const result = spawnSync("repomix", [opts.scope, "--style", "markdown", "--token-count-tree", "-o", opts.outputPath], { stdio: ["ignore", "pipe", "pipe"], encoding: "utf-8" });
  const combined = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (combined)
    process.stderr.write(combined);
  if (result.status !== 0) {
    throw new DocsError("MISSING_PATH", `repomix failed for ${opts.scope} (status ${result.status})`);
  }
  return {
    packedFile: opts.outputPath,
    tokenCount: parseTokenCount(combined)
  };
}

// .specify/scripts/ts/src/commands/sub-workspace/docs.ts
function validateDocsArgs(args) {
  const hasName = typeof args.subWorkspace === "string" && args.subWorkspace.length > 0;
  const hasAll = !!args.all;
  if (hasName && hasAll) {
    throw new DocsError("INVALID_ARGS", "--sub-workspace and --all are mutually exclusive");
  }
  if (!hasName && !hasAll) {
    throw new DocsError("NO_ARGS", "one of --sub-workspace <name> or --all is required");
  }
  if (hasName) {
    return { mode: "single", name: args.subWorkspace, force: !!args.force };
  }
  return { mode: "all", force: !!args.force };
}
function resolveTargets(resolved, cwd) {
  const cfg = detectConfig({ configAnchor: hostOf(cwd ?? process.cwd()) ?? undefined, cwd });
  if (!cfg.configFound) {
    throw new DocsError("CONFIG_NOT_FOUND", "No .specify config found in ancestor directories");
  }
  const list = cfg.subWorkspaces;
  if (list.length === 0) {
    throw new DocsError("EMPTY_CONFIG", "No sub-workspaces configured. Run /tdk-sub-workspace-init first.");
  }
  const selected = resolved.mode === "all" ? list : (() => {
    const found = list.find((sw) => sw.name === resolved.name);
    if (!found) {
      const available = list.map((s) => s.name).join(", ");
      throw new DocsError("UNKNOWN_SW", `Sub-workspace "${resolved.name}" not found. Available: ${available}`);
    }
    return [found];
  })();
  const targets = selected.map((sw) => {
    const absRoot = resolve(cfg.workspaceRoot, sw.path);
    if (!existsSync(absRoot)) {
      throw new DocsError("MISSING_PATH", `Sub-workspace "${sw.name}" path "${sw.path}" does not exist on disk`);
    }
    const outputDir = subWorkspaceDocsDir(cfg.workspaceRoot, cfg.docsPath, sw.name);
    return { name: sw.name, wsPath: sw.path, absRoot, outputDir };
  });
  return { workspaceRoot: cfg.workspaceRoot, docsPath: cfg.docsPath, targets };
}
function scanExistingDocs(outputDir) {
  if (!existsSync(outputDir))
    return [];
  const entries = readdirSync(outputDir, { withFileTypes: true });
  const present = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
  return EXPECTED_DOC_FILES.filter((f) => present.has(f));
}
function computeMode(existingFiles, force) {
  if (force)
    return "force";
  return existingFiles.length === 0 ? "init" : "update";
}
function runDocs(args, deps = {}, cwd) {
  let resolved;
  try {
    resolved = validateDocsArgs(args);
  } catch (e) {
    if (e instanceof DocsError)
      return { ok: false, error: e.message, code: e.code };
    throw e;
  }
  let plan;
  try {
    plan = resolveTargets(resolved, cwd);
  } catch (e) {
    if (e instanceof DocsError)
      return { ok: false, error: e.message, code: e.code };
    throw e;
  }
  const ensureBin = deps.ensureBin ?? ensureRepomixOnPath;
  const pack = deps.pack ?? runRepomixPack;
  try {
    ensureBin();
  } catch (e) {
    if (e instanceof DocsError)
      return { ok: false, error: e.message, code: e.code };
    throw e;
  }
  const cacheDir = resolve(plan.workspaceRoot, ".specify/cache/tdk-docs");
  const targets = [];
  const warnings = [];
  for (const t of plan.targets) {
    const packedFile = join(cacheDir, `${t.name}.md`);
    let tokenCount = -1;
    try {
      const r = pack({ scope: t.absRoot, outputPath: packedFile });
      tokenCount = r.tokenCount;
    } catch (e) {
      if (e instanceof DocsError)
        return { ok: false, error: e.message, code: e.code };
      throw e;
    }
    if (tokenCount > 1e5) {
      warnings.push(`${t.name}: pack >${1e5} tokens (${tokenCount}); consider narrowing the sub-workspace root, or pack a subset with 'tdk scout --scope <dir> --include <patterns>'`);
    }
    const existingFiles = scanExistingDocs(t.outputDir);
    targets.push({
      name: t.name,
      wsPath: t.wsPath,
      outputDir: t.outputDir,
      packedFile,
      tokenCount,
      mode: computeMode(existingFiles, resolved.force),
      existingFiles
    });
  }
  return {
    ok: true,
    targets,
    cleanupCandidates: [cacheDir],
    warnings
  };
}
function createDocsCommand() {
  return new Command("docs").description("Pack each target sub-workspace via repomix and emit JSON plan for tdk-docs-writer agent.").option("--sub-workspace <name>", "target single sub-workspace by name").option("--all", "target every entry in config.subWorkspaces[]", false).option("--force", "force overwrite mode for all targets", false).action((opts) => {
    const envelope = runDocs({
      subWorkspace: opts["subWorkspace"],
      all: opts["all"],
      force: opts["force"]
    });
    writeAgentJson(envelope);
    if (!envelope.ok)
      process.exit(1);
  });
}
if (__require.main == __require.module) {
  createDocsCommand().parse();
}
export {
  computeMode,
  createDocsCommand,
  resolveTargets,
  runDocs,
  scanExistingDocs,
  validateDocsArgs
};
