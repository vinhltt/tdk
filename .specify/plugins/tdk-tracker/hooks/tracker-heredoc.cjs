'use strict';
// Helpers of the shell splitter: comments and matching parentheses. Heredoc words and bodies are read in
// tracker-heredoc-words.cjs, and exported here too.

const { heuristicsOn, casesAnywhere, atCommand } = require('./tracker-shell-readings.cjs');
const { ansiQuoteEnd, heredocDelimiter, readHeredocBody } = require('./tracker-heredoc-words.cjs');

/**
 * Index of the last character of the comment that `#` at `at` opens: the rest of the line, not its newline.
 * Only a `#` that opens a word is a comment; the callers know where words start (`a#b`, `$#`, `a\ #b` and the
 * inside of `${x// #/_}` are data).
 */
function commentEnd(text, at) {
  const eol = text.indexOf('\n', at);
  return (eol < 0 ? text.length : eol) - 1;
}

/** True when `<<` at `at` opens a heredoc: not `<<<` (here-string), not `<<=` (shift assignment). */
function startsHeredoc(text, at) {
  return text[at] === '<' && text[at + 1] === '<' && text[at - 1] !== '<' && text[at + 2] !== '<' && text[at + 2] !== '=';
}

/** Index of the backtick that closes a span whose body starts at `start`, or -1; an escaped backtick does not close it. */
function backtickEnd(text, start) {
  for (let i = start; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === '`') return i;
  }
  return -1;
}

// `cases`: the parenthesis depths at which a `case … in` is open, so the `)` that ends one of its patterns closes nothing.
const frame = (kind) => ({ kind, depth: 1, wordStart: true, cases: [] });
// `${` followed by a blank or `|` is a command list in bash 5.3 (`${ cmd; }`, `${| cmd; }`). The heuristic pairs every
// `{` and `}` inside it, which an argument or a comment such as `echo {` fools.
const braceFrame = (text, body) => ({ ...frame('brace'), list: heuristicsOn() && /[ \t\n|]/.test(text[body] || '') });

/**
 * Index of the character that closes the span whose body starts at `start`, or the text length when it never closes.
 * `kind`: 'command' for the body of `$(`, `<(` or `>(`, 'brace' for the body of `${`. Every span opened inside is kept on
 * a stack, so deep nesting costs no recursion. As bash does:
 * - in a command, quotes, escapes, comments, the bodies of terminated heredocs and the patterns of a `case` that the
 *   heuristic recognizes are skipped. The heuristic needs a subject without `;`, `&`, `|` or newline, ` in ` within 200
 *   characters, and a command position (see `atCommand`), except in the `casesAnywhere` reading;
 * - in a `${…}`, '…', $'…' and "…" are skipped, in or out of an outer "…";
 * - a `$(…)`, `${…}` or backtick span opens in a command, in a `${…}` and in "…", and a process substitution opens in a
 *   command and, in the heuristic reading only, in a `${…}`, so a `)` or `}` inside it closes nothing.
 */
function spanClose(text, start, kind) {
  const heuristics = heuristicsOn();
  const anywhere = casesAnywhere();
  const stack = [kind === 'brace' ? braceFrame(text, start) : frame(kind)];
  const pending = [];
  const pop = () => { stack.pop(); return stack.length === 0; };
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    const top = stack[stack.length - 1];
    const opensWord = top.wordStart;
    top.wordStart = false;
    if (top.kind === 'backtick') {
      if (c === '\\') i++;
      else if (c === '`' && pop()) return i;
      continue;
    }
    if (c === '\\') { if (top.kind === 'command' && text[i + 1] === '\n') top.wordStart = opensWord; i++; continue; }
    if (c === '$' && text[i + 1] === '(') { stack.push(frame('command')); i++; continue; }
    if (c === '$' && text[i + 1] === '{') { stack.push(braceFrame(text, i + 2)); i++; continue; }
    if (c === '`') { stack.push(frame('backtick')); continue; }
    if (top.kind === 'double') {
      if (c === '"' && pop()) return i;
      continue;
    }
    if (c === "'") { const close = text.indexOf("'", i + 1); i = close < 0 ? text.length : close; continue; }
    if (c === '$' && text[i + 1] === "'" && (top.kind === 'brace' || ansiQuoteEnd(text, i + 2) >= 0)) {
      const close = ansiQuoteEnd(text, i + 2);
      i = close < 0 ? text.length : close;
      continue;
    }
    if (c === '"') { stack.push(frame('double')); continue; }
    // A parameter expansion ends at its first `}` outside a nested span, as in bash: `${x:-{}` ends at its `}`. bash pairs
    // a process substitution in the word, in or out of "…", so `${x:-<(echo })}` ends at the last `}`; only the heuristic
    // reading pairs it. In a command list the heuristic of `braceFrame` pairs the braces.
    if (top.kind === 'brace') {
      if (heuristics && (c === '<' || c === '>') && text[i + 1] === '(') { stack.push(frame('command')); i++; continue; }
      if (c === '{' && top.list) top.depth++;
      else if (c === '}' && --top.depth === 0 && pop()) return i;
      continue;
    }
    // A process substitution is a span as well, so a `#` right after its `)` continues the word (`<(true)#x`).
    if ((c === '<' || c === '>') && text[i + 1] === '(') { stack.push(frame('command')); i++; continue; }
    if (c === '$' && /[$?!#@*0-9-]/.test(text[i + 1] || '')) { i++; continue; }
    if (c === '#' && opensWord) { i = commentEnd(text, i); continue; }
    if (startsHeredoc(text, i)) {
      const doc = heredocDelimiter(text, i + 2);
      pending.push(doc);
      i = doc.end - 1;
      continue;
    }
    if (c === '\n' && pending.length) {
      for (const doc of pending.splice(0)) {
        const read = readHeredocBody(text, i + 1, doc);
        if (!read.closed) break;
        i = read.next - 1;
      }
    } else if ((heuristics || anywhere) && c === 'c' && opensWord && /^case\s[^;&|\n]*?\sin\s/.test(text.slice(i, i + 200)) && (anywhere || atCommand(text, i))) top.cases.push(top.depth);
    else if (c === 'e' && opensWord && top.cases.at(-1) === top.depth && /^esac(?![^\s;&|)])/.test(text.slice(i, i + 5))) top.cases.pop();
    else if (c === '(') top.depth++;
    // In `case … in`, the `)` that ends a pattern closes nothing.
    else if (c === ')' && top.cases.at(-1) === top.depth) top.wordStart = true;
    else if (c === ')' && --top.depth === 0) {
      if (pop()) return i;
      continue;
    }
    if (/[\s;|&()]/.test(c)) top.wordStart = true;
  }
  return text.length;
}

/** Index of the `)` that closes a `$(` (or `<(`, `>(`) whose body starts at `start`, or the text length when it never closes. */
function matchClose(text, start) {
  return spanClose(text, start, 'command');
}

/** Index of the `}` that closes a `${` whose body starts at `start`, or the text length when it never closes. */
function braceEnd(text, start) {
  return spanClose(text, start, 'brace');
}

/** `$(...)` and backtick bodies of an unquoted heredoc, which the shell runs. */
function expansionsIn(body) {
  const found = [];
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '\\') { i++; continue; }
    if (body[i] === '$' && body[i + 1] === '(') {
      const end = matchClose(body, i + 2);
      found.push(body.slice(i + 2, end));
      i = end;
    } else if (body[i] === '`') {
      const end = backtickEnd(body, i + 1);
      found.push(body.slice(i + 1, end < 0 ? body.length : end));
      if (end < 0) break;
      i = end;
    }
  }
  return found;
}

module.exports = { commentEnd, ansiQuoteEnd, startsHeredoc, matchClose, braceEnd, backtickEnd, expansionsIn, heredocDelimiter, readHeredocBody };
