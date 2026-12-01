import { describe, it, expect } from 'bun:test';
import { probeBarePython } from '../../src/commands/setup/steps/bare-python-probe';
import type { CommandRunner, CommandRunOptions } from '../../src/commands/setup/types';

function runnerReturning(exitCode: number, seen: CommandRunOptions[] = []): CommandRunner {
  return {
    async run(_cmd, _args, opts) {
      seen.push(opts ?? {});
      return { stdout: '', exitCode };
    },
  };
}

describe('probeBarePython', () => {
  it('exit 0 → python and PyYAML available', async () => {
    expect(await probeBarePython(runnerReturning(0))).toEqual({ bareOk: true, yamlOk: true });
  });

  it('exit 12 → python available, PyYAML missing', async () => {
    expect(await probeBarePython(runnerReturning(12))).toEqual({ bareOk: true, yamlOk: false });
  });

  it('exit 10 (too old) → neither', async () => {
    expect(await probeBarePython(runnerReturning(10))).toEqual({ bareOk: false, yamlOk: false });
  });

  it('a Windows Store alias exit code → neither', async () => {
    expect(await probeBarePython(runnerReturning(9009))).toEqual({ bareOk: false, yamlOk: false });
  });

  it('runner throws ENOENT → neither', async () => {
    const runner: CommandRunner = {
      async run() {
        throw Object.assign(new Error('spawn python ENOENT'), { code: 'ENOENT' });
      },
    };
    expect(await probeBarePython(runner)).toEqual({ bareOk: false, yamlOk: false });
  });

  it('runs `python` once with automatic install disabled and stderr dropped', async () => {
    const seen: CommandRunOptions[] = [];
    const commands: string[] = [];
    const runner: CommandRunner = {
      async run(cmd, _args, opts) {
        commands.push(cmd);
        seen.push(opts ?? {});
        return { stdout: '', exitCode: 0 };
      },
    };
    await probeBarePython(runner);
    expect(commands).toEqual(['python']);
    expect(seen[0]?.env?.PYTHON_MANAGER_AUTOMATIC_INSTALL).toBe('false');
    expect(seen[0]?.quiet).toBe(true);
  });
});
