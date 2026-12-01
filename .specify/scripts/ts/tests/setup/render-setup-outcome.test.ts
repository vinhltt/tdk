import { describe, it, expect } from 'bun:test';
import { renderOutcome, anyPythonFound } from '../../src/commands/setup/utils/render-setup-outcome';
import type { StepEntry } from '../../src/commands/setup/setup-cli';
import type { StepResult } from '../../src/commands/setup/types';
import type { PythonAvailability } from '../../src/commands/setup/utils/output-helpers';

const ALL_PYTHON_OK: PythonAvailability = { anyFound: true, bareOk: true, yamlOk: true };

function plain(text: string): string {
  return text.replace(/\x1b\[[0-9;]*m/g, '');
}

function entries(...results: StepResult[]): StepEntry[] {
  return results.map((result, index) => ({ label: `Step ${index}:`, result }));
}

function render(results: StepEntry[], python: PythonAvailability = ALL_PYTHON_OK) {
  const outcome = renderOutcome({ results, python, claudeFound: true, repomixFound: true });
  return { ...outcome, text: plain(outcome.text) };
}

describe('renderOutcome', () => {
  it('a venv warning without failures exits 0 and says complete with warnings', () => {
    const outcome = render(entries(
      { status: 'warn', message: 'Python 3.8+ not found (optional) — see Manual Setup Steps' },
      { status: 'pass', message: 'ok' },
    ));
    expect(outcome.exitCode).toBe(0);
    expect(outcome.text).toContain('! Python 3.8+ not found (optional)');
    expect(outcome.text).toContain('! WARN');
    expect(outcome.text).toContain('complete with warnings');
  });

  it('a failure exits 1', () => {
    const outcome = render(entries({ status: 'fail', message: 'setup-python-venv.sh not found' }));
    expect(outcome.exitCode).toBe(1);
    expect(outcome.text).toContain('Some steps failed');
  });

  it('all passes print the plain success line', () => {
    const outcome = render(entries({ status: 'pass', message: 'ok' }, { status: 'skipped', message: 'skip' }));
    expect(outcome.exitCode).toBe(0);
    expect(outcome.text).toContain('Automated setup complete! Follow manual steps above to finish.');
    expect(outcome.text).not.toContain('with warnings');
  });

  it('--skip-venv with no Python anywhere lists Install Python, not Make python available', () => {
    const results = entries({ status: 'skipped', message: 'Skipped (--skip-venv)' });
    const outcome = render(results, { anyFound: anyPythonFound('missing', results), bareOk: false, yamlOk: false });
    expect(outcome.text).toContain('Install Python 3.8+ (optional)');
    expect(outcome.text).not.toContain('Make the `python` command available');
  });
});

describe('anyPythonFound', () => {
  const venvWarned = entries({ status: 'warn', pythonFound: false });

  it('trusts the status exported by setup.sh first', () => {
    expect(anyPythonFound('found', venvWarned)).toBe(true);
    expect(anyPythonFound('no-venv', venvWarned)).toBe(true);
    expect(anyPythonFound('declined', entries({ status: 'pass', pythonFound: true }))).toBe(false);
    expect(anyPythonFound('missing', entries({ status: 'pass', pythonFound: true }))).toBe(false);
  });

  it('falls back to the venv step when setup.sh exported nothing', () => {
    expect(anyPythonFound(undefined, venvWarned)).toBe(false);
    expect(anyPythonFound(undefined, entries({ status: 'pass', pythonFound: true }))).toBe(true);
  });

  it('is undefined when nothing could tell', () => {
    expect(anyPythonFound(undefined, entries({ status: 'skipped' }))).toBeUndefined();
  });
});
