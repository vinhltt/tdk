import { afterEach, describe, expect, it } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CLI = resolve(import.meta.dir, '../src/commands/util/setup-plan.ts');
const PLAN_TEMPLATE = resolve(import.meta.dir, '../../../templates/plan-template.md.tpl');

async function runCli(taskId: string, repo: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const proc = Bun.spawn(['bun', CLI, taskId, '--template', PLAN_TEMPLATE], {
    cwd: repo,
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited,
  ]);
  return { stdout, stderr, exitCode };
}

describe('setup-plan feature folder case', () => {
  let repo: string;

  afterEach(() => {
    if (repo) rmSync(repo, { recursive: true, force: true });
  });

  it('plans into an existing upper-case folder instead of creating a lowercase twin', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-case-'));
    const existing = join(repo, '.specify', 'specs', 'SAMPLE-1');
    mkdirSync(existing, { recursive: true });
    writeFileSync(join(existing, 'spec.md'), '# spec\n', 'utf-8');

    const { exitCode } = await runCli('specs/SAMPLE-1', repo);

    expect(exitCode).toBe(0);
    expect(existsSync(join(existing, 'plan.md'))).toBe(true);
    const twin = join(repo, '.specify', 'specs', 'sample-1');
    if (!existsSync(join(repo, '.specify', 'specs', 'Sample-1'))) expect(existsSync(twin)).toBe(false);
  });

  it('reports folders that differ only by case as an error line, without a stack trace', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-case-'));
    const base = join(repo, '.specify', 'specs');
    mkdirSync(join(base, 'Sample-2'), { recursive: true });
    if (existsSync(join(base, 'SAMPLE-2'))) return; // case-insensitive filesystem
    mkdirSync(join(base, 'SAMPLE-2'));

    const { exitCode, stdout, stderr } = await runCli('specs/sample-2', repo);

    expect(exitCode).toBe(1);
    expect(stderr).toContain('ERROR: Ambiguous feature folder');
    expect(stdout + stderr).not.toContain('at matchDirName');
  });
});
