import { afterEach, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { writeFixtureMarketplace } from "./fixture-marketplace";
import { describeMaintainerTooling } from './maintainer-tooling-platform';

const ROOT = resolve(import.meta.dir, "../../../..");
const TOOLING = ".claude/skills/tdk-bump/scripts";
const TIMEOUT_MS = 60_000;
const ANSI = /\x1B\[[0-?]*[ -/]*[@-~]/g;
const scratchRoots: string[] = [];

interface Fixture {
  scratch: string;
  work: string; // default cwd; holds the source checkout under work/src
  source: string;
  home: string; // stand-in HOME, never the real one
}

interface RunOptions {
  cwd?: string;
  env?: Record<string, string>;
  stdin?: string;
  script?: string;
}

interface RunResult {
  exitCode: number;
  text: string;
  target: string | undefined;
  source: string | undefined;
}

afterEach(() => {
  for (const root of scratchRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture(): Fixture {
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), "tdk-target-path-")));
  scratchRoots.push(scratch);
  const work = join(scratch, "work");
  const source = join(work, "src");
  const home = join(scratch, "home");
  mkdirSync(join(source, ".specify"), { recursive: true });
  mkdirSync(home, { recursive: true });
  cpSync(join(ROOT, "distribute.sh"), join(source, "distribute.sh"));
  cpSync(join(ROOT, TOOLING), join(source, TOOLING), { recursive: true });
  writeFileSync(join(source, "distribute.json"), JSON.stringify({ ship: [".specify/setup.sh"], doNotShip: [] }));
  writeFileSync(join(source, ".specify/setup.sh"), "#!/usr/bin/env bash\necho payload\n");
  writeFixtureMarketplace(source, "1.2.3");
  const gen = Bun.spawnSync({
    cmd: [process.execPath, join(source, TOOLING, "generate-release-manifest.ts"), "--project-root", source, "--write"],
    stdin: "ignore", stdout: "pipe", stderr: "pipe",
  });
  expect(gen.exitCode, `${gen.stdout}\n${gen.stderr}`).toBe(0);
  return { scratch, work, source, home };
}

function baseEnv(f: Fixture): Record<string, string> {
  return { PATH: process.env.PATH ?? "", HOME: f.home };
}

function field(text: string, name: string): string | undefined {
  return text.match(new RegExp(`^\\s*${name}:\\s*(.+?)\\s*$`, "m"))?.[1];
}

// Runs distribute.sh in dry-run mode with an explicit environment, so the host's HOME
// and CDPATH never leak in.
function run(f: Fixture, args: string[], opts: RunOptions = {}): RunResult {
  const result = Bun.spawnSync({
    cmd: ["bash", opts.script ?? join(f.source, "distribute.sh"), ...args, "--dry-run"],
    cwd: opts.cwd ?? f.work,
    env: opts.env ?? baseEnv(f),
    stdin: Buffer.from(opts.stdin ?? ""),
    stdout: "pipe", stderr: "pipe",
  });
  const text = `${result.stdout}\n${result.stderr}`.replace(ANSI, "");
  return { exitCode: result.exitCode, text, target: field(text, "Target"), source: field(text, "Source") };
}

function expectTarget(r: RunResult, target: string): void {
  expect(r.exitCode, r.text).toBe(0);
  expect(r.target, r.text).toBe(target);
}

describeMaintainerTooling("distribute target path resolution", () => {
  test("~/sample-project expands to HOME", () => {
    const f = fixture();
    mkdirSync(join(f.home, "sample-project"));
    expectTarget(run(f, ["~/sample-project"]), join(f.home, "sample-project"));
  }, TIMEOUT_MS);

  test("a bare ~ expands to HOME", () => {
    const f = fixture();
    expectTarget(run(f, ["~"]), f.home);
  }, TIMEOUT_MS);

  test("interactive prompt expands a typed ~/sample-project", () => {
    const f = fixture();
    mkdirSync(join(f.home, "sample-project"));
    const r = run(f, [], { stdin: "~/sample-project\nq\n" });
    expectTarget(r, join(f.home, "sample-project"));
    expect(r.text).not.toContain("Directory not found");
  }, TIMEOUT_MS);

  test("./ and ../ paths resolve against the cwd", () => {
    const f = fixture();
    mkdirSync(join(f.work, "sample-project"));
    mkdirSync(join(f.work, "sub"));
    expectTarget(run(f, ["./sample-project"]), join(f.work, "sample-project"));
    expectTarget(run(f, ["../sample-project"], { cwd: join(f.work, "sub") }), join(f.work, "sample-project"));
  }, TIMEOUT_MS);

  test("CDPATH does not redirect the target or the script directory", () => {
    const f = fixture();
    const decoy = join(f.scratch, "decoy");
    mkdirSync(join(f.work, "sample-project"));
    mkdirSync(join(decoy, "sample-project"), { recursive: true });
    mkdirSync(join(decoy, "src"), { recursive: true });
    const r = run(f, ["sample-project"], { script: "src/distribute.sh", env: { ...baseEnv(f), CDPATH: decoy } });
    expectTarget(r, join(f.work, "sample-project"));
    expect(r.source, r.text).toBe(f.source);
  }, TIMEOUT_MS);

  test("~user, embedded ~ and ./~ are not expanded", () => {
    const f = fixture();
    for (const bad of ["~nouser/x", "~root/x", "a/~/b"]) {
      const r = run(f, [bad]);
      expect(r.exitCode, r.text).toBe(1);
      expect(r.text).toContain(`target directory not found: ${bad}`);
    }
    mkdirSync(join(f.work, "~"));
    expectTarget(run(f, ["./~"]), join(f.work, "~"));
  }, TIMEOUT_MS);

  test("empty or unset HOME leaves ~ untouched and fails", () => {
    const f = fixture();
    const { HOME: _home, ...withoutHome } = baseEnv(f);
    for (const env of [{ ...withoutHome, HOME: "" }, withoutHome]) {
      const r = run(f, ["~/sample-project"], { env });
      expect(r.exitCode, r.text).toBe(1);
      expect(r.text).toContain("target directory not found: ~/sample-project");
    }
  }, TIMEOUT_MS);

  test("a missing path under HOME reports the expanded path", () => {
    const f = fixture();
    const r = run(f, ["~/missing"]);
    expect(r.exitCode, r.text).toBe(1);
    expect(r.text).toContain(`target directory not found: ${join(f.home, "missing")}`);
  }, TIMEOUT_MS);

  test("--help shows the ~ example and is not truncated", () => {
    const f = fixture();
    const result = Bun.spawnSync({
      cmd: ["bash", join(f.source, "distribute.sh"), "--help"],
      cwd: f.work, env: baseEnv(f), stdin: "ignore", stdout: "pipe", stderr: "pipe",
    });
    const text = `${result.stdout}`.replace(ANSI, "");
    expect(result.exitCode).toBe(0);
    expect(text).toContain("~/sample-project");
    expect(text).toContain("--help            Show this help message");
    expect(text).toContain("After a successful sync");
  }, TIMEOUT_MS);
});
