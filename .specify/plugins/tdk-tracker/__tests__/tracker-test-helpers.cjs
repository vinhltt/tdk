'use strict';
// Shared helpers: run the gateway against a temp project directory.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const gatewayPath = path.resolve(__dirname, '../hooks/hook-gateway.cjs');
const SAMPLE_TARGETS = {
  github: { repo: 'sample-org/sample-repo' },
  gitlab: { project: 'sample-org/sample-repo' },
  jira: { projectKey: 'SAMPLE' },
  backlog: { space: 'sample', projectKey: 'SAMPLE' },
  custom: { anything: true },
};

function trackerConfig(provider, access, extra = {}) {
  return Object.assign({ provider, access, target: SAMPLE_TARGETS[provider] }, extra);
}

/** Creates a project dir; `specify` is an object (JSON-encoded), a string (raw), or undefined (no file). */
function makeProject(specify) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tracker-guard-test-')));
  if (specify !== undefined) {
    fs.mkdirSync(path.join(dir, '.specify'), { recursive: true });
    const text = typeof specify === 'string' ? specify : JSON.stringify(specify, null, 2);
    fs.writeFileSync(path.join(dir, '.specify', '.specify.json'), text);
  }
  return dir;
}

function runGateway(dir, payload, options = {}) {
  const hook = options.hook === undefined ? 'tracker-write-guard' : options.hook;
  const input = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const env = Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: dir, TDK_HARNESS: '' }, options.env);
  // `options.timeout`: milliseconds before the hook process is killed; a killed run has a null status.
  const result = spawnSync(process.execPath, [gatewayPath].concat(hook ? [hook] : []), { cwd: dir, input, encoding: 'utf-8', env, timeout: options.timeout });
  return { status: result.status, stderr: result.stderr, stdout: result.stdout };
}

/** Runs one payload in a fresh project and always cleans up. */
function runIn(specify, payload, options) {
  const dir = makeProject(specify);
  try {
    return runGateway(dir, payload, options);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });
const mcp = (tool_name, tool_input = {}) => ({ tool_name, tool_input });

module.exports = { gatewayPath, trackerConfig, makeProject, runGateway, runIn, bash, mcp };
