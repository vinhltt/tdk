#!/usr/bin/env node
// Hook Gateway — single entry point for all tdk-core hooks.
// Checks .specify.json "hooks.disabled" array before delegating to the actual hook.
// This enforces disable at one point — hook authors don't need disable logic.
//
// Usage in hooks.json:
//   "command": "node hook-gateway.cjs <hook-name>"
//
// Disable a hook via .specify.json:
//   { "hooks": { "disabled": ["path-rule-injector"] } }
//
// Fail-open: any error → exit 0 (never blocks tool calls).

try {
  const fs = require('fs');
  const path = require('path');
  const { createHookTimer, logHookCrash } = require('../lib/hook-logger.cjs');
  const { loadSpeckitConfig, resolveTrustedProjectRoot } = require('../lib/speckit-config-reader.cjs');

  // Walks up from `dir` to the nearest directory holding .specify/.specify.json or legacy .specify/.specify.yaml.
  const findProjectRootAbove = (dir) => {
    for (let current = dir; ; current = path.dirname(current)) {
      if (['.specify.json', '.specify.yaml'].some((name) => fs.existsSync(path.join(current, '.specify', name)))) return current;
      if (path.dirname(current) === current) return null;
    }
  };

  const hookName = process.argv[2];
  if (!hookName) { process.exit(0); }

  // Stdin can only be read once: read it before the guard, because the payload's cwd is also a search start
  // (Codex spawns the gateway without cwd or CLAUDE_PROJECT_DIR). Empty/malformed stdin stays fail-open.
  let stdinData = '';
  try { stdinData = fs.readFileSync(0, 'utf-8'); } catch (_) { /* empty payload */ }
  let payloadCwd;
  try { payloadCwd = JSON.parse(stdinData).cwd; } catch (_) { /* malformed payload */ }

  // Outside a TDK project (e.g. the plugin is installed from a marketplace and the session is in an
  // unrelated repo) stay silent: no logger, nothing printed or blocked.
  const searchStarts = [process.cwd(), payloadCwd].filter((dir) => typeof dir === 'string' && path.isAbsolute(dir));
  // The project found here also selects the config, so hooks.disabled applies when only the payload cwd is inside it.
  const projectRoot = resolveTrustedProjectRoot() || searchStarts.map(findProjectRootAbove).find(Boolean);
  if (!projectRoot) { process.exit(0); }

  const timer = createHookTimer('hook-gateway', { event: 'gateway', hook: hookName });
  const config = loadSpeckitConfig(projectRoot);
  // Non-array disabled values (e.g. true, "string") → treat as empty (fail-open)
  const disabled = Array.isArray(config.hooks?.disabled) ? config.hooks.disabled : [];

  if (disabled.includes(hookName)) {
    timer.end({ status: 'skip', note: 'hook-disabled', hook: hookName });
    process.exit(0);
  }

  const hookModule = require(path.join(__dirname, hookName + '.cjs'));
  const exitCode = hookModule.main(stdinData);
  timer.end({ status: 'ok', note: 'delegated', hook: hookName });
  process.exit(exitCode || 0);
} catch (error) {
  try {
    const { logHookCrash } = require('../lib/hook-logger.cjs');
    logHookCrash('hook-gateway', error, { event: 'gateway' });
  } catch (_) {}
  process.exit(0);
}
