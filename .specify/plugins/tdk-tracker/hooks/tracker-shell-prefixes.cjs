'use strict';
// Command-prefix handling of the shell splitter: assignments, keywords and wrapper programs
// that come before the program of a segment, and the test for a segment that reads commands
// from standard input.

const path = require('path');
const { withoutTrailingRedirects } = require('./tracker-trailing-redirects.cjs');

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
// Words that start a command without being one: `do gh ...`, `then gh ...`, `{ gh ...`, `! gh ...`.
const KEYWORDS = new Set(['do', 'then', 'else', 'elif', 'if', 'while', 'until', '{', '!']);
// Wrapper programs and the flags of each that take a value, so the value is not mistaken for the program.
const WRAPPERS = new Map([
  ['env', ['-u', '--unset', '-C', '--chdir', '-S']],
  ['sudo', ['-u', '-g', '-h', '-p', '-C', '-r', '-t', '-U', '-D', '-R', '--user', '--group']],
  ['nice', ['-n', '--adjustment']],
  ['ionice', ['-c', '-n', '-p', '-P', '-u']],
  ['timeout', ['-s', '-k', '--signal', '--kill-after']],
  ['stdbuf', ['-i', '-o', '-e']],
  ['xargs', ['-n', '-I', '-L', '-P', '-s', '-d', '-E', '-a', '--max-args', '--replace']],
  ['exec', ['-a']],
  ['command', []], ['time', []], ['nohup', []], ['builtin', []],
]);
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
// A redirection token (`>f`, `2>&1`, `&>log`, `<in`); one that is only the operator takes the next token as its target.
const REDIRECTION = /^(?:\d+|&)?[<>]/;
const REDIRECTION_OPERATOR = /^(?:\d+|&)?[<>][<>&|]*$/;

function programName(token) {
  return path.basename(token).replace(/\.exe$/i, '');
}

/**
 * Reads the word at `state.at` of a segment's prefix (`word`, undefined past the last word) and moves `state` past it, or,
 * when the word ends the options of a wrapper, only ends them, so the next step reads the same word again.
 * `state.flags`: the value flags of the wrapper whose options come next; `state.timeout`: a `timeout` duration may follow
 * them. An assignment is added to `assigns` when it is given. Returns false when `state.at` is the program or the end.
 * A step reads one word only.
 */
function stepPrefix(state, word, assigns) {
  if (state.flags) {
    if (word !== undefined && word.startsWith('-')) { state.at += state.flags.includes(word) ? 2 : 1; return true; }
    if (state.timeout && /^\d/.test(word || '')) state.at++;
    state.flags = null;
    return true;
  }
  if (word === undefined) return false;
  if (KEYWORDS.has(word)) { state.at++; return true; }
  if (REDIRECTION.test(word)) { state.at += REDIRECTION_OPERATOR.test(word) ? 2 : 1; return true; }
  if (ASSIGNMENT.test(word)) { if (assigns) assigns.push(word); state.at++; return true; }
  const name = programName(word);
  if (!WRAPPERS.has(name)) return false;
  Object.assign(state, { at: state.at + 1, flags: WRAPPERS.get(name), timeout: name === 'timeout' });
  return true;
}

/** Drops leading assignments, redirections, shell keywords and wrappers; returns the rest and the assignments seen. */
function stripPrefixes(tokens) {
  const assigns = [];
  const state = { at: 0, flags: null, timeout: false };
  while (stepPrefix(state, tokens[state.at], assigns));
  return { tokens: state.at === 0 ? tokens : tokens.slice(state.at), assigns };
}

/**
 * The program of a segment whose words so far are `tokens`, then `cur` when `hasCur`, as `stripPrefixes` reads it. The
 * splitter only appends to `tokens`, so `memo` keeps the steps that read a word of `tokens`, and a segment with many
 * substitutions reads its prefix words once.
 */
function prefixHead(tokens, cur, hasCur, memo) {
  if (memo.tokens !== tokens) Object.assign(memo, { tokens, state: { at: 0, flags: null, timeout: false }, program: false });
  const { state } = memo;
  while (!memo.program && state.at < tokens.length) memo.program = !stepPrefix(state, tokens[state.at]);
  if (memo.program) return tokens[state.at];
  const rest = { ...state };
  const wordAt = (at) => (at === tokens.length && hasCur ? cur : undefined);
  while (stepPrefix(rest, wordAt(rest.at)));
  return wordAt(rest.at);
}

/** True for a cluster of single-letter options that holds `letter`: `-c`, `-ec`, `-xs`. Linear in the word. */
function isOptionCluster(word, letter) {
  return /^-[a-zA-Z]+$/.test(word) && word.includes(letter);
}

const STDIN_SCRIPTS = new Set(['/dev/stdin', '/dev/fd/0', '-']);

/**
 * True when a raw segment runs the text it reads on standard input: `bash`, `sh -s` and the like
 * without a script file or `-c` string, or `source /dev/stdin`.
 * @param {string[]} raw Tokens of one segment, before prefixes are stripped.
 */
function readsCommandsFromStdin(raw) {
  const [program, ...args] = stripPrefixes(raw).tokens;
  if (program === undefined) return false;
  const name = programName(program);
  if (name === 'source' || name === '.') return args.some((a) => STDIN_SCRIPTS.has(a));
  if (!SHELLS.has(name)) return false;
  const words = [];
  for (let i = 0; i < args.length; i++) {
    if (/^\d*[<>]/.test(args[i])) { if (/^\d*[<>]+$/.test(args[i])) i++; continue; }
    // `-o pipefail`, `-euo pipefail`, `+o errexit`: an option cluster ending in `o` takes the next word as its value.
    if (/^[-+][a-zA-Z]*[oO]$/.test(args[i]) || /^--(?:rcfile|init-file)$/.test(args[i])) { words.push(args[i]); i++; continue; }
    words.push(args[i]);
  }
  if (words.some((t) => isOptionCluster(t, 'c'))) return false;
  if (words.some((t) => isOptionCluster(t, 's'))) return true;
  return !words.some((t) => !/^[-+]/.test(t) && !STDIN_SCRIPTS.has(t));
}

/** The text without its leading `(`, `{` and blanks and its trailing `)`, `}` and blanks, read once from each end. */
function unwrapped(text) {
  let start = 0;
  let end = text.length;
  while (start < end && /[(\s{]/.test(text[start])) start++;
  while (end > start && /[)\s}]/.test(text[end - 1])) end--;
  return text.slice(start, end);
}

/** True when a pipeline stage, or any command of a subshell or group stage, is a shell reading standard input. */
function stageReadsShell(stage, uncut = false) {
  const trimmed = withoutTrailingRedirects(stage.trim());
  const reads = (text) => readsCommandsFromStdin(unwrapped(text.trim()).split(/\s+/));
  // A stage that was not cut may keep a comment from its first word that starts with `#`, or that word may sit in a span:
  // both are read.
  const texts = (text) => (uncut ? [text, text.replace(/(^|\s)#[\s\S]*/, '$1')] : [text]);
  const parts = trimmed.split(/;|&&|\|\||&|\n/);
  return [trimmed, ...parts].some((text) => texts(text).some(reads));
}

/** True for a program whose argument text is run as commands: a shell, `eval`, `source`. */
function runsItsArguments(program) {
  const name = programName(program);
  return SHELLS.has(name) || name === 'eval' || name === 'source' || name === '.';
}

module.exports = { SHELLS, ASSIGNMENT, REDIRECTION, REDIRECTION_OPERATOR, stageReadsShell, programName, stripPrefixes, prefixHead, isOptionCluster, readsCommandsFromStdin, runsItsArguments };
