'use strict';
// The `pipesUncut` reading of the shell splitter: whether the output of a substitution that holds `<<` is piped into a
// shell, read without pairing spans, braces or the patterns of a `case`, so no misread pair can hide the stage.

const { stageReadsShell } = require('./tracker-shell-prefixes.cjs');

// Characters that open nothing and end nothing.
const PLAIN = /[\w \t.,:=@%+/-]/;
// A character that may end a command or open something other than a `"` string.
const NOT_PLAIN_PREFIX = /[^\w \t.,:=@%+/"-]/;
// After a reserved word a command may sit inside a compound command, whose output goes on past a separator.
const RESERVED = /^(?:if|then|else|elif|fi|do|done|while|until|for|select|case|esac|in|function|time|coproc)$/;

/**
 * True when the substitution from `start` to `end` in `text` sits in the first simple command of `text`, and a `;`,
 * `&`, `||` or newline ends that command across plain characters only, with at most the `"` that closes the string the
 * substitution sits in (`inDouble`). Nothing before the substitution opens a group, a subshell, a substitution or a
 * compound command, so its output goes no further than that separator. Any other text is read without a cut.
 * `plainEnd`: index of the first character of `text` that does not fit such a prefix, so only the first substitution of
 * a text is checked further and a text with many substitutions stays linear.
 */
function cutsPlainly(text, start, end, inDouble, plainEnd) {
  if (start > plainEnd || text.slice(0, start).split(/[\s"]+/).some((word) => RESERVED.test(word))) return false;
  let quoted = inDouble;
  for (let i = end + 1; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && quoted) { quoted = false; continue; }
    if (!quoted && (c === ';' || c === '\n' || (c === '&' && text[i + 1] !== '>') || (c === '|' && text[i + 1] === '|'))) return true;
    if (!PLAIN.test(c)) return false;
  }
  return false;
}

/**
 * Index of the last `|` whose stage is a shell reading standard input, or -1. Nothing is cut or paired: every `|` starts
 * a stage that ends at the next `|`. A stage is read both with and without a comment from its first word that starts
 * with `#` (see `stageReadsShell`).
 */
function lastPipeIntoShell(text) {
  // A line continuation becomes blanks of the same length, so an index into the line is an index into `text`.
  const line = text.replace(/(?<!\\)((?:\\\\)*)\\\r?\n/g, (match, kept) => kept + ' '.repeat(match.length - kept.length));
  let last = -1;
  for (let at = line.indexOf('|'); at >= 0; at = line.indexOf('|', at + 1)) {
    const next = line.indexOf('|', at + 1);
    if (stageReadsShell(line.slice(at + 1, next < 0 ? line.length : next).replace(/^&/, ''), true)) last = at;
  }
  return last;
}

/**
 * True when the output of the substitution from `start` to `end` in `text` may reach a shell: no plain cut ends its
 * command, and a later `|` stage is a shell. `memo` is an object the caller keeps for `text`, so what is read from the
 * whole text is read once per text.
 */
function pipesToShellUncut(text, start, end, inDouble, memo) {
  if (memo.plainEnd === undefined) {
    const at = text.search(NOT_PLAIN_PREFIX);
    memo.plainEnd = at < 0 ? text.length : at;
  }
  if (cutsPlainly(text, start, end, inDouble, memo.plainEnd)) return false;
  memo.lastShellPipe ??= lastPipeIntoShell(text);
  return end < memo.lastShellPipe;
}

module.exports = { pipesToShellUncut, lastPipeIntoShell };
