#!/usr/bin/env bun
import { getRepoRoot } from '../../utils/index';
import { parseSetupArgs, runSetupSteps } from './setup-cli';
import { defaultRunner } from './utils/default-command-runner';
import { banner } from './utils/output-helpers';
import { renderOutcome, anyPythonFound } from './utils/render-setup-outcome';
import { probeBarePython } from './steps/bare-python-probe';

function detectOs(): string {
  switch (process.platform) {
    case 'linux': return 'linux';
    case 'darwin': return 'macos';
    case 'win32': return 'windows';
    default: return 'unknown';
  }
}

function detectArch(): string {
  switch (process.arch) {
    case 'x64': return 'amd64';
    case 'arm64': return 'arm64';
    default: return process.arch;
  }
}

async function claudeAvailable(): Promise<boolean> {
  try {
    const proc = Bun.spawn(['claude', '--version'], { stdout: 'pipe', stderr: 'pipe' });
    await proc.exited;
    return proc.exitCode === 0;
  } catch {
    return false;
  }
}

async function repomixAvailable(): Promise<boolean> {
  try {
    const proc = Bun.spawn(['repomix', '--version'], { stdout: 'pipe', stderr: 'pipe' });
    await proc.exited;
    return proc.exitCode === 0;
  } catch {
    return false;
  }
}

async function main() {
  const argv = Bun.argv.slice(2);

  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(`Usage: bun setup.ts [OPTIONS]

Automates TDK setup from .specify/docs/en/guides/setup/setup-guide.md
Smart re-run: skips already-installed components automatically.

OPTIONS:
  --skip-venv     Skip Python venv creation
  --skip-config   Skip config detection verification
  --skip-plugins  Skip plugin marketplace registration
  --force         Force reinstall all (ignore existing state)
  --help          Show this help`);
    process.exit(0);
  }

  const opts = parseSetupArgs(argv);
  const projectRoot = getRepoRoot();
  const ctx = {
    projectRoot,
    os: detectOs(),
    arch: detectArch(),
    venvPath: `${projectRoot}/.venv`,
  };

  process.stdout.write(banner(projectRoot, opts.force));

  const hasClaude = opts.skipPlugins ? false : await claudeAvailable();
  const hasRepomix = await repomixAvailable();
  const results = await runSetupSteps(opts, ctx, defaultRunner, { claudeAvailable: hasClaude });
  const barePython = await probeBarePython(defaultRunner);

  const outcome = renderOutcome({
    results,
    python: {
      anyFound: anyPythonFound(Bun.env.TDK_OPTIONAL_PYTHON_STATUS, results),
      ...barePython,
    },
    claudeFound: hasClaude,
    repomixFound: hasRepomix,
  });
  process.stdout.write(outcome.text);
  process.exit(outcome.exitCode);
}

main().catch((err) => {
  process.stderr.write(`Setup failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
