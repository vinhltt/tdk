import { describe, it, expect, afterEach } from 'bun:test';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

/**
 * Tests for the optional-Python helper and setup-python-venv.sh.
 *
 * Isolation is load-bearing: the environment is rebuilt from scratch, PATH holds
 * only a stub directory plus symlinks to the few coreutils the scripts need, and
 * every tool that could reach the network, a package manager or a real Python is
 * a stub that records its calls and fails unless a test configures it.
 */

const SPECIFY_DIR = path.resolve(import.meta.dir, '../../../..');
const HELPER_SOURCE = path.join(SPECIFY_DIR, 'scripts/bash/resolve-or-install-optional-python.sh');
const VENV_SCRIPT_SOURCE = path.join(SPECIFY_DIR, 'scripts/bash/setup-python-venv.sh');
const SETUP_SH_SOURCE = path.join(SPECIFY_DIR, 'setup.sh');
const IS_WINDOWS = process.platform === 'win32';

/**
 * Git Bash, located from PATH. Its directory holds msys-2.0.dll, which tells it apart from the WSL
 * launcher in System32 that is also called bash.exe.
 */
function gitBashExe(): string {
  const found = Bun.which('bash');
  if (!found || !fs.existsSync(path.join(path.dirname(found), 'msys-2.0.dll'))) {
    throw new Error(`Git Bash not found on PATH (found: ${found ?? 'nothing'})`);
  }
  return found;
}

/** The bash this test spawns as a native process. */
const BASH_EXE = IS_WINDOWS ? gitBashExe() : fs.existsSync('/usr/bin/bash') ? '/usr/bin/bash' : '/bin/bash';
/** The same bash as a script names it, in a shebang or on a command line. */
const REAL_BASH = IS_WINDOWS ? '/usr/bin/bash' : BASH_EXE;
const SCRIPT_BIN = '/usr/bin/script';
/** Host tools that feed a TTY reply to `script`; outside the sandbox PATH, so never logged as calls. */
const HOST_SH = '/bin/sh';
const HOST_CAT = ['/bin/cat', '/usr/bin/cat'].find((candidate) => fs.existsSync(candidate)) ?? 'cat';
/** Printed on the pty once the command under test exits; stripped from the output. */
const TTY_DONE = '__TDK_TTY_COMMAND_DONE__';

const CORE_TOOLS = ['cat', 'dirname', 'rm', 'mv', 'mkdir', 'mktemp', 'sha256sum', 'timeout', 'chmod', 'wc'];
const SENSITIVE_TOOLS = [
  'sudo', 'apt-get', 'apt-cache', 'dnf', 'brew', 'winget', 'curl', 'cygpath', 'id', 'uname', 'python', 'python3', 'py', 'bun',
];
const SHELL_MODES = ['set -euo pipefail', 'set -e'];

/**
 * A native path as the scripts see it. Git Bash names `C:\x\y` as `/c/x/y`, which is also what
 * `pwd` prints there; a backslash inside a script would be read as an escape by printf. POSIX paths
 * are returned unchanged.
 */
function shPath(nativePath: string): string {
  if (!IS_WINDOWS) return nativePath;
  const drive = /^([A-Za-z]):[\\/](.*)$/.exec(nativePath);
  const rest = (drive ? drive[2]! : nativePath).replace(/\\/g, '/');
  return drive ? `/${drive[1]!.toLowerCase()}/${rest}` : rest;
}

interface Sandbox {
  root: string;
  proj: string;
  bin: string;
  log: string;
  helper: string;
  venvScript: string;
}

const sandboxes: string[] = [];

afterEach(() => {
  for (const dir of sandboxes.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function makeSandbox(): Sandbox {
  // Real path: on Windows tmpdir() is an 8.3 name, while `pwd` in the scripts prints the long one.
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'tdk-optional-python-')));
  sandboxes.push(root);
  const proj = path.join(root, 'proj');
  const bashDir = path.join(proj, '.specify/scripts/bash');
  const bin = path.join(root, 'bin');
  const core = path.join(root, 'core');
  for (const dir of [bashDir, bin, core, path.join(root, 'home')]) fs.mkdirSync(dir, { recursive: true });

  const helper = path.join(bashDir, 'resolve-or-install-optional-python.sh');
  const venvScript = path.join(bashDir, 'setup-python-venv.sh');
  fs.copyFileSync(HELPER_SOURCE, helper);
  fs.copyFileSync(VENV_SCRIPT_SOURCE, venvScript);

  for (const tool of CORE_TOOLS) {
    if (IS_WINDOWS) {
      // An MSYS binary loads msys-2.0.dll from its own directory, so a link to it elsewhere does not
      // start; a forwarding script keeps the same single tool on PATH.
      if (fs.existsSync(path.join(path.dirname(BASH_EXE), `${tool}.exe`))) {
        fs.writeFileSync(path.join(core, tool), `#!${REAL_BASH}\nexec /usr/bin/${tool} "$@"\n`, { mode: 0o755 });
      }
      continue;
    }
    const real = [`/usr/bin/${tool}`, `/bin/${tool}`].find((candidate) => fs.existsSync(candidate));
    if (real) fs.symlinkSync(real, path.join(core, tool));
    else if (tool === 'sha256sum' && fs.existsSync('/usr/bin/shasum')) {
      // macOS has no sha256sum, but the Git Bash the Windows cases simulate does; `shasum -a 256`
      // prints the same `<digest>  <file>` line.
      fs.writeFileSync(path.join(core, tool), `#!${REAL_BASH}\nexec /usr/bin/shasum -a 256 "$@"\n`, { mode: 0o755 });
    }
  }

  const log = path.join(root, 'calls.log');
  fs.writeFileSync(log, '');
  const sandbox: Sandbox = { root, proj, bin, log, helper, venvScript };
  for (const tool of SENSITIVE_TOOLS) stub(sandbox, tool, 'exit 99');
  stub(sandbox, 'uname', unameBody('Linux'));
  return sandbox;
}

/** Writes an executable stub that logs `<name> <args>` before running `body`. */
function stub(sandbox: Sandbox, name: string, body: string, dir = sandbox.bin): string {
  const file = path.join(dir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Multi-line arguments (the probe script) are logged on one line.
  const header = `args="$*"; echo "${path.basename(name)} \${args//$'\\n'/ }" >> "${shPath(sandbox.log)}"`;
  fs.writeFileSync(file, `#!${REAL_BASH}\n${header}\n${body}\n`, 'utf-8');
  fs.chmodSync(file, 0o755);
  return file;
}

function removeStub(sandbox: Sandbox, name: string): void {
  fs.rmSync(path.join(sandbox.bin, name), { force: true });
}

function unameBody(kernel: string, machine = 'x86_64'): string {
  return `case "$1" in -s) echo "${kernel}" ;; -m) echo "${machine}" ;; *) echo "${kernel}" ;; esac\nexit 0`;
}

interface PythonStubOptions {
  /** Exit code for the `-c` probe. */
  probeExit?: number;
  /** What the probe prints as sys.executable; defaults to the stub itself. */
  exe?: string;
  crlf?: boolean;
  /** Exit code for `-m venv`; 0 creates a fake venv. */
  venvExit?: number;
  /** Text `-m venv` prints to stdout before exiting. */
  venvStdout?: string;
  /** Exit code of the fake venv interpreter's pip. */
  pipExit?: number;
  /** pip sends SIGTERM to the script running it, like a closed terminal would. */
  pipInterrupts?: boolean;
}

/** A Python stub that answers the resolve probe, `--version` and `-m venv`. */
function pythonBody(sandbox: Sandbox, options: PythonStubOptions = {}): string {
  const exe = options.exe ?? '$0';
  const eol = options.crlf ? '\\r\\n' : '\\n';
  const venvPython = [
    `#!${REAL_BASH}`,
    `echo "venv-python $*" >> "${shPath(sandbox.log)}"`,
    'case "$1" in --version) echo "Python 3.14.10"; exit 0 ;; esac',
    // bash runs the trap once this child returns, so the stub signals and exits.
    options.pipInterrupts ? 'kill -TERM $PPID' : ':',
    `exit ${options.pipExit ?? 0}`,
  ].join('\\n');
  return [
    'echo "env PYTHON_MANAGER_AUTOMATIC_INSTALL=${PYTHON_MANAGER_AUTOMATIC_INSTALL:-unset}" >> "' + shPath(sandbox.log) + '"',
    '[ "$1" = -3 ] && shift',
    'case "$1" in',
    `  -c) printf '%s${eol}' "${exe}"; exit ${options.probeExit ?? 0} ;;`,
    '  --version) echo "Python 3.14.10"; exit 0 ;;',
    '  -m)',
    '    if [ "$2" = venv ]; then',
    options.venvStdout ? `      echo "${options.venvStdout}"` : '      :',
    `      if [ ${options.venvExit ?? 0} -ne 0 ]; then exit ${options.venvExit ?? 0}; fi`,
    '      mkdir -p "$3/bin"',
    `      printf '${venvPython}\\n' > "$3/bin/python"`,
    '      chmod +x "$3/bin/python"',
    '      echo new > "$3/marker"',
    '      exit 0',
    '    fi ;;',
    'esac',
    'exit 0',
  ].join('\n');
}

interface RunOptions {
  env?: Record<string, string>;
  cwd?: string;
}

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Windows needs these to start a process and to place temp files; none of them names a tool. */
const WINDOWS_SYSTEM_ENV = ['SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP'];

function baseEnv(sandbox: Sandbox, extra?: Record<string, string>): Record<string, string> {
  const system = IS_WINDOWS
    ? Object.fromEntries(WINDOWS_SYSTEM_ENV.flatMap((key) => (process.env[key] ? [[key, process.env[key]!]] : [])))
    : {};
  return {
    ...system,
    // Native form: Git Bash converts PATH and HOME to its own form when it starts.
    PATH: [sandbox.bin, path.join(sandbox.root, 'core')].join(path.delimiter),
    HOME: path.join(sandbox.root, 'home'),
    ...extra,
  };
}

function runBash(sandbox: Sandbox, script: string, options: RunOptions = {}): RunResult {
  const result = Bun.spawnSync([BASH_EXE, '-c', script], {
    cwd: options.cwd ?? sandbox.root,
    env: baseEnv(sandbox, options.env),
    stdin: 'ignore',
  });
  return {
    code: result.exitCode ?? -1,
    stdout: new TextDecoder().decode(result.stdout),
    stderr: new TextDecoder().decode(result.stderr),
  };
}

/**
 * util-linux `script` takes the command as one string through `-c`; the BSD `script` on macOS
 * takes it as trailing argv after the typescript file and always exits with the command's status.
 */
function ttyArgv(script: string): string[] {
  // The pty command prints TTY_DONE once the command under test exits, so the caller knows when to
  // end the input.
  const command = [REAL_BASH, '-c', 'command "$0" -c "$1"; rc=$?; printf "\\n%s\\n" "$2"; exit "$rc"', REAL_BASH, script, TTY_DONE];
  return process.platform === 'darwin'
    ? [SCRIPT_BIN, '-q', '/dev/null', ...command]
    : [SCRIPT_BIN, '-qec', command.map(shellQuote).join(' '), '/dev/null'];
}

/**
 * Runs `script` with a pty on stdin and types `reply` once the `[y/N]` prompt is on screen, as a
 * user would. stdout and stderr are merged.
 *
 * BSD `script` on macOS exits before starting bash when its stdin is a socket, which is what a Bun
 * pipe and, on macOS, a FIFO are underneath (tcgetattr fails with EOPNOTSUPP instead of ENOTTY). So
 * the reply goes into a FIFO and `cat` hands it on through a real pipe made by `sh`. Waiting for
 * the prompt matters on macOS too: input `script` relays before the command is up can be lost from
 * the pty, while util-linux happens to keep it.
 */
async function runBashWithTty(sandbox: Sandbox, script: string, reply: string, options: RunOptions = {}): Promise<RunResult> {
  const fifo = path.join(sandbox.root, `tty-reply-${Math.random().toString(36).slice(2)}`);
  const mkfifo = Bun.spawnSync(['mkfifo', fifo], { env: { PATH: '/usr/bin:/bin' } });
  if (mkfifo.exitCode !== 0) throw new Error(`mkfifo failed: ${new TextDecoder().decode(mkfifo.stderr)}`);
  // Read-write, so the open cannot block; closing it is the EOF that `cat` passes on.
  let writerFd: number | undefined = fs.openSync(fifo, 'r+');
  const closeWriter = () => {
    if (writerFd !== undefined) fs.closeSync(writerFd);
    writerFd = undefined;
  };
  try {
    // `sh` waits for `script` alone, so a run that never prompts is not held open by `cat`
    // waiting for a reply; the orphaned `cat` ends when the writer closes below.
    const feeder = `${HOST_CAT} "$0" 2>/dev/null | "$@" & pid=$!; wait "$pid"`;
    const proc = Bun.spawn([HOST_SH, '-c', feeder, fifo, ...ttyArgv(script)], {
      cwd: options.cwd ?? sandbox.root,
      env: baseEnv(sandbox, options.env),
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
    });
    let stdout = '';
    let replied = false;
    const decoder = new TextDecoder();
    const readStdout = (async () => {
      for await (const chunk of proc.stdout) {
        stdout += decoder.decode(chunk, { stream: true });
        if (!replied && writerFd !== undefined && stdout.includes('[y/N]')) {
          fs.writeSync(writerFd, `${reply}\n`);
          replied = true;
        }
        // The input stays open until the command exits: an EOF that `script` relays as ^D could
        // otherwise reach the pty ahead of the reply. util-linux `script` then needs that EOF to exit.
        if (stdout.includes(TTY_DONE)) closeWriter();
      }
      stdout += decoder.decode();
    })();
    const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited, readStdout]);
    const output = stdout.replace(new RegExp(`\\r?\\n${TTY_DONE}\\r?\\n`), '') + stderr;
    return { code: code ?? -1, stdout: output, stderr: output };
  } finally {
    closeWriter();
    fs.rmSync(fifo, { force: true });
  }
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function calls(sandbox: Sandbox): string[] {
  return fs.readFileSync(sandbox.log, 'utf-8').split('\n').filter(Boolean);
}

/** Sources the helper under `mode`, runs `body`, then prints the variables it sets. */
function helperScript(sandbox: Sandbox, mode: string, body: string): string {
  return [
    mode,
    `source ${shellQuote(shPath(sandbox.helper))}`,
    body,
    'echo "EXE=${TDK_PYTHON_EXE:-}"',
    'echo "TRIED=${TDK_PYTHON_TRIED:-}"',
    'echo "STATUS=${TDK_OPTIONAL_PYTHON_STATUS:-}"',
    'echo "REACHED_END"',
  ].join('\n');
}

const hasScript = fs.existsSync(SCRIPT_BIN);

describe('tdk_resolve_python', () => {
  for (const mode of SHELL_MODES) {
    it(`skips a broken python3 and picks a working python (${mode})`, () => {
      const sandbox = makeSandbox();
      stub(sandbox, 'python3', 'exit 9009');
      stub(sandbox, 'python', pythonBody(sandbox, { exe: '/opt/py/bin/python' }));
      const result = runBash(sandbox, helperScript(sandbox, mode, 'rc=0; tdk_resolve_python || rc=$?; echo "RC=$rc"'));
      expect(result.stdout).toContain('RC=0');
      expect(result.stdout).toContain('EXE=/opt/py/bin/python');
      // Exit codes wrap at 256, as they do for Windows processes in Git Bash: 9009 → 49.
      expect(result.stdout).toContain('TRIED=python3 (exit 49)');
      expect(result.stdout).toContain('REACHED_END');
    });

    it(`rejects a candidate older than 3.8 (${mode})`, () => {
      const sandbox = makeSandbox();
      stub(sandbox, 'python3', pythonBody(sandbox, { probeExit: 10 }));
      const result = runBash(sandbox, helperScript(sandbox, mode, 'rc=0; tdk_resolve_python || rc=$?; echo "RC=$rc"'));
      expect(result.stdout).toContain('RC=1');
      expect(result.stdout).toContain('python3 (version < 3.8)');
      expect(result.stdout).toContain('python (exit 99)');
    });

    it(`returns 2 when the only Python lacks venv/ensurepip (${mode})`, () => {
      const sandbox = makeSandbox();
      stub(sandbox, 'python3', pythonBody(sandbox, { probeExit: 11, exe: '/usr/bin/python3.14' }));
      const result = runBash(sandbox, helperScript(sandbox, mode, 'rc=0; tdk_resolve_python || rc=$?; echo "RC=$rc"'));
      expect(result.stdout).toContain('RC=2');
      expect(result.stdout).toContain('EXE=/usr/bin/python3.14');
      expect(result.stdout).toContain('python3 (no venv/ensurepip)');
    });

    it(`reports a candidate missing from PATH as not found (${mode})`, () => {
      const sandbox = makeSandbox();
      removeStub(sandbox, 'python3');
      removeStub(sandbox, 'python');
      const result = runBash(sandbox, helperScript(sandbox, mode, 'rc=0; tdk_resolve_python || rc=$?; echo "RC=$rc"'));
      expect(result.stdout).toContain('RC=1');
      expect(result.stdout).toContain('TRIED=python3 (not found); python (not found)');
    });
  }

  it('strips a trailing carriage return from the interpreter path', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'python3', pythonBody(sandbox, { exe: '/opt/py/python3', crlf: true }));
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_resolve_python; printf "RAW=[%s]\\n" "$TDK_PYTHON_EXE"'));
    expect(result.stdout).toContain('RAW=[/opt/py/python3]');
  });

  it('runs every probe with the install manager automatic install disabled', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'uname', unameBody('MINGW64_NT-10.0-20348'));
    stub(sandbox, 'python', 'echo "env PYTHON_MANAGER_AUTOMATIC_INSTALL=${PYTHON_MANAGER_AUTOMATIC_INSTALL:-unset}" >> "' + shPath(sandbox.log) + '"\nexit 9009');
    stub(sandbox, 'python3', 'echo "env PYTHON_MANAGER_AUTOMATIC_INSTALL=${PYTHON_MANAGER_AUTOMATIC_INSTALL:-unset}" >> "' + shPath(sandbox.log) + '"\nexit 9009');
    stub(sandbox, 'py', 'echo "env PYTHON_MANAGER_AUTOMATIC_INSTALL=${PYTHON_MANAGER_AUTOMATIC_INSTALL:-unset}" >> "' + shPath(sandbox.log) + '"\nexit 1');
    runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_resolve_python || true'));
    const envLines = calls(sandbox).filter((line) => line.startsWith('env '));
    expect(envLines.length).toBe(3);
    for (const line of envLines) expect(line).toBe('env PYTHON_MANAGER_AUTOMATIC_INSTALL=false');
  });

  it('on Windows tries the per-user install directory first, then python, python3 and py -3', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'uname', unameBody('MINGW64_NT-10.0-20348'));
    stub(sandbox, 'cygpath', 'case "$2" in C:*) echo /c/Python314/python.exe ;; *) printf "%s\\n" "$2" ;; esac');
    const localAppData = path.join(sandbox.root, 'LocalAppData');
    const knownExe = path.join(localAppData, 'Programs/Python/Python314/python.exe');
    stub(sandbox, 'python.exe', 'echo "known-exe probed" >> "' + shPath(sandbox.log) + '"\nexit 9009', path.dirname(knownExe));
    stub(sandbox, 'python', 'exit 9009');
    stub(sandbox, 'python3', 'exit 9009');
    stub(sandbox, 'py', pythonBody(sandbox, { exe: 'C:\\Python314\\python.exe' }));
    const result = runBash(
      sandbox,
      helperScript(sandbox, 'set -euo pipefail', 'rc=0; tdk_resolve_python || rc=$?; echo "RC=$rc"'),
      // A real LOCALAPPDATA is a Windows path; cygpath is stubbed here, so it is given in the form cygpath would return.
      { env: { LOCALAPPDATA: shPath(localAppData) } },
    );
    expect(result.stdout).toContain('RC=0');
    const probeOrder = calls(sandbox).filter((line) => /^(known-exe|python|python3|py) /.test(line));
    expect(probeOrder[0]).toBe('known-exe probed');
    expect(probeOrder.slice(1).map((line) => line.split(' ')[0])).toEqual(['python', 'python3', 'py']);
    expect(calls(sandbox).some((line) => line.startsWith('py -3 -c import sys'))).toBe(true);
    expect(result.stdout).toContain('python.exe (exit 49); python (exit 49); python3 (exit 49)');
    expect(result.stdout).toContain('EXE=/c/Python314/python.exe');
  });

  it('works on Windows when LOCALAPPDATA is unset', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'uname', unameBody('MSYS_NT-10.0'));
    stub(sandbox, 'python', pythonBody(sandbox, { exe: '/c/Python314/python.exe' }));
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'rc=0; tdk_resolve_python || rc=$?; echo "RC=$rc"'));
    expect(result.stdout).toContain('RC=0');
    expect(result.stdout).toContain('REACHED_END');
  });

  it('never runs py on Linux', () => {
    const sandbox = makeSandbox();
    runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_resolve_python || true'));
    expect(calls(sandbox).some((line) => line.startsWith('py '))).toBe(false);
  });
});

describe('tdk_ensure_optional_python without a terminal', () => {
  for (const mode of SHELL_MODES) {
    it(`warns, never prompts, and reports missing when no Python works (${mode})`, () => {
      const sandbox = makeSandbox();
      const result = runBash(sandbox, helperScript(sandbox, mode, 'tdk_ensure_optional_python; echo "RC=$?"'));
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('RC=0');
      expect(result.stdout).toContain('STATUS=missing');
      expect(result.stdout).toContain('REACHED_END');
      expect(result.stdout).not.toContain('[y/N]');
      expect(result.stderr).toContain('Python 3.8+ not found (optional)');
      expect(calls(sandbox).some((line) => /^(sudo|apt-get|dnf|brew|winget|curl) /.test(line))).toBe(false);
    });
  }

  it('reports found and prints the interpreter when one works', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'python3', pythonBody(sandbox, { exe: '/usr/bin/python3' }));
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_ensure_optional_python'));
    expect(result.stdout).toContain('STATUS=found');
    expect(result.stdout).toContain('Python found: /usr/bin/python3');
  });

  it('reports no-venv with a python3-venv hint and no install offer', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'python3', pythonBody(sandbox, { probeExit: 11 }));
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_ensure_optional_python'));
    expect(result.stdout).toContain('STATUS=no-venv');
    expect(result.stderr).toContain('python3-venv');
    expect(result.stdout).not.toContain('[y/N]');
  });

  it('on Windows, a Python found only through py -3 stays off PATH, so a missing bare python still shows', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'uname', unameBody('MINGW64_NT-10.0-20348'));
    stub(sandbox, 'cygpath', 'printf "%s\\n" "$2"');
    const offPathDir = path.join(sandbox.root, 'Python312');
    fs.mkdirSync(offPathDir);
    const offPathExe = path.join(offPathDir, 'python.exe');
    fs.writeFileSync(offPathExe, `#!${REAL_BASH}\nexit 0\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(offPathDir, 'python'), `#!${REAL_BASH}\nexit 0\n`, { mode: 0o755 });
    removeStub(sandbox, 'python');
    removeStub(sandbox, 'python3');
    stub(sandbox, 'py', pythonBody(sandbox, { exe: shPath(offPathExe) }));
    const result = runBash(
      sandbox,
      helperScript(sandbox, 'set -euo pipefail', 'tdk_ensure_optional_python; echo "BARE=$(command -v python || echo none)"'),
    );
    expect(result.stdout).toContain('STATUS=found');
    expect(result.stdout).toContain(`EXE=${shPath(offPathExe)}`);
    expect(result.stdout).toContain('BARE=none');
  });

  it('exports the status so a child process sees it', () => {
    const sandbox = makeSandbox();
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', `tdk_ensure_optional_python; ${REAL_BASH} -c 'echo "CHILD=$TDK_OPTIONAL_PYTHON_STATUS"'`));
    expect(result.stdout).toContain('CHILD=missing');
  });
});

describe.skipIf(!hasScript)('tdk_ensure_optional_python with a terminal', () => {
  function installingAptGet(sandbox: Sandbox, installExit = 0): string {
    // The install leaves a working python3 behind, even when it exits non-zero.
    return [
      'if [ "$1" = install ]; then',
      `  cat > "${shPath(sandbox.bin)}/python3" <<'PY'`,
      `#!${REAL_BASH}`,
      'case "$1" in -c) echo /usr/bin/python3; exit 0 ;; esac',
      'exit 0',
      'PY',
      `  chmod +x "${shPath(sandbox.bin)}/python3"`,
      `  exit ${installExit}`,
      'fi',
      'exit 0',
    ].join('\n');
  }

  it('answering y prints the action before the question, installs, and resolves again', async () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 1000');
    stub(sandbox, 'sudo', '"$@"');
    stub(sandbox, 'apt-cache', 'echo "python-is-python3:"; echo "  Candidate: 3.11.4-1"');
    stub(sandbox, 'apt-get', installingAptGet(sandbox));
    const result = await runBashWithTty(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_ensure_optional_python'), 'y');
    const output = result.stdout;
    expect(output.indexOf('Will run: sudo apt-get install')).toBeGreaterThan(-1);
    expect(output.indexOf('Will run: sudo apt-get install')).toBeLessThan(output.indexOf('[y/N]'));
    expect(calls(sandbox)).toContain('apt-get install python3 python3-venv python3-pip python-is-python3');
    expect(output).toContain('STATUS=found');
  });

  it('answering N installs nothing, warns, and reports declined', async () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 1000');
    stub(sandbox, 'sudo', '"$@"');
    stub(sandbox, 'apt-cache', 'echo "python-is-python3:"; echo "  Candidate: 3.11.4-1"');
    stub(sandbox, 'apt-get', installingAptGet(sandbox));
    const result = await runBashWithTty(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_ensure_optional_python'), 'N');
    expect(result.stdout.indexOf('Will run:')).toBeLessThan(result.stdout.indexOf('[y/N]'));
    expect(calls(sandbox).some((line) => line.startsWith('apt-get') || line.startsWith('sudo'))).toBe(false);
    expect(result.stdout).toContain('Python 3.8+ not found (optional)');
    expect(result.stdout).toContain('STATUS=declined');
  });

  it('a terminal on stdin with stdout piped to a log never prompts and installs nothing', async () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 0');
    stub(sandbox, 'apt-cache', 'exit 0');
    stub(sandbox, 'apt-get', installingAptGet(sandbox));
    const inner = [
      `source ${shellQuote(shPath(sandbox.helper))}`,
      'tdk_ensure_optional_python',
      'echo "STATUS=$TDK_OPTIONAL_PYTHON_STATUS"',
    ].join('\n');
    const result = await runBashWithTty(sandbox, `set -euo pipefail\n( ${inner} ) | cat`, 'y');
    expect(result.stdout).not.toContain('[y/N]');
    expect(calls(sandbox).some((line) => line.startsWith('apt-get'))).toBe(false);
    expect(result.stdout).toContain('STATUS=missing');
  });

  it('resolves again after an install that exits non-zero but left a Python behind', async () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 0');
    stub(sandbox, 'apt-cache', 'exit 0');
    stub(sandbox, 'apt-get', installingAptGet(sandbox, 100));
    const result = await runBashWithTty(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_ensure_optional_python'), 'y');
    expect(result.stdout).toContain('The Python install exited with code');
    expect(result.stdout).toContain('STATUS=found');
  });
});

describe('tdk_install_python on Windows', () => {
  function windowsSandbox(): Sandbox {
    const sandbox = makeSandbox();
    stub(sandbox, 'uname', unameBody('MINGW64_NT-10.0-20348'));
    return sandbox;
  }

  it('calls winget with a user-scope silent install, the winget source and a timeout', () => {
    const sandbox = windowsSandbox();
    stub(sandbox, 'winget', 'exit 0');
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python; echo "RC=$?"'));
    expect(result.stdout).toContain('RC=0');
    expect(calls(sandbox)).toContain(
      'winget install --exact --id Python.Python.3.14 --source winget --scope user --silent --accept-package-agreements --accept-source-agreements --custom Include_launcher=0',
    );
    const helper = fs.readFileSync(HELPER_SOURCE, 'utf-8');
    expect(helper).toMatch(/_tdk_py_timeout "\$PY_INSTALL_TIMEOUT" winget install/);
  });

  it('a failing winget prints a manual-install hint and never falls back to the python.org installer', () => {
    const sandbox = windowsSandbox();
    stub(sandbox, 'winget', 'exit 1');
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'rc=0; tdk_install_python || rc=$?; echo "RC=$rc"'));
    expect(result.stdout).toContain('RC=1');
    expect(result.stderr).toContain('Setup does not try another installer');
    expect(result.stderr).toContain('https://www.python.org/downloads/windows/');
    expect(result.stderr).toContain('Add python.exe to PATH');
    expect(calls(sandbox).some((line) => line.startsWith('curl'))).toBe(false);
  });

  it('refuses to run a download whose SHA-256 does not match, and cleans up', () => {
    const sandbox = windowsSandbox();
    removeStub(sandbox, 'winget');
    const tmp = path.join(sandbox.root, 'tmp');
    fs.mkdirSync(tmp);
    stub(sandbox, 'curl', [
      'out=""',
      'while [ $# -gt 0 ]; do case "$1" in -o) out=$2; shift ;; esac; shift; done',
      `printf '#!${REAL_BASH}\\necho installer-ran >> "${shPath(sandbox.log)}"\\n' > "$out"`,
      'chmod +x "$out"',
      'exit 0',
    ].join('\n'));
    const result = runBash(
      sandbox,
      helperScript(sandbox, 'set -euo pipefail', 'rc=0; tdk_install_python || rc=$?; echo "RC=$rc"'),
      { env: { TMPDIR: tmp } },
    );
    expect(result.stdout).toContain('RC=1');
    expect(result.stderr).toContain('SHA-256 mismatch');
    expect(calls(sandbox)).not.toContain('installer-ran');
    expect(calls(sandbox).some((line) => line.startsWith('curl --proto =https --tlsv1.2 --max-time 300 -fsSL'))).toBe(true);
    expect(fs.readdirSync(tmp)).toEqual([]);
  });

  it('runs the verified installer with per-user flags and leaves no MSYS variables behind', () => {
    const sandbox = windowsSandbox();
    removeStub(sandbox, 'winget');
    const tmp = path.join(sandbox.root, 'tmp');
    fs.mkdirSync(tmp);
    const installer = `#!${REAL_BASH}\necho "installer $* NOCONV=\${MSYS_NO_PATHCONV:-unset}" >> "${shPath(sandbox.log)}"\n`;
    const hash = new Bun.CryptoHasher('sha256').update(installer).digest('hex');
    const helperWithHash = fs.readFileSync(sandbox.helper, 'utf-8').replace(/^PY_SHA256_AMD64=.*$/m, `PY_SHA256_AMD64="${hash}"`);
    fs.writeFileSync(sandbox.helper, helperWithHash);
    const installerFile = path.join(sandbox.root, 'installer.exe');
    fs.writeFileSync(installerFile, installer);
    stub(sandbox, 'curl', [
      'out=""',
      'while [ $# -gt 0 ]; do case "$1" in -o) out=$2; shift ;; esac; shift; done',
      `cat "${shPath(installerFile)}" > "$out"`,
      'chmod +x "$out"',
      'exit 0',
    ].join('\n'));
    const result = runBash(
      sandbox,
      helperScript(sandbox, 'set -euo pipefail', 'rc=0; tdk_install_python || rc=$?; echo "RC=$rc"; echo "AFTER=${MSYS_NO_PATHCONV:-unset}/${MSYS2_ARG_CONV_EXCL:-unset}"'),
      { env: { TMPDIR: tmp } },
    );
    expect(result.stdout).toContain('RC=0');
    expect(calls(sandbox)).toContain('installer /quiet InstallAllUsers=0 PrependPath=1 Include_launcher=0 Include_test=0 NOCONV=1');
    expect(result.stdout).toContain('AFTER=unset/unset');
    expect(fs.readdirSync(tmp)).toEqual([]);
  });

  it('--describe prints the download and flags without calling anything', () => {
    const sandbox = windowsSandbox();
    removeStub(sandbox, 'winget');
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python --describe'));
    expect(result.stdout).toContain('https://www.python.org/ftp/python/3.14.10/python-3.14.10-amd64.exe');
    expect(result.stdout).toContain('InstallAllUsers=0 PrependPath=1 Include_launcher=0');
    expect(calls(sandbox).some((line) => /^(curl|winget) /.test(line))).toBe(false);
  });

  it.skipIf(!hasScript)('after an install, resolve finds the per-user Python and the shell PATH gains it', async () => {
    const sandbox = windowsSandbox();
    stub(sandbox, 'cygpath', 'printf "%s\\n" "$2"');
    const localAppData = path.join(sandbox.root, 'LocalAppData');
    const installDir = shPath(path.join(localAppData, 'Programs/Python/Python314'));
    stub(sandbox, 'winget', [
      `mkdir -p "${installDir}"`,
      `cat > "${installDir}/python.exe" <<'PY'`,
      `#!${REAL_BASH}`,
      `case "$1" in -c) echo "${installDir}/python.exe"; exit 0 ;; esac`,
      'exit 0',
      'PY',
      `chmod +x "${installDir}/python.exe"`,
      'exit 1',
    ].join('\n'));
    const result = await runBashWithTty(
      sandbox,
      helperScript(sandbox, 'set -euo pipefail', 'tdk_ensure_optional_python; echo "PATH_NOW=$PATH"'),
      'y',
      { env: { LOCALAPPDATA: shPath(localAppData) } },
    );
    expect(result.stdout).toContain('STATUS=found');
    expect(result.stdout).toContain(`PATH_NOW=${installDir}:`);
    expect(result.stdout).toContain(`:${installDir}/Scripts`);
  });
});

describe('tdk_install_python on Linux and macOS', () => {
  it('apt: --describe shows exactly the commands that run through sudo, without -y', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 1000');
    stub(sandbox, 'sudo', '"$@"');
    stub(sandbox, 'apt-get', 'exit 0');
    stub(sandbox, 'apt-cache', 'echo "python-is-python3:"; echo "  Candidate: 3.11.4-1"');
    const described = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python --describe'));
    expect(calls(sandbox).some((line) => line.startsWith('sudo') || line.startsWith('apt-get'))).toBe(false);
    const describedCommands = described.stdout.split('\n')
      .filter((line) => line.startsWith('  Will run: '))
      .map((line) => line.slice('  Will run: '.length));
    expect(describedCommands).toEqual([
      'sudo apt-get update',
      'sudo apt-get install python3 python3-venv python3-pip python-is-python3',
    ]);
    expect(described.stdout).toContain('for every user on this machine');

    fs.writeFileSync(sandbox.log, '');
    runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python'));
    const sudoCalls = calls(sandbox).filter((line) => line.startsWith('sudo '));
    expect(sudoCalls).toEqual(describedCommands);
    expect(calls(sandbox).some((line) => line.includes(' -y'))).toBe(false);
  });

  it('apt: leaves out python-is-python3 when the package is not available', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 0');
    stub(sandbox, 'apt-get', 'exit 0');
    stub(sandbox, 'apt-cache', 'echo "python-is-python3:"; echo "  Candidate: (none)"');
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python --describe'));
    expect(result.stdout).toContain('Will run: apt-get install python3 python3-venv python3-pip\n');
  });

  it('without sudo and as a normal user, prints the commands and installs nothing', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 1000');
    removeStub(sandbox, 'sudo');
    stub(sandbox, 'apt-get', 'exit 0');
    const result = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'rc=0; tdk_install_python || rc=$?; echo "RC=$rc"'));
    expect(result.stdout).toContain('RC=1');
    expect(result.stdout).toContain('As root, run:');
    expect(calls(sandbox).some((line) => line.startsWith('apt-get'))).toBe(false);
  });

  it('dnf: installs python3 and pip', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'id', 'echo 0');
    removeStub(sandbox, 'apt-get');
    stub(sandbox, 'dnf', 'exit 0');
    runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python'));
    expect(calls(sandbox)).toContain('dnf install python3 python3-pip');
  });

  it('macOS: runs brew install python, and --describe only prints it', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'uname', unameBody('Darwin', 'arm64'));
    stub(sandbox, 'brew', 'exit 0');
    const described = runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python --describe'));
    expect(described.stdout).toContain('Will run: brew install python');
    expect(calls(sandbox).some((line) => line.startsWith('brew'))).toBe(false);
    runBash(sandbox, helperScript(sandbox, 'set -euo pipefail', 'tdk_install_python'));
    expect(calls(sandbox)).toContain('brew install python');
  });
});

describe('setup.sh wiring of the optional Python check', () => {
  function setupSandbox(helperBody?: string | null): Sandbox {
    const sandbox = makeSandbox();
    const specify = path.join(sandbox.proj, '.specify');
    fs.copyFileSync(SETUP_SH_SOURCE, path.join(specify, 'setup.sh'));
    if (helperBody === null) fs.rmSync(sandbox.helper);
    else if (helperBody !== undefined) fs.writeFileSync(sandbox.helper, helperBody);
    stub(sandbox, 'git', 'exit 0');
    stub(sandbox, 'bun', `echo "BUN_STATUS=\${TDK_OPTIONAL_PYTHON_STATUS:-unset}"; exit 0`);
    return sandbox;
  }

  function runSetup(sandbox: Sandbox): RunResult {
    return runBash(sandbox, `cd ${shellQuote(shPath(sandbox.proj))} && ${REAL_BASH} .specify/setup.sh`);
  }

  it('reaches setup.ts with the status exported when no Python works', () => {
    const sandbox = setupSandbox();
    const result = runSetup(sandbox);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('BUN_STATUS=missing');
    expect(result.stderr).toContain('Python 3.8+ not found (optional)');
    expect(result.stdout).not.toContain('[y/N]');
  });

  it('still reaches setup.ts when the helper is missing', () => {
    const sandbox = setupSandbox(null);
    const result = runSetup(sandbox);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('BUN_STATUS=unset');
  });

  it('still reaches setup.ts when the helper function fails', () => {
    const sandbox = setupSandbox('tdk_ensure_optional_python() { return 7; }\n');
    const result = runSetup(sandbox);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('BUN_STATUS=unset');
    expect(result.stderr).toContain('optional Python check skipped');
  });

  it('still reaches setup.ts when the helper cannot be sourced', () => {
    const sandbox = setupSandbox('return 3\n');
    const result = runSetup(sandbox);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('BUN_STATUS=unset');
    expect(result.stderr).toContain('optional Python check skipped');
  });
});

describe('setup-python-venv.sh', () => {
  function runVenvScript(sandbox: Sandbox): RunResult {
    return runBash(sandbox, `${REAL_BASH} ${shellQuote(shPath(sandbox.venvScript))}`);
  }

  function seedVenv(sandbox: Sandbox, dirName: string, marker: string): void {
    const dir = path.join(sandbox.proj, dirName);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'marker'), marker);
  }

  function marker(sandbox: Sandbox, dirName: string): string | null {
    const file = path.join(sandbox.proj, dirName, 'marker');
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf-8').trim() : null;
  }

  it('prints the project root of the fixture', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'python3', pythonBody(sandbox));
    const result = runVenvScript(sandbox);
    expect(result.stdout).toContain(`Project: ${shPath(sandbox.proj)}`);
  });

  it('exits 3 with the tried candidates on stderr when no Python works, leaving .venv alone', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'old');
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(3);
    expect(result.stderr).toContain('TDK_PYTHON_MISSING');
    expect(result.stderr).toContain('python3 (exit 99); python (exit 99)');
    expect(marker(sandbox, '.venv')).toBe('old');
  });

  it('exits 5 when Python lacks venv/ensurepip, leaving .venv alone', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'old');
    stub(sandbox, 'python3', pythonBody(sandbox, { probeExit: 11 }));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(5);
    expect(result.stderr).toContain('TDK_PYTHON_NO_VENV');
    expect(marker(sandbox, '.venv')).toBe('old');
  });

  it('a failing -m venv that only prints to stdout: error reaches stderr, old .venv is restored, exit 4', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'old');
    stub(sandbox, 'python3', pythonBody(sandbox, { venvExit: 1, venvStdout: 'Error: ensurepip is not available' }));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(4);
    expect(result.stderr).toContain('Error: ensurepip is not available');
    expect(result.stderr).toContain('previous .venv restored');
    expect(marker(sandbox, '.venv')).toBe('old');
    expect(fs.existsSync(path.join(sandbox.proj, '.venv.tdk-bak'))).toBe(false);
  });

  it('a pip install that exits 3 is reported as exit 4, not as missing Python', () => {
    const sandbox = makeSandbox();
    stub(sandbox, 'python3', pythonBody(sandbox, { pipExit: 3 }));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(4);
    expect(result.stderr).toContain('no previous .venv');
    expect(fs.existsSync(path.join(sandbox.proj, '.venv'))).toBe(false);
  });

  it('restores a backup left by an interrupted run before rebuilding', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv.tdk-bak', 'interrupted');
    stub(sandbox, 'python3', pythonBody(sandbox, { venvExit: 1 }));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(4);
    expect(marker(sandbox, '.venv')).toBe('interrupted');
    expect(fs.existsSync(path.join(sandbox.proj, '.venv.tdk-bak'))).toBe(false);
  });

  function markComplete(sandbox: Sandbox, dirName: string): void {
    fs.writeFileSync(path.join(sandbox.proj, dirName, '.tdk-venv-complete'), '');
  }

  function backupExists(sandbox: Sandbox): boolean {
    return fs.existsSync(path.join(sandbox.proj, '.venv.tdk-bak'));
  }

  function nestedEntries(sandbox: Sandbox): string[] {
    return fs.readdirSync(path.join(sandbox.proj, '.venv')).filter((name) => name.startsWith('.venv'));
  }

  it('a completed .venv with a backup beside it: the backup is the older one and is dropped', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'A');
    markComplete(sandbox, '.venv');
    seedVenv(sandbox, '.venv.tdk-bak', 'B');
    stub(sandbox, 'python3', pythonBody(sandbox, { venvExit: 1 }));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(4);
    expect(marker(sandbox, '.venv')).toBe('A');
    expect(backupExists(sandbox)).toBe(false);
    expect(nestedEntries(sandbox)).toEqual([]);
  });

  it('a partial .venv with a backup beside it (a killed run): the backup is the venv kept', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'partial');
    seedVenv(sandbox, '.venv.tdk-bak', 'GOOD');
    stub(sandbox, 'python3', pythonBody(sandbox, { venvExit: 1 }));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(4);
    expect(result.stderr).toContain('previous .venv restored');
    expect(marker(sandbox, '.venv')).toBe('GOOD');
    expect(backupExists(sandbox)).toBe(false);
    expect(nestedEntries(sandbox)).toEqual([]);
  });

  it('when the partial .venv cannot be removed, exits 4, keeps the backup, and the next run restores it', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'GOOD');
    stub(sandbox, 'python3', pythonBody(sandbox, { pipExit: 1 }));
    const realRm = IS_WINDOWS ? '/usr/bin/rm' : ['/usr/bin/rm', '/bin/rm'].find((candidate) => fs.existsSync(candidate));
    // A file lock (Windows, antivirus) makes removing the partial .venv fail.
    stub(sandbox, 'rm', [
      'if [ -n "${RM_LOCK:-}" ]; then',
      `  for a in "$@"; do [ "$a" = ${shellQuote(shPath(path.join(sandbox.proj, '.venv')))} ] && { echo "rm: busy" >&2; exit 1; }; done`,
      'fi',
      `exec ${realRm} "$@"`,
    ].join('\n'));

    const locked = runBash(sandbox, `${REAL_BASH} ${shellQuote(shPath(sandbox.venvScript))}`, { env: { RM_LOCK: '1' } });
    expect(locked.code).toBe(4);
    expect(locked.stderr).toContain('the next run restores it');
    expect(marker(sandbox, '.venv.tdk-bak')).toBe('GOOD');
    expect(nestedEntries(sandbox)).toEqual([]);

    // Still locked at the next start: nothing may be moved onto the partial .venv.
    const stillLocked = runBash(sandbox, `${REAL_BASH} ${shellQuote(shPath(sandbox.venvScript))}`, { env: { RM_LOCK: '1' } });
    expect(stillLocked.code).toBe(4);
    expect(stillLocked.stderr).toContain('both were left in place');
    expect(marker(sandbox, '.venv.tdk-bak')).toBe('GOOD');
    expect(nestedEntries(sandbox)).toEqual([]);

    const next = runVenvScript(sandbox);
    expect(next.code).toBe(4);
    expect(marker(sandbox, '.venv')).toBe('GOOD');
    expect(backupExists(sandbox)).toBe(false);
  });

  it('a run interrupted by a signal during pip restores the previous .venv and exits 4', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'GOOD');
    stub(sandbox, 'python3', pythonBody(sandbox, { pipInterrupts: true }));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(4);
    expect(result.stderr).toContain('interrupted');
    expect(result.stderr).toContain('previous .venv restored');
    expect(marker(sandbox, '.venv')).toBe('GOOD');
    expect(backupExists(sandbox)).toBe(false);
  });

  it('success: a new .venv is marked complete and no backup remains', () => {
    const sandbox = makeSandbox();
    seedVenv(sandbox, '.venv', 'old');
    stub(sandbox, 'python3', pythonBody(sandbox));
    const result = runVenvScript(sandbox);
    expect(result.code).toBe(0);
    expect(marker(sandbox, '.venv')).toBe('new');
    expect(fs.existsSync(path.join(sandbox.proj, '.venv/.tdk-venv-complete'))).toBe(true);
    expect(backupExists(sandbox)).toBe(false);
  });
});
