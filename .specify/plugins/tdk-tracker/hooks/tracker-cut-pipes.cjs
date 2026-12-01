'use strict';
// Whether the output of a command substitution is piped into a shell, in every reading that cuts the text after it (all
// but `pipesUncut`): the text is cut at its first top-level separator, and a `|` stage of the cut text after the first
// that is a shell runs the output.
//
// `rawSegments` asks this for each substitution that holds `<<`, about the text after it, so the texts asked about are
// suffixes of one command. Per command and reading, the lines are joined once, the end of each span is found once and
// each stage between two `|` is read once. What is left per substitution is a walk over the rest of the line, and the
// last stage of its cut, which is read again for each cut.

const { matchClose, braceEnd, backtickEnd } = require('./tracker-heredoc.cjs');
const { heuristicsOn, paramsInline } = require('./tracker-shell-readings.cjs');
const { stageReadsShell } = require('./tracker-shell-prefixes.cjs');

/** True when the quote at `at` has a closing quote of its own kind later in the text, so it opens a span; `escapes`: a backslash escapes in a single-quoted span too. */
function closesLater(line, at, mark, escapes) {
  for (let i = at + 1; i < line.length; i++) {
    if (line[i] === '\\' && (mark === '"' || escapes)) i++;
    else if (line[i] === mark) return true;
  }
  return false;
}

/**
 * Index of the cut of the text from `from`: its first `;`, `&&`, `||`, `&`, comment or newline that is outside quotes,
 * parentheses and braces (a comment inside them ends at its line), so a subshell or group body stays whole. The text
 * length when there is none. `inDouble`: the text starts inside a double-quoted string.
 * Outside quotes a backslash escapes the next character, `#` at the start of a word begins a comment,
 * and in `$'…'` a backslash escapes the next character, so `\'` does not end the string.
 * A command or process substitution, `${…}` or backtick span is opaque (a `${…}` is not in the `paramsInline` reading),
 * and a line that ends with `|` goes on at the next line that holds a command.
 * `ends`: the end of each span of `text` found so far, by kind and start.
 */
function cutIndex(text, from, inDouble, ends) {
  const heuristics = heuristicsOn();
  const spanEnd = (kind, find, at) => {
    const known = (ends[kind] ??= new Int32Array(text.length + 2).fill(-2));
    if (known[at] === -2) known[at] = find(text, at);
    return known[at];
  };
  let depth = 0;
  let quote = inDouble ? '"' : '';
  // `last`: the last character that is not a space, tab or newline; `wordEnd`: where the last span or escaped character
  // ended, so a `#` right after it continues that word.
  let last = '';
  let wordEnd = from - 1;
  // The text continues the word of the substitution, so a `#` at its start or right after a span or an escaped character
  // is part of a word. Only a space, a tab, a newline or a shell metacharacter starts a new word.
  const opensWord = (i) => i > from && i - 1 !== wordEnd && /[ \t\n;&|()<>]/.test(text[i - 1]);
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    const span = quote !== "'" && quote !== "$'";
    // A command substitution, `${…}` or backtick span, in or out of "…", is opaque: its quotes, comments and separators are its own.
    // In the `paramsInline` reading a `${…}` is read as text, so its braces count and a comment in it ends at its line.
    if (span && c === '$' && text[i + 1] === '(') { i = wordEnd = spanEnd('close', matchClose, i + 2); last = ')'; continue; }
    if (span && c === '$' && text[i + 1] === '{' && !paramsInline()) { i = wordEnd = spanEnd('brace', braceEnd, i + 2); last = '}'; continue; }
    if (span && c === '`') { const close = spanEnd('tick', backtickEnd, i + 1); if (close < 0) return text.length; i = wordEnd = close; last = '`'; continue; }
    // A process substitution is a word as well: `<(true)#x` holds no comment.
    if (!quote && (c === '<' || c === '>') && text[i + 1] === '(') { i = wordEnd = spanEnd('close', matchClose, i + 2); last = ')'; continue; }
    // Inside a closed string a bracket or separator is text; a backslash escapes the next character in "…" and $'…'.
    if (quote) {
      if (c === '\\' && quote !== "'") i++;
      else if (c === (quote === "$'" ? "'" : quote)) quote = '';
      continue;
    }
    // The lines are joined already, so a backslash here escapes a character of the line.
    if (c === '\\') {
      // An escaped character is part of a word, so a `#` right after it (`Fix\ #12`, `\;#x`) is no comment.
      i++;
      wordEnd = i;
      last = '\\';
      continue;
    }
    // A newline ends the command at the top level; inside parentheses or braces it separates the commands of the body.
    // After a trailing `|` the pipeline goes on, past blank and comment lines.
    if (c === '\n' && depth === 0 && last !== '|') return i;
    if (c === '#' && opensWord(i)) {
      const lineEnd = text.indexOf('\n', i);
      if ((depth === 0 && last !== '|') || lineEnd < 0) return i;
      i = lineEnd - 1;
      continue;
    }
    if (c !== ' ' && c !== '\t' && c !== '\n') last = c;
    if (c === '$' && text[i + 1] === "'" && closesLater(text, i + 1, "'", true)) { quote = "$'"; i++; continue; }
    // The heuristic counts a `{` as a group only when it opens a word and a blank follows, and a `}` only when it opens a
    // word: the second `}` of `${x:-{}}` and the braces of `{a,b}` are text, but so is the `{` of `{(cd .)`. Without the
    // heuristic, every brace counts.
    if ((c === "'" || c === '"') && closesLater(text, i, c, false)) quote = c;
    else if (c === '(' || (c === '{' && (!heuristics || (opensWord(i) && /[ \t\n]/.test(text[i + 1] || ''))))) depth++;
    else if (c === ')' || (c === '}' && (!heuristics || opensWord(i)))) depth = Math.max(0, depth - 1);
    else if (depth === 0 && (c === ';' || (c === '&' && !/[<>]/.test(i > from ? text[i - 1] : '')) || (c === '|' && text[i + 1] === '|'))) return i;
  }
  return text.length;
}

/** Index in the shorter text of each index of a text from which the ranges `gone` (start, length, start, length, …) were removed. */
function indexesAfterRemoving(length, gone) {
  const at = new Int32Array(length + 1);
  let k = 0;
  let removed = 0;
  for (let i = 0; i <= length; i++) {
    while (k < gone.length && gone[k] + gone[k + 1] <= i) { removed += gone[k + 1]; k += 2; }
    at[i] = (k < gone.length && gone[k] < i ? gone[k] : i) - removed;
  }
  return at;
}

/**
 * The command with continued lines joined (not after an escaped backslash, `\\` then a newline) and `|&` read as `|`,
 * and the index in it of each index of the command. The text after a substitution starts after its `)` or backtick,
 * which no join or `|&` takes part in, so the joined text after it is the joined command from its index on.
 */
function joinedLines(command) {
  const joins = [];
  const once = command.replace(/(?<!\\)((?:\\\\)*)\\\r?\n/g, (match, kept, offset) => { joins.push(offset + kept.length, match.length - kept.length); return kept; });
  const ands = [];
  const text = once.replace(/\|&/g, (match, offset) => { ands.push(offset + 1, 1); return '|'; });
  const inOnce = indexesAfterRemoving(command.length, joins);
  const inText = indexesAfterRemoving(once.length, ands);
  return { text, at: inOnce.map((i) => inText[i]) };
}

/**
 * True when a pipeline stage after the first, in the text from index `from` of `command` to its cut, is a shell reading
 * its commands from standard input: `echo "$(cat <<'EOF' ...)" | bash`, `| (bash)`, `| (cd . && bash)`. The `&` of
 * `2>&1` and `<&` does not end the command.
 * @param {string} command
 * @param {number} from Index after a command substitution.
 * @param {boolean} inDouble True when the substitution sat inside a double-quoted string, so the text starts in it.
 * @param {object} memo What is read once per command in one reading.
 */
function pipesToShell(command, from, inDouble, memo) {
  memo.joined ??= joinedLines(command);
  const { text, at } = memo.joined;
  const start = at[Math.min(from, command.length)];
  const cut = cutIndex(text, start, inDouble, (memo.spanEnds ??= {}));
  // Every `|` splits, quoted or not. For one cut, `seen.shell` is the last `|` from `seen.from` on whose stage is a shell,
  // or -1, so a text that ends at the same cut reads only the stages before `seen.from`, from the last back. A stage that
  // a later `|` ends before the cut is the same text for every cut, so its answer is kept as well.
  const cuts = (memo.cuts ??= new Map());
  const seen = cuts.get(cut) ?? { from: cut, shell: -1 };
  cuts.set(cut, seen);
  // By the index of its `|`: 0 when not read yet, 1 when the stage is no shell, 2 when it is one.
  const stages = (memo.stages ??= new Int8Array(text.length));
  const pipeBefore = (at) => (at > 0 ? text.lastIndexOf('|', at - 1) : -1);
  for (let pipe = pipeBefore(seen.from); seen.shell < 0 && pipe >= start; pipe = pipeBefore(pipe)) {
    const next = text.indexOf('|', pipe + 1);
    if (next < 0 || next >= cut) { if (stageReadsShell(text.slice(pipe + 1, cut))) seen.shell = pipe; continue; }
    if (stages[pipe] === 0) stages[pipe] = stageReadsShell(text.slice(pipe + 1, next)) ? 2 : 1;
    if (stages[pipe] === 2) seen.shell = pipe;
  }
  seen.from = Math.min(seen.from, start);
  return seen.shell >= start;
}

module.exports = { pipesToShell };
