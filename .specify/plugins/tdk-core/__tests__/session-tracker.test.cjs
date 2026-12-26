const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { recordSession } = require('../lib/session-tracker.cjs');

function makeFixture(t, { withTaskFolder = true, ticketId = 'SAMPLE-001' } = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'session-tracker-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const specsRoot = '.specify';
  const defaultFolder = 'specs';
  if (withTaskFolder) {
    fs.mkdirSync(path.join(cwd, specsRoot, defaultFolder, ticketId), { recursive: true });
  }
  const folder = path.join(cwd, specsRoot, defaultFolder, ticketId);
  return {
    cwd,
    specsRoot,
    defaultFolder,
    ticketId,
    folder,
    file: path.join(folder, 'sessions.jsonl'),
    legacyFile: path.join(folder, 'sessions.txt'),
    lockPath: path.join(folder, 'sessions.jsonl.lock')
  };
}

/** Provenance factory plus an invocation counter, so callers can assert laziness. */
function spyProvenance(sessionId, extra = {}) {
  const spy = () => {
    spy.calls += 1;
    return {
      v: 1,
      session: sessionId,
      harness: 'claude',
      harnessSource: 'default',
      firstSeen: '2026-09-09T00:00:00.000Z',
      machineId: 'abcdef012345',
      os: 'linux-x64',
      source: 'prompt-mention',
      ...extra
    };
  };
  spy.calls = 0;
  return spy;
}

function readLines(file) {
  return fs.readFileSync(file, 'utf-8').split('\n').filter((line) => line.length > 0);
}

test('skip when ticketId is null', (t) => {
  const { cwd, specsRoot, defaultFolder } = makeFixture(t);
  const result = recordSession({ specsRoot, defaultFolder, ticketId: null, sessionId: 'abc', cwd });
  assert.deepEqual(result, { skipped: 'missing-id' });
});

test('skip when sessionId is empty', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId } = makeFixture(t);
  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: '', cwd });
  assert.deepEqual(result, { skipped: 'missing-id' });
});

test('skip when task folder missing', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId } = makeFixture(t, { withTaskFolder: false });
  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'abc', cwd });
  assert.deepEqual(result, { skipped: 'no-task-folder' });
});

test('archived task folder receives the record when the active folder is gone', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t, { withTaskFolder: false });
  const archived = path.join(cwd, '.specify', 'archive', 'specs', ticketId);
  fs.mkdirSync(archived, { recursive: true });

  const result = recordSession({
    specsRoot, defaultFolder, ticketId, sessionId: 'session-arch', cwd, provenance: spyProvenance('session-arch')
  });

  assert.deepEqual(result, { recorded: true, isNew: true });
  assert.equal(fs.existsSync(path.dirname(file)), false, 'active folder must not be created');
  const lines = readLines(path.join(archived, 'sessions.jsonl'));
  assert.equal(JSON.parse(lines[0]).session, 'session-arch');
  assert.equal(fs.existsSync(path.join(archived, 'sessions.jsonl.lock')), false);
});

test('active folder wins when both active and archived folders exist', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t);
  const archived = path.join(cwd, '.specify', 'archive', 'specs', ticketId);
  fs.mkdirSync(archived, { recursive: true });

  recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-both', cwd, provenance: spyProvenance('session-both') });

  assert.equal(readLines(file).length, 1);
  assert.equal(fs.existsSync(path.join(archived, 'sessions.jsonl')), false);
});

test('skip and create nothing when neither active nor archived folder exists', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId } = makeFixture(t, { withTaskFolder: false });
  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'abc', cwd });
  assert.deepEqual(result, { skipped: 'no-task-folder' });
  assert.equal(fs.existsSync(path.join(cwd, '.specify')), false);
});

test('a nested defaultFolder falls back to <root>/archive/<defaultFolder>/<ticket>', (t) => {
  const { cwd, specsRoot, ticketId } = makeFixture(t, { withTaskFolder: false });
  const archived = path.join(cwd, '.specify', 'archive', 'specs', 'team', ticketId);
  fs.mkdirSync(archived, { recursive: true });

  const result = recordSession({ specsRoot, defaultFolder: 'specs/team', ticketId, sessionId: 'nested', cwd });

  assert.deepEqual(result, { recorded: true, isNew: true });
  assert.equal(readLines(path.join(archived, 'sessions.jsonl')).length, 1);
  assert.equal(fs.existsSync(path.join(cwd, '.specify', 'specs')), false);
});

test('a "." or ".." defaultFolder never falls back, even when the target directory exists', (t) => {
  // Directories the archive layout would pick for that defaultFolder, none of them the active folder.
  const archiveTargets = {
    '.': [['.specify', 'archive'], ['archive', '.specify']],
    '..': [['.specify']]
  };
  for (const [defaultFolder, targets] of Object.entries(archiveTargets)) {
    const { cwd, specsRoot, ticketId } = makeFixture(t, { withTaskFolder: false });
    const dirs = targets.map((segments) => path.join(cwd, ...segments, ticketId));
    for (const dir of dirs) fs.mkdirSync(dir, { recursive: true });

    const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'esc', cwd });

    assert.deepEqual(result, { skipped: 'no-task-folder' }, `defaultFolder ${defaultFolder}`);
    for (const dir of dirs) assert.equal(fs.existsSync(path.join(dir, 'sessions.jsonl')), false);
  }
});

test('T1 first association writes one provenance record', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file, legacyFile } = makeFixture(t);
  const provenance = spyProvenance('session-001');

  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-001', cwd, provenance });
  assert.deepEqual(result, { recorded: true, isNew: true });

  const lines = readLines(file);
  assert.equal(lines.length, 1);
  const record = JSON.parse(lines[0]);
  assert.equal(record.v, 1);
  assert.equal(record.session, 'session-001');
  assert.equal(record.harness, 'claude');
  assert.equal(record.harnessSource, 'default');
  assert.equal(record.firstSeen, '2026-09-09T00:00:00.000Z');
  assert.equal(record.machineId, 'abcdef012345');
  assert.equal(record.os, 'linux-x64');
  assert.equal(record.source, 'prompt-mention');
  assert.equal(provenance.calls, 1);
  assert.equal(fs.existsSync(legacyFile), false, 'legacy file must never be created');
});

test('appends a second association to an existing record file', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t);
  recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-a', cwd, provenance: spyProvenance('session-a') });
  recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-b', cwd, provenance: spyProvenance('session-b') });

  const sessions = readLines(file).map((line) => JSON.parse(line).session);
  assert.deepEqual(sessions, ['session-a', 'session-b']);
});

test('T2 same session twice leaves the file byte-identical and skips provenance', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t);
  const provenance = spyProvenance('session-001');

  recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-001', cwd, provenance });
  const before = fs.readFileSync(file);

  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-001', cwd, provenance });
  assert.deepEqual(result, { recorded: false, isNew: false });
  assert.deepEqual(fs.readFileSync(file), before);
  assert.equal(provenance.calls, 1, 'no provenance collection on a dedup hit');
});

test('T3 legacy sessions.txt entry suppresses the append and stays untouched', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file, legacyFile } = makeFixture(t);
  fs.writeFileSync(legacyFile, 'session-legacy\n');
  const provenance = spyProvenance('session-legacy');

  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-legacy', cwd, provenance });

  assert.deepEqual(result, { recorded: false, isNew: false });
  assert.equal(fs.existsSync(file), false);
  assert.equal(fs.readFileSync(legacyFile, 'utf-8'), 'session-legacy\n');
  assert.equal(provenance.calls, 0);
});

test('T4 corrupt line mid-file is preserved and does not block the append', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t);
  const corrupt = '{"v":1,"session":"session-trunc"';
  fs.writeFileSync(file, `${JSON.stringify({ v: 1, session: 'session-old' })}\n${corrupt}\n`);

  const result = recordSession({
    specsRoot, defaultFolder, ticketId, sessionId: 'session-new', cwd, provenance: spyProvenance('session-new')
  });

  assert.deepEqual(result, { recorded: true, isNew: true });
  const lines = readLines(file);
  assert.equal(lines.length, 3);
  assert.equal(lines[1], corrupt, 'corrupt line preserved verbatim');
  assert.equal(JSON.parse(lines[0]).session, 'session-old');
  assert.equal(JSON.parse(lines[2]).session, 'session-new');
});

test('T5 truncated final line does not fuse with the new record', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t);
  fs.writeFileSync(file, '{"v":1,"session":"session-cut"');

  recordSession({
    specsRoot, defaultFolder, ticketId, sessionId: 'session-new', cwd, provenance: spyProvenance('session-new')
  });

  const lines = readLines(file);
  assert.equal(lines.length, 2);
  assert.equal(lines[0], '{"v":1,"session":"session-cut"');
  assert.equal(JSON.parse(lines[1]).session, 'session-new');
});

test('T6 null, array, session-less and unknown-version lines are skipped for dedup', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t);
  fs.writeFileSync(file, [
    'null',
    '["session-001"]',
    '{"v":1,"harness":"claude"}',
    '{"v":99,"session":"session-001"}',
    '',
    '   '
  ].join('\n') + '\n');

  const result = recordSession({
    specsRoot, defaultFolder, ticketId, sessionId: 'session-001', cwd, provenance: spyProvenance('session-001')
  });

  assert.deepEqual(result, { recorded: true, isNew: true }, 'none of those lines claims session-001');
  const appended = JSON.parse(readLines(file).at(-1));
  assert.equal(appended.session, 'session-001');
});

test('T7 lock contention returns lock-timeout without appending', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file, lockPath } = makeFixture(t);
  fs.writeFileSync(lockPath, '');
  const provenance = spyProvenance('session-001');

  const start = Date.now();
  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-001', cwd, provenance });
  const elapsed = Date.now() - start;

  assert.deepEqual(result, { skipped: 'lock-timeout' });
  assert.ok(elapsed >= 100, `expected ≥100ms backoff, got ${elapsed}ms`);
  assert.equal(fs.existsSync(file), false, 'no unlocked-append fallback');

  fs.unlinkSync(lockPath);
});

test('T8 append failure throws to the caller and still unlinks the lock', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, lockPath } = makeFixture(t);

  const original = fs.appendFileSync;
  fs.appendFileSync = () => { throw new Error('disk-full'); };

  try {
    assert.throws(
      () => recordSession({
        specsRoot, defaultFolder, ticketId, sessionId: 'session-001', cwd, provenance: spyProvenance('session-001')
      }),
      /disk-full/
    );
  } finally {
    fs.appendFileSync = original;
  }

  assert.equal(fs.existsSync(lockPath), false);
});

test('lock cleanup on happy path', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, lockPath } = makeFixture(t);
  recordSession({
    specsRoot, defaultFolder, ticketId, sessionId: 'session-001', cwd, provenance: spyProvenance('session-001')
  });

  assert.equal(fs.existsSync(lockPath), false);
});

test('records a minimal valid line when no provenance factory is supplied', (t) => {
  const { cwd, specsRoot, defaultFolder, ticketId, file } = makeFixture(t);

  const result = recordSession({ specsRoot, defaultFolder, ticketId, sessionId: 'session-bare', cwd });

  assert.deepEqual(result, { recorded: true, isNew: true });
  assert.deepEqual(JSON.parse(readLines(file)[0]), { v: 1, session: 'session-bare' });
});
