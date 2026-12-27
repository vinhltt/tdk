import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PLUGINS_DIR = resolve(import.meta.dir, '../../../plugins');
const read = (path: string): string => readFileSync(resolve(PLUGINS_DIR, path), 'utf-8');

const JUDGE_DIR = 'tdk-utils/skills/tdk-judge';
const skill = read(`${JUDGE_DIR}/SKILL.md`);
const crossCheck = read(`${JUDGE_DIR}/references/counsel-cross-check.md`);
const kinds = read(`${JUDGE_DIR}/references/decision-kinds.md`);
const recording = read(`${JUDGE_DIR}/references/reading-and-recording.md`);
const counsel = read('tdk-core/agents/tdk-counsel.md');
const GATES = ['validate', 'panel', 'recovery', 'counsel'];

/** The text under a level-2 heading, up to the next one. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  expect(start).toBeGreaterThan(-1);
  const end = text.indexOf('\n## ', start + 1);
  return text.slice(start, end === -1 ? undefined : end);
}

describe('tdk-counsel and tdk-judge cross-check contract', () => {
  it('groups each item once, with doubtful agreement left to the user', () => {
    const groups = section(crossCheck, 'Groups');
    const order = ['| Not compared |', '| Needs your confirmation |', '| Both agree |'].map((row) => groups.indexOf(row));
    expect(order.every((at) => at > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(groups).toMatch(/\| Needs your confirmation \|[^\n]*differs from the counsel's[^\n]*`low separation`[^\n]*reads `no`/);
  });

  it('counts only compared items and never prints a rate without them', () => {
    const rate = section(crossCheck, 'Agreement rate');
    expect(rate).toContain('Rate = Both agree / (Both agree + Needs your confirmation)');
    expect(rate).toContain('print `agree` or `differ` in place of the fraction');
    expect(rate).toContain('no rate, no groups, no `0%`, and no fallback');
    expect(crossCheck).toContain('### Counsel and judge agree on <a> of <c> (<p>%) · <u> not compared');
  });

  it('keeps a general reply away from the items that differ', () => {
    const reply = section(crossCheck, 'What a reply accepts');
    expect(reply).toContain('never accepts an item under Needs your confirmation');
    expect(reply).toContain('Agreement between the two never clears such a mark.');
  });

  it('never invents a reason for the judge or settles the difference', () => {
    expect(crossCheck).toContain('Never write a reason for the judge');
    expect(crossCheck).toContain('The main session does not decide which side is right');
  });

  it('hides the counsel answer and sends verbatim excerpts', () => {
    expect(crossCheck).toContain('**Excerpts are verbatim.**');
    expect(crossCheck).toContain('Never send a summary in place of an excerpt');
    const leaveOut = (gate: string): string => section(kinds, gate).split('\n').find((line) => line.startsWith('- **Leave out:**')) ?? '';
    for (const literal of ['severity', 'reviewer', 'disposition', 'needs-human']) expect(leaveOut('panel')).toContain(literal);
    for (const literal of ['diagnosis', 'recommended action']) expect(leaveOut('recovery')).toContain(literal);
    expect(leaveOut('counsel')).toContain('the Recommended cell');
    expect(leaveOut('validate')).toContain("the counsel's letter, reason, and needs-human value");
  });

  it('defines every cross-check gate in the skill and in decision kinds', () => {
    for (const gate of GATES) {
      expect(section(kinds, gate)).toContain('counsel-cross-check.md');
      expect(skill).toMatch(new RegExp(`^\\| ${gate} \\|`, 'm'));
    }
    expect(skill).toContain('for the `interview` gate and the four cross-check gates, found under');
    expect(skill).toContain('A subagent that consults `tdk-counsel` does not run this gate');
    expect(section(recording, 'Fallback contract for calling gates')).toContain('have no fallback');
  });

  it('has the counsel end a prose answer with comparable decisions, not a table answer', () => {
    expect(counsel).toContain('`| # | Decision | Options | Recommended |`');
    expect(counsel).toContain('never invent one to fill it');
    expect(counsel).toMatch(/exactly that table and no\nother structure, without a Decision points table\./);
    expect(counsel).toMatch(/Never call that skill or a decision model yourself/);
  });
});
