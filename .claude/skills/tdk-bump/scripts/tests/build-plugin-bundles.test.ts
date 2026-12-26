// Tests for build-plugin-bundles.ts — builds a fixture repo and runs the output under Node 22.

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describeMaintainerTooling } from './maintainer-tooling-platform';
import { COPY_TARGETS } from "../build-plugin-bundles";

const SCRIPT = resolve(import.meta.dir, "..", "build-plugin-bundles.ts");
const NODE22 = process.env.TDK_NODE22_BIN ?? "node";
const PLUGIN = ".specify/plugins/tdk-core";
const SKILL = `${PLUGIN}/skills/sample/SKILL.md`;
const HELLO = ".specify/scripts/ts/src/commands/util/hello.ts";
const BUNDLE = `${PLUGIN}/scripts/commands/util/hello.js`;
const UTILS_SKILL = ".specify/plugins/tdk-utils/skills/sample/SKILL.md";
const UTILS_BUNDLE = ".specify/plugins/tdk-utils/scripts/commands/util/ping.js";
const FILE_COPY = `${PLUGIN}/skills/tdk-plan/references/templates/plan-template.md.tpl`;
const OTHER_COPY = `${PLUGIN}/skills/tdk-plan/references/templates/delegate-routing-template.tpl`;
const DIR_COPY = ".specify/plugins/tdk-epic/skills/tdk-epic-hld/references/templates/high-level-design";

let repo: string;

function put(rel: string, content: string): void {
  mkdirSync(dirname(join(repo, rel)), { recursive: true });
  writeFileSync(join(repo, rel), content);
}

function skillRef(rel: string): string {
  return `Run \`node "\${CLAUDE_PLUGIN_ROOT}/scripts/${rel}.js"\`.\n`;
}

async function run(...args: string[]): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const proc = Bun.spawn(["bun", SCRIPT, ...args], { cwd: repo, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, exitCode };
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "build-plugin-bundles-"));
  put(SKILL, skillRef("commands/util/hello"));
  put(HELLO, 'import { greet } from "../../lib/greet";\nprocess.stdout.write(greet("sample"));\n');
  put(UTILS_SKILL, skillRef("commands/util/ping"));
  put(".specify/scripts/ts/src/commands/util/ping.ts", 'import { greet } from "../../lib/greet";\nprocess.stdout.write(greet("ping"));\n');
  put(".specify/scripts/ts/src/lib/greet.ts", 'export const greet = (name: string) => `hello ${name}\\n`;\n');
  for (const [from] of COPY_TARGETS) {
    if (from.endsWith("/")) put(`${from}top.md`, `${from}\n`), put(`${from}nested/deep.md`, "deep\n");
    else put(from, `${from}\n`);
  }
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describeMaintainerTooling("build-plugin-bundles", () => {
  test("build writes each plugin's own bundle and every table copy, directories recursively", async () => {
    const result = await run();
    expect(result.exitCode).toBe(0);
    expect(existsSync(join(repo, BUNDLE))).toBe(true);
    expect(existsSync(join(repo, UTILS_BUNDLE))).toBe(true);
    expect(existsSync(join(repo, BUNDLE.replace("tdk-core", "tdk-utils")))).toBe(false);
    for (const [from, to] of COPY_TARGETS) {
      if (!from.endsWith("/")) expect(readFileSync(join(repo, to), "utf8")).toBe(`${from}\n`);
    }
    expect(readFileSync(join(repo, FILE_COPY), "utf8")).toBe(".specify/templates/plan-template.md.tpl\n");
    expect(readFileSync(join(repo, DIR_COPY, "nested/deep.md"), "utf8")).toBe("deep\n");
  });

  test("built bundle runs under Node 22", async () => {
    await run();
    const proc = Bun.spawn([NODE22, join(repo, BUNDLE)], { stdout: "pipe", stderr: "pipe" });
    const [stdout, exitCode] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
    expect(exitCode).toBe(0);
    expect(stdout).toBe("hello sample\n");
  });

  test("rebuild replaces old output so removed entries disappear", async () => {
    put(HELLO.replace("hello", "bye"), 'process.stdout.write("bye");\n');
    put(SKILL, skillRef("commands/util/hello") + skillRef("commands/util/bye"));
    await run();
    expect(existsSync(join(repo, BUNDLE.replace("hello", "bye")))).toBe(true);
    put(SKILL, skillRef("commands/util/hello"));
    await run();
    expect(existsSync(join(repo, BUNDLE.replace("hello", "bye")))).toBe(false);
  });

  test("build is deterministic", async () => {
    await run();
    const first = readFileSync(join(repo, BUNDLE));
    rmSync(join(repo, PLUGIN, "scripts"), { recursive: true });
    await run();
    expect(readFileSync(join(repo, BUNDLE)).equals(first)).toBe(true);
  });

  test("plugins without references keep their scripts dir and are ignored by --check", async () => {
    put(".specify/plugins/tdk-other/skills/plain/SKILL.md", "no script references\n");
    put(".specify/plugins/tdk-other/scripts/keep.js", "// hand written\n");
    await run();
    expect(readFileSync(join(repo, ".specify/plugins/tdk-other/scripts/keep.js"), "utf8")).toBe("// hand written\n");
    expect((await run("--check")).exitCode).toBe(0);
  });

  test("--check lists a drifted bundle of the second plugin", async () => {
    await run();
    writeFileSync(join(repo, UTILS_BUNDLE), "// stale\n");
    const result = await run("--check");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(UTILS_BUNDLE);
    expect(result.stderr).not.toContain(BUNDLE);
  });

  test("--check passes right after a build", async () => {
    await run();
    const result = await run("--check");
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
  });

  test("--check lists drifted bundle after a source edit", async () => {
    await run();
    writeFileSync(join(repo, HELLO), 'process.stdout.write("changed");\n');
    const result = await run("--check");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(BUNDLE);
  });

  test("--check lists a drifted template copy and leaves the committed files untouched", async () => {
    await run();
    writeFileSync(join(repo, FILE_COPY), "stale\n");
    const result = await run("--check");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(FILE_COPY);
    expect(result.stderr).not.toContain(OTHER_COPY);
    expect(readFileSync(join(repo, FILE_COPY), "utf8")).toBe("stale\n");
  });

  test("--check flags a stale file inside an owned copy directory and a missing copy; a build removes the stale file", async () => {
    await run();
    put(`${DIR_COPY}/old.md`, "removed upstream\n");
    rmSync(join(repo, OTHER_COPY));
    const result = await run("--check");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(`${DIR_COPY}/old.md`);
    expect(result.stderr).toContain(OTHER_COPY);
    await run();
    expect(existsSync(join(repo, DIR_COPY, "old.md"))).toBe(false);
    expect((await run("--check")).exitCode).toBe(0);
  });

  test("fails with a clear message when a copy table source is missing", async () => {
    rmSync(join(repo, ".specify/templates/spec-template.md.tpl"));
    const result = await run();
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Missing copy source .specify/templates/spec-template.md.tpl");
  });

  test("fails with a clear message when a referenced entry has no source", async () => {
    put(SKILL, skillRef("commands/util/hello") + skillRef("commands/util/ghost"));
    const result = await run();
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("scripts/commands/util/ghost.js");
    expect(result.stderr).toContain(".specify/scripts/ts/src/commands/util/ghost.ts");
    expect(existsSync(join(repo, BUNDLE))).toBe(false);
  });
  test("fails when a CLI entry guarded by import.meta.main is imported by another entry", async () => {
    const entries = ".specify/scripts/ts/src/commands/util";
    put(SKILL, skillRef("commands/util/hello") + skillRef("commands/util/cli-a") + skillRef("commands/util/cli-b"));
    put(`${entries}/cli-a.ts`, 'export const shared = 1;\nif (import.meta.main) process.stdout.write("cli-a");\n');
    put(`${entries}/cli-b.ts`, 'import { shared } from "./cli-a";\nprocess.stdout.write(String(shared));\n');
    const result = await run();
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(`${PLUGIN}/scripts/chunks/`);
    expect(result.stderr).toContain("__require.main");
    expect(result.stderr).toContain("CLI entry");
  });
});
