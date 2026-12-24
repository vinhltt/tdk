import { afterEach, describe, expect, it } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CLI = resolve(import.meta.dir, '../src/commands/util/setup-plan.ts');

async function runCli(repo: string, args: string[] = []): Promise<{ stderr: string; exitCode: number }> {
  const proc = Bun.spawn(['bun', CLI, 'sample-1', ...args], {
    cwd: repo,
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
  const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
  return { stderr, exitCode };
}

describe('setup-plan template resolution', () => {
  let repo: string;
  const planPath = () => join(repo, '.specify', 'feature', 'sample-1', 'plan.md');

  function writeTemplate(path: string, content: string): void {
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content, 'utf-8');
  }

  afterEach(() => {
    if (repo) rmSync(repo, { recursive: true, force: true });
  });

  it('prefers the project override over --template', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-template-'));
    writeTemplate(join(repo, '.specify', 'templates', 'plan-template.md.tpl'), '# override\n');
    writeTemplate(join(repo, 'bundled.tpl'), '# bundled\n');

    const { exitCode } = await runCli(repo, ['--template', join(repo, 'bundled.tpl')]);

    expect(exitCode).toBe(0);
    expect(readFileSync(planPath(), 'utf-8')).toBe('# override\n');
  });

  it('uses --template when the project has no override', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-template-'));
    writeTemplate(join(repo, 'bundled.tpl'), '# bundled\n');

    const { exitCode } = await runCli(repo, ['--template', join(repo, 'bundled.tpl')]);

    expect(exitCode).toBe(0);
    expect(readFileSync(planPath(), 'utf-8')).toBe('# bundled\n');
  });

  it('exits 1 without creating plan.md when neither template exists', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-template-'));

    const { exitCode, stderr } = await runCli(repo, ['--template', join(repo, 'missing.tpl')]);

    expect(exitCode).toBe(1);
    expect(stderr).toContain('plan template not found');
    expect(existsSync(planPath())).toBe(false);
    expect(existsSync(join(repo, '.specify', 'feature', 'sample-1'))).toBe(false);
  });

  it('skips the copy without a template when plan.md already exists', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-template-'));
    writeTemplate(planPath(), '# existing\n');

    const { exitCode } = await runCli(repo);

    expect(exitCode).toBe(0);
    expect(readFileSync(planPath(), 'utf-8')).toBe('# existing\n');
  });

  it('requires a template for --force even when plan.md exists', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-template-'));
    writeTemplate(planPath(), '# existing\n');

    const { exitCode } = await runCli(repo, ['--force']);

    expect(exitCode).toBe(1);
    expect(readFileSync(planPath(), 'utf-8')).toBe('# existing\n');
  });

  it('rejects a --template that is not a regular file before any write', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-template-'));
    mkdirSync(join(repo, 'template-dir'));

    const { exitCode } = await runCli(repo, ['--template', join(repo, 'template-dir')]);

    expect(exitCode).toBe(1);
    expect(existsSync(join(repo, '.specify', 'feature', 'sample-1'))).toBe(false);
  });

  it('exits 1 without creating plan.md when no template is given at all', async () => {
    repo = mkdtempSync(join(tmpdir(), 'setup-plan-template-'));

    const { exitCode } = await runCli(repo);

    expect(exitCode).toBe(1);
    expect(existsSync(planPath())).toBe(false);
  });
});
