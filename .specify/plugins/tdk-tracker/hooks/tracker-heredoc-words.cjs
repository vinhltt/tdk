'use strict';
// Heredocs: the word after `<<`, and the lines of the body up to the line that ends it.

const { bashWords } = require('./tracker-shell-readings.cjs');

/** Index of the closing `'` of an ANSI-C string (`$'it\'s'`) whose body starts at `start`, or -1 when it never closes. */
function ansiQuoteEnd(text, start) {
  for (let i = start; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === "'") return i;
  }
  return -1;
}

// The escapes of an ANSI-C string that stand for one byte, and the digits of its numeric escapes.
const ANSI_BYTES = { a: 7, b: 8, e: 27, E: 27, f: 12, n: 10, r: 13, t: 9, v: 11, '\\': 92, "'": 39, '"': 34, '?': 63 };
const OCTAL = /[0-7]{1,3}/y;
const HEX = { x: /[0-9a-fA-F]{1,2}/y, u: /[0-9a-fA-F]{1,4}/y, U: /[0-9a-fA-F]{1,8}/y };
const charBytes = (text, at) => [...Buffer.from(String.fromCodePoint(text.codePointAt(at)))];

/** The bytes bash writes for code point `v` of a `\u` or `\U` escape: UTF-8 up to six bytes, none from 0x80000000. */
function codePointBytes(v) {
  if (v >= 0x80000000) return [];
  if (v < 0x80) return [v];
  const n = v < 0x800 ? 2 : v < 0x10000 ? 3 : v < 0x200000 ? 4 : v < 0x4000000 ? 5 : 6;
  const out = [];
  for (let k = 1; k < n; k++) { out.unshift(0x80 | (v % 64)); v = Math.floor(v / 64); }
  return [((0xff00 >> n) & 0xff) | v, ...out];
}

/**
 * The text of the body of an ANSI-C string as bash reads it (`$'a\tb'` is a, tab, b), cut at its first NUL byte as bash
 * cuts it, or null when its bytes are no UTF-8 text: no line of a command holds them. An escape bash does not know keeps
 * its `\`, and `\c` takes the first byte of the next character to a control byte (`\c\\` reads both `\`).
 */
function ansiText(body) {
  const bytes = [];
  const match = (digits, at) => { digits.lastIndex = at; return digits.exec(body); };
  for (let i = 0; i < body.length; i++) {
    const c = body.charCodeAt(i);
    if (c !== 92 || i + 1 >= body.length) {
      if (c < 0x80) bytes.push(c);
      else { bytes.push(...charBytes(body, i)); if (c >= 0xd800 && c < 0xdc00) i++; }
      continue;
    }
    const e = body[++i];
    let m;
    if (e in ANSI_BYTES) bytes.push(ANSI_BYTES[e]);
    else if ((m = match(OCTAL, i))) { bytes.push(parseInt(m[0], 8) & 0xff); i += m[0].length - 1; }
    else if (HEX[e] && (m = match(HEX[e], i + 1))) {
      const v = parseInt(m[0], 16);
      bytes.push(...(e === 'x' ? [v] : codePointBytes(v)));
      i += m[0].length;
    } else if (e === 'c' && i + 1 < body.length) {
      const next = charBytes(body, ++i);
      if (next.length > 3) i++;
      if (next[0] === 92 && body[i + 1] === '\\') i++;
      const b = next[0] >= 97 && next[0] <= 122 ? next[0] - 32 : next[0];
      bytes.push(b === 63 ? 127 : b & 31, ...next.slice(1));
    } else { bytes.push(92); i--; }
  }
  const nul = bytes.indexOf(0);
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(nul < 0 ? bytes : bytes.slice(0, nul))); } catch (_e) { return null; }
}

// Bash keeps an inner escape before a byte 0x01 or 0x7f of a word that has a quoted part, unless a `\` stands right
// before the byte, so no line then equals the word. Such a word gets a newline, which no line holds either.
const CONTROL = /[\x01\x7f]/;
const NO_LINE = '\n';

/**
 * The word after `<<` as bash reads it: its text after quote removal, whether any part of it was quoted, and the index
 * where it ends. As in bash, an unquoted blank (space, tab, newline) or metacharacter ends the word, and nothing in it is expanded
 * (`<<$x` ends at a line `$x`). `\` takes the next character into the word, '…' its text, $'…' its text with the
 * escapes read (ansiText), and "…" or $"…" its text, where `\` before `"`, `\`, `$` or a backtick is dropped and kept
 * before any other character. `\` before a newline joins the lines and quotes nothing.
 * Not as bash, and kept: read as bash reads them, some heredocs close at another line than here, and lines this reading
 * takes for commands then become body, which can lose a write it finds now. Known cases:
 * - a `$(…)`, `${…}`, backtick or process substitution span in the word is not paired: a blank or metacharacter in it,
 *   its own `(`, `<` or `>` included, ends the word, and a `"` in it ends a quoted part;
 * - a blank after a `\` and newline that come before the word ends it, so the word is empty, where bash skips the blank;
 * - a `\` and newline between `<<` and `-` hide the `-`, so the word keeps it and leading tabs are not stripped, where
 *   bash drops the `\` and newline first;
 * - with `<<-`, only the line without its leading tabs is compared (readHeredocBody), so a word that starts with a tab
 *   matches no line, where bash compares the line as is first.
 */
function bashHeredocWord(command, from) {
  let i = from;
  const strip = command[i] === '-';
  if (strip) i++;
  while (command[i] === ' ' || command[i] === '\t') i++;
  let word = '';
  let quoted = false;
  let noLine = false;
  let control = false;
  for (; i < command.length && !/[ \t\n;|&<>()]/.test(command[i]); i++) {
    const c = command[i];
    if (c === '\\') {
      if (command[i + 1] !== '\n') { quoted = true; word += command[i + 1] ?? ''; }
      i++;
    } else if (c === "'" || (c === '$' && command[i + 1] === "'")) {
      const ansi = c === '$';
      const close = ansi ? ansiQuoteEnd(command, i + 2) : command.indexOf("'", i + 1);
      const end = close < 0 ? command.length : close;
      const text = ansi ? ansiText(command.slice(i + 2, end)) : command.slice(i + 1, end);
      if (text === null) noLine = true;
      else { word += text; control ||= CONTROL.test(text); }
      quoted = true;
      i = end;
    } else if (c === '"' || (c === '$' && command[i + 1] === '"')) {
      if (c === '$') i++;
      for (i++; i < command.length && command[i] !== '"'; i++) {
        let ch = command[i];
        if (ch === '\\' && i + 1 < command.length) {
          const next = command[++i];
          ch = '"\\$`'.includes(next) ? next : next === '\n' ? '' : ch + next;
        } else control ||= CONTROL.test(ch);
        word += ch;
      }
      quoted = true;
    } else { word += c; control ||= CONTROL.test(c); }
  }
  return { word: noLine || (quoted && control) ? word + NO_LINE : word, quoted, strip, end: Math.min(i, command.length) };
}

/**
 * The word after `<<` as the readings other than `bashWords` read it: the quote characters and `\` are dropped, and the
 * first whitespace character (any that `\s` matches, so `\r` or a no-break space too) or metacharacter ends the word,
 * even when it is quoted or escaped.
 */
function heredocWordQuotesDropped(command, from) {
  let i = from;
  const strip = command[i] === '-';
  if (strip) i++;
  while (command[i] === ' ' || command[i] === '\t') i++;
  let word = '';
  let quoted = false;
  for (; i < command.length && !/[\s;|&<>()]/.test(command[i]); i++) {
    if (command[i] === "'" || command[i] === '"' || command[i] === '\\') { quoted = true; continue; }
    word += command[i];
  }
  return { word, quoted, strip, end: i };
}

/** The word after `<<` that starts at `from` (after the `<<`), in the current reading. */
const heredocDelimiter = (command, from) => (bashWords() ? bashHeredocWord : heredocWordQuotesDropped)(command, from);

// For the texts read last, the start of the last line with each content: as is, and without its leading tabs (`<<-`).
// Lines are split as `readHeredocBody` splits them. A heredoc whose word has no such line at or after its body never
// closes, and that is known without reading the rest of the text. Each level of substitution and each reading reads the
// same texts again, which would read the rest once per heredoc and per level; a few dozen texts cover every level.
const KEPT_TEXTS = 32;
const lastLines = new Map();
function lastLineStart(text, word, strip) {
  let index = lastLines.get(text);
  if (index) lastLines.delete(text);
  else {
    index = [new Map(), new Map()];
    for (let pos = 0, eol; pos < text.length; pos = eol + 1) {
      eol = text.indexOf('\n', pos);
      if (eol < 0) eol = text.length;
      const line = text.slice(pos, eol);
      index[0].set(line, pos);
      index[1].set(line.replace(/^\t+/, ''), pos);
    }
    if (lastLines.size >= KEPT_TEXTS) lastLines.delete(lastLines.keys().next().value);
  }
  lastLines.set(text, index);
  return index[strip ? 1 : 0].get(word) ?? -1;
}

/**
 * Index after the line that closes the heredoc, the body text before it, and whether a closing line was found.
 * `start` is the start of a line: the callers pass the index after a newline.
 */
function readHeredocBody(command, start, doc) {
  if (lastLineStart(command, doc.word, doc.strip) < start) return { body: command.slice(start), next: command.length, closed: false };
  let pos = start;
  while (pos < command.length) {
    let eol = command.indexOf('\n', pos);
    if (eol < 0) eol = command.length;
    const line = command.slice(pos, eol);
    if ((doc.strip ? line.replace(/^\t+/, '') : line) === doc.word) return { body: command.slice(start, pos), next: Math.min(eol + 1, command.length), closed: true };
    pos = eol + 1;
  }
  return { body: command.slice(start), next: command.length, closed: false };
}

module.exports = { ansiQuoteEnd, bashHeredocWord, heredocDelimiter, readHeredocBody };
