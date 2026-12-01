'use strict';
// PreToolUse guard enforcing tracker.access for the session.
// Exit codes: 0 = allow, 2 = block (stderr is shown to the model).
//
// Order matters: the call is classified first, and config is read only when the
// call is a tracker write/comment or an edit of a protected file. An error while
// classifying allows the call (it cannot be a known tracker write); an error after
// a call was classified blocks it. A shell command is classified once, for every
// provider, and only its hits for the configured provider are judged; an MCP call is
// classified again for that provider.

const fs = require('fs');
const { classifyTrackerCall } = require('./tracker-write-classifier.cjs');
const { classifyProtectedFile, protectedEditProblem } = require('./tracker-config-edit-check.cjs');
const { loadTrackerConfig, GUARD_NAME } = require('./tracker-guard-config.cjs');

const HOW_TO_CHANGE = 'Stop and ask the user; do not try to get around this block. Only the user changes the level, by editing tracker.access in .specify/.specify.json by hand '
  + `or, as the user's own choice, by adding "${GUARD_NAME}" to hooks.disabled. `
  + 'This guard only limits accidental writes; tracker.access is not a security boundary.';

const clip = (text) => (text.length > 120 ? text.slice(0, 117) + '...' : text);

function block(message) {
  fs.writeSync(2, message + '\n');
  return 2;
}

function repoMismatch(hit, tracker) {
  if (tracker.provider !== 'github') return null;
  const wanted = tracker.target.repo.toLowerCase();
  return hit.repos.find((r) => r.toLowerCase() !== wanted) || null;
}

function judge(hit, tracker) {
  const label = clip(hit.label);
  const level = `tracker.access is "${tracker.access}"`;
  if (tracker.access === 'readonly') return `Blocked tracker ${hit.kind}: ${label}\nCurrent ${level}, which allows no tracker writes or comments. ${HOW_TO_CHANGE}`;
  if (tracker.access === 'comment' && hit.kind === 'write') return `Blocked tracker write: ${label}\nCurrent ${level}, which allows comments only. ${HOW_TO_CHANGE}`;
  const other = repoMismatch(hit, tracker);
  if (other) return `Blocked tracker ${hit.kind} outside tracker target: ${label}\nIt names ${other}, but tracker.target.repo is ${tracker.target.repo}. ${HOW_TO_CHANGE}`;
  return null;
}

function decide(toolName, input, root, trackerHits, protectedHit) {
  const config = loadTrackerConfig(root);
  if (config.disabled || config.state === 'none') return 0;
  if (protectedHit) {
    const problem = protectedEditProblem(protectedHit, toolName, input);
    return problem ? block(`Blocked edit of a tracker guard file: ${problem}. ${HOW_TO_CHANGE}`) : 0;
  }
  if (config.state === 'invalid') {
    return block(`Blocked tracker ${trackerHits[0].kind}: ${clip(trackerHits[0].label)}\ntracker config invalid: ${config.reason}. Fix .specify/.specify.json by hand; until then tracker writes are blocked.`);
  }
  const { provider } = config.tracker;
  const hits = toolName === 'Bash'
    ? trackerHits.filter((hit) => provider === 'custom' || hit.provider === provider)
    : classifyTrackerCall(toolName, input, provider);
  for (const hit of hits) {
    const message = judge(hit, config.tracker);
    if (message) return block(message);
  }
  return 0;
}

function main(stdinText) {
  let toolName;
  let input;
  let root;
  let trackerHits;
  let protectedHit;
  try {
    const payload = JSON.parse(stdinText);
    toolName = payload.tool_name;
    input = payload.tool_input || {};
    root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
    trackerHits = classifyTrackerCall(toolName, input, 'custom');
    protectedHit = trackerHits.length ? null : classifyProtectedFile(toolName, input, root);
  } catch (_error) {
    return 0;
  }
  if (!trackerHits.length && !protectedHit) return 0;
  try {
    return decide(toolName, input, root, trackerHits, protectedHit);
  } catch (error) {
    return block(`tracker-write-guard failed closed: ${error && error.message ? error.message : String(error)}`);
  }
}

module.exports = { main };
