'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { trackerConfig, runIn, bash } = require('./tracker-test-helpers.cjs');

const readonly = { tracker: trackerConfig('github', 'readonly') };
const writeCmd = bash('gh issue create -t x');

describe('tracker hook gateway', () => {
  it('blocks a classified write under Claude Code', () => {
    assert.equal(runIn(readonly, writeCmd).status, 2);
    assert.equal(runIn(readonly, writeCmd, { env: { TDK_HARNESS: 'claude' } }).status, 2);
  });

  it('exits 0 outside Claude Code', () => {
    assert.equal(runIn(readonly, writeCmd, { env: { TDK_HARNESS: 'codex' } }).status, 0);
    assert.equal(runIn(readonly, writeCmd, { env: { TDK_HARNESS: 'omp' } }).status, 0);
  });

  it('exits 0 for an unknown or missing hook name', () => {
    assert.equal(runIn(readonly, writeCmd, { hook: 'nonexistent-hook' }).status, 0);
    assert.equal(runIn(readonly, writeCmd, { hook: '' }).status, 0);
  });

  it('exits 0 on malformed stdin', () => {
    assert.equal(runIn(readonly, 'not json').status, 0);
    assert.equal(runIn(readonly, '').status, 0);
    assert.equal(runIn(readonly, 'null').status, 0);
  });

  it('exits 0 for unrelated tools and payloads without tool_input', () => {
    assert.equal(runIn(readonly, { tool_name: 'Read', tool_input: { file_path: '/x' } }).status, 0);
    assert.equal(runIn(readonly, { tool_name: 'Bash' }).status, 0);
  });

  it('does not search parent directories for config', () => {
    const { makeProject, runGateway } = require('./tracker-test-helpers.cjs');
    const parent = makeProject(readonly);
    const child = path.join(parent, 'child');
    fs.mkdirSync(child);
    try {
      assert.equal(runGateway(child, writeCmd).status, 0);
    } finally {
      fs.rmSync(parent, { recursive: true, force: true });
    }
  });

  it('falls back to cwd when CLAUDE_PROJECT_DIR is unset', () => {
    const { makeProject } = require('./tracker-test-helpers.cjs');
    const { spawnSync } = require('child_process');
    const dir = makeProject(readonly);
    try {
      const env = Object.assign({}, process.env, { TDK_HARNESS: '' });
      delete env.CLAUDE_PROJECT_DIR;
      const r = spawnSync(process.execPath, [require('./tracker-test-helpers.cjs').gatewayPath, 'tracker-write-guard'], {
        cwd: dir, input: JSON.stringify(writeCmd), encoding: 'utf-8', env,
      });
      assert.equal(r.status, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('hooks.json uses the exact gateway command shape', () => {
    const hooks = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../hooks/hooks.json'), 'utf-8'));
    const entry = hooks.hooks.PreToolUse[0];
    assert.equal(entry.matcher, 'Bash|Edit|Write|MultiEdit|mcp__.*');
    assert.equal(entry.hooks[0].command, 'node "${CLAUDE_PLUGIN_ROOT}/hooks/hook-gateway.cjs" tracker-write-guard');
  });

  it('hook sources avoid the harness payload marker and tdk-core imports', () => {
    const hooksDir = path.resolve(__dirname, '../hooks');
    for (const name of fs.readdirSync(hooksDir).filter((n) => n.endsWith('.cjs'))) {
      const source = fs.readFileSync(path.join(hooksDir, name), 'utf-8');
      assert.ok(!source.includes('harness-payload'), name);
      assert.ok(!source.includes('tdk-core'), name);
      assert.ok(source.split('\n').length <= 200, name);
    }
  });
});
