'use strict';
// Reads the tracker block from <root>/.specify/.specify.json for the guard.
// Only this one file is read; parent directories are never searched.

const fs = require('fs');
const path = require('path');

const PROVIDERS = ['github', 'gitlab', 'jira', 'backlog', 'custom'];
const ACCESS_RANK = { readonly: 0, comment: 1, write: 2 };
const GUARD_NAME = 'tracker-write-guard';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.length > 0;
const optional = (v, check) => v === undefined || check(v);

const TARGET_CHECKS = {
  github: (t) => typeof t.repo === 'string' && /^[^/\s]+\/[^/\s]+$/.test(t.repo)
    && optional(t.project, (p) => isObject(p) && nonEmpty(p.owner) && Number.isInteger(p.number) && p.number > 0),
  gitlab: (t) => nonEmpty(t.project) && optional(t.host, nonEmpty),
  jira: (t) => nonEmpty(t.projectKey) && optional(t.site, nonEmpty),
  backlog: (t) => nonEmpty(t.space) && nonEmpty(t.projectKey),
  custom: () => true,
};

function configPath(root) {
  return path.join(root, '.specify', '.specify.json');
}

function trackerShapeError(tracker) {
  if (!isObject(tracker)) return 'tracker must be an object';
  if (!PROVIDERS.includes(tracker.provider)) return 'tracker.provider is not a known provider';
  if (!Object.hasOwn(ACCESS_RANK, tracker.access)) return 'tracker.access must be readonly, comment or write';
  if (!isObject(tracker.target) || !TARGET_CHECKS[tracker.provider](tracker.target)) {
    return `tracker.target does not match the ${tracker.provider} shape`;
  }
  return null;
}

/**
 * @param {string} root Project root.
 * @returns {{state: 'none'|'ok'|'invalid', disabled: boolean, tracker?: object, reason?: string}}
 *   Throws on read errors other than a missing file, so the caller can fail closed.
 */
function loadTrackerConfig(root) {
  let text;
  try {
    text = fs.readFileSync(configPath(root), 'utf-8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return { state: 'none', disabled: false };
    throw error;
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (_e) {
    return { state: 'invalid', disabled: false, reason: '.specify/.specify.json is not valid JSON' };
  }
  const disabledList = isObject(parsed) && isObject(parsed.hooks) ? parsed.hooks.disabled : undefined;
  if (Array.isArray(disabledList) && disabledList.includes(GUARD_NAME)) return { state: 'none', disabled: true };
  if (!isObject(parsed) || parsed.tracker === undefined) return { state: 'none', disabled: false };
  const reason = trackerShapeError(parsed.tracker);
  if (reason) return { state: 'invalid', disabled: false, reason };
  return { state: 'ok', disabled: false, tracker: parsed.tracker };
}

module.exports = { loadTrackerConfig, configPath, PROVIDERS, ACCESS_RANK, GUARD_NAME };
