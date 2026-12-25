import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { StepResult, SetupOptions, SetupContext, CommandRunner } from '../types';

export interface PythonVenvOverrides {
  venvPythonExists?: boolean;
  setupScriptExists?: boolean;
  venvBackupExists?: boolean;
}

export interface PythonVenvResult extends StepResult {
  resolvedPythonPath?: string;
}

export async function runPythonVenv(
  opts: SetupOptions,
  ctx: SetupContext,
  runner: CommandRunner,
  overrides?: PythonVenvOverrides,
): Promise<PythonVenvResult> {
  if (opts.skipVenv) return { status: 'skipped', message: 'Skipped (--skip-venv)' };

  const resolvedPath = overrides?.venvPythonExists !== undefined
    ? (overrides.venvPythonExists ? join(ctx.venvPath, 'bin/python') : undefined)
    : (detectVenvPythonSync(ctx.venvPath) ?? await detectVenvPython(ctx.venvPath, runner));

  // A leftover backup means an earlier rebuild stopped before it finished, so
  // the current .venv may be partial even when its imports work. The script
  // decides which of the two venvs to keep.
  const venvBackupExists = overrides?.venvBackupExists ?? existsSync(`${ctx.venvPath}.tdk-bak`);

  if (!opts.force && resolvedPath && !venvBackupExists) {
    const imports = await checkImports(resolvedPath, runner);
    if (imports) return { status: 'pass', message: 'Already installed (venv exists, imports OK)', resolvedPythonPath: resolvedPath };
  }

  const setupScriptPath = `${ctx.projectRoot}/.specify/scripts/bash/setup-python-venv.sh`;
  const setupScriptExists = overrides?.setupScriptExists
    ?? existsSync(setupScriptPath);

  // A missing script means a broken payload, not a Python problem, so it stays a failure.
  if (!setupScriptExists) return { status: 'fail', message: 'setup-python-venv.sh not found' };

  const { exitCode } = await runner.run('bash', [
    setupScriptPath,
  ]);

  if (exitCode === 0) {
    const newPath = detectVenvPythonSync(ctx.venvPath);
    return { status: 'pass', message: 'Python venv created', resolvedPythonPath: newPath ?? undefined, pythonFound: true };
  }

  return venvFailure(exitCode);
}

/** Exit codes of setup-python-venv.sh; the script prints the reason on stderr. */
const EXIT_PYTHON_MISSING = 3;
const EXIT_PYTHON_WITHOUT_VENV = 5;

function venvFailure(exitCode: number): PythonVenvResult {
  if (exitCode === EXIT_PYTHON_MISSING) {
    return { status: 'warn', message: 'Python 3.8+ not found (optional) — see Manual Setup Steps', pythonFound: false };
  }
  if (exitCode === EXIT_PYTHON_WITHOUT_VENV) {
    return { status: 'warn', message: 'Python found but venv/ensurepip missing — install python3-venv', pythonFound: true };
  }
  return {
    status: 'warn',
    message: `venv setup failed (exit ${exitCode}) — any previous .venv was kept; see error above`,
    pythonFound: true,
  };
}

const VENV_PYTHON_SUFFIXES = ['bin/python', 'Scripts/python.exe'];

function detectVenvPythonSync(venvPath: string): string | undefined {
  for (const suffix of VENV_PYTHON_SUFFIXES) {
    const full = join(venvPath, suffix);
    if (existsSync(full)) return full;
  }
  return undefined;
}

async function detectVenvPython(venvPath: string, runner: CommandRunner): Promise<string | undefined> {
  for (const suffix of VENV_PYTHON_SUFFIXES) {
    const full = join(venvPath, suffix);
    const { exitCode } = await runner.run('test', ['-f', full]);
    if (exitCode === 0) return full;
  }
  return undefined;
}

async function checkImports(pythonPath: string, runner: CommandRunner): Promise<boolean> {
  const { exitCode } = await runner.run(pythonPath, ['-c', 'import requests, dotenv, yaml, git']);
  return exitCode === 0;
}
