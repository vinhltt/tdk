'use strict';
// Splits a shell command line into argument-token segments.
// Covers `&&`, `||`, `;`, `|`, `&`, newlines, `$(...)`, backticks, redirections, heredoc bodies, and the string
// argument of `bash -c` / `sh -c` / `eval`. Quoting is handled well enough to keep quoted arguments intact; this is a
// classifier input, not a shell parser. An expansion outside single quotes leaves PLACEHOLDER in its token, so a caller
// can tell that the text is not what it reads.
//
// A construct that never closes (a quote, `$(`, a backtick or a heredoc without its closing line) is not data: the rest
// of the text is scanned as commands. A terminated heredoc is data unless the line feeds it to a shell, and `<<<` and
// `<<=` are not heredocs.

const { matchClose, backtickEnd, commentEnd, ansiQuoteEnd, startsHeredoc, expansionsIn, heredocDelimiter, readHeredocBody } = require('./tracker-heredoc.cjs');
const { SHELLS, ASSIGNMENT, programName, stripPrefixes, prefixHead, isOptionCluster, readsCommandsFromStdin, runsItsArguments } = require('./tracker-shell-prefixes.cjs');
const { procsInPlace, pipesUncut } = require('./tracker-shell-readings.cjs');
const { pipesToShellUncut } = require('./tracker-uncut-pipes.cjs');
const { pipesToShell } = require('./tracker-cut-pipes.cjs');

const MAX_DEPTH = 6;
const PLACEHOLDER = '\uFFFC';
// A command substitution leaves PLACEHOLDER followed by SUBSTITUTION; a variable leaves PLACEHOLDER
// before its name. `displayText` turns both back into the shell text, for messages.
const SUBSTITUTION = '\uFFFD';

// `runBodies`: the text is the argument of a command that runs it (`eval "$(cat <<EOF ...)"`), so heredoc bodies in it
// are commands. `procDepth`: process substitutions open around the text. They have a nesting limit of their own instead
// of a level of `depth`; past MAX_DEPTH process substitutions a body is read in place, so the recursion stays bounded. In
// the `procsInPlace` reading every body is read in place. Lists of segments are appended one item at a time: a spread
// (`push(...list)`) throws past about 125 000 items, and nested reads can make a list that long.
function rawSegments(command, depth, runBodies = false, procDepth = 0) {
  const out = [];
  if (depth > MAX_DEPTH) return out;
  let tokens = [];
  let cur = '';
  let hasCur = false;
  let quote = null;
  let quoteAt = 0;
  let lineStart = 0;
  const pushToken = () => { if (hasCur) tokens.push(cur); cur = ''; hasCur = false; };
  // `bash <<< 'gh issue close 1'`: every here-string of a shell that reads commands from stdin is a script.
  // The operator may carry an fd number (`0<<<`); its text is glued to it or is the next word.
  const hereStringScripts = (words) => {
    if (!readsCommandsFromStdin(words)) return [];
    const scripts = [];
    words.forEach((word, at) => {
      const match = /^\d*<<<(.*)$/s.exec(word);
      if (match) scripts.push(match[1] || words[at + 1]);
    });
    return scripts.filter((script) => script !== undefined);
  };
  const pushSegment = () => {
    pushToken();
    if (tokens.length) {
      out.push(tokens);
      for (const script of hereStringScripts(tokens)) for (const seg of rawSegments(script, depth + 1, false, procDepth)) out.push(seg);
    }
    tokens = [];
  };
  // `start`, `open`, `end`: indexes of the substitution's first character, body and closing character. `pipes`, `heads`:
  // what the checks for a pipe and for the program of the segment read once per text.
  const pipes = {};
  const heads = {};
  const nested = (start, open, end, process = false) => {
    const inner = command.slice(open, end);
    // The output of `inner` is run when the text around it is run, when the program of the segment runs its arguments, or
    // when the rest of the line pipes it into a shell. That changes only how heredoc bodies in `inner` are read, so the
    // program and the pipe are checked only when `inner` holds `<<` (a heredoc, a here-string or a shift).
    const runs = runBodies || (inner.includes('<<') && (runsItsArguments(prefixHead(tokens, cur, hasCur, heads) ?? '') || (pipesUncut() ? pipesToShellUncut(command, start, end, quote === '"', pipes) : pipesToShell(command, end + 1, quote === '"', pipes))));
    for (const seg of rawSegments(inner, process ? depth : depth + 1, runs, process ? procDepth + 1 : procDepth)) out.push(seg);
    cur += PLACEHOLDER + SUBSTITUTION;
    hasCur = true;
  };
  const heredocs = [];
  let braces = 0;
  // Index of the `)` of the outermost process substitution read in place, past the nesting limit.
  let inPlaceEnd = -2;

  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote === "'") { if (c === "'") quote = null; else cur += c; continue; }
    if (c === '\\') {
      const next = command[i + 1];
      if (next !== undefined && next !== '\n') { cur += next; hasCur = true; }
      i++;
      continue;
    }
    if (c === '$' && command[i + 1] === '(') {
      const end = matchClose(command, i + 2);
      nested(i, i + 2, end);
      i = end;
      continue;
    }
    if (c === '`') {
      // An escaped backtick inside the span does not close it.
      let end = backtickEnd(command, i + 1);
      if (end < 0) end = command.length;
      nested(i, i + 1, end);
      i = end;
      continue;
    }
    if (c === '$' && command[i + 1] === "'" && quote === null && ansiQuoteEnd(command, i + 2) >= 0) {
      // `$'it\'s'`: the escapes of an ANSI-C string do not end it. An escaped `$` never gets here.
      const end = ansiQuoteEnd(command, i + 2);
      cur += command.slice(i + 2, end).replace(/\\(.)/gs, '$1');
      hasCur = true;
      i = end;
      continue;
    }
    // `$$`, `$?`, `$#`, `$1` and the like are two-character expansions: a `'` after `$$` opens a plain string.
    if (c === '$' && /[$?!#@*0-9-]/.test(command[i + 1] || '')) { cur += PLACEHOLDER; hasCur = true; i++; continue; }
    if (c === '$' && /[A-Za-z_{]/.test(command[i + 1] || '')) { if (command[i + 1] === '{' && quote === null) braces++; cur += PLACEHOLDER; hasCur = true; continue; }
    if (c === '}' && braces > 0 && quote === null) braces--;
    if (quote === '"') { if (c === '"') quote = null; else cur += c; continue; }
    // `<(…)` and `>(…)` are process substitutions, alone or inside a word: `<(true)#x` is one word, so its `#` is no comment.
    if ((c === '<' || c === '>') && command[i + 1] === '(') {
      if (procDepth < MAX_DEPTH && !procsInPlace()) {
        const end = matchClose(command, i + 2);
        nested(i, i + 2, end, true);
        i = end;
        continue;
      }
      // Past the limit the body is read in place, but the `)` of the outermost such span is still found, so a `#` right
      // after it continues the word. Inner spans lie inside it and are not scanned again, so the text is read once.
      if (i > inPlaceEnd) inPlaceEnd = matchClose(command, i + 2);
    }
    if (c === "'" || c === '"') { quote = c; quoteAt = i; hasCur = true; continue; }
    if (c === ' ' || c === '\t') { pushToken(); continue; }
    if (c === '#' && !hasCur && braces === 0 && i !== inPlaceEnd + 1) { pushToken(); i = commentEnd(command, i); continue; }
    if (startsHeredoc(command, i)) {
      const doc = heredocDelimiter(command, i + 2);
      heredocs.push(doc);
      pushToken();
      i = doc.end - 1;
      continue;
    }
    if (c === '&' && command[i + 1] === '>') { pushToken(); cur = '&'; hasCur = true; continue; }
    if ((c === '&' || c === '|') && (command[i - 1] === '>' || (c === '&' && command[i - 1] === '<'))) { cur += c; hasCur = true; continue; }
    if (c === '<' || c === '>') {
      if (!/^(?:\d+|&)?[<>]*$/.test(cur)) pushToken();
      cur += c;
      hasCur = true;
      continue;
    }
    if (c === '\n') {
      pushSegment();
      const feedsShell = out.slice(lineStart).some(readsCommandsFromStdin);
      lineStart = out.length;
      for (const doc of heredocs.splice(0)) {
        const read = readHeredocBody(command, i + 1, doc);
        if (!read.closed) break;
        if (runBodies || feedsShell) for (const seg of rawSegments(read.body, depth + 1, runBodies)) out.push(seg);
        else if (!doc.quoted) for (const inner of expansionsIn(read.body)) for (const seg of rawSegments(inner, depth + 1)) out.push(seg);
        i = read.next - 1;
      }
      continue;
    }
    if (c === ';' || c === '|' || c === '&' || c === '(' || c === ')') { pushSegment(); continue; }
    cur += c;
    hasCur = true;
  }
  pushSegment();
  if (quote) for (const seg of rawSegments(command.slice(quoteAt + 1), depth + 1)) out.push(seg);
  return out;
}

/**
 * Every command segment in a shell command line, including nested ones, with leading env assignments, keywords and
 * wrappers removed. The first token is the program. `segment.assigns` lists the assignments in force: its own prefix and
 * earlier `NAME=value` or `export NAME=value` segments of the same command line. `inForce` only grows, so a segment keeps
 * how many were in force before it and builds the list when it is read, instead of holding a copy.
 * @param {string} command
 * @returns {string[][]}
 */
function commandSegments(command, depth = 0) {
  const result = [];
  if (typeof command !== 'string' || depth > MAX_DEPTH) return result;
  const inForce = [];
  for (const raw of rawSegments(command, 0)) {
    const { tokens: seg, assigns } = stripPrefixes(raw);
    if (!seg.length) { inForce.push(...assigns); continue; }
    const program = programName(seg[0]);
    if (program === 'export') inForce.push(...seg.slice(1).filter((t) => ASSIGNMENT.test(t)));
    if (SHELLS.has(program)) {
      const flagAt = seg.findIndex((t, i) => i > 0 && isOptionCluster(t, 'c'));
      if (flagAt > 0 && seg[flagAt + 1] !== undefined) for (const inner of commandSegments(seg[flagAt + 1], depth + 1)) result.push(inner);
    } else if (program === 'eval') {
      for (const inner of commandSegments(seg.slice(1).join(' '), depth + 1)) result.push(inner);
    }
    const count = inForce.length;
    result.push(Object.defineProperty(seg, 'assigns', { enumerable: true, get: () => inForce.slice(0, count).concat(assigns) }));
  }
  return result;
}

/** Shell text of a token that holds expansion markers: `$NAME` and `$(…)` instead of the markers. */
function displayText(text) {
  return text.split(PLACEHOLDER + SUBSTITUTION).join('$(…)').split(PLACEHOLDER).join('$');
}

module.exports = { commandSegments, programName, displayText, PLACEHOLDER };
