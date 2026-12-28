import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// /tdk-test-evidence is prompt-only: these checks hold the rules that keep its report honest (what may be claimed,
// where files go, what is asked first) and its place in the workflow. They read tokens, not whole sentences.

const PLUGINS = resolve(import.meta.dir, '../../../plugins');
const DOCS = resolve(import.meta.dir, '../../../docs');
const SKILL_DIR = join(PLUGINS, 'tdk-core/skills/tdk-test-evidence');
const IMPLEMENT_DIR = join(PLUGINS, 'tdk-core/skills/tdk-implement');

/** Prose with every whitespace run folded to one space, so rewrapping a paragraph does not break an assertion. */
const flat = (text: string): string => text.replace(/\s+/g, ' ');
const read = (...parts: string[]): string => readFileSync(join(...parts), 'utf-8');

/** Text between two markers; fails loudly when a marker is missing so a renamed heading cannot hide a regression. */
function between(text: string, start: string, end: string): string {
  const from = text.indexOf(start);
  expect({ marker: start, found: from >= 0 }).toEqual({ marker: start, found: true });
  const to = text.indexOf(end, from + start.length);
  expect({ marker: end, found: to >= 0 }).toEqual({ marker: end, found: true });
  return text.slice(from, to);
}

const missing = (text: string, tokens: string[]): string[] => tokens.filter((token) => !text.includes(token));

const skill = read(SKILL_DIR, 'SKILL.md');
const versions = read(SKILL_DIR, 'references/running-versions.md');
const template = read(SKILL_DIR, 'references/report-template.md');

describe('tdk-test-evidence skill', () => {
  it('is prompt-only and every reference it names exists', () => {
    expect(readdirSync(SKILL_DIR).sort()).toEqual(['SKILL.md', 'references']);
    const linked = [...skill.matchAll(/\]\((references\/[^)]+)\)/g)].map((match) => match[1]!);
    expect([...new Set(linked)].sort()).toEqual(['references/report-template.md', 'references/running-versions.md']);
    expect(linked.filter((path) => !existsSync(join(SKILL_DIR, path)))).toEqual([]);
  });

  it('does not depend on files of the opt-in E2E plugin', () => {
    for (const text of [skill, versions, template]) expect(text).not.toMatch(/tdk-test-e2e[\w-]*\//);
  });

  it('needs spec.md but no plan, finished phase or test case', () => {
    const step = flat(between(skill, '## Step 1', '## Step 2'));
    expect(step).toContain('STOP when `FEATURE_DIR/spec.md` is missing');
    expect(step).toContain('`plan.md`, a finished phase, viewpoints and test cases are not required');
  });

  it('defines before and after for each task type and never asks a feature for before', () => {
    const table = between(skill, '## Step 2', '## Step 3');
    expect(missing(table, ['`bug-fix`', '`change`', '`feature`', '`not run: no fix yet`', "user's consent"])).toEqual([]);
    const feature = table.split('\n').find((line) => line.startsWith('| `feature`'));
    expect(feature).toContain('No column. Never ask for it, never invent it');
    const skipped = table.split('\n').find((line) => line.includes('before skipped with'));
    expect(skipped).toContain('Never that the bug was reproduced or fixed');
    const change = table.split('\n').find((line) => line.startsWith('| `change`'));
    expect(change).toContain("Required, skipped only with the user's consent");
  });

  it('writes scenarios first and asks once before anything runs', () => {
    const order = ['## Step 3: Write the scenarios', '## Step 4: Agree on the run, once', '## Step 5: Run'].map((heading) => skill.indexOf(heading));
    expect(order.every((index) => index > 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(flat(between(skill, '## Step 4', '## Step 5'))).toContain('start nothing, send no request and create no worktree or file');
  });

  it('stops instead of claiming a bug that did not appear', () => {
    const run = flat(between(skill, '## Step 5', '## Step 6'));
    expect(run).toContain('Do not run `after`, write the report with the conclusion `not reproduced`');
    expect(run).toContain('Never skip on your own');
    expect(run).toContain('never conclude `fixed`: passes cannot show that such a bug is gone');
    expect(run).toContain('Every attempt starts from the same state, on both versions');
    expect(run).toContain('| The new version cannot be built or started | That is a setup problem, not a `fail`');
  });

  it('keeps evidence honest and the workspace untouched', () => {
    const rules = flat(between(skill, '## Boundaries', '## Step 1'));
    expect(missing(rules, ['A result inferred from code, logs of an earlier run, or the spec is never evidence', 'get a yes that names that step', 'remove only worktrees this run created', 'never commit', 'Never edit application code', 'never open a pull request', 'other people use', 'No password'])).toEqual([]);
    expect(rules).toContain('Never change one to match what the app does');
  });

  it('puts the report in the ticket folder and ignores images and videos', () => {
    const step = flat(between(skill, '## Step 6', '## Step 7'));
    expect(missing(step, ['<FEATURE_DIR>/test-evidence/<yyyyMMdd-HHmmss>/', '`report.md`', '`evidence/`', '`.gitignore` has the single line `*`'])).toEqual([]);
    expect(missing(skill, ['screenshot: n/a (driver)', 'video: n/a (driver)'])).toEqual([]);
  });

  it('cleans up only with consent and leaves the commit to the user', () => {
    const step = flat(skill.slice(skill.indexOf('## Step 7')));
    expect(missing(step, ['Ask before removing the worktrees this run created', 'Do not commit it'])).toEqual([]);
  });
});

describe('tdk-test-evidence references', () => {
  it('runs the old version from a detached worktree and leaves the user checkout alone', () => {
    expect(missing(flat(versions), ['worktree add --detach', 'merge-base HEAD', 'base_commit_by_repo', "Never check out the old commit in the user's own checkout", 'never stop that process', 'migration', 'ls-files --others --exclude-standard', 'rev-parse --abbrev-ref HEAD', 'is an error: STOP and ask', 'the branch is already merged, so propose the recorded one', 'leaving out those under `FEATURE_DIR`', 'Never reuse or remove a worktree another run left behind', 'never drop, truncate or reseed a whole database', 'never copy or open a secret yourself'])).toEqual([]);
  });

  it('keeps every report section, in order', () => {
    const sections = ['## Conclusion', '## PR summary', '## Comparison', '## Environment and data', '## Steps to repeat', '## Results', '## Not tested', '## Next steps'];
    const positions = sections.map((section) => template.indexOf(`\n${section}\n`));
    expect(sections.filter((_, index) => positions[index]! < 0)).toEqual([]);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('lets the conclusion claim only what both runs showed', () => {
    const row = (word: string): string => template.split('\n').find((line) => line.startsWith(`| \`${word}\` |`)) ?? '';
    expect(missing(row('fixed'), ['`reproduced` before in every attempt and `pass` after', 'no scenario failed after', 'Never for a bug that appeared only in some attempts'])).toEqual([]);
    expect(row('works')).toContain('every main scenario passed and none failed');
    expect(row('not reproduced')).toContain('After is `not run`');
    expect(row('incomplete')).toContain('None of the above holds');
    expect(row('failed')).toContain('or on the deployed environment');
    expect(missing(flat(template), ['When several rows fit, `failed` wins', 'without a before run, it never says'])).toEqual([]);
  });

  it('makes "Not tested" mandatory and masks what it cannot show', () => {
    const rules = flat(template);
    expect(missing(rules, ['is never left out and never empty', 'screenshot: n/a (sensitive data on page)', 'has no Before column or row anywhere'])).toEqual([]);
  });
});

describe('tdk-test-evidence in the workflow', () => {
  const implement = read(IMPLEMENT_DIR, 'SKILL.md');
  const step8 = between(implement, '### Step 8', '## Required Reference Load Contract');

  it('is offered by implement when every phase is done, before the tracker line, and never run', () => {
    const line = step8.split('\n').find((text) => text.startsWith('Evidence line (after the next step')) ?? '';
    expect(missing(line, ['`feature_status` is `done`', 'Evidence: /tdk-test-evidence {TASK_ID}', 'never run it from here'])).toEqual([]);
    expect(step8.indexOf('Evidence line (after the next step')).toBeLessThan(step8.indexOf('Tracker handoff (after the report above):'));
  });

  it('reaches parallel and loop runs too', () => {
    expect(between(implement, '### Step 6.1', '### Step 7')).toContain('evidence line');
    expect(read(IMPLEMENT_DIR, 'references/phase-execution.md')).toContain('evidence line of SKILL.md Step 8');
    expect(read(IMPLEMENT_DIR, 'references/review-fix-loop.md').match(/evidence line/g)?.length).toBe(3);
  });

  it('is documented in both guides', () => {
    for (const language of ['en', 'vi']) {
      const guide = read(DOCS, language, 'guides/skills-guide.md');
      expect({ language, heading: guide.includes('#### `/tdk-test-evidence`') }).toEqual({ language, heading: true });
      expect(read(DOCS, language, 'guides/workflow-map.md')).toContain('test-evidence/<yyyyMMdd-HHmmss>/report.md');
    }
  });
});
