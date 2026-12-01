#!/usr/bin/env node
// Hook gateway for the tdk-tracker plugin.
// Accepts only known hook names, runs only under Claude Code, reads stdin once and
// delegates. The guard applies hooks.disabled itself because it must classify the
// call before it is allowed to read any config file.
//
// Exit codes come from the hook: 0 = allow, 2 = block (stderr goes to the model).
// A crash in the gateway itself exits 0; the guard owns the fail-closed boundary.

const KNOWN_HOOKS = new Set(['tracker-write-guard']);

try {
  const fs = require('fs');
  const path = require('path');

  const hookName = process.argv[2];
  const harness = process.env.TDK_HARNESS;
  if (!hookName || !KNOWN_HOOKS.has(hookName)) process.exit(0);
  if (harness && harness !== 'claude') process.exit(0);

  const stdinText = fs.readFileSync(0, 'utf-8');
  const hookModule = require(path.join(__dirname, hookName + '.cjs'));
  process.exit(hookModule.main(stdinText) || 0);
} catch (_error) {
  process.exit(0);
}
