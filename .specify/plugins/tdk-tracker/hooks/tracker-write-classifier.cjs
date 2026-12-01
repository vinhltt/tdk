'use strict';
// Entry point for "is this tool call a tracker write or comment?". Pure: no config
// is read here, so unrelated calls can be dismissed before any file access.

const { classifyBash } = require('./tracker-cli-classifier.cjs');
const { classifyMcp } = require('./tracker-mcp-classifier.cjs');

/**
 * @param {string} toolName
 * @param {object} input tool_input of the call.
 * @param {string} provider Configured provider, or 'custom' to match every provider.
 * @returns {{kind: 'write'|'comment', label: string, repos: string[], provider?: string}[]} A hit of a Bash call also
 *   names the provider of its CLI.
 */
function classifyTrackerCall(toolName, input, provider) {
  if (toolName === 'Bash') return classifyBash(input && input.command, provider);
  if (typeof toolName === 'string' && toolName.startsWith('mcp__')) return classifyMcp(toolName, input, provider);
  return [];
}

module.exports = { classifyTrackerCall };
