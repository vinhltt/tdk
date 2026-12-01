'use strict';
// Classifies MCP tool calls (mcp__<server>__<tool>) as tracker writes or comments
// from the server name and the tool-name tokens, never from tool arguments, except
// the inner name of the execute meta tools.

const SERVER_TOKENS = {
  github: ['github'],
  gitlab: ['gitlab'],
  jira: ['atlassian', 'jira'],
  backlog: ['backlog'],
  custom: ['github', 'gitlab', 'atlassian', 'jira', 'backlog'],
};
const READ_FIRST = new Set(['get', 'list', 'search', 'read', 'view', 'discover', 'count']);
const NOUNS = new Set(['issue', 'label', 'project', 'comment', 'milestone', 'note', 'category', 'transition', 'epic', 'worklog']);
// Provider words that prefix tool names (`jira_get_transitions`) and must not hide the verb behind them.
const PROVIDER_WORDS = new Set(Object.values(SERVER_TOKENS).flat());
const COMMENT_NOUNS = new Set(['comment', 'note']);
const WRITE_VERBS = new Set([
  'create', 'update', 'edit', 'delete', 'close', 'reopen', 'transition', 'move', 'assign',
  'link', 'write', 'set', 'add', 'remove', 'save', 'patch', 'convert', 'lock', 'unlock', 'pin', 'unpin', 'reprioritize',
]);
const META_SUFFIX = new Set(['write', 'destructive', 'read']);

function singular(token) {
  if (token.endsWith('ies') && token.length > 4) return token.slice(0, -3) + 'y';
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) return token.slice(0, -1);
  return token;
}

function toolTokens(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((t) => singular(t.toLowerCase()));
}

function serverMatches(server, provider) {
  const tokens = server.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return SERVER_TOKENS[provider].some((t) => tokens.includes(t));
}

function classifyTokens(allTokens) {
  const tokens = allTokens.filter((t) => !PROVIDER_WORDS.has(t));
  if (!tokens.length || READ_FIRST.has(tokens[0])) return null;
  const hasWorkItem = tokens.some((t, i) => t === 'work' && tokens[i + 1] === 'item');
  if (!hasWorkItem && !tokens.some((t) => NOUNS.has(t))) return null;
  if (tokens.some((t) => COMMENT_NOUNS.has(t))) return 'comment';
  return tokens.some((t) => WRITE_VERBS.has(t)) ? 'write' : null;
}

/**
 * @param {string} toolName Full tool name, e.g. mcp__github__create_issue.
 * @param {object} input tool_input of the call.
 * @param {string} provider Configured provider; 'custom' matches every server.
 * @returns {{kind: string, label: string, repos: string[]}[]}
 */
function classifyMcp(toolName, input, provider) {
  const m = /^mcp__(.+?)__(.+)$/.exec(toolName || '');
  if (!m || !serverMatches(m[1], provider)) return [];
  const tokens = toolTokens(m[2]);
  let kind;
  if (tokens[0] === 'execute' && tokens.length <= 2 && (tokens.length === 1 || META_SUFFIX.has(tokens[1]))) {
    if (tokens[1] === 'read') return [];
    const inner = input && typeof input.name === 'string' ? toolTokens(input.name) : [];
    kind = inner.length ? classifyTokens(inner) : 'write';
  } else {
    kind = classifyTokens(tokens);
  }
  return kind ? [{ kind, label: toolName, repos: [] }] : [];
}

module.exports = { classifyMcp };
