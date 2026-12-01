'use strict';
// Every gh, glab and jira command a provider recipe shows must be in the guard corpus, so the corpus cannot drift
// from the recipes.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { CORPUS } = require('./tracker-guard-corpus.cjs');

const PROVIDERS = path.resolve(__dirname, '../skills/tdk-tracker-sync/references/providers');
const normalize = (text) => text.replace(/\s+/g, ' ').trim();
// A provider CLI at the start of a word anywhere in a code line: `ITEM=$(gh ...)`, `GH_REPO=x/y gh ...`, `$ gh ...`, `a && gh ...`.
const COMMAND = /(?:^|[\s;|&(]|\$\()(?:gh|glab|jira)\s/;

/**
 * The provider CLI commands of a recipe: lines of fenced blocks (``` or ~~~), of 4-space-indented code, and code spans.
 * A span may run over lines. A line that holds a command anywhere is returned whole.
 */
function commandsIn(markdown) {
  const found = [];
  const prose = [];
  let fence = null;
  for (const line of markdown.split('\n')) {
    const marker = /^\s*(```|~~~)/.exec(line);
    if (marker && (fence === null || fence === marker[1])) { fence = fence === null ? marker[1] : null; continue; }
    if (fence !== null || /^(?: {4}|\t)/.test(line)) { if (COMMAND.test(line.trim())) found.push(line); } else prose.push(line);
  }
  for (const [, code] of prose.join('\n').matchAll(/`([^`]+)`/g)) if (COMMAND.test(code)) found.push(code);
  return found.map(normalize);
}

describe('recipe commands in the guard corpus', () => {
  const known = new Set(CORPUS.recipe.map(([command]) => normalize(command)));
  for (const file of fs.readdirSync(PROVIDERS).filter((name) => name.endsWith('.md'))) {
    it(`${file}: every command is in the corpus`, () => {
      const commands = commandsIn(fs.readFileSync(path.join(PROVIDERS, file), 'utf8'));
      assert.deepEqual(commands.filter((command) => !known.has(command)), []);
    });
  }
});
