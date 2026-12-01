import type { CommandRunner } from '../types';

export const defaultRunner: CommandRunner = {
  async run(cmd, args, opts) {
    const proc = Bun.spawn([cmd, ...args], {
      cwd: opts?.cwd,
      env: opts?.env ? { ...process.env, ...opts.env } : undefined,
      stdout: 'pipe',
      stderr: opts?.quiet ? 'ignore' : 'inherit',
    });
    const stdout = await new Response(proc.stdout).text();
    const exitCode = await proc.exited;
    return { stdout: stdout.trim(), exitCode };
  },
};
