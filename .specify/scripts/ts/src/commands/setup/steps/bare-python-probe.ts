import type { CommandRunner } from '../types';

export interface BarePythonState {
  /** `python` runs and is 3.8+. Several skills call this exact command. */
  bareOk: boolean;
  /** That `python` can import PyYAML, which tdk-test-api-plan needs. */
  yamlOk: boolean;
}

const EXIT_TOO_OLD = 10;
const EXIT_NO_YAML = 12;

const PROBE = [
  'import sys',
  `if sys.version_info < (3, 8): sys.exit(${EXIT_TOO_OLD})`,
  'try:',
  '    import yaml',
  'except ImportError:',
  `    sys.exit(${EXIT_NO_YAML})`,
].join('\n');

/**
 * Checks the bare `python` command the skills call. Automatic install by the
 * Python install manager is disabled so the probe never installs a runtime, and
 * stderr is dropped so a Store alias message does not print outside any step.
 */
export async function probeBarePython(runner: CommandRunner): Promise<BarePythonState> {
  try {
    const { exitCode } = await runner.run('python', ['-c', PROBE], {
      env: { PYTHON_MANAGER_AUTOMATIC_INSTALL: 'false' },
      quiet: true,
    });
    if (exitCode === 0) return { bareOk: true, yamlOk: true };
    if (exitCode === EXIT_NO_YAML) return { bareOk: true, yamlOk: false };
    return { bareOk: false, yamlOk: false };
  } catch {
    // Bun.spawn throws when `python` is not on PATH.
    return { bareOk: false, yamlOk: false };
  }
}
