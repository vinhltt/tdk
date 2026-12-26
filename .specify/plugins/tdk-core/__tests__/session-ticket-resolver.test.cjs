const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const {
  getGitBranch,
  extractTicketFromBranch
} = require('../lib/context-builder.cjs');
const {
  resolveSessionTickets,
  taskFolderCandidates
} = require('../lib/session-ticket-resolver.cjs');

function makeFixture(t) {
  const fixtureRoot = fs.realpathSync.native(
    fs.mkdtempSync(path.join(os.tmpdir(), 'tdk-ticket-resolver-'))
  );
  const workspaceRoot = path.join(fixtureRoot, 'workspace');
  const specsDir = path.join(workspaceRoot, '.specify', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));

  return {
    fixtureRoot,
    workspaceRoot,
    specsDir,
    config: {
      subWorkspaces: [],
      git: { prefixList: 'AA,SAMPLE,MRR,tdk' },
      specs: {
        root: '.specify',
        defaultFolder: 'specs',
        ticketFormat: '^([a-z]+)-([0-9]+)$'
      }
    }
  };
}

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 3000
  }).trim();
}

function initRepo(repoPath, branch = 'main') {
  fs.mkdirSync(repoPath, { recursive: true });
  git(repoPath, 'init', '--quiet');
  git(repoPath, 'config', 'user.email', 'tdk-tests@example.invalid');
  git(repoPath, 'config', 'user.name', 'TDK Tests');
  git(repoPath, 'config', 'commit.gpgSign', 'false');
  fs.writeFileSync(path.join(repoPath, '.gitkeep'), 'fixture\n');
  git(repoPath, 'add', '.gitkeep');
  git(repoPath, 'commit', '--quiet', '-m', 'fixture');
  git(repoPath, 'branch', '-M', branch);
}

function addTaskFolder(specsDir, ticketId) {
  fs.mkdirSync(path.join(specsDir, ticketId), { recursive: true });
}

function resolve(fixture, overrides = {}) {
  const payload = {
    sessionId: 'session-001',
    prompt: '',
    ...overrides.payload
  };
  return resolveSessionTickets({
    payload,
    config: overrides.config === undefined ? fixture.config : overrides.config,
    workspaceRoot: overrides.workspaceRoot || fixture.workspaceRoot
  });
}

function recorded(ticketIds, source = 'prompt-mention', skipped = []) {
  return {
    associations: ticketIds.map(ticketId => ({ ticketId, source })),
    skipped,
    reason: null
  };
}

function unresolved(reason) {
  return { associations: [], skipped: [], reason };
}

test('getGitBranch reads the requested repository and returns null when detached', (t) => {
  const fixture = makeFixture(t);
  const repo = path.join(fixture.workspaceRoot, 'service');
  initRepo(repo, 'feature/SAMPLE-001');

  assert.equal(getGitBranch(repo), 'feature/SAMPLE-001');
  git(repo, 'checkout', '--quiet', '--detach');
  assert.equal(getGitBranch(repo), null);
});

test('extractTicketFromBranch keeps case-sensitive default and supports opt-in insensitive matching', () => {
  const format = '^([a-z]+)-([0-9]+)$';
  assert.equal(extractTicketFromBranch('feature/SAMPLE-001', format, ''), null);
  assert.equal(
    extractTicketFromBranch('feature/SAMPLE-001', format, '', { caseInsensitive: true }),
    'SAMPLE-001'
  );
});

test('prompt lexemes only associate on full-token matches', (t) => {
  const fixture = makeFixture(t);
  for (const ticketId of ['sample-001', 'sample-002']) addTaskFolder(fixture.specsDir, ticketId);

  const cases = [
    ['spec sample-001 đang làm gì', ['sample-001']],
    ['SAMPLE-001, (sample-002)', ['sample-001', 'sample-002']],
    ['sample-001 sample-001', ['sample-001']],
    ['/pav-status SAMPLE-001 then /tdk-status sample-002', ['sample-001', 'sample-002']],
    ['https://tracker.invalid/browse/SAMPLE-001', ['sample-001']],
    ['.specify/specs/sample-001/plan.md', ['sample-001']],
    ['`sample-001`', ['sample-001']],
    ['xSAMPLE-001y sample-001_suffix sample-001-suffix', []],
    ['ésample-001 sample-001é', []]
  ];

  // No CWD is supplied, so a row with zero prompt candidates falls through to
  // the branch step and stops at `invalid-cwd` instead of associating anything.
  for (const [prompt, expected] of cases) {
    assert.deepEqual(
      resolve(fixture, { payload: { sessionId: `session-${expected.join('-') || 'none'}`, prompt } }),
      expected.length > 0 ? recorded(expected) : unresolved('invalid-cwd'),
      prompt
    );
  }
});

test('a mentioned ticket without a spec folder is skipped and blocks branch fallback', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');
  initRepo(fixture.workspaceRoot, 'feature/SAMPLE-001');

  assert.deepEqual(
    resolve(fixture, { payload: { prompt: 'compare sample-001 with sample-999' } }),
    recorded(['sample-001'], 'prompt-mention', [{ ticketId: 'sample-999', reason: 'no-task-folder' }])
  );
  assert.deepEqual(
    resolve(fixture, { payload: { prompt: 'inspect sample-999 only' } }),
    { associations: [], skipped: [{ ticketId: 'sample-999', reason: 'no-task-folder' }], reason: null }
  );
});

test('a task folder created in upper case matches its lowercase ticket id', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'SAMPLE-010');
  const location = { workspaceRoot: fixture.workspaceRoot, specsRoot: '.specify', defaultFolder: 'specs' };

  assert.deepEqual(resolve(fixture, { payload: { prompt: 'continue sample-010' } }), recorded(['sample-010']));
  assert.equal(taskFolderCandidates(location, 'sample-010').active, path.join(fixture.specsDir, 'SAMPLE-010'));
  assert.equal(taskFolderCandidates(location, 'sample-011').active, path.join(fixture.specsDir, 'sample-011'));
});

test('active folders that differ only by case leave the ticket without a folder, even when archived', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'SAMPLE-020');
  if (fs.existsSync(path.join(fixture.specsDir, 'sample-020'))) return; // case-insensitive filesystem
  addTaskFolder(fixture.specsDir, 'Sample-020');
  fs.mkdirSync(path.join(path.dirname(fixture.specsDir), 'archive', 'specs', 'sample-020'), { recursive: true });

  assert.deepEqual(
    resolve(fixture, { payload: { prompt: 'continue sample-020' } }),
    { associations: [], skipped: [{ ticketId: 'sample-020', reason: 'no-task-folder' }], reason: null }
  );
});

test('a symlinked task folder matches its ticket id ignoring case', (t) => {
  const fixture = makeFixture(t);
  const real = path.join(fixture.fixtureRoot, 'elsewhere');
  fs.mkdirSync(real, { recursive: true });
  fs.symlinkSync(real, path.join(fixture.specsDir, 'SAMPLE-030'));
  const location = { workspaceRoot: fixture.workspaceRoot, specsRoot: '.specify', defaultFolder: 'specs' };

  assert.equal(taskFolderCandidates(location, 'sample-030').active, path.join(fixture.specsDir, 'SAMPLE-030'));
  assert.deepEqual(resolve(fixture, { payload: { prompt: 'continue sample-030' } }), recorded(['sample-030']));
});

test('a file named like the ticket does not hide its upper-case task folder', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'SAMPLE-050');
  if (fs.existsSync(path.join(fixture.specsDir, 'sample-050'))) return; // case-insensitive filesystem
  fs.writeFileSync(path.join(fixture.specsDir, 'sample-050'), 'not a folder');
  const location = { workspaceRoot: fixture.workspaceRoot, specsRoot: '.specify', defaultFolder: 'specs' };

  assert.equal(taskFolderCandidates(location, 'sample-050').active, path.join(fixture.specsDir, 'SAMPLE-050'));
});

test('archived folders that differ only by case are not used as a fallback', (t) => {
  const fixture = makeFixture(t);
  const archivedDir = path.join(path.dirname(fixture.specsDir), 'archive', 'specs');
  fs.mkdirSync(path.join(archivedDir, 'SAMPLE-040'), { recursive: true });
  if (fs.existsSync(path.join(archivedDir, 'sample-040'))) return; // case-insensitive filesystem
  fs.mkdirSync(path.join(archivedDir, 'Sample-040'));
  const location = { workspaceRoot: fixture.workspaceRoot, specsRoot: '.specify', defaultFolder: 'specs' };

  assert.equal(taskFolderCandidates(location, 'sample-040').archived, null);
  assert.deepEqual(
    resolve(fixture, { payload: { prompt: 'continue sample-040' } }),
    { associations: [], skipped: [{ ticketId: 'sample-040', reason: 'no-task-folder' }], reason: null }
  );
});

test('a ticket whose spec is archived is an association; the active folder wins; nothing is created', (t) => {
  const fixture = makeFixture(t);
  const archivedDir = path.join(path.dirname(fixture.specsDir), 'archive', 'specs');
  fs.mkdirSync(path.join(archivedDir, 'sample-002'), { recursive: true });
  fs.mkdirSync(path.join(archivedDir, 'sample-003'), { recursive: true });
  addTaskFolder(fixture.specsDir, 'sample-003');

  assert.deepEqual(
    resolve(fixture, { payload: { prompt: 'sample-002 sample-003 sample-999' } }),
    recorded(['sample-002', 'sample-003'], 'prompt-mention', [{ ticketId: 'sample-999', reason: 'no-task-folder' }])
  );
  assert.equal(fs.existsSync(path.join(fixture.specsDir, 'sample-002')), false, 'no active folder is created');
  assert.equal(fs.existsSync(path.join(archivedDir, 'sample-999')), false);
});

test('an archived ticket is also accepted from the branch fallback', (t) => {
  const fixture = makeFixture(t);
  fs.mkdirSync(path.join(path.dirname(fixture.specsDir), 'archive', 'specs', 'sample-002'), { recursive: true });
  initRepo(fixture.workspaceRoot, 'feature/SAMPLE-002');

  assert.deepEqual(resolve(fixture, { payload: { cwd: fixture.workspaceRoot } }), recorded(['sample-002'], 'cwd-branch'));
});

test('a nested defaultFolder uses <root>/archive/<defaultFolder>/<ticket>', (t) => {
  const fixture = makeFixture(t);
  const config = { ...fixture.config, specs: { ...fixture.config.specs, defaultFolder: 'specs/team' } };
  fs.mkdirSync(path.join(fixture.workspaceRoot, '.specify', 'archive', 'specs', 'team', 'sample-002'), { recursive: true });
  // the old dirname/basename formula would have looked here
  fs.mkdirSync(path.join(fixture.workspaceRoot, '.specify', 'specs', 'archive', 'team', 'sample-004'), { recursive: true });

  assert.deepEqual(
    resolve(fixture, { config, payload: { prompt: 'sample-002 sample-004' } }),
    recorded(['sample-002'], 'prompt-mention', [{ ticketId: 'sample-004', reason: 'no-task-folder' }])
  );
});

test('a "." or ".." defaultFolder never resolves an archive fallback, even when the target exists', (t) => {
  for (const defaultFolder of ['.', '..', 'specs/../..', '/abs']) {
    const fixture = makeFixture(t);
    const config = { ...fixture.config, specs: { ...fixture.config.specs, defaultFolder } };
    for (const dir of [
      path.join(fixture.workspaceRoot, 'archive', '.specify', 'sample-002'),
      path.join(fixture.workspaceRoot, '.specify', 'archive', 'sample-002'),
      path.join(fixture.workspaceRoot, 'archive', 'sample-002')
    ]) fs.mkdirSync(dir, { recursive: true });

    assert.deepEqual(
      resolve(fixture, { config, payload: { prompt: 'sample-002' } }),
      { associations: [], skipped: [{ ticketId: 'sample-002', reason: 'no-task-folder' }], reason: null },
      `defaultFolder ${defaultFolder}`
    );
  }
});

test('configured syntax and literal prefixes are alternatives', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');

  const formatOnly = { ...fixture.config, git: { prefixList: '' } };
  assert.deepEqual(
    resolve(fixture, { config: formatOnly, payload: { prompt: 'sample-001' } }),
    recorded(['sample-001'])
  );

  const prefixesOnly = { ...fixture.config, specs: { ...fixture.config.specs, ticketFormat: '' } };
  assert.deepEqual(
    resolve(fixture, { config: prefixesOnly, payload: { prompt: 'SAMPLE-001' } }),
    recorded(['sample-001'])
  );
  assert.deepEqual(
    resolve(fixture, { config: prefixesOnly, payload: { prompt: 'aa-001 unknown-7' } }),
    { associations: [], skipped: [{ ticketId: 'aa-001', reason: 'no-task-folder' }], reason: null }
  );
});

test('unusable ticket rules are an invalid-config outcome', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');

  const noRules = { ...fixture.config, git: { prefixList: '' }, specs: { ...fixture.config.specs, ticketFormat: '' } };
  const brokenRegex = { ...fixture.config, git: { prefixList: '' }, specs: { ...fixture.config.specs, ticketFormat: '^([a-z' } };
  const emptyMatching = { ...fixture.config, git: { prefixList: '' }, specs: { ...fixture.config.specs, ticketFormat: '.*' } };
  const noSpecsRoot = { ...fixture.config, specs: { ...fixture.config.specs, root: '' } };

  for (const config of [noRules, brokenRegex, emptyMatching, noSpecsRoot]) {
    assert.deepEqual(resolve(fixture, { config, payload: { prompt: 'sample-001' } }), unresolved('invalid-config'));
  }
});

test('session id, prompt type, and workspace root are validated before any probe', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');

  for (const sessionId of [null, '', '   ', 42]) {
    assert.deepEqual(
      resolve(fixture, { payload: { sessionId, prompt: 'sample-001' } }),
      unresolved('no-session-id')
    );
  }
  assert.deepEqual(resolveSessionTickets(null), unresolved('no-session-id'));
  assert.deepEqual(
    resolve(fixture, { payload: { prompt: { text: 'sample-001' } } }),
    unresolved('invalid-prompt')
  );
  assert.deepEqual(
    resolve(fixture, { workspaceRoot: path.join(fixture.fixtureRoot, 'missing') }),
    unresolved('invalid-workspace-root')
  );
  assert.deepEqual(
    resolve(fixture, { workspaceRoot: '.specify' }),
    unresolved('invalid-workspace-root')
  );
});

test('branch fallback uses only the repository containing the activity CWD', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');
  addTaskFolder(fixture.specsDir, 'sample-002');
  initRepo(fixture.workspaceRoot, 'main');

  const service = path.join(fixture.workspaceRoot, 'service');
  initRepo(service, 'feature/SAMPLE-002');
  fixture.config.subWorkspaces = [{ name: 'service', path: 'service' }];

  assert.deepEqual(
    resolve(fixture, { payload: { cwd: service } }),
    recorded(['sample-002'], 'cwd-branch')
  );
  const nested = path.join(service, 'deep');
  fs.mkdirSync(nested, { recursive: true });
  assert.deepEqual(
    resolve(fixture, { payload: { sessionId: 'session-nested', cwd: nested } }),
    recorded(['sample-002'], 'cwd-branch')
  );

  assert.deepEqual(
    resolve(fixture, { payload: { sessionId: 'session-root', cwd: fixture.workspaceRoot } }),
    unresolved('no-ticket')
  );
});

test('branch tickets resolve descriptive suffixes but stay ambiguous for two distinct ids', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');
  initRepo(fixture.workspaceRoot, 'feature/SAMPLE-001-fix');

  assert.deepEqual(
    resolve(fixture, { payload: { cwd: fixture.workspaceRoot } }),
    recorded(['sample-001'], 'cwd-branch')
  );

  git(fixture.workspaceRoot, 'branch', '-M', 'feature/SAMPLE-001-vs-SAMPLE-002');
  assert.deepEqual(
    resolve(fixture, { payload: { sessionId: 'session-ambiguous', cwd: fixture.workspaceRoot } }),
    unresolved('ambiguous-branch-ticket')
  );
});

test('escaping or unapproved repositories never supply a branch ticket', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');
  initRepo(fixture.workspaceRoot, 'main');

  const unapproved = path.join(fixture.workspaceRoot, 'vendor');
  initRepo(unapproved, 'feature/SAMPLE-001');
  assert.deepEqual(
    resolve(fixture, { payload: { cwd: unapproved } }),
    unresolved('unapproved-repository')
  );

  const outside = path.join(fixture.fixtureRoot, 'outside');
  initRepo(outside, 'feature/SAMPLE-001');
  assert.deepEqual(
    resolve(fixture, { payload: { sessionId: 'session-outside', cwd: outside } }),
    unresolved('cwd-outside-workspace')
  );

  const link = path.join(fixture.workspaceRoot, 'linked');
  fs.symlinkSync(outside, link, 'dir');
  fixture.config.subWorkspaces = [{ name: 'linked', path: 'linked' }];
  assert.deepEqual(
    resolve(fixture, { payload: { sessionId: 'session-symlink', cwd: link } }),
    unresolved('cwd-outside-workspace')
  );

  fixture.config.subWorkspaces = [{ name: 'absolute', path: outside }];
  assert.deepEqual(
    resolve(fixture, { payload: { sessionId: 'session-absolute', cwd: outside } }),
    unresolved('cwd-outside-workspace')
  );
});

test('missing CWD, non-repository, and detached HEAD report distinct reasons', (t) => {
  const fixture = makeFixture(t);
  addTaskFolder(fixture.specsDir, 'sample-001');

  assert.deepEqual(resolve(fixture), unresolved('invalid-cwd'));
  assert.deepEqual(
    resolve(fixture, { payload: { cwd: path.join(fixture.workspaceRoot, 'missing') } }),
    unresolved('invalid-cwd')
  );
  assert.deepEqual(
    resolve(fixture, { payload: { cwd: '.specify' } }),
    unresolved('invalid-cwd')
  );

  const plain = makeFixture(t);
  addTaskFolder(plain.specsDir, 'sample-001');
  assert.deepEqual(
    resolve(plain, { payload: { cwd: plain.workspaceRoot } }),
    unresolved('git-error')
  );

  initRepo(fixture.workspaceRoot, 'feature/SAMPLE-001');
  git(fixture.workspaceRoot, 'checkout', '--quiet', '--detach');
  assert.deepEqual(
    resolve(fixture, { payload: { sessionId: 'session-detached', cwd: fixture.workspaceRoot } }),
    unresolved('detached-head')
  );
});
