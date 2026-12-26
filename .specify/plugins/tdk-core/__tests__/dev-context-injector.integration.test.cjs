const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const hookPath = path.resolve(__dirname, '../hooks/dev-context-injector.cjs');
const projectRoot = path.resolve(__dirname, '../../../../');
const directLogRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-context-injector-log-'));
const previousProjectDir = process.env.CLAUDE_PROJECT_DIR;
process.env.CLAUDE_PROJECT_DIR = directLogRoot;
const { main } = require('../hooks/dev-context-injector.cjs');
if (previousProjectDir === undefined) delete process.env.CLAUDE_PROJECT_DIR;
else process.env.CLAUDE_PROJECT_DIR = previousProjectDir;

test.after(() => fs.rmSync(directLogRoot, { recursive: true, force: true }));

function runHook(cwd, payload, { harness = 'claude', logRoot = directLogRoot } = {}) {
  return spawnSync(process.execPath, [hookPath], {
    cwd,
    input: JSON.stringify(payload),
    encoding: 'utf-8',
    env: {
      ...process.env,
      CLAUDE_PROJECT_DIR: logRoot,
      TDK_HARNESS: harness
    }
  });
}

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf-8',
    timeout: 3000
  });
}

function initializeGitRepository(cwd, branch) {
  runGit(cwd, ['init', '--quiet']);
  runGit(cwd, ['symbolic-ref', 'HEAD', `refs/heads/${branch}`]);
}

function makeWorkspace(t, {
  name = 'session-ticket-fixture',
  ticketIds = ['mrr-2836'],
  rootBranch = null,
  subWorkspaces = []
} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-context-injector-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const specifyDir = path.join(root, '.specify');
  fs.mkdirSync(path.join(specifyDir, 'specs'), { recursive: true });
  fs.writeFileSync(path.join(specifyDir, '.specify.json'), JSON.stringify({
    version: '1.0',
    name,
    subWorkspaces,
    git: {
      mainBranch: 'main',
      prefixList: 'mrr,sample'
    },
    specs: {
      root: '.specify',
      defaultFolder: 'specs',
      ticketFormat: '^([a-zA-Z]+)-([0-9]+)$'
    }
  }));

  for (const ticketId of ticketIds) {
    fs.mkdirSync(path.join(specifyDir, 'specs', ticketId), { recursive: true });
  }
  if (rootBranch) initializeGitRepository(root, rootBranch);

  return root;
}

function makeTranscript(t, root, withMarker = true) {
  const transcript = path.join(root, `transcript-${Date.now()}-${Math.random()}.jsonl`);
  fs.writeFileSync(
    transcript,
    withMarker ? '...\n<!-- speckit-dev-context-injected -->\n...' : '...\n## Workspace\n...',
    'utf-8'
  );
  return transcript;
}

function sessionsPath(root, ticketId) {
  return path.join(root, '.specify', 'specs', ticketId, 'sessions.jsonl');
}

function legacySessionsPath(root, ticketId) {
  return path.join(root, '.specify', 'specs', ticketId, 'sessions.txt');
}

function sessionRecords(root, ticketId) {
  return fs.readFileSync(sessionsPath(root, ticketId), 'utf-8')
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line));
}

function sessionIds(root, ticketId) {
  return sessionRecords(root, ticketId).map((record) => record.session);
}

function captureMain(stdin, trackingDependencies, { projectRoot: trustedRoot, cwd } = {}) {
  const output = [];
  const originalLog = console.log;
  const previousRoot = process.env.CLAUDE_PROJECT_DIR;
  const previousCwd = process.cwd();
  console.log = (...args) => output.push(args.join(' '));
  if (trustedRoot === null) delete process.env.CLAUDE_PROJECT_DIR;
  else if (trustedRoot !== undefined) process.env.CLAUDE_PROJECT_DIR = trustedRoot;
  if (cwd) process.chdir(cwd);
  try {
    return {
      status: main(JSON.stringify(stdin), trackingDependencies),
      output
    };
  } finally {
    console.log = originalLog;
    if (cwd) process.chdir(previousCwd);
    if (previousRoot === undefined) delete process.env.CLAUDE_PROJECT_DIR;
    else process.env.CLAUDE_PROJECT_DIR = previousRoot;
  }
}

function trackerEntries(root) {
  const logPath = path.join(root, '.claude', 'hooks', '.logs', 'hook-log.jsonl');
  return fs.readFileSync(logPath, 'utf-8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
    .filter((entry) => entry.hook === 'session-tracker');
}

test('hook can be required without MODULE_NOT_FOUND', () => {
  assert.equal(typeof main, 'function');
});

function makeSampleProject(t) {
  const root = makeWorkspace(t, {
    name: 'sample',
    subWorkspaces: [
      { name: 'backend', path: 'backend' },
      { name: 'frontend', path: 'frontend' }
    ]
  });
  // spawnSync reports a null status when its cwd does not exist.
  for (const folder of ['backend', 'frontend']) fs.mkdirSync(path.join(root, folder));
  return root;
}

test('standalone execution injects expected sections in the project root', (t) => {
  const root = makeSampleProject(t);
  const result = runHook(root, { prompt: 'test', transcript_path: '' }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /## Session/);
  assert.match(result.stdout, /## Workspace/);
  assert.match(result.stdout, /Project: sample /);
  assert.match(result.stdout, /Active workspace: root/);
  assert.match(result.stdout, /## Paths/);
  assert.match(result.stdout, /\.specify\/specs\//);
});

test('workspace detection shows backend when running under backend path', (t) => {
  const root = makeSampleProject(t);
  const result = runHook(path.join(root, 'backend'), { prompt: 'test', transcript_path: '' }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Active workspace: backend/);
});

test('workspace detection shows frontend when running under frontend path', (t) => {
  const root = makeSampleProject(t);
  const result = runHook(path.join(root, 'frontend'), { prompt: 'test', transcript_path: '' }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Active workspace: frontend/);
});

test('dedup skips second injection when transcript has explicit marker', (t) => {
  const root = makeWorkspace(t);
  const transcript = makeTranscript(t, root);

  const result = runHook(projectRoot, {
    prompt: 'test',
    transcript_path: transcript,
    cwd: root
  }, { logRoot: root });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), '');
});

test('dedup does not skip when transcript only has generic heading', (t) => {
  const root = makeWorkspace(t);
  const transcript = makeTranscript(t, root, false);

  const result = runHook(projectRoot, {
    prompt: 'test',
    transcript_path: transcript,
    cwd: root
  }, { logRoot: root });
  assert.equal(result.status, 0);
  assert.notEqual(result.stdout.trim(), '');
});

test('every mentioned spec receives the session before dedup and without stdout', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836', 'sample-001'] });
  const transcript = makeTranscript(t, root);

  const result = runHook(projectRoot, {
    session_id: 'multi-ticket-session',
    transcript_path: transcript,
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'compare MRR-2836 with sample-001 please'
  }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), '');
  assert.deepEqual(sessionIds(root, 'mrr-2836'), ['multi-ticket-session']);
  assert.deepEqual(sessionIds(root, 'sample-001'), ['multi-ticket-session']);
});

test('T17/T23 a multi-ticket prompt probes git once and leaks neither the prompt nor $HOME', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836', 'sample-001'] });
  let branchCalls = 0;

  const result = captureMain({
    session_id: 'single-probe-session',
    transcript_path: '',
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'compare MRR-2836 with sample-001 please'
  }, {
    getGitBranch: () => { branchCalls += 1; return 'main'; }
  }, { projectRoot: root, cwd: root });

  assert.equal(result.status, 0);
  assert.equal(branchCalls, 1, 'one git probe per hook invocation, not per association');

  const serialized = fs.readFileSync(sessionsPath(root, 'mrr-2836'), 'utf-8');
  assert.match(serialized, /"branch":"main"/);
  assert.equal(serialized.includes('compare MRR-2836'), false, 'no prompt text in the record');
  assert.equal(serialized.includes(os.homedir()), false, 'no absolute home path in the record');
  assert.deepEqual(sessionIds(root, 'sample-001'), ['single-probe-session']);
});

test('an activity path named through a link to the trusted root is still probed and located', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836'] });
  // The trusted root is canonicalized; the harness can report the session directory through a
  // directory link or, on Windows, an 8.3 short name. A junction needs no privilege there.
  const alias = `${root}-alias`;
  fs.symlinkSync(root, alias, 'junction');
  t.after(() => fs.rmSync(alias, { recursive: true, force: true }));
  let branchCalls = 0;

  const result = captureMain({
    session_id: 'linked-root-session',
    transcript_path: '',
    cwd: alias,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'status of mrr-2836'
  }, {
    getGitBranch: () => { branchCalls += 1; return 'main'; }
  }, { projectRoot: alias, cwd: alias });

  assert.equal(result.status, 0);
  assert.equal(branchCalls, 1);
  const [record] = sessionRecords(root, 'mrr-2836');
  assert.equal(record.cwd, '.');
  assert.equal(record.branch, 'main');
});

test('repeated mentions and repeated events never duplicate a session line', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836'] });
  const transcript = makeTranscript(t, root);
  const payload = {
    session_id: 'idempotent-session',
    transcript_path: transcript,
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'mrr-2836 and MRR-2836 again'
  };

  assert.equal(runHook(projectRoot, payload, { logRoot: root }).status, 0);
  assert.equal(runHook(projectRoot, payload, { logRoot: root }).status, 0);
  assert.deepEqual(sessionIds(root, 'mrr-2836'), ['idempotent-session']);
});

test('a later prompt adds another association instead of blocking a rebind', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836', 'mrr-9999'] });
  const transcript = makeTranscript(t, root);
  fs.writeFileSync(legacySessionsPath(root, 'mrr-2836'), 'bound-session\n', 'utf-8');

  const result = runHook(projectRoot, {
    session_id: 'bound-session',
    transcript_path: transcript,
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'now look at mrr-9999'
  }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), '');
  assert.equal(fs.readFileSync(legacySessionsPath(root, 'mrr-2836'), 'utf-8'), 'bound-session\n');
  assert.equal(fs.existsSync(sessionsPath(root, 'mrr-2836')), false, 'a legacy association is never re-written');
  assert.deepEqual(sessionIds(root, 'mrr-9999'), ['bound-session']);
  assert.ok(trackerEntries(root).some((entry) =>
    entry.status === 'ok' && entry.ticketId === 'mrr-9999' && entry.source === 'prompt-mention'
  ));
});

test('a mention of an archived spec appends to its archive sessions.jsonl and creates no active folder', (t) => {
  const root = makeWorkspace(t, { ticketIds: [] });
  const archivedDir = path.join(root, '.specify', 'archive', 'specs', 'sample-001');
  fs.mkdirSync(archivedDir, { recursive: true });
  const transcript = makeTranscript(t, root);

  const result = runHook(projectRoot, {
    session_id: 'archived-session',
    transcript_path: transcript,
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'ingest memory for sample-001'
  }, { logRoot: root });

  assert.equal(result.status, 0);
  const lines = fs.readFileSync(path.join(archivedDir, 'sessions.jsonl'), 'utf-8').split('\n').filter(Boolean);
  assert.deepEqual(lines.map((line) => JSON.parse(line).session), ['archived-session']);
  assert.equal(fs.existsSync(path.join(root, '.specify', 'specs', 'sample-001')), false);
  assert.ok(trackerEntries(root).some((entry) => entry.status === 'ok' && entry.ticketId === 'sample-001'));
});

test('a mention without a spec folder is logged while valid mentions still record', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836'] });
  const transcript = makeTranscript(t, root);

  const result = runHook(projectRoot, {
    session_id: 'partial-session',
    transcript_path: transcript,
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'mrr-2836 and mrr-9999'
  }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.deepEqual(sessionIds(root, 'mrr-2836'), ['partial-session']);
  assert.equal(fs.existsSync(sessionsPath(root, 'mrr-9999')), false);
  assert.ok(trackerEntries(root).some((entry) =>
    entry.status === 'skip' && entry.note === 'no-task-folder' && entry.ticketId === 'mrr-9999'
  ));
});

test('a failing write target never blocks the other ticket or the injected context', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['sample-001', 'mrr-2836'] });
  // Occupying the first target's session path with a directory makes the real
  // writer throw EISDIR instead of appending.
  fs.mkdirSync(sessionsPath(root, 'sample-001'), { recursive: true });

  const result = runHook(projectRoot, {
    session_id: 'partial-failure-session',
    transcript_path: '',
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'sample-001 and mrr-2836'
  }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /## Session/);
  assert.deepEqual(sessionIds(root, 'mrr-2836'), ['partial-failure-session']);
  assert.ok(trackerEntries(root).some((entry) =>
    entry.status === 'skip' && entry.note === 'record-error' && entry.ticketId === 'sample-001'
  ));
});

test('Claude payload and serialized OMP envelope record equivalent canonical associations', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['sample-001'] });
  const transcript = makeTranscript(t, root);
  const claudeSessionId = 'claude-harness-session';
  const ompSessionId = 'omp-harness-session';

  const claudeResult = runHook(projectRoot, {
    session_id: claudeSessionId,
    transcript_path: transcript,
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'status of SAMPLE-001'
  }, { harness: 'claude', logRoot: root });
  const afterClaude = sessionRecords(root, 'sample-001');

  const ompResult = runHook(projectRoot, {
    eventName: 'before_agent_start',
    event: {
      type: 'before_agent_start',
      prompt: 'status of sample-001'
    },
    context: {
      cwd: root,
      sessionId: ompSessionId,
      sessionFile: transcript
    }
  }, { harness: 'omp', logRoot: root });

  assert.equal(claudeResult.status, 0);
  assert.equal(ompResult.status, 0);
  assert.equal(claudeResult.stdout.trim(), '');
  assert.equal(ompResult.stdout.trim(), '');
  assert.deepEqual(afterClaude.map((record) => record.session), [claudeSessionId]);
  assert.equal(afterClaude[0].harness, 'claude');

  const records = sessionRecords(root, 'sample-001');
  assert.deepEqual(records.map((record) => record.session), [claudeSessionId, ompSessionId]);
  assert.deepEqual(records.map((record) => record.harness), ['claude', 'omp']);
  assert.deepEqual(records.map((record) => record.harnessSource), ['env', 'env']);
});

test('without a prompt ticket the branch of the CWD repository is used', (t) => {
  const root = makeWorkspace(t, {
    ticketIds: ['sample-001'],
    rootBranch: 'feature/SAMPLE-001',
    subWorkspaces: []
  });

  const result = runHook(projectRoot, {
    session_id: 'root-branch-session',
    transcript_path: '',
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'continue'
  }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /## Session/);
  assert.deepEqual(sessionIds(root, 'sample-001'), ['root-branch-session']);
  assert.equal(sessionRecords(root, 'sample-001')[0].source, 'cwd-branch');
});

test('a root session on main never inherits a child repository feature branch', (t) => {
  const root = makeWorkspace(t, {
    ticketIds: ['mrr-2836'],
    rootBranch: 'main',
    subWorkspaces: [{ name: 'service', path: 'service' }]
  });
  const service = path.join(root, 'service');
  fs.mkdirSync(service, { recursive: true });
  initializeGitRepository(service, 'feature/MRR-2836');

  const rootResult = runHook(projectRoot, {
    session_id: 'root-main-session',
    transcript_path: '',
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'continue'
  }, { logRoot: root });

  assert.equal(rootResult.status, 0);
  assert.equal(fs.existsSync(sessionsPath(root, 'mrr-2836')), false);

  const serviceResult = runHook(projectRoot, {
    session_id: 'service-session',
    transcript_path: '',
    cwd: service,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'continue'
  }, { logRoot: root });

  assert.equal(serviceResult.status, 0);
  assert.deepEqual(sessionIds(root, 'mrr-2836'), ['service-session']);
});

test('a nested activity CWD with its own config cannot override the trusted root', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836'] });
  const nested = path.join(root, 'nested');
  fs.mkdirSync(path.join(nested, '.specify', 'specs', 'sample-001'), { recursive: true });
  fs.writeFileSync(
    path.join(nested, '.specify', '.specify.json'),
    JSON.stringify({
      version: '1.0',
      name: 'nested-fixture',
      subWorkspaces: [],
      git: { mainBranch: 'main', prefixList: 'sample' },
      specs: { root: '.specify', defaultFolder: 'specs', ticketFormat: '^([a-zA-Z]+)-([0-9]+)$' }
    })
  );

  const result = runHook(projectRoot, {
    session_id: 'nested-session',
    transcript_path: '',
    cwd: nested,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'compare sample-001 with mrr-2836'
  }, { logRoot: root });

  assert.equal(result.status, 0);
  assert.deepEqual(sessionIds(root, 'mrr-2836'), ['nested-session']);
  assert.equal(fs.existsSync(sessionsPath(nested, 'sample-001')), false);
  assert.ok(trackerEntries(root).some((entry) =>
    entry.status === 'skip' && entry.note === 'no-task-folder' && entry.ticketId === 'sample-001'
  ));
});

test('an untrustworthy project root skips tracking but keeps context injection', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836'] });
  const bareRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-context-injector-bare-'));
  t.after(() => fs.rmSync(bareRoot, { recursive: true, force: true }));

  const result = runHook(projectRoot, {
    session_id: 'no-root-session',
    transcript_path: '',
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'status of mrr-2836'
  }, { logRoot: bareRoot });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /## Session/);
  assert.equal(fs.existsSync(sessionsPath(root, 'mrr-2836')), false);
});

test('an absent project-root variable falls back to the process project root', (t) => {
  const root = makeWorkspace(t, { ticketIds: ['mrr-2836'] });

  const result = captureMain({
    session_id: 'process-root-session',
    transcript_path: '',
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'status of mrr-2836'
  }, undefined, { projectRoot: null, cwd: root });

  assert.equal(result.status, 0);
  assert.deepEqual(sessionIds(root, 'mrr-2836'), ['process-root-session']);
});

test('resolver failure is fail-open and context injection still runs once', (t) => {
  const root = makeWorkspace(t);
  const result = captureMain({
    session_id: 'resolver-failure-session',
    transcript_path: '',
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: 'status of mrr-2836'
  }, {
    resolveSessionTickets() {
      throw new Error('injected resolver failure');
    }
  }, { projectRoot: root });

  assert.equal(result.status, 0);
  assert.equal(result.output.length, 1);
  assert.match(result.output[0], /## Session/);
  assert.equal(fs.existsSync(sessionsPath(root, 'mrr-2836')), false);
});
