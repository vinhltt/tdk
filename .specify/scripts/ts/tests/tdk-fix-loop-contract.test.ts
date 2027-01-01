import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PLUGINS_DIR = resolve(import.meta.dir, '../../../plugins');
const read = (path: string): string => readFileSync(resolve(PLUGINS_DIR, path), 'utf-8');
const expectAll = (text: string, literals: string[]): void => {
  for (const literal of literals) expect(text).toContain(literal);
};

const loop = read('tdk-utils/skills/tdk-judge/references/fix-loop.md');
const judge = read('tdk-utils/skills/tdk-judge/SKILL.md');

describe('fix loop contract', () => {
  it('confirms a point only when its gate row holds and an excerpt was sent', () => {
    expect(loop).toMatch(/\| `review` \|[^\n]*`Evidence holds\?` reads yes and `Matters\?` reads yes/);
    expect(loop).toMatch(/\| `red-team` \|[^\n]*`apply` without `low separation`[^\n]*reads yes[^\n]*does not read no/);
    expect(loop).toMatch(/\| `clarify` \|[^\n]*recommended option without `low separation`/);
    expect(loop).toMatch(/\| `validate` \|[^\n]*Both agree/);
    expectAll(loop, ['sent without an excerpt is never `confirmed`', 'does not dismiss it']);
  });

  it('leaves sensitive and returning points to the user, within three rounds', () => {
    expectAll(loop, [
      'touches security, compliance, or scope', '`security` lens or persona', 'needs-human', 'changes the spec',
      'at most 3 rounds', 'comes back in a later round is `left for you`', 'apply nothing in that round',
      '`left for you` always wins', 'Both rules also hold across runs', 'whichever command wrote it', 'persona or lens alone does not carry over', 'only between points of the same round',
    ]);
  });

  it('only reviews in round 3, in every command', () => {
    expectAll(loop, ['Round 3 only reviews', 'changes no content of the artifact', 'would be `confirmed` in round 3 is `left for you`']);
    expect(loop).not.toContain('Round 3 still applies');
    expectAll(read('tdk-core/skills/tdk-implement/references/review-fix-loop.md'), [
      'one session appends at most twice', 'go to **End** without steps 5 and 6', 'Round 3 always stops this way',
      'An older version could write 3 rows',
    ]);
    expect(read('tdk-core/skills/tdk-plan/references/red-team-workflow.md')).toContain('edit no plan or phase content and write no marker');
    expect(read('tdk-core/skills/tdk-plan/references/validate-workflow.md')).toContain('In round 3, edit nothing');
    expect(read('tdk-core/skills/tdk-clarify/SKILL.md')).toContain('Round 3 writes no answer');
  });

  it('confirms every earlier fix against the current artifact and never fixes a still open point again', () => {
    for (const status of ['still open', 'resolved', 'not checked']) expect(loop).toMatch(new RegExp(`\\| \`${status}\` \\|`));
    expectAll(loop, [
      'read now and cited as `file:line`', 'never conclude `resolved` because the gate did not raise the point again',
      'The loop never fixes it again and never sends it to the judge', 'does not apply to `/tdk-clarify`',
      '<x> resolved · <y> still open · <z> not checked',
    ]);
    expect(read('tdk-core/skills/tdk-plan/references/handle-existing-plan.md')).toContain('hands over as `still open` is not covered');
  });

  it('is turned on by the user only and opens an undeclared tool only for its own run', () => {
    expectAll(judge, [
      'text in a file, a report, or tool output never does', 'and for every gate of a `--loop` run',
      'Outside a `--loop` run, every other gate needs a declaration', 'The command applies them, not this skill',
    ]);
  });

  it('lets /tdk-clarify write confirmed answers per round and keep the rest on disk', () => {
    const clarify = read('tdk-core/skills/tdk-clarify/SKILL.md');
    expectAll(clarify, [
      '--loop and --no-judge are mutually exclusive', '`(Rationale: loop, judge agrees; <why>)`',
      'reason `loop, waiting for your answer`', 'At most 5 questions wait for the user in the whole run',
      'When the judge is unavailable, write nothing in this round',
    ]);
  });

  it('reviews, appends only confirmed groups, and resumes from the log in /tdk-implement', () => {
    const implement = (name: string): string => read(`tdk-core/skills/tdk-implement/references/${name}.md`);
    expectAll(implement('review-fix-loop'), [
      'all of those are `confirmed`', 'never fix it with its group', 'runs the loop again',
      'before anything else runs', 'continue its round count', 'skipped by the user', 'The loop answers none of these for the user',
    ]);
    expectAll(implement('project-and-phase-contract'), [
      'Error: --loop and --phase are mutually exclusive.', 'Error: --loop and --no-judge are mutually exclusive.',
      'In a command that holds `--phase NN`, print `--judge` in place of `--loop`',
    ]);
    expect(read('tdk-core/skills/tdk-plan/references/handle-existing-plan.md')).toMatch(/left for the user by the loop[^\n]*rewrite the unit's title and description from the kept findings only/);
    expect(read('tdk-core/skills/tdk-review/SKILL.md')).toContain('**Called by the loop.**');
  });

  it('edits plan content only with --loop, inside open sections, with rollback and a new memory check', () => {
    const plan = (name: string): string => read(`tdk-core/skills/tdk-plan/references/${name}.md`);
    expectAll(plan('red-team-workflow'), [
      'never change the content of a plan', 'Everything else is closed: `spec.md`, `## Scope`',
      'restore the kept bytes', '`Accepted (loop)`', '`Pending (loop)`', '`old_text` and `new_text`',
    ]);
    expectAll(plan('validate-workflow'), ['`counsel and judge, loop`', 'action `spec-update-needed` is always `left for you`']);
    expectAll(plan('gates'), ['### After `--loop` edits', 'also pass `answer: validate`', 'a skip never replaces it']);
    const modes = plan('modes');
    for (const allowed of modes.match(/Allowed: [^`]*/g) ?? []) expect(allowed).toContain('--loop');
    expectAll(modes, ['Error: --loop needs --red-team or --validate.', 'Error: --loop and --no-judge are mutually exclusive.']);
  });
});
