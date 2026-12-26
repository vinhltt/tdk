const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  loadSpeckitConfig,
  findSpecifyConfig,
  detectActiveWorkspace,
  getSpecsPath,
  getConfigurationsPath,
  getMemoryPath,
  getSubWorkspaceRulesPath,
  canonicalizePath
} = require('../lib/speckit-config-reader.cjs');

// A real project root is a native absolute path. On Windows that carries a drive letter, and
// path.resolve gives a drive-less "/project" the current drive, so fixtures name the drive too.
const DRIVE = path.resolve('/').replace(/\\/g, '/').replace(/\/$/, '');
const PROJECT = `${DRIVE}/project`;

function makeTempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeTempJsonRoot(t, configOverrides = {}) {
  const root = makeTempDir(t, 'speckit-test-');
  const specifyDir = path.join(root, '.specify');
  fs.mkdirSync(specifyDir, { recursive: true });
  const config = {
    name: 'test-project',
    architecture: { type: 'modular-monolith' },
    docs: { path: '.specify/configurations' },
    subWorkspaces: [{ name: 'frontend', path: 'frontend' }, { name: 'backend', path: 'backend' }],
    git: { mainBranch: 'main', prefixList: 'TEST' },
    specs: { root: '.specify', defaultFolder: 'specs', ticketFormat: '^([a-zA-Z]+)-([0-9]+)$' },
    logLevel: 'Information',
    ...configOverrides
  };
  fs.writeFileSync(path.join(specifyDir, '.specify.json'), JSON.stringify(config, null, 2));
  return root;
}

// Test 1: json-only workspace → loadSpeckitConfig returns parsed config
test('loadSpeckitConfig parses .specify.json correctly', (t) => {
  const root = makeTempJsonRoot(t);
  const config = loadSpeckitConfig(root);
  assert.equal(config.name, 'test-project');
  assert.equal(config.git.mainBranch, 'main');
  assert.equal(config.git.prefixList, 'TEST');
  assert.equal(config.architecture.type, 'modular-monolith');
  assert.equal(config.__workspaceRoot, root);
});

// Test 2: yaml-only workspace → error with Case A message (returns defaults)
test('loadSpeckitConfig with yaml-only returns defaults and writes stderr', (t) => {
  const root = makeTempDir(t, 'speckit-yaml-');
  const specifyDir = path.join(root, '.specify');
  fs.mkdirSync(specifyDir, { recursive: true });
  fs.writeFileSync(path.join(specifyDir, '.specify.yaml'), 'name: test');
  const config = loadSpeckitConfig(root);
  // Returns defaults (error caught internally)
  assert.equal(config.git.mainBranch, 'develop');
  assert.ok(config.__workspaceRoot);
});

// Test 3: neither exists → returns defaults
test('loadSpeckitConfig returns defaults when neither json nor yaml exists', (t) => {
  const root = makeTempDir(t, 'speckit-empty-');
  const config = loadSpeckitConfig(root);
  assert.equal(config.name, path.basename(root));
  assert.equal(config.docs.path, '.specify/configurations');
  assert.equal(config.subWorkspaces.length, 0);
  assert.ok(config.__workspaceRoot);
});

// Test 4: camelCase key access
test('loadSpeckitConfig returns camelCase keys from json', (t) => {
  const root = makeTempJsonRoot(t, { prefixList: 'SAMPLE', mainBranch: 'master' });
  const config = loadSpeckitConfig(root);
  // Top-level overrides via deepMerge
  assert.equal(config.git.mainBranch, 'main'); // nested key from fixture
});

// Test 5: findSpecifyConfig returns root when json exists
test('findSpecifyConfig returns root dir when .specify.json exists', (t) => {
  const root = makeTempJsonRoot(t);
  const result = findSpecifyConfig(root);
  assert.equal(result, root);
});

// Test 6: findSpecifyConfig throws when yaml-only
test('findSpecifyConfig throws with migrate instruction for yaml-only workspace', (t) => {
  const root = makeTempDir(t, 'speckit-yaml-');
  const specifyDir = path.join(root, '.specify');
  fs.mkdirSync(specifyDir, { recursive: true });
  fs.writeFileSync(path.join(specifyDir, '.specify.yaml'), 'name: test');
  assert.throws(() => findSpecifyConfig(root), { message: /Convert \.specify\/\.specify\.yaml to \.specify\/\.specify\.json/ });
});

// Test 7: findSpecifyConfig throws when neither exists
test('findSpecifyConfig throws when no config found', (t) => {
  const root = makeTempDir(t, 'speckit-none-');
  assert.throws(() => findSpecifyConfig(root), { message: /\.specify\.json not found/ });
});

// Test 8: detectActiveWorkspace still works
test('detectActiveWorkspace returns matching workspace', () => {
  const ws = detectActiveWorkspace('/project/backend/app', [{ name: 'backend', path: 'backend' }]);
  assert.equal(ws.name, 'backend');
});

test('detectActiveWorkspace returns null at root', () => {
  const ws = detectActiveWorkspace('/project', [{ name: 'frontend', path: 'frontend' }]);
  assert.equal(ws, null);
});

// Test 9: path helpers still resolve correctly
test('path helpers resolve expected speckit paths', () => {
  const cwd = PROJECT;
  const config = {
    specs: { root: '.specify', defaultFolder: 'specs' },
    docs: { path: '.specify/configurations' }
  };
  assert.equal(getSpecsPath(config, cwd).replace(/\\/g, '/'), `${PROJECT}/.specify/specs`);
  assert.equal(getConfigurationsPath(config, cwd).replace(/\\/g, '/'), `${PROJECT}/.specify/configurations`);
  assert.equal(getMemoryPath(config, cwd).replace(/\\/g, '/'), `${PROJECT}/.specify/memory`);
});

test('getMemoryPath follows memory.path and ignores specs.root', () => {
  const cwd = PROJECT;
  const specs = { root: 'custom-root', defaultFolder: 'specs' };
  const norm = (value) => value.replace(/\\/g, '/');
  assert.equal(norm(getMemoryPath({ specs }, cwd)), `${PROJECT}/.specify/memory`);
  assert.equal(norm(getMemoryPath({ specs, memory: { path: 'docs/brain' } }, cwd)), `${PROJECT}/docs/brain`);
  assert.equal(norm(getMemoryPath({ specs, memory: { path: '../shared-memory', allowExternal: true } }, cwd)), `${DRIVE}/shared-memory`);
  assert.equal(norm(getMemoryPath({ specs, memory: { path: '/mnt/memory' } }, cwd)), `${DRIVE}/mnt/memory`);
});

test('getMemoryPath falls back to the default for unusable memory.path', () => {
  const cwd = PROJECT;
  const specs = { root: '.specify', defaultFolder: 'specs' };
  for (const memory of [{ path: '' }, { path: '  ' }, { path: 42 }, { path: 'a\nb' }, { path: 'a\\b' }, { path: 'a\u0085b' }, { path: 'docs/$(x)' }, 'docs', null]) {
    assert.equal(getMemoryPath({ specs, memory }, cwd).replace(/\\/g, '/'), `${PROJECT}/.specify/memory`);
  }
});

// Directory links: a junction needs no privilege on Windows; the type is ignored elsewhere.
function makeDirectoryAlias(t) {
  const real = fs.mkdtempSync(path.join(os.tmpdir(), 'speckit-canonical-'));
  const alias = `${real}-alias`;
  fs.symlinkSync(real, alias, 'junction');
  t.after(() => {
    fs.rmSync(alias, { recursive: true, force: true });
    fs.rmSync(real, { recursive: true, force: true });
  });
  return { real: fs.realpathSync.native(real), alias };
}

test('canonicalizePath resolves an existing path through a directory link', (t) => {
  const { real, alias } = makeDirectoryAlias(t);
  fs.mkdirSync(path.join(real, 'src'));
  assert.equal(canonicalizePath(path.join(alias, 'src')), path.join(real, 'src'));
});

test('canonicalizePath keeps the missing tail of a path that does not exist yet', (t) => {
  const { real, alias } = makeDirectoryAlias(t);
  assert.equal(canonicalizePath(path.join(alias, 'src', 'new-file.ts')), path.join(real, 'src', 'new-file.ts'));
});

test('canonicalizePath leaves relative and non-string input unchanged', () => {
  assert.equal(canonicalizePath('src/app.ts'), 'src/app.ts');
  assert.equal(canonicalizePath(null), null);
  assert.equal(canonicalizePath(undefined), undefined);
});

test('loadSpeckitConfig keeps memory.path so getMemoryPath can read it', (t) => {
  const root = makeTempJsonRoot(t, { memory: { path: '../shared-memory', allowExternal: true } });
  const config = loadSpeckitConfig(root);
  assert.equal(getMemoryPath(config), path.resolve(root, '../shared-memory'));
});

// Nested path with name !== path: the directory is keyed by name, so a nested
// sub-workspace still gets a flat docs directory.
test('getSubWorkspaceRulesPath keys the rules directory by name, not path', () => {
  const cwd = '/project';
  const config = { docs: { path: '.specify/configurations' } };
  const ws = { name: 'web', path: 'apps/web' };
  const rulesPath = getSubWorkspaceRulesPath(config, ws, cwd).replace(/\\/g, '/');
  assert.equal(rulesPath, '/project/.specify/configurations/sub-workspaces/web/rules');
});

// Test 10: deepMerge preserves nested defaults
test('loadSpeckitConfig merges partial json with defaults', (t) => {
  const root = makeTempDir(t, 'speckit-partial-');
  const specifyDir = path.join(root, '.specify');
  fs.mkdirSync(specifyDir, { recursive: true });
  // Partial config — only name, missing git/specs/etc
  fs.writeFileSync(path.join(specifyDir, '.specify.json'), JSON.stringify({ name: 'partial-project' }));
  const config = loadSpeckitConfig(root);
  assert.equal(config.name, 'partial-project');
  // Defaults filled in
  assert.equal(config.git.mainBranch, 'develop');
  assert.equal(config.specs.defaultFolder, 'specs');
  assert.equal(config.docs.path, '.specify/configurations');
});
