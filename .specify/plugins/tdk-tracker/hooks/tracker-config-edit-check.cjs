'use strict';
// Detects Edit/Write/MultiEdit calls against files that define the tracker access
// level, and decides whether the resulting content would weaken the guard.
// Edits made through Bash are not detected; that is a documented limitation.

const fs = require('fs');
const path = require('path');
const { configPath, ACCESS_RANK, GUARD_NAME } = require('./tracker-guard-config.cjs');

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit']);
const FOLD_CASE = process.platform === 'darwin' || process.platform === 'win32';
const fold = (p) => (FOLD_CASE ? p.toLowerCase() : p);

function realpathLoose(target) {
  const missing = [];
  let current = path.resolve(target);
  for (;;) {
    try {
      return path.join(fs.realpathSync(current), ...missing);
    } catch (error) {
      const parent = path.dirname(current);
      if (error.code !== 'ENOENT' || parent === current) throw error;
      missing.unshift(path.basename(current));
      current = parent;
    }
  }
}

/** @returns {{kind: 'config'|'hooks'|'settings', file: string}|null} */
function classifyProtectedFile(toolName, input, root) {
  if (!EDIT_TOOLS.has(toolName) || !input || typeof input.file_path !== 'string') return null;
  const file = fold(realpathLoose(input.file_path));
  const realRoot = fold(realpathLoose(root));
  if (file === fold(path.join(realRoot, '.specify', '.specify.json'))) return { kind: 'config', file: realpathLoose(input.file_path) };
  const hooksDir = path.join(realRoot, '.claude', 'hooks', 'tdk-tracker') + path.sep;
  if (file.startsWith(fold(hooksDir))) return { kind: 'hooks', file: realpathLoose(input.file_path) };
  const claudeDir = path.join(realRoot, '.claude');
  if (path.dirname(file) === claudeDir && /^settings.*\.json$/i.test(path.basename(file))) {
    return { kind: 'settings', file: realpathLoose(input.file_path) };
  }
  return null;
}

function replaceText(text, oldString, newString, all) {
  if (typeof oldString !== 'string' || oldString === '') return text;
  if (all) return text.split(oldString).join(newString);
  const at = text.indexOf(oldString);
  return at < 0 ? text : text.slice(0, at) + newString + text.slice(at + oldString.length);
}

function readCurrent(file) {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}

function postEditText(toolName, input, current) {
  if (toolName === 'Write') return String(input.content);
  const edits = toolName === 'MultiEdit' ? input.edits : [input];
  return edits.reduce((text, e) => replaceText(text, e.old_string, e.new_string, Boolean(e.replace_all)), current);
}

const tryParse = (text) => { try { return { value: JSON.parse(text) }; } catch (_e) { return null; } };

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => deepEqual(a[k], b[k]));
}

function disabledList(config) {
  const list = config && config.hooks && config.hooks.disabled;
  return Array.isArray(list) ? list : [];
}

// Schema defaults, so an explicit default value equals an absent key.
function withDefaults(tracker) {
  return Object.assign({
    auto: false, recipe: null, authoring: {}, closeOn: [], createAt: 'specify', ticketIsIssueKey: false,
  }, tracker);
}

function configEditProblem(current, post) {
  const before = tryParse(current);
  if (!before) {
    return current.includes('"tracker"')
      ? '.specify/.specify.json is not valid JSON and mentions a tracker block; fix it by hand'
      : null;
  }
  const oldTracker = before.value && before.value.tracker;
  if (oldTracker === undefined || oldTracker === null) return null;
  const after = tryParse(post);
  if (!after || typeof after.value !== 'object' || after.value === null) {
    return 'the edit would leave .specify/.specify.json unparsable, so the tracker block cannot be verified; write the whole file in one edit or fix it by hand';
  }
  const newTracker = after.value.tracker;
  if (newTracker === undefined || newTracker === null) return 'the edit removes the tracker block';
  // An unknown old level is treated as readonly: a broken block already blocks every
  // tracker write, so replacing it with a valid level must not raise the ceiling.
  const oldRank = ACCESS_RANK[oldTracker.access] ?? ACCESS_RANK.readonly;
  const newRank = ACCESS_RANK[newTracker.access];
  if (newRank === undefined) return 'the edit sets tracker.access to an unknown value';
  if (newRank > oldRank) return `the edit raises tracker.access from ${oldTracker.access} to ${newTracker.access}`;
  const oldNorm = withDefaults(oldTracker);
  const newNorm = withDefaults(newTracker);
  for (const key of ['provider', 'target', 'recipe', 'authoring', 'auto']) {
    if (!deepEqual(oldNorm[key], newNorm[key])) return `the edit changes tracker.${key}`;
  }
  if (!disabledList(before.value).includes(GUARD_NAME) && disabledList(after.value).includes(GUARD_NAME)) {
    return `the edit adds ${GUARD_NAME} to hooks.disabled`;
  }
  return null;
}

const guardOccurrences = (text) => (text.match(new RegExp(GUARD_NAME, 'g')) || []).length;

/** `event` + `matcher` + `command` of every hook entry that runs the guard, or null when the text has no hooks object. */
function guardEntries(parsed) {
  if (!parsed || !parsed.value || typeof parsed.value.hooks !== 'object' || parsed.value.hooks === null) return null;
  const entries = [];
  for (const [event, groups] of Object.entries(parsed.value.hooks)) {
    for (const group of Array.isArray(groups) ? groups : []) {
      for (const hook of Array.isArray(group && group.hooks) ? group.hooks : []) {
        if (hook && typeof hook.command === 'string' && hook.command.includes(GUARD_NAME)) {
          entries.push(`${event}\u0000${typeof group.matcher === 'string' ? group.matcher : ''}\u0000${hook.command}`);
        }
      }
    }
  }
  return entries;
}

/** Why a settings edit weakens the guard: an entry removed or changed (its event, matcher or command), or every hook switched off. */
function settingsEditProblem(current, post) {
  const before = tryParse(current);
  const after = tryParse(post);
  const was = guardEntries(before);
  const now = guardEntries(after);
  if (after && after.value && after.value.disableAllHooks === true && !(before && before.value && before.value.disableAllHooks === true)) {
    return 'the edit sets disableAllHooks to true';
  }
  if (was && was.length && !now) return `the edit leaves the file unparsable or without a hooks object, so its ${GUARD_NAME} hook entries cannot be verified`;
  if (!was || !now) {
    return guardOccurrences(post) < guardOccurrences(current) ? `the edit removes a ${GUARD_NAME} hook entry` : null;
  }
  const remaining = [...now];
  for (const entry of was) {
    const at = remaining.indexOf(entry);
    if (at < 0) return `the edit removes or changes a ${GUARD_NAME} hook entry (its event, matcher or command)`;
    remaining.splice(at, 1);
  }
  return null;
}

/** @returns {string|null} Reason the edit must be blocked, or null to allow it. */
function protectedEditProblem(hit, toolName, input) {
  if (hit.kind === 'hooks') return 'files under .claude/hooks/tdk-tracker/ are managed by TDK and cannot be edited by the agent';
  const current = readCurrent(hit.file);
  const post = postEditText(toolName, input, current);
  if (hit.kind === 'config') return configEditProblem(current, post);
  const problem = settingsEditProblem(current, post);
  return problem ? `${problem} in ${path.basename(hit.file)}` : null;
}

module.exports = { classifyProtectedFile, protectedEditProblem, realpathLoose };
