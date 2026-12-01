'use strict';
// Classifies provider CLI invocations (gh, glab, jira) as tracker writes or comments.
// A hit is { kind: 'write' | 'comment', label, repos, provider } where repos lists the
// GitHub repositories the command explicitly names (-R/--repo, a github.com URL, or
// a `gh api repos/<owner>/<repo>/...` endpoint), and provider is the tracker of the CLI.

const fs = require('fs');
const { commandSegments, programName, displayText, PLACEHOLDER } = require('./tracker-shell-segments.cjs');
const { REDIRECTION, REDIRECTION_OPERATOR } = require('./tracker-shell-prefixes.cjs');
const { withReading } = require('./tracker-shell-readings.cjs');

const CLI_PROVIDER = { gh: 'github', glab: 'gitlab', jira: 'jira' };

const WRITE_ACTIONS = {
  gh: {
    issue: ['create', 'new', 'edit', 'close', 'reopen', 'delete', 'transfer', 'lock', 'unlock', 'pin', 'unpin', 'develop'],
    label: ['create', 'edit', 'delete', 'clone'],
    project: ['item-add', 'item-edit', 'item-delete', 'item-archive', 'field-create', 'field-delete', 'item-create', 'create', 'edit', 'delete', 'close', 'copy', 'mark-template', 'link', 'unlink'],
  },
  glab: {
    issue: ['create', 'new', 'update', 'close', 'reopen', 'open', 'delete', 'del', 'subscribe', 'unsubscribe'],
    'work-items': ['create', 'update', 'delete'],
    label: ['create'],
  },
  jira: {
    issue: ['create', 'edit', 'move', 'assign', 'link', 'unlink', 'delete', 'clone'],
    epic: ['create', 'add', 'remove'],
  },
};

const API_VALUE_FLAGS = new Set([
  '-X', '--method', '-f', '-F', '--field', '--raw-field', '--input', '-H', '--header',
  '-q', '--jq', '-t', '--template', '--cache', '-p', '--preview', '--hostname',
]);
const GROUP_VALUE_FLAGS = new Set(['-R', '--repo']);
const FIELD_FLAGS = new Set(['-f', '-F', '--field', '--raw-field']);

function parseArgs(args, valueFlags) {
  const positionals = [];
  const flags = [];
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === '--') { positionals.push(...args.slice(i + 1)); break; }
    // A redirection between words is not an argument; one that is only the operator takes the next token as its target.
    if (REDIRECTION.test(token)) { if (REDIRECTION_OPERATOR.test(token)) i++; continue; }
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq > 0) flags.push({ name: token.slice(0, eq), value: token.slice(eq + 1) });
      else flags.push({ name: token, value: valueFlags.has(token) ? args[++i] : undefined });
    } else if (token.length > 1 && token.startsWith('-')) {
      const name = token.slice(0, 2);
      if (!valueFlags.has(name)) flags.push({ name, value: undefined });
      else if (token.length > 2) flags.push({ name, value: token.slice(2).replace(/^=/, '') });
      else flags.push({ name, value: args[++i] });
    } else positionals.push(token);
  }
  return { positionals, flags };
}

function readText(file) {
  try { return fs.readFileSync(file, 'utf-8'); } catch (_e) { return null; }
}

function graphqlQueries(flags) {
  const queries = [];
  for (const { name, value } of flags) {
    if (FIELD_FLAGS.has(name) && typeof value === 'string' && value.startsWith('query=')) {
      const query = value.slice('query='.length);
      queries.push(query.startsWith('@') && name !== '-f' && name !== '--raw-field' ? readText(query.slice(1)) : query);
    } else if (name === '--input') queries.push(typeof value === 'string' ? readText(value) : null);
  }
  return queries;
}

// A query that cannot be read as a plain GraphQL document (a file that could not be read, text that came from a
// shell expansion, or no operation keyword) counts as a write, like `--input` that cannot be read.
function queryIsUnsafe(query) {
  if (query === null || query.includes(PLACEHOLDER)) return true;
  if (/\bmutation\b/i.test(query)) return true;
  return !/^(?:\s|#[^\n]*\n)*(?:query|subscription|fragment|\{)/i.test(query);
}

function apiIsWrite(args) {
  const { positionals, flags } = parseArgs(args, API_VALUE_FLAGS);
  const endpoint = (positionals[1] || '').replace(/^\//, '');
  if (endpoint === 'graphql') {
    return graphqlQueries(flags).some(queryIsUnsafe);
  }
  const methods = flags.filter((f) => f.name === '-X' || f.name === '--method');
  if (methods.length) return String(methods[methods.length - 1].value || '').toUpperCase() !== 'GET';
  return flags.some((f) => FIELD_FLAGS.has(f.name) || f.name === '--input');
}

// `gh api` endpoint naming a repository: `repos/<owner>/<repo>/...` with or without a
// leading slash, or the same path on the api.github.com host. `{owner}`/`{repo}`
// placeholders resolve to the current checkout, like a command without -R, so they
// are not an explicit repository.
const API_REPO_PATH = /^(?:https?:\/\/api\.github\.com\/|\/)?repos\/([^/\s{}]+)\/([^/\s{}#?]+)/i;

const HOST_PREFIX = /^(?:https?:\/\/)?(?:www\.)?github\.com\//i;
const normalizeRepo = (value) => value.replace(HOST_PREFIX, '').replace(/\.git$/, '');

function explicitRepos(args, group, assigns) {
  const repos = [];
  const { flags } = parseArgs(args, GROUP_VALUE_FLAGS);
  for (const f of flags) if ((f.name === '-R' || f.name === '--repo') && f.value) repos.push(normalizeRepo(f.value));
  for (const assign of assigns) if (assign.startsWith('GH_REPO=') && assign.length > 8) repos.push(normalizeRepo(assign.slice(8)));
  for (const token of args) {
    const m = /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(token);
    if (m) repos.push(`${m[1]}/${m[2].replace(/\.git$/, '')}`);
  }
  if (group === 'api') {
    const endpoint = parseArgs(args, API_VALUE_FLAGS).positionals[1] || '';
    const m = API_REPO_PATH.exec(endpoint);
    if (m) repos.push(`${m[1]}/${m[2]}`);
  }
  return repos;
}

// A trailing `--help`/`-h` only prints usage. After a flag it could be that flag's value (`-b --help`), so it does not count.
function asksForHelp(args) {
  const last = args.length - 1;
  return last >= 0 && (args[last] === '--help' || args[last] === '-h') && !(last > 0 && args[last - 1].startsWith('-'));
}

function classifySegment(seg) {
  const program = programName(seg[0]);
  const actions = WRITE_ACTIONS[program];
  if (!actions) return null;
  const args = seg.slice(1);
  const label = displayText(seg.join(' '));
  const { positionals } = parseArgs(args, GROUP_VALUE_FLAGS);
  const [group, action, third] = positionals;
  if (asksForHelp(args)) return null;
  // Reading the repositories of a `gh` segment reads every `GH_REPO` in force, and most segments are no writes, so they
  // are read for a hit only.
  const hit = (kind) => ({ kind, label, repos: program === 'gh' ? explicitRepos(args, group, seg.assigns || []).map(displayText) : [] });
  if (group === 'api' && program !== 'jira') return apiIsWrite(args) ? hit('write') : null;
  const isComment = (program === 'gh' && group === 'issue' && action === 'comment')
    || (program === 'glab' && group === 'issue' && (action === 'note' || action === 'comment'))
    || (program === 'jira' && group === 'issue' && action === 'comment' && third === 'add');
  if (isComment) return hit('comment');
  if (actions[group] && actions[group].includes(action)) return hit('write');
  return null;
}

/**
 * @param {string} command Raw Bash command line.
 * @param {string} provider Configured provider; 'custom' matches every CLI.
 * @returns {{kind: string, label: string, repos: string[], provider: string}[]}
 */
function classifyBash(command, provider) {
  const seen = new Set();
  const hits = hitsOf(command, provider, seen);
  for (const reading of READINGS) {
    for (const hit of withReading(reading, () => hitsOf(command, provider, seen))) hits.push(hit);
  }
  return hits;
}

// The readings taken besides the default one (see tracker-shell-readings.cjs); a hit of any counts. Each runs on every
// command, since what a reading changes can be hidden from the command line: the text that `bash -c`, `eval` or a
// here-string reads again is read without its quotes, so `ca''se` or `<''(` in the command is `case` or `<(` there.
// The reading of heredoc words as bash reads them comes last, so it only adds hits after those of the others.
const READINGS = [{}, { procsInPlace: true }, { paramsInline: true }, { pipesUncut: true }, { casesAnywhere: true }, { heuristics: true, bashWords: true }];

// The hits of one reading that `seen` (keys of provider, kind, label and repos) does not hold yet. A hit is dropped as
// soon as it is made, so a command that repeats one write keeps one hit, not one per segment with its own copy of the
// repos in force. Hits with one key get one verdict from the guard, and the first of them stays. The label alone does not
// tell the provider: a quoted program word may hold blanks, and `"glab issue close 1/gh" issue close 1` runs `gh`.
function hitsOf(command, provider, seen) {
  const hits = [];
  for (const seg of commandSegments(command)) {
    const cliProvider = CLI_PROVIDER[programName(seg[0])];
    if (!cliProvider || (provider !== 'custom' && provider !== cliProvider)) continue;
    const hit = classifySegment(seg);
    const key = hit && JSON.stringify([cliProvider, hit.kind, hit.label, hit.repos]);
    if (hit && !seen.has(key)) { seen.add(key); hits.push({ ...hit, provider: cliProvider }); }
  }
  return hits;
}

module.exports = { classifyBash };
