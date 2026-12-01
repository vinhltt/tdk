export type StepStatus = 'pass' | 'warn' | 'fail' | 'skipped';

export interface StepResult {
  status: StepStatus;
  message?: string;
  /** Set by the venv step once it knows whether any Python 3.8+ exists. */
  pythonFound?: boolean;
}

export interface SetupOptions {
  skipVenv: boolean;
  skipConfig: boolean;
  skipPlugins: boolean;
  force: boolean;
}

export interface SetupContext {
  projectRoot: string;
  os: string;
  arch: string;
  venvPath: string;
}

export interface CommandRunOptions {
  cwd?: string;
  /** Merged over the parent environment for this command only. */
  env?: Record<string, string>;
  /** Drop the command's stderr instead of passing it to the terminal. */
  quiet?: boolean;
}

export interface CommandRunner {
  run(cmd: string, args: string[], opts?: CommandRunOptions): Promise<{ stdout: string; exitCode: number }>;
}
