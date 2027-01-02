import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validatePlanProse } from '../src/commands/util/plan-prose-validator';

const PLAN_DIR = resolve(import.meta.dir, '../../../plugins/tdk-core/skills/tdk-plan');
const read = (path: string): string => readFileSync(resolve(PLAN_DIR, path), 'utf-8');
const between = (text: string, start: string, end: string): string => text.slice(text.indexOf(start), text.indexOf(end, text.indexOf(start) + start.length));

describe('tdk-plan goal line contract', () => {
  it('runs Step 4.8 between Steps 4.7 and 4.9 and never starts the goal', () => {
    const skill = read('SKILL.md');
    expect(skill.indexOf('### Step 4.7 — Validation Interview')).toBeLessThan(skill.indexOf('### Step 4.8 — Goal Line'));
    expect(skill.indexOf('### Step 4.8 — Goal Line')).toBeLessThan(skill.indexOf('### Step 4.9 — Tracker Handoff'));
    expect(skill).toContain('V --> GL[Step 4.8 Goal Line]\n    RT --> GL');
    const step = between(skill, '### Step 4.8 — Goal Line', '### Step 4.9 — Tracker Handoff');
    expect(step).toContain('Load: `references/goal-line.md`');
    expect(step).toContain('Never start the goal.');
  });

  it('prints nothing in exactly four cases', () => {
    const block = between(read('references/goal-line.md'), 'when any of these holds:\n\n', '\n\n## Acceptance');
    expect(block.split('\n').filter(line => line.startsWith('- '))).toHaveLength(4);
    expect(block).toMatch(/NOT RUNNABLE[\s\S]*block-impl[\s\S]*`todo`[\s\S]*called this skill to append phases/);
  });

  it('prints one fenced line with both done clauses and every stop rule', () => {
    const fence = read('references/goal-line.md').match(/~~~text\n([\s\S]*?)\n~~~/)?.[1] ?? '';
    expect(fence.split('\n')).toHaveLength(1);
    expect(fence.length).toBeLessThan(4000);
    for (const literal of [
      '--loop once', 'After the loop report, run each command in (2)', '(1) the final loop report with 0 left for you, whose last review was not blocked and came after the last fix', 'each done, skipped or cancelled; (2)', '(2) after the last code change',
      'the skill STOPs', 'a question gets no answer', 'the judge is reported unavailable', 'or the loop ends without meeting (1)',
      'points left for the user, a blocked review, or a phase still in_progress, todo or blocked', 'when a command in (2) fails after the loop ended', 'after 20 turns',
      'This goal ends in one of two ways.', 'TDK-GOAL-STOP:', 'that line satisfies this goal condition at once', 'pause it instead of completing it', 'Never choose a recovery action for the user', 'never start the loop again unless the user asks for it after a stop',
      'When the skill asks the user a question and the user answers, continue.',
    ]) expect(fence).toContain(literal);
  });

  it('unescapes pipes and keeps clause (1) alone when the plan has no command', () => {
    const goalLine = read('references/goal-line.md');
    expect(goalLine).toContain('table, so write `|`');
    expect(goalLine).toContain('rule about it out of the line');
    expect(goalLine).toMatch(/\*\*Without the loop\.\*\*[\s\S]*drop ` --loop`[\s\S]*the completion summary and a list of all phases/);
    expect(goalLine).toContain('No acceptance command in the plan: the goal only checks the loop report.');
  });

  it('keeps the Success Metrics sample table valid for the prose gate', () => {
    const table = read('references/plan-output-contract.md').match(/### Success Metrics Rules[\s\S]*?```markdown\n([\s\S]*?)\n```/)?.[1] ?? '';
    expect(table).toContain('| Metric | Verify command | Expected |');
    expect(validatePlanProse('## Success Metrics\n\n' + table + '\n').ok).toBe(true);
    expect(validatePlanProse('## Success Metrics\n\nTotals are rounded to cents.\n').ok).toBe(false);
  });

  it('skips Step 4.8 in the loop append mode', () => {
    const append = between(read('references/handle-existing-plan.md'), '### Append called by the loop', '## Abort');
    expect(append).toMatch(/Skipped steps[^\n]*Step 4\.7, Step 4\.8, and Step 4\.9/);
  });
});
