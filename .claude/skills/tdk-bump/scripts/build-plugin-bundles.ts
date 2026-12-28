// Builds the self-contained plugin script bundles from the TypeScript sources.
// Every plugin under .specify/plugins/ whose SKILL.md files reference ${CLAUDE_PLUGIN_ROOT}/scripts/<rel>.js
// gets its own <plugin>/scripts/ bundle. Plugins without references are left untouched.
// Usage (repo root): bun .claude/skills/tdk-bump/scripts/build-plugin-bundles.ts [--check]
// --check builds into a temp dir and fails when the committed bundles or template copies drift.

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const PLUGINS = ".specify/plugins";
const SRC = ".specify/scripts/ts/src";
const TDK_CORE = `${PLUGINS}/tdk-core`;
const TEMPLATE_COPIES: [from: string, to: string][] = [
  [".specify/templates/plan-template.md.tpl", `${TDK_CORE}/skills/tdk-plan/references/templates/plan-template.md.tpl`],
  [".specify/templates/plan/delegate-routing-template.tpl", `${TDK_CORE}/skills/tdk-plan/references/templates/delegate-routing-template.tpl`],
  [".specify/_shared/skills/dependency-graph-section.md", `${TDK_CORE}/skills/tdk-plan/references/shared/dependency-graph-section.md`],
];
const SCRIPT_REF = /\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/([A-Za-z0-9_./-]+?)\.js\b/g;

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)));
}

/** Maps each plugin with script references in its SKILL.md files to the TypeScript sources to bundle; fails on a missing source. */
export function discoverEntries(root: string): Map<string, string[]> {
  const byPlugin = new Map<string, string[]>();
  const missing: string[] = [];
  const plugins = existsSync(join(root, PLUGINS)) ? readdirSync(join(root, PLUGINS), { withFileTypes: true }) : [];
  for (const plugin of plugins.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) {
    const skillsDir = join(root, PLUGINS, plugin, "skills");
    const entries = new Set<string>();
    for (const skill of listFiles(skillsDir).filter((file) => file.endsWith("/SKILL.md")).sort()) {
      for (const match of readFileSync(join(skillsDir, skill), "utf8").matchAll(SCRIPT_REF)) {
        const source = `${SRC}/${match[1]}.ts`;
        if (existsSync(join(root, source))) entries.add(source);
        else missing.push(`${PLUGINS}/${plugin}/skills/${skill} references scripts/${match[1]}.js but ${source} does not exist`);
      }
    }
    if (entries.size > 0) byPlugin.set(plugin, [...entries].sort());
  }
  if (missing.length > 0) throw new Error(`Missing bundle sources:\n  ${[...new Set(missing)].join("\n  ")}`);
  return byPlugin;
}

/** A shared chunk holding a runtime `__require.main` check means a CLI entry (`import.meta.main` guard) is imported by another module; the check is always true under Node ESM and would start that CLI. */
function assertNoCliEntryInChunks(plugin: string, outdir: string): void {
  const offenders = listFiles(join(outdir, "chunks")).filter((file) => readFileSync(join(outdir, "chunks", file), "utf8").includes("__require.main"));
  if (offenders.length === 0) return;
  throw new Error(
    `Bundle for ${plugin} is unsafe: ${offenders.map((file) => `${PLUGINS}/${plugin}/scripts/chunks/${file}`).join(", ")} contains the runtime main check \`__require.main\`. ` +
      "A CLI entry (a module guarded by import.meta.main) is imported by another module; move the shared code into a library module and import that instead.",
  );
}

/** Writes bundles and template copies under `dest`, mirroring the repo layout; returns the plugins whose scripts/ it manages. */
export async function produce(root: string, dest: string): Promise<string[]> {
  const byPlugin = discoverEntries(root);
  for (const [plugin, entries] of byPlugin) {
    const outdir = join(dest, PLUGINS, plugin, "scripts");
    rmSync(outdir, { recursive: true, force: true });
    const result = await Bun.build({
      entrypoints: entries.map((entry) => join(root, entry)),
      root: join(root, SRC),
      outdir,
      target: "node",
      format: "esm",
      splitting: true,
      naming: { entry: "[dir]/[name].[ext]", chunk: "chunks/[name]-[hash].[ext]", asset: "chunks/[name]-[hash].[ext]" },
    });
    if (!result.success) throw new Error(`Bundle build failed for ${plugin}:\n  ${result.logs.join("\n  ")}`);
    assertNoCliEntryInChunks(plugin, outdir);
  }
  for (const [from, to] of TEMPLATE_COPIES) {
    if (!existsSync(join(root, from))) throw new Error(`Missing template source ${from}`);
    mkdirSync(join(dest, to, ".."), { recursive: true });
    cpSync(join(root, from), join(dest, to));
  }
  return [...byPlugin.keys()];
}

/** Returns repo-relative paths whose committed bytes differ from a fresh build in `fresh`, for the managed plugins only. */
export function findDrift(root: string, fresh: string, plugins: string[]): string[] {
  const paths = new Set<string>(TEMPLATE_COPIES.map(([, to]) => to));
  for (const plugin of plugins) {
    const out = `${PLUGINS}/${plugin}/scripts`;
    for (const base of [root, fresh]) for (const file of listFiles(join(base, out))) paths.add(`${out}/${file}`);
  }
  const read = (base: string, path: string) => (existsSync(join(base, path)) ? readFileSync(join(base, path)) : null);
  return [...paths].sort().filter((path) => {
    const [a, b] = [read(root, path), read(fresh, path)];
    return a === null || b === null || !a.equals(b);
  });
}

async function main(): Promise<void> {
  const root = process.cwd();
  if (!process.argv.includes("--check")) {
    const plugins = await produce(root, root);
    process.stdout.write(`Built script bundles for: ${plugins.join(", ") || "(none)"}\n`);
    return;
  }
  const fresh = mkdtempSync(join(tmpdir(), "plugin-bundles-"));
  try {
    const drift = findDrift(root, fresh, await produce(root, fresh));
    if (drift.length === 0) return void process.stdout.write("Plugin bundles are up to date\n");
    process.stderr.write(`Plugin bundles are out of date; run bun .claude/skills/tdk-bump/scripts/build-plugin-bundles.ts\n  ${drift.join("\n  ")}\n`);
    process.exitCode = 1;
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  });
}
