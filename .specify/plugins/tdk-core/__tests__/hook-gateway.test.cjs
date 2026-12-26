'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const gatewayPath = path.resolve(__dirname, '../hooks/hook-gateway.cjs');

let tmpDir;

// A spawned hook keeps per-session state in os.tmpdir(). Each test gives its child processes a
// temp directory of its own, so the state never lands in the shared system temp directory.
let hookTmpDir;

function hookTempEnv() {
  return { TMPDIR: hookTmpDir, TEMP: hookTmpDir, TMP: hookTmpDir };
}

beforeEach(() => {
  hookTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-gateway-tmp-'));
});

function setupWorkspace(specifyJson = {}) {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-gateway-test-'));
  const specifyDir = path.join(tmpDir, '.specify');
  fs.mkdirSync(specifyDir, { recursive: true });

  const config = { version: '1.0', name: 'test', ...specifyJson };
  fs.writeFileSync(path.join(specifyDir, '.specify.json'), JSON.stringify(config));
}

function runGateway(hookName, stdinPayload = '{}', { cwd = tmpDir, env = {} } = {}) {
  const args = hookName ? [gatewayPath, hookName] : [gatewayPath];
  return spawnSync(process.execPath, args, {
    cwd,
    input: typeof stdinPayload === 'string' ? stdinPayload : JSON.stringify(stdinPayload),
    encoding: 'utf-8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: tmpDir, ...hookTempEnv(), ...env }
  });
}

afterEach(() => {
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  fs.rmSync(hookTmpDir, { recursive: true, force: true });
});

describe('hook-gateway', () => {
  it('exits 0 with no argv[2]', () => {
    setupWorkspace();
    const result = runGateway(null);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), '');
  });

  it('exits 0 when hook is in disabled list', () => {
    setupWorkspace({ hooks: { disabled: ['path-rule-injector'] } });
    const result = runGateway('path-rule-injector');
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), '');
  });

  it('honors the disabled list when the session is in a sub-workspace', () => {
    setupWorkspace({ hooks: { disabled: ['dev-context-injector'] } });
    const subWorkspace = path.join(tmpDir, 'backend');
    fs.mkdirSync(subWorkspace);
    const result = runGateway('dev-context-injector', { prompt: 'test' }, { cwd: subWorkspace });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), '');
  });

  it('uses the config in the current directory when the project root has none', () => {
    setupWorkspace({ hooks: { disabled: ['dev-context-injector'] } });
    const rootWithoutConfig = path.join(tmpDir, 'empty-root');
    fs.mkdirSync(rootWithoutConfig);
    const result = runGateway('dev-context-injector', { prompt: 'test' }, { env: { CLAUDE_PROJECT_DIR: rootWithoutConfig } });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), '');
  });

  describe('outside a TDK project', () => {
    const destructive = { tool_name: 'Bash', tool_input: { command: 'rm -rf /' } };
    const payloads = {
      'dev-context-injector': { prompt: 'work on SAMPLE-1' },
      'path-rule-injector': { tool_name: 'Read', tool_input: { file_path: '/x/app.ts' } },
      'destructive-command-block': destructive,
    };

    for (const [hook, payload] of Object.entries(payloads)) {
      it(`stays silent and writes no logs for ${hook}`, () => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-gateway-no-specify-'));
        const result = runGateway(hook, payload);
        assert.equal(result.status, 0);
        assert.equal(result.stdout, '');
        assert.equal(result.stderr, '');
        assert.equal(fs.existsSync(path.join(tmpDir, '.claude', 'hooks', '.logs')), false);
      });
    }
  });

  describe('project detection without CLAUDE_PROJECT_DIR', () => {
    const destructive = { tool_name: 'Bash', tool_input: { command: 'rm -rf /' } };

    it('uses the payload cwd when the process cwd is outside the project', () => {
      setupWorkspace();
      const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-gateway-outside-'));
      try {
        const result = runGateway('destructive-command-block', { ...destructive, cwd: tmpDir }, { cwd: outside, env: { CLAUDE_PROJECT_DIR: '' } });
        assert.equal(result.status, 2);
        assert.match(result.stderr, /BLOCKED/);
      } finally {
        fs.rmSync(outside, { recursive: true, force: true });
      }
    });

    it('treats a project with only .specify.yaml as a TDK project', () => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-gateway-yaml-'));
      fs.mkdirSync(path.join(tmpDir, '.specify'));
      fs.writeFileSync(path.join(tmpDir, '.specify', '.specify.yaml'), 'version: "1.0"\n');
      const result = runGateway('destructive-command-block', destructive, { env: { CLAUDE_PROJECT_DIR: '' } });
      assert.equal(result.status, 2);
      assert.match(result.stderr, /BLOCKED/);
    });

    it('applies hooks.disabled from the project found through the payload cwd', () => {
      setupWorkspace({ hooks: { disabled: ['destructive-command-block'] } });
      const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-gateway-outside-'));
      try {
        const result = runGateway('destructive-command-block', { ...destructive, cwd: tmpDir }, { cwd: outside, env: { CLAUDE_PROJECT_DIR: '' } });
        assert.equal(result.status, 0);
        assert.equal(result.stdout + result.stderr, '');
      } finally {
        fs.rmSync(outside, { recursive: true, force: true });
      }
    });

    it('stays silent for malformed stdin outside a project', () => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-gateway-no-specify-'));
      const result = runGateway('destructive-command-block', 'not json', { env: { CLAUDE_PROJECT_DIR: '' } });
      assert.equal(result.status, 0);
      assert.equal(result.stdout + result.stderr, '');
    });
  });

  it('exits 0 when nonexistent hook name', () => {
    setupWorkspace();
    const result = runGateway('nonexistent-hook');
    assert.equal(result.status, 0);
  });

  it('delegates to hook when not in disabled list', () => {
    setupWorkspace({
      hooks: { disabled: ['some-other-hook'] },
      rules: { path: '.specify/rules' }
    });
    const rulesDir = path.join(tmpDir, '.specify', 'rules');
    fs.mkdirSync(rulesDir, { recursive: true });
    fs.writeFileSync(path.join(rulesDir, 'test-rule.md'), '---\npaths:\n  - "**"\n---\nTest rule body');

    const payload = JSON.stringify({
      tool_name: 'Read',
      tool_input: { file_path: path.join(tmpDir, 'src/app.ts') }
    });
    const result = runGateway('path-rule-injector', payload);
    assert.equal(result.status, 0);
    assert.ok(result.stdout.includes('Test rule body'), 'should delegate and produce hook output');
  });

  it('delegates when hooks field is missing from config', () => {
    setupWorkspace({});
    const rulesDir = path.join(tmpDir, '.specify', 'rules');
    fs.mkdirSync(rulesDir, { recursive: true });
    fs.writeFileSync(path.join(rulesDir, 'always.md'), '---\npaths:\n  - "**"\n---\nAlways rule');

    const payload = JSON.stringify({
      tool_name: 'Read',
      tool_input: { file_path: path.join(tmpDir, 'src/app.ts') }
    });
    const result = runGateway('path-rule-injector', payload);
    assert.equal(result.status, 0);
    assert.ok(result.stdout.includes('Always rule'), 'should delegate when hooks field missing');
  });

  it('delegates when hooks.disabled is non-array (fail-open)', () => {
    setupWorkspace({ hooks: { disabled: true } });
    const rulesDir = path.join(tmpDir, '.specify', 'rules');
    fs.mkdirSync(rulesDir, { recursive: true });
    fs.writeFileSync(path.join(rulesDir, 'always.md'), '---\npaths:\n  - "**"\n---\nFail-open rule');

    const payload = JSON.stringify({
      tool_name: 'Read',
      tool_input: { file_path: path.join(tmpDir, 'src/app.ts') }
    });
    const result = runGateway('path-rule-injector', payload);
    assert.equal(result.status, 0);
    assert.ok(result.stdout.includes('Fail-open rule'), 'should treat non-array as empty (fail-open)');
  });

  it('disables one hook but not the other', () => {
    setupWorkspace({ hooks: { disabled: ['dev-context-injector'] } });
    const rulesDir = path.join(tmpDir, '.specify', 'rules');
    fs.mkdirSync(rulesDir, { recursive: true });
    fs.writeFileSync(path.join(rulesDir, 'always.md'), '---\npaths:\n  - "**"\n---\nSelective rule');

    const payload = JSON.stringify({
      tool_name: 'Read',
      tool_input: { file_path: path.join(tmpDir, 'src/app.ts') }
    });

    const disabledResult = runGateway('dev-context-injector', payload);
    assert.equal(disabledResult.status, 0);
    assert.ok(!disabledResult.stdout.includes('Selective rule'), 'disabled hook should not produce output');

    const enabledResult = runGateway('path-rule-injector', payload);
    assert.equal(enabledResult.status, 0);
    assert.ok(enabledResult.stdout.includes('Selective rule'), 'enabled hook should delegate');
  });
});
