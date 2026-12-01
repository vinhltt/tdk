'use strict';
// Switches for the readings of the shell splitter, and the command-position heuristic of `case`.
//
// The default reading uses three heuristics that can misread an argument as syntax: the patterns of a `case`, the
// braces of a bash 5.3 command list or a process substitution in a `${…}`, and the braces that group a pipe stage.
// The classifier also reads a command with the heuristics off, where those constructs are plain text, and four more
// times with the heuristics off and one rule changed:
// - `procsInPlace`: the body of a process substitution is read where it stands, so every `)` in it ends a segment;
// - `paramsInline`: a `${…}` is not one opaque word when a pipe stage is cut, so its braces count and a comment in it
//   ends at its line;
// - `pipesUncut`: nothing in the text after a substitution that holds `<<` is paired, and the text is cut only
//   where a plain separator ends the first simple command (tracker-uncut-pipes.cjs), so any later `|` stage that is a
//   shell counts;
// - `casesAnywhere`: in a span, the patterns of a `case` are skipped wherever the `case` stands, so a `case` after `time`,
//   `if` or another word that `atCommand` does not know still keeps its `)` from closing the span. The `case` itself is
//   recognized as the heuristic does: its subject holds no `;`, `&`, `|` or newline, and ` in ` follows within 200
//   characters.
// A last reading keeps the heuristics on and reads the word after `<<` as bash does (`bashWords`, see
// tracker-heredoc-words.cjs): the others drop quote characters from it and end it at the first whitespace character or
// metacharacter, even a quoted one, so `<<'END NOTE'` ends at a line `END` there.
// A hit of any reading counts, so a reading that finishes can only add blocks. The readings share the hook's time, and a
// throw in any of them makes the classifier throw, which lets the command through.
const DEFAULT = { heuristics: true, procsInPlace: false, paramsInline: false, pipesUncut: false, casesAnywhere: false, bashWords: false };
let current = DEFAULT;

/** Runs `read` with the switches of `reading` (missing ones off) and returns its result. */
function withReading(reading, read) {
  const was = current;
  current = { ...DEFAULT, heuristics: false, ...reading };
  try { return read(); } finally { current = was; }
}
const heuristicsOn = () => current.heuristics;
const procsInPlace = () => current.procsInPlace;
const paramsInline = () => current.paramsInline;
const casesAnywhere = () => current.casesAnywhere;
const pipesUncut = () => current.pipesUncut;
const bashWords = () => current.bashWords;

/**
 * True when the character or word before `at` is `(`, `;`, `&`, `|`, a newline, the text start or `then`, `do`, `else`,
 * `{`, `!`. A heuristic for a word that starts a command: it does not tell an argument (`echo do case`) from a keyword.
 */
function atCommand(text, at) {
  let j = at - 1;
  while (j >= 0 && (text[j] === ' ' || text[j] === '\t')) j--;
  if (j < 0 || /[;&|(\n]/.test(text[j])) return true;
  return /(?:^|[\s;&|(])(?:then|do|else|\{|!)$/.test(text.slice(Math.max(0, j - 5), j + 1));
}

module.exports = { withReading, heuristicsOn, procsInPlace, paramsInline, pipesUncut, casesAnywhere, bashWords, atCommand };
