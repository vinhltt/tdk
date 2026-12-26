// `bun test` at the repo root runs each suite from its own directory. The suites resolve the CLI
// and fixtures from their cwd, read their own bunfig.toml, and one sits under a dot-directory that
// bun skips during discovery, so no single root process can run them. A preload cannot see the
// original CLI arguments, so filters are not forwarded: cd into a suite to filter.
import path from 'node:path';

// Extra arguments per suite. The toolkit suite spawns git, bash and distribute.sh in many tests, and
// CI runs it with the same 30 s per-test timeout; bun's 5 s default fails them on a loaded machine.
const SUITES: Array<[suite: string, args: string[]]> = [
  ['packages/tdk-setup', []],
  ['.specify/scripts/ts', ['--timeout', '30000']],
];
// Set on child runs so the dispatcher stays inert if bun ever resolves this bunfig from a subdirectory.
const CHILD_MARKER = 'TDK_ROOT_TEST_DISPATCH';

// console.error paints every line red on a terminal, so write to stderr directly and color only the
// outcome. Bun.enableANSIColors is false when stderr is piped or NO_COLOR is set.
const paint = (code: number, text: string) => (Bun.enableANSIColors ? `\x1b[${code}m${text}\x1b[0m` : text);
const log = (line: string) => process.stderr.write(`${line}\n`);

if (!process.env[CHILD_MARKER]) {
  log(paint(2, 'Root `bun test` runs every suite in full. To filter, cd into a suite and run `bun test` there.'));
  const results: string[] = [];
  let exitCode = 0;
  for (const [suite, args] of SUITES) {
    log(`\n${paint(1, `=== bun test: ${suite} ===`)}`);
    // bunfig.toml cannot enable worker processes, so the flag has to be passed here.
    const { exitCode: code } = Bun.spawnSync([process.execPath, 'test', '--parallel', ...args], {
      cwd: path.join(import.meta.dir, suite),
      env: { ...process.env, [CHILD_MARKER]: '1' },
      stdio: ['inherit', 'inherit', 'inherit'],
    });
    if (code !== 0) exitCode = code ?? 1;
    results.push(code === 0 ? paint(32, `${suite}: pass`) : paint(31, `${suite}: FAIL (exit ${code})`));
  }
  log(`\n${paint(1, '=== root summary ===')}`);
  log(results.join('\n'));
  process.exit(exitCode);
}
