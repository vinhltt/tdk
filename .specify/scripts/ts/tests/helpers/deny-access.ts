// Makes a path unreadable, or files impossible to rewrite, for this process, on every OS.
//
// POSIX uses chmod. On Windows chmod only toggles the read-only attribute, and a deny ACE does not
// help either: on the CI runner an `Everyone:(DENY)(RD)` ACE was in place (icacls listed it) and
// the read still succeeded, which is what an elevated token does when it opens files with backup
// semantics. A share-mode lock is not subject to privileges, so on Windows a child process holds the
// paths open without sharing: every later open that reads data or replaces the file then fails with
// a sharing violation. Each helper checks that the condition really holds before it returns, so a
// test never passes without exercising its code path.

import { chmodSync, existsSync, mkdtempSync, openSync, closeSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const IS_WINDOWS = process.platform === 'win32';
const WAIT_MS = 60_000;

/** True when `attempt` throws, i.e. the OS refused the operation. */
function refused(attempt: () => void): boolean {
  try {
    attempt();
    return false;
  } catch {
    return true;
  }
}

// Opens each path in TDK_LOCK_PATHS with GENERIC_READ, no sharing and FILE_FLAG_BACKUP_SEMANTICS (the
// flag that lets CreateFile open a directory), then waits for the release file. It gives up after
// two minutes so it can never outlive the test run by much.
const HOLDER_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
try {
  Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; using Microsoft.Win32.SafeHandles; public static class TdkShareLock { [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] public static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template); }'
  $held = @()
  foreach ($path in $env:TDK_LOCK_PATHS.Split([char]0x7C)) {
    $handle = [TdkShareLock]::CreateFileW($path, [uint32]2147483648, [uint32]0, [IntPtr]::Zero, [uint32]3, [uint32]33554432, [IntPtr]::Zero)
    if ($handle.IsInvalid) { throw "CreateFileW failed for $path (Win32 error $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))" }
    $held += $handle
  }
  $deadline = (Get-Date).AddSeconds(120)
  while (-not (Test-Path -LiteralPath $env:TDK_LOCK_RELEASE) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 50 }
} catch {
  Set-Content -LiteralPath ($env:TDK_LOCK_RELEASE + '.err') -Value $_.ToString()
  exit 1
}
`;

function waitFor(condition: () => boolean, what: string, errorFile: string): void {
  const deadline = Date.now() + WAIT_MS;
  while (!condition()) {
    if (existsSync(errorFile)) throw new Error(`${what}: ${readFileSync(errorFile, 'utf-8').trim()}`);
    if (Date.now() > deadline) throw new Error(`timed out after ${WAIT_MS} ms: ${what}`);
    Bun.sleepSync(50);
  }
}

/** Holds `paths` open without sharing until the returned function runs; returns once `attempt` is refused. */
function holdWithoutSharing(paths: string[], attempt: () => void): () => void {
  const control = mkdtempSync(join(tmpdir(), 'tdk-share-lock-'));
  const release = join(control, 'release');
  const errorFile = `${release}.err`;
  const powershell = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const encoded = Buffer.from(HOLDER_SCRIPT, 'utf16le').toString('base64');
  const holder = Bun.spawn([powershell, '-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
    env: { ...process.env, TDK_LOCK_PATHS: paths.join('|'), TDK_LOCK_RELEASE: release },
    stdin: 'ignore',
    stdout: 'ignore',
    stderr: 'ignore',
  });
  const stop = (): void => {
    writeFileSync(release, '');
    try {
      waitFor(() => !refused(attempt), `releasing the lock on ${paths.join(', ')}`, errorFile);
    } finally {
      holder.kill();
      rmSync(control, { recursive: true, force: true });
    }
  };
  try {
    waitFor(() => refused(attempt), `locking ${paths.join(', ')}`, errorFile);
  } catch (err) {
    stop();
    throw err;
  }
  return stop;
}

/** A file whose content cannot be read, or a directory that cannot be listed. Returns the undo. */
export function denyRead(path: string, restoreMode: number): () => void {
  if (!IS_WINDOWS) {
    chmodSync(path, 0o000);
    return () => chmodSync(path, restoreMode);
  }
  const isDirectory = statSync(path).isDirectory();
  return holdWithoutSharing([path], () => {
    if (isDirectory) readdirSync(path);
    else readFileSync(path);
  });
}

/**
 * `files` in `dir` cannot be rewritten. POSIX makes `dir` read-only (no temp file can be created
 * beside them); Windows holds the files themselves, so they can be neither opened for writing nor
 * replaced by a rename. Returns the undo.
 */
export function denyRewrite(dir: string, files: string[], restoreMode: number): () => void {
  if (!IS_WINDOWS) {
    chmodSync(dir, 0o500);
    return () => chmodSync(dir, restoreMode);
  }
  return holdWithoutSharing(files, () => {
    for (const file of files) closeSync(openSync(file, 'r+'));
  });
}
