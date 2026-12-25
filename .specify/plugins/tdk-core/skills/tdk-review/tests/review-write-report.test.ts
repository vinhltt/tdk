import { afterEach, describe, expect, it } from 'bun:test';
import { dlopen, FFIType } from 'bun:ffi';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fillReportFileName, writeReviewReport } from '../scripts/review-write-report';

const BUNDLE = resolve(import.meta.dir, '../scripts/review-write-report.js');
const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

function project(): { root: string; feature: string } {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-report-')));
  roots.push(root);
  const feature = join(root, 'specs', 'task-1');
  mkdirSync(feature, { recursive: true });
  return { root, feature };
}

/**
 * Runs `body` while `dir` refuses new entries: mode 0o500 on POSIX; on Windows, where mode bits do not stop writes, a
 * deny ACE for Everyone on adding files and subdirectories. The directory is writable again afterwards either way.
 */
function whileUnwritable(dir: string, body: () => void): void {
  if (process.platform !== 'win32') {
    chmodSync(dir, 0o500);
    try { body(); } finally { chmodSync(dir, 0o700); }
    return;
  }
  const icacls = (...args: string[]): void => {
    const run = spawnSync('icacls', [dir, ...args], { encoding: 'utf-8' });
    if (run.status !== 0) throw new Error(`icacls ${args.join(' ')} failed: ${run.stderr || run.stdout}`);
  };
  icacls('/deny', '*S-1-1-0:(WD,AD)');
  try { withoutBackupPrivileges(body); } finally { icacls('/remove:d', '*S-1-1-0'); }
}

/**
 * Runs `body` with the backup and restore privileges disabled in this process. An elevated Windows runner holds them
 * enabled, and with them an open that asks for backup semantics, as Bun's `openSync` does on Windows, ignores a deny
 * ACE. Exactly the privileges this call changed are restored afterwards.
 */
function withoutBackupPrivileges(body: () => void): void {
  const advapi = dlopen('advapi32.dll', {
    OpenProcessToken: { args: [FFIType.i64, FFIType.u32, FFIType.ptr], returns: FFIType.i32 },
    LookupPrivilegeValueW: { args: [FFIType.ptr, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
    AdjustTokenPrivileges: { args: [FFIType.u64, FFIType.i32, FFIType.ptr, FFIType.u32, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
  });
  const kernel = dlopen('kernel32.dll', { CloseHandle: { args: [FFIType.u64], returns: FFIType.i32 } });
  try {
    const handle = new BigUint64Array(1);
    // -1 is the current-process pseudo handle; 0x28 is TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY.
    if (!advapi.symbols.OpenProcessToken(-1, 0x28, handle)) throw new Error('OpenProcessToken failed');
    const token = handle[0]!;
    try {
      // TOKEN_PRIVILEGES: a count, then one { LUID low, LUID high, attributes } triple per privilege; attributes 0 disables.
      const names = ['SeBackupPrivilege', 'SeRestorePrivilege'];
      const disable = new DataView(new ArrayBuffer(4 + 12 * names.length));
      disable.setUint32(0, names.length, true);
      names.forEach((name, index) => {
        const luid = new Uint32Array(2);
        if (!advapi.symbols.LookupPrivilegeValueW(null, Buffer.from(`${name}\0`, 'utf16le'), luid)) throw new Error(`LookupPrivilegeValueW ${name} failed`);
        disable.setUint32(4 + 12 * index, luid[0]!, true);
        disable.setUint32(8 + 12 * index, luid[1]!, true);
        disable.setUint32(12 + 12 * index, 0, true);
      });
      const previous = new Uint8Array(disable.byteLength);
      if (!advapi.symbols.AdjustTokenPrivileges(token, 0, new Uint8Array(disable.buffer), previous.byteLength, previous, new Uint32Array(1))) {
        throw new Error('AdjustTokenPrivileges failed');
      }
      try { body(); } finally { advapi.symbols.AdjustTokenPrivileges(token, 0, previous, 0, null, null); }
    } finally { kernel.symbols.CloseHandle(token); }
  } finally { advapi.close(); kernel.close(); }
}

const NOW = new Date(2026, 9, 11, 9, 5, 7);

describe('review-write-report', () => {
  it('creates reviews/<local timestamp>-<slug>.md and leaves every other file in the feature dir alone', () => {
    const { root, feature } = project();
    writeFileSync(join(feature, 'plan.md'), 'plan');
    const result = writeReviewReport(root, feature, 'standard-review', '# report\n', NOW);
    expect(result).toEqual({ ok: true, path: join(feature, 'reviews', '20261011-090507-standard-review.md'), redactions: 0 });
    expect(readFileSync(join(feature, 'reviews', '20261011-090507-standard-review.md'), 'utf-8')).toBe('# report\n');
    expect(readdirSync(feature).sort()).toEqual(['plan.md', 'reviews']);
  });

  it('a same-second, same-slug rerun stops with collision_exists and the first report stays byte-identical (AC2)', () => {
    const { root, feature } = project();
    writeReviewReport(root, feature, 'standard-review', 'first', NOW);
    const second = writeReviewReport(root, feature, 'standard-review', 'second', NOW);
    expect(second).toEqual({ ok: false, error: 'collision_exists' });
    expect(readFileSync(join(feature, 'reviews', '20261011-090507-standard-review.md'), 'utf-8')).toBe('first');
    expect(readdirSync(join(feature, 'reviews'))).toHaveLength(1);
  });

  it('a different second or a different slug is a new file, never a replacement', () => {
    const { root, feature } = project();
    writeReviewReport(root, feature, 'a', 'one', NOW);
    expect(writeReviewReport(root, feature, 'a', 'two', new Date(NOW.getTime() + 1000)).ok).toBe(true);
    expect(writeReviewReport(root, feature, 'b', 'three', NOW).ok).toBe(true);
    expect(readdirSync(join(feature, 'reviews'))).toHaveLength(3);
  });

  it('a dangling symlink at the target counts as a collision and is not written through', () => {
    const { root, feature } = project();
    mkdirSync(join(feature, 'reviews'));
    const outside = join(root, 'outside.txt');
    symlinkSync(outside, join(feature, 'reviews', '20261011-090507-link.md'));
    expect(writeReviewReport(root, feature, 'link', 'x', NOW)).toEqual({ ok: false, error: 'collision_exists' });
    expect(() => readFileSync(outside)).toThrow();
  });

  it.each(['', 'Upper', 'has space', '../escape', 'a/b', '-lead', 'trail-', 'dou--ble', 'x'.repeat(51)])('rejects the slug %p', (slug) => {
    const { root, feature } = project();
    expect(writeReviewReport(root, feature, slug, 'x', NOW)).toEqual({ ok: false, error: 'invalid_slug' });
    expect(readdirSync(feature)).toEqual([]);
  });

  it('accepts a 50-character slug', () => {
    const { root, feature } = project();
    expect(writeReviewReport(root, feature, 'x'.repeat(50), 'x', NOW).ok).toBe(true);
  });

  it('refuses a reviews/ that is a symlink out of the feature dir, and a feature dir outside the project root', () => {
    const { root, feature } = project();
    const elsewhere = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-elsewhere-')));
    roots.push(elsewhere);
    symlinkSync(elsewhere, join(feature, 'reviews'));
    expect(writeReviewReport(root, feature, 'x', 'x', NOW)).toEqual({ ok: false, error: 'unsafe_output_path' });
    expect(readdirSync(elsewhere)).toEqual([]);
    expect(writeReviewReport(root, elsewhere, 'x', 'x', NOW)).toEqual({ ok: false, error: 'unsafe_output_path' });
  });

  it('refuses a reviews entry that is a regular file', () => {
    const { root, feature } = project();
    writeFileSync(join(feature, 'reviews'), 'not a dir');
    expect(writeReviewReport(root, feature, 'x', 'x', NOW)).toEqual({ ok: false, error: 'unsafe_output_path' });
    expect(readFileSync(join(feature, 'reviews'), 'utf-8')).toBe('not a dir');
  });

  it('refuses a feature dir that does not exist', () => {
    const { root, feature } = project();
    expect(writeReviewReport(root, join(feature, 'missing'), 'x', 'x', NOW)).toEqual({ ok: false, error: 'unsafe_output_path' });
  });

  it.skipIf(process.getuid?.() === 0)('reports write_failed, with nothing left behind, when reviews/ is not writable', () => {
    const { root, feature } = project();
    mkdirSync(join(feature, 'reviews'));
    whileUnwritable(join(feature, 'reviews'), () => {
      expect(writeReviewReport(root, feature, 'x', 'x', NOW)).toEqual({ ok: false, error: 'write_failed' });
      expect(readdirSync(join(feature, 'reviews'))).toEqual([]);
    });
  });
});

const PLACEHOLDER_READY = '/tdk-plan sample-001 "reviews/{{TDK_REVIEW_REPORT_FILE}}"';
const FILE = '20261011-090507-full-standard.md';
const FILLED_READY = `/tdk-plan sample-001 "reviews/${FILE}"`;

describe('fillReportFileName', () => {
  it('fills the Ready line under Proposed Fix Phases and its repeat under Next actions', () => {
    const body = ['## Proposed Fix Phases', '### G1: Fix retries', '- Findings: F1', '', PLACEHOLDER_READY, '', '## Next actions', PLACEHOLDER_READY, ''].join('\n');
    expect(fillReportFileName(body, FILE)).toBe(body.replaceAll(PLACEHOLDER_READY, FILLED_READY));
  });

  it.each([
    ['a bullet', `- ${PLACEHOLDER_READY}`, `- ${FILLED_READY}`],
    ['a numbered item', `1. ${PLACEHOLDER_READY}`, `1. ${FILLED_READY}`],
    ['backticks', `\`${PLACEHOLDER_READY}\``, `\`${FILLED_READY}\``],
    ['a Ready line label', `- **Ready line**: \`${PLACEHOLDER_READY}\``, `- **Ready line**: \`${FILLED_READY}\``],
    ['a CRLF line end', `${PLACEHOLDER_READY}\r`, `${FILLED_READY}\r`],
  ])('fills a Ready line written as %s', (_name, line, filled) => {
    expect(fillReportFileName(`## Proposed Fix Phases\n${line}\n`, FILE)).toBe(`## Proposed Fix Phases\n${filled}\n`);
  });

  it.each(['## 7. Proposed Fix Phases', '### Proposed Fix Phases', '## 7) Proposed Fix Phases'])('finds the section under the heading %p', (heading) => {
    expect(fillReportFileName(`${heading}\n${PLACEHOLDER_READY}`, FILE)).toBe(`${heading}\n${FILLED_READY}`);
  });

  it('keeps the contract Ready line quoted as finding evidence, above the section', () => {
    const quoted = '/tdk-plan <task-id> "reviews/{{TDK_REVIEW_REPORT_FILE}}"';
    const body = ['## Findings by severity', `- F1 report-contract.md:58: ${quoted}`, `  ${quoted}`, '## Proposed Fix Phases', PLACEHOLDER_READY].join('\n');
    const filled = fillReportFileName(body, FILE);
    expect(filled.split('\n').slice(0, 3)).toEqual(body.split('\n').slice(0, 3));
    expect(filled.endsWith(FILLED_READY)).toBe(true);
  });

  it('anchors on the last heading when evidence quotes the heading and a Ready line under it', () => {
    const body = ['## Findings by severity', '```text', '## Proposed Fix Phases', PLACEHOLDER_READY, '```', '## Proposed Fix Phases', PLACEHOLDER_READY].join('\n');
    const lines = fillReportFileName(body, FILE).split('\n');
    expect(lines[3]).toBe(PLACEHOLDER_READY);
    expect(lines[6]).toBe(FILLED_READY);
  });

  it('keeps a placeholder inside a sentence below the heading', () => {
    const body = `## Proposed Fix Phases\nRun ${PLACEHOLDER_READY} once the groups look right.\n${PLACEHOLDER_READY}`;
    expect(fillReportFileName(body, FILE)).toBe(`## Proposed Fix Phases\nRun ${PLACEHOLDER_READY} once the groups look right.\n${FILLED_READY}`);
  });

  it('leaves a body with no Proposed Fix Phases heading, or no placeholder, unchanged', () => {
    expect(fillReportFileName(`## Summary\n${PLACEHOLDER_READY}`, FILE)).toBe(`## Summary\n${PLACEHOLDER_READY}`);
    expect(fillReportFileName('## Proposed Fix Phases\nNone.\n', FILE)).toBe('## Proposed Fix Phases\nNone.\n');
  });

  it('writes the Ready line with the file name of the path it returns', () => {
    const { root, feature } = project();
    const body = ['## Proposed Fix Phases', PLACEHOLDER_READY, '## Next actions', `- ${PLACEHOLDER_READY}`, ''].join('\n');
    const result = writeReviewReport(root, feature, 'full-standard', body, NOW);
    if (!result.ok) throw new Error(result.error);
    const name = result.path.split(/[\\/]/).pop()!;
    expect(name).toBe(FILE);
    expect(readFileSync(result.path, 'utf-8')).toBe(['## Proposed Fix Phases', FILLED_READY, '## Next actions', `- ${FILLED_READY}`, ''].join('\n'));
    expect(result.redactions).toBe(0);
  });
});

describe('review-write-report bundle', () => {
  async function run(root: string, feature: string, slug: string, body: string, bundle = BUNDLE, extra: string[] = []) {
    const proc = Bun.spawn([process.execPath, '--no-install', bundle, '--project-root', root, '--feature-dir', feature, '--slug', slug, ...extra], {
      cwd: root, stdin: new Blob([body]), stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, TZ: Intl.DateTimeFormat().resolvedOptions().timeZone },
    });
    const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
    return { exitCode: await proc.exited, stderr, payload: JSON.parse(stdout) };
  }

  it('writes stdin verbatim and prints {ok, path}', async () => {
    const { root, feature } = project();
    const body = '---\nverdict: pass\n---\nBody with unicode: tiếng Việt\n';
    const first = await run(root, feature, 'cli-case', body);
    expect(first.exitCode).toBe(0);
    expect(first.payload.ok).toBe(true);
    expect(readFileSync(first.payload.path, 'utf-8')).toBe(body);
    expect(first.payload.path).toMatch(/reviews[\\/]\d{8}-\d{6}-cli-case\.md$/);
  });

  it('exits 1 with an error envelope for an invalid slug and writes nothing', async () => {
    const { root, feature } = project();
    const result = await run(root, feature, 'Bad Slug', 'x');
    expect(result.exitCode).toBe(1);
    expect(result.payload).toEqual({ ok: false, error: 'invalid_slug' });
    expect(readdirSync(feature)).toEqual([]);
  });

  /** The whole skill dir copied outside any project, so nothing under a consumer `.specify/scripts/ts` can be imported. */
  function isolatedBundle(): string {
    const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'review-skill-')));
    roots.push(dir);
    // Only what ships: scripts/ without node_modules. tests/ and anything else stays behind.
    cpSync(resolve(BUNDLE, '..'), join(dir, 'tdk-review', 'scripts'), { recursive: true, filter: (src) => !src.includes('node_modules') });
    return join(dir, 'tdk-review', 'scripts', 'review-write-report.js');
  }

  it('writes a report from a copy of the skill dir that lives outside any project', async () => {
    const { root, feature } = project();
    const result = await run(root, feature, 'lone', 'first', isolatedBundle());
    expect(result.exitCode).toBe(0);
    expect(readFileSync(result.payload.path, 'utf-8')).toBe('first');
  });

  it('a target that already exists for this second collides through the bundle and stays byte-identical (AC2)', async () => {
    const { root, feature } = project();
    // Occupy every second the spawned bundle could stamp, so the collision path always runs regardless of clock ticks.
    const taken: string[] = [];
    mkdirSync(join(feature, 'reviews'));
    const start = Date.now();
    for (let offset = 0; offset <= 4; offset++) {
      const d = new Date(start + offset * 1000);
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
      const path = join(feature, 'reviews', `${stamp}-lone.md`);
      writeFileSync(path, 'first');
      taken.push(path);
    }
    const second = await run(root, feature, 'lone', 'second', isolatedBundle());
    expect(second.exitCode).toBe(1);
    expect(second.payload).toEqual({ ok: false, error: 'collision_exists' });
    for (const path of taken) expect(readFileSync(path, 'utf-8')).toBe('first');
    expect(readdirSync(join(feature, 'reviews'))).toHaveLength(taken.length);
  });

  it('redacts a planted secret before it reaches disk, keeps SHAs, paths and requirement IDs, and reports the count', async () => {
    const { root, feature } = project();
    const token = `ghp_${'a'.repeat(36)}`;
    const body = ['base_commit: 4a523876183951814192e21e5821bb805b6d334b', 'file: apps/api/src/a.ts:42', `evidence: const t = "${token}";`, 'FR-001 missing'].join('\n');
    const result = await run(root, feature, 'secret-case', body, isolatedBundle());
    expect(result.exitCode).toBe(0);
    expect(result.payload.redactions).toBe(1);
    const written = readFileSync(result.payload.path, 'utf-8');
    expect(written).not.toContain(token);
    expect(written).toContain('[REDACTED:github-token]');
    expect(written).toContain('base_commit: 4a523876183951814192e21e5821bb805b6d334b');
    expect(written).toContain('apps/api/src/a.ts:42');
    expect(written).toContain('FR-001 missing');
  });

  const KEPT_BODY = [
    '## Proposed Fix Phases',
    '/tdk-plan sample-001 "fix the retry loop"',
    'skill: /backend-checks',
    'route: GET /health',
    'html: <span>a</span>',
    'skills_loaded: [/backend-checks]',
  ].join('\n');

  it('keeps slash-command seeds, skill locators, routes and closing tags through the bundle', async () => {
    const { root, feature } = project();
    const result = await run(root, feature, 'kept-case', KEPT_BODY, isolatedBundle());
    expect(result.exitCode).toBe(0);
    expect(result.payload.redactions).toBe(0);
    expect(readFileSync(result.payload.path, 'utf-8')).toBe(KEPT_BODY);
  });

  it('redacts a machine path, a Windows drive path and a token through the bundle while the seed survives', async () => {
    const { root, feature } = project();
    const token = `ghp_${'b'.repeat(36)}`;
    const body = [KEPT_BODY, 'path: /home/fake-person/x', String.raw`drive: C:\Users\FakePerson\x`, `evidence: const t = "${token}";`].join('\n');
    const result = await run(root, feature, 'mixed-case', body, isolatedBundle());
    expect(result.exitCode).toBe(0);
    expect(result.payload.redactions).toBe(3);
    const written = readFileSync(result.payload.path, 'utf-8');
    for (const secret of ['/home/fake-person', 'FakePerson', token]) expect(written).not.toContain(secret);
    expect(written).toContain('/tdk-plan sample-001 "fix the retry loop"');
    expect(written).toContain('skill: /backend-checks');
  });

  it('redacts only the machine path in a body of slash commands and routes through the bundle', async () => {
    const { root, feature } = project();
    const body = [
      '## Proposed Fix Phases',
      '/tdk-plan sample-001 "first fix"',
      '- **Ready line**: `/tdk-plan sample-001 "second fix"`',
      'Re-run `/tdk-review`, then `/tdk-status`, then `/tdk-archive`.',
      'GET /health',
      'skill: /backend-checks',
      'evidence: /home/fake/x',
    ].join('\n');
    const result = await run(root, feature, 'commands-case', body, isolatedBundle());
    expect(result.exitCode).toBe(0);
    expect(result.payload.redactions).toBe(1);
    expect(readFileSync(result.payload.path, 'utf-8')).toBe(body.replace('/home/fake/x', '[REDACTED:absolute-path]'));
  });

  it('redacts only the Git Bash home path inside a seed description through the bundle', async () => {
    const { root, feature } = project();
    const body = '## Proposed Fix Phases\n/tdk-plan sample-001 "fix /c/Users/fake-person/x"';
    const result = await run(root, feature, 'seed-path-case', body, isolatedBundle());
    expect(result.exitCode).toBe(0);
    expect(result.payload.redactions).toBe(1);
    expect(readFileSync(result.payload.path, 'utf-8')).toBe('## Proposed Fix Phases\n/tdk-plan sample-001 "fix [REDACTED:absolute-path]"');
  });

  it('keeps a file pointer with a credential word and its nested line while redacting a real assignment through the bundle', async () => {
    const { root, feature } = project();
    const body = ['- See x-auth-y.md:177', '  - nested one', 'db.password: 123456'].join('\n');
    const result = await run(root, feature, 'pointer-case', body);
    expect(result.exitCode).toBe(0);
    expect(result.payload.redactions).toBe(1);
    const written = readFileSync(result.payload.path, 'utf-8');
    expect(written).toContain('- See x-auth-y.md:177\n  - nested one\n');
    expect(written).not.toContain('123456');
  });

  it('fills the Ready line with the written file name through the bundle', async () => {
    const { root, feature } = project();
    const result = await run(root, feature, 'ready-case', `## Proposed Fix Phases\n${PLACEHOLDER_READY}\n`, isolatedBundle());
    expect(result.exitCode).toBe(0);
    const name = String(result.payload.path).split(/[\\/]/).pop();
    expect(readFileSync(result.payload.path, 'utf-8')).toBe(`## Proposed Fix Phases\n/tdk-plan sample-001 "reviews/${name}"\n`);
  });

  it('exits 1 with invalid_arguments for an unknown flag or a missing option', async () => {
    const { root, feature } = project();
    const unknown = await run(root, feature, 'x', 'x', BUNDLE, ['--bogus']);
    expect(unknown.exitCode).toBe(1);
    expect(unknown.payload).toEqual({ ok: false, error: 'invalid_arguments' });
    const proc = Bun.spawn([process.execPath, '--no-install', BUNDLE, '--project-root', root], { stdin: new Blob(['x']), stdout: 'pipe', stderr: 'pipe' });
    expect(JSON.parse(await new Response(proc.stdout).text())).toEqual({ ok: false, error: 'invalid_arguments' });
    expect(await proc.exited).toBe(1);
  });
});
