import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SPECIFY_DIR = resolve(import.meta.dir, '../../..');
const read = (path: string): string => readFileSync(resolve(SPECIFY_DIR, path), 'utf-8');

const JUDGE_DIR = 'plugins/tdk-utils/skills/tdk-judge';
const skill = read(`${JUDGE_DIR}/SKILL.md`);
const recording = read(`${JUDGE_DIR}/references/reading-and-recording.md`);

/** The text under a level-2 heading, up to the next one. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  expect(start).toBeGreaterThan(-1);
  const end = text.indexOf('\n## ', start + 1);
  return text.slice(start, end === -1 ? undefined : end);
}

describe('tdk-judge partial result contract', () => {
  it('covers every item in one consult and never fans out calls on its own', () => {
    expect(skill).toContain('Consult at most **once** per gate run, and cover every item in that one consult.');
    const call = section(skill, 'Call and read the result');
    expect(call).toContain('send all of them in that one call');
    expect(call).toContain('never start several calls at once unless those docs say so');
  });

  it('repeats only after a rate limit, once, for the questions it stopped', () => {
    const pace = section(recording, 'Pace and repeats');
    expect(pace).toContain('a rate limit allows one more try in the whole consult');
    expect(pace).toContain('ask only the questions that met the rate limit or were not sent yet, with the same model and transport');
    expect(pace).toContain('Never repeat a question after any other failure');
    expect(pace).toContain('with no answer, for the reason that ended the consult');
  });

  it('shows the answers that came back and is unavailable only when there are none', () => {
    const failed = section(recording, 'A failed call is not an answer');
    expect(failed).toContain('Never read it as no.');
    expect(failed).toContain('is a Judge block like any other and never triggers the fallback');
    expect(failed).toContain('only when no question was answered, no transport is callable, or a chat model answered');
    expect(section(recording, 'Fallback contract for calling gates')).toContain('never when it is partial');
    expect(recording).not.toContain('makes the whole consult unavailable');
    expect(skill).not.toContain('Once a call is made, its failure');
  });

  it('flags a missing answer apart from a question that was not asked', () => {
    const flags = section(recording, 'Thresholds and flags');
    expect(flags).toMatch(/was not asked[^\n]*adds no flag\./);
    expect(flags).toMatch(/was asked and got no answer gets `—`[^\n]*`no answer`/);
    expect(section(recording, 'Clarify layout')).toContain('`Judge: — · Flags no answer`');
    expect(section(recording, 'Model id')).toContain('gets the flag `model <id>`');
  });

  it('records how many questions were answered, with a reason when some were not', () => {
    const strings = section(recording, 'Fixed strings');
    expect(strings).toContain('tokens) · answered <a> of <b> · called because: <reason>');
    for (const reason of ['rate limit', 'credit or quota', 'key rejected', 'timeout', 'refused', 'provider error']) {
      expect(strings).toContain(`\`${reason}\``);
    }
    const language = section(recording, 'Output language');
    expect(language).toMatch(/\*\*Translate:\*\*[^\n]*`no answer`[^\n]*reasons for missing answers/);
  });

  it('keeps the gates and both guides on the same rule', () => {
    const plan = 'plugins/tdk-core/skills/tdk-plan/references';
    const gates = [`${plan}/red-team-workflow.md`, `${plan}/validate-workflow.md`, 'plugins/tdk-core/skills/tdk-clarify/SKILL.md'];
    for (const gate of gates) expect(read(gate)).toContain('When `tdk-judge` returns the unavailable result');
    expect(read('docs/en/guides/skills-guide.md')).not.toContain('a failure makes the result unavailable');
    expect(read('docs/vi/guides/skills-guide.md')).not.toContain('lỗi sẽ làm kết quả thành unavailable');
    expect(read('docs/en/guides/skills-guide.md')).toContain('writes the request to a file inside the project');
    expect(read('docs/vi/guides/skills-guide.md')).toContain('ghi request ra file bên trong project');
    for (const lang of ['en', 'vi']) {
      const guide = read(`docs/${lang}/guides/skills-guide.md`);
      for (const literal of ['`no answer`', '`answered <a> of <b>`', '`answered 37 of 39 (rate limit)`']) {
        expect(guide).toContain(literal);
      }
    }
  });
});
