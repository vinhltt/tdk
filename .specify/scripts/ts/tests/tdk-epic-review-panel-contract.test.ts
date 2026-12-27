import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REFERENCE_PATH = resolve(import.meta.dir, '../../../_shared/skills/epic-review-panel.md');
const HEADINGS = [
  'When The Panel Runs', 'Review And No-Review Flags', 'Tier', 'Status Vocabulary', 'Members', 'Memory Status',
  'Reviewer Brief', 'Finding Shape', 'Integrity Check', 'Counsel', 'User Decision', 'Disposition Mapping',
  'Readiness Gate', 'Review Log',
];
const REQUIRED: Record<string, string[]> = {
  'status vocabulary': [
    '`ran`', '`NOT CHECKED <reason>`', '`skipped-by-tier`', '`not-applicable`', '`error`', '`timeout`',
    '`tier1-not-ready`', '`no-subagent-tool`', '`no-claims-verified`', '`no-review`',
  ],
  tier: [
    'two or more sub-workspaces', 'a shared contract or schema', 'touches security', 'tier n/a',
    'A seam between slices of the same epic does not count',
  ],
  'named decisions': [
    '[MUST NAME]', 'rejecting a security finding', 'overriding a memory FAIL or CONFLICT',
    'accepting a change to scope or to the slice set', 'a finding that challenges a settled decision',
  ],
  'judge cross-check': [
    'with gate `panel` once', 'An item under Needs your confirmation is marked `(split)`.', 'The judge is not a panel member.',
    'the items marked `(split)` on that same line, whatever their category', 'also when counsel and judge agree on it in a later run',
    'naming a `(split)` item with a decision settles it, and no reason is needed',
    'Agreement between counsel and judge never clears `[MUST NAME]`', '- Judge: <a> of <c> agree; split: <IDs or none>',
  ],
  'disposition mapping': [
    '`apply`', '`blocking-question`', '`non-blocking`', '`assumption`', '`risk`', '`reject`',
    'open-questions.md ## Blocking Questions', 'open-questions.md ## Non-Blocking Questions',
    'open-questions.md ## Assumptions Needing Evidence', 'prd.md ## Risks And No-Gos',
    'decisions-and-risks.md ## Non-Blocking Follow-Ups', 'decisions-and-risks.md ## Assumptions to Validate',
    'decisions-and-risks.md ## Risks & Mitigations',
  ],
  'readiness gate and review log': [
    'Tier: <full|light> (<reason>)', '| Check | Status | Note |', 'Verdict: <PASS|CONCERNS|FAIL>',
    '| Slice | Blocking item | Proposal |', 'Silence never ticks the box.', 'no-review (user chọn)',
    'skipped by --no-review', '### Session <N> — <YYYY-MM-DD> — <create|--force|replay|--review> — tier <full|light|n/a>',
    'leaves nothing to decide', 'none ran (decisions only)',
  ],
  'interview decisions and one session per run': [
    'One run writes at most one session.', '`answer the interview`', '`(interview)`',
    'An entry wins over an upstream artifact that still says what the entry replaced',
    'An `(interview)` entry by itself never clears a blocking item or a pending item.',
    'and tick the box, unless a blocking row or a carried item remains', 'boundaries and dependencies match `slice-map.md`',
    'also copies every other item of the previous session\'s line that it did not settle', 'A stage is **unreviewed** when',
  ],
  'members and wiring': [
    '--domain epic-review', 'delegate-routing.md', '### Delegate Skill Loading Requirement', 'no-subagent-tool',
    'Never run a member in the main session as a fallback.', 'git status --porcelain', '=== REVIEWED MATERIAL ===',
    '=== CALLER CONTEXT ===', 'memory-gate.ts', 'REVIEW_MODE: epic',
  ],
};
const FORBIDDEN = ['.specify/memory', 'memory.path', 'memory-index.md', 'memory.yaml', '../_shared/'];

describe('epic review panel shared reference', () => {
  const reference = readFileSync(REFERENCE_PATH, 'utf-8');

  it('keeps its fourteen sections in order', () => {
    const positions = HEADINGS.map((heading) => reference.indexOf(`\n## ${heading}\n`));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(reference.match(/^## /gm)?.length).toBe(HEADINGS.length);
  });

  for (const [group, literals] of Object.entries(REQUIRED)) {
    it(`pins the ${group} literals`, () => {
      for (const literal of literals) expect(reference).toContain(literal);
    });
  }

  it('never names the memory root itself or a relative shared path', () => {
    for (const literal of FORBIDDEN) expect(reference).not.toContain(literal);
  });
});
