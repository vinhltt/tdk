import type { StepResult, StepStatus, CommandRunner } from '../types';

export interface PythonImportsInput {
  venvPythonPath: string;
  venvStepStatus: StepStatus;
  importsAlreadyVerified: boolean;
}

// Python is optional, so a missing interpreter or package only warns.
export async function runPythonImports(
  runner: CommandRunner,
  input: PythonImportsInput,
): Promise<StepResult> {
  if (input.importsAlreadyVerified) {
    return { status: 'pass', message: 'Already verified (from venv step)' };
  }

  const venvUnavailable = input.venvStepStatus === 'fail' || input.venvStepStatus === 'warn';
  if (venvUnavailable || (input.venvStepStatus === 'skipped' && !input.venvPythonPath)) {
    return { status: 'skipped', message: 'Skipped — venv not available' };
  }

  if (!input.venvPythonPath) {
    return { status: 'warn', message: 'venv Python not found' };
  }

  const { exitCode } = await runner.run(input.venvPythonPath, ['-c', 'import requests, dotenv, yaml, git']);
  if (exitCode === 0) return { status: 'pass', message: 'All required packages available' };

  return { status: 'warn', message: 'Import check failed — some packages missing' };
}
