'use strict';
// matchClose finds the `)` that closes a `$(`, with the body starting at index 0 of each text; bashHeredocWord and
// heredocDelimiter read the word after `<<`.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { matchClose, heredocDelimiter } = require('../hooks/tracker-heredoc.cjs');
const { bashHeredocWord } = require('../hooks/tracker-heredoc-words.cjs');
const { withReading } = require('../hooks/tracker-shell-readings.cjs');

const closeOf = (text) => text.indexOf('<END>') - 2;

describe('matchClose', () => {
  const cases = [
    ['an escaped space does not end the word, so # is data', 'echo a\\ #b) tail'],
    ['a line continuation keeps the word going, so # is data', 'echo a\\\n#b) tail'],
    ['a # inside ${...} is data', 'v=${line%% #*}) tail'],
    ['# in the middle of a word is data', 'echo a#b) tail'],
    ['a ) inside a real comment does not close', 'echo hi # note ) more\n) tail'],
    ['a ) after a comment line is the close', '# note\n) tail'],
    ['an escaped quote inside an ANSI-C string does not open a quote', "echo $'it\\'s') tail"],
    ['a quote in a comment does not swallow the close', "echo hi # it's\n) tail"],
    ['a quote-like # inside quotes is data', 'echo "a #b" ) tail'],
    ['a } inside quotes within ${...} does not end it, so the # after it is data', 'echo ${x/"}"/ #y}) tail'],
    ['a \\$ before a quote is a literal, so the quote is a plain string', "echo \\$'a\\') tail"],
    ['$$ before a quote is the PID, so the quote is a plain string', "echo $$'a\\') tail"],
  ];
  for (const [name, text] of cases) {
    it(name, () => {
      const body = text.replace(') tail', ') <END>').replace('\n) tail', '\n) <END>');
      assert.equal(matchClose(body, 0), closeOf(body));
    });
  }

  it('returns the text length when the construct never closes', () => {
    assert.equal(matchClose('echo a # no close', 0), 'echo a # no close'.length);
  });
});

// The word after `<<` as bash reads it, which decides the line that ends the heredoc, and the text after the word. A word
// that ends in a newline matches no line.
describe('bashHeredocWord', () => {
  const cases = [
    ["<<'END NOTE'\n", 'END NOTE', true, '\n'],
    ['<<"a b"\n', 'a b', true, '\n'],
    ['<<a\\ b\n', 'a b', true, '\n'],
    ["<<a'b'c\n", 'abc', true, '\n'],
    ['<<"a\\"b\\\\c\\$d\\xe"\n', 'a"b\\c$d\\xe', true, '\n'],
    ["<<$'a b'\n", 'a b', true, '\n'],
    ['<<$"a b"\n', 'a b', true, '\n'],
    ['<<a$x\n', 'a$x', false, '\n'],
    ['<<a\\\nb\n', 'ab', false, '\n'],
    ['<<-  EOF;x\n', 'EOF', false, ';x\n'],
    ['<<EOF)\n', 'EOF', false, ')\n'],
    ['<<a\rb c\n', 'a\rb', false, ' c\n'],
    ["<<$'a\\tb\\x41\\101\\u00e9'\n", 'a\tbAAé', true, '\n'],
    ["<<$'\\303\\251'\n", 'é', true, '\n'],
    ["<<$'a\\zb\\x'\n", 'a\\zb\\x', true, '\n'],
    ["<<$'a\\0b'c\n", 'ac', true, '\n'],
    ["<<$'a\\c\\\\b'\n", 'a\x1cb', true, '\n'],
    ["<<$'a\\xffb'\n", '\n', true, '\n'],
    ["<<'a\x01b'\n", 'a\x01b\n', true, '\n'],
    ['<<a\x7fb\n', 'a\x7fb', false, '\n'],
    ['<<"a"\\\x01b\n', 'a\x01b', true, '\n'],
  ];
  for (const [text, word, quoted, rest] of cases) {
    it(`reads ${JSON.stringify(text)}`, () => {
      const doc = bashHeredocWord(text, 2);
      assert.deepEqual([doc.word, doc.quoted, text.slice(doc.end)], [word, quoted, rest]);
    });
  }
});

describe('heredocDelimiter', () => {
  it('reads the word as bash does in the bash-word reading only', () => {
    const text = "<<'END NOTE'\n";
    assert.equal(heredocDelimiter(text, 2).word, 'END');
    assert.equal(withReading({ bashWords: true }, () => heredocDelimiter(text, 2)).word, 'END NOTE');
  });
});
