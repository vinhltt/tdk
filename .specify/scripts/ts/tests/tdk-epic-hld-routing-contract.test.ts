import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const HLD_SKILL_DIR = resolve(
  import.meta.dir,
  '../../../plugins/tdk-epic/skills/tdk-epic-hld',
);
const HLD_SKILL_PATH = resolve(HLD_SKILL_DIR, 'SKILL.md');
const HLD_CONTRACT_PATH = resolve(
  HLD_SKILL_DIR,
  'references/high-level-design-output-contract.md',
);
const HLD_LENSES_PATH = resolve(
  HLD_SKILL_DIR,
  'references/high-level-design-lenses.md',
);
const HLD_ROUTING_PATH = resolve(
  HLD_SKILL_DIR,
  'references/high-level-design-skill-routing.md',
);
const HLD_ROUTING_TEMPLATE_PATH = resolve(
  import.meta.dir,
  '../../../templates/high-level-design/high-level-design-skill-routing-template.tpl',
);
const PLAN_ROUTING_TEMPLATE_PATH = resolve(
  import.meta.dir,
  '../../../templates/plan/delegate-routing-template.tpl',
);
const PANEL_PATH = resolve(import.meta.dir, '../../../_shared/skills/epic-review-panel.md');

function readIfExists(path: string): string {
  return existsSync(path) ? readFileSync(path, 'utf-8') : '';
}

describe('tdk-epic-hld routing contract', () => {
  const skill = readIfExists(HLD_SKILL_PATH);
  const contract = readIfExists(HLD_CONTRACT_PATH);
  const planRoutingTemplate = readIfExists(PLAN_ROUTING_TEMPLATE_PATH);
  const panel = readIfExists(PANEL_PATH);

  it('loads built-in HLD lenses and the HLD-specific routing reference', () => {
    expect(existsSync(HLD_SKILL_PATH)).toBe(true);
    expect(skill).toContain('references/high-level-design-lenses.md');
    expect(skill).toContain('references/high-level-design-skill-routing.md');
    expect(existsSync(HLD_LENSES_PATH)).toBe(true);
    expect(existsSync(HLD_ROUTING_PATH)).toBe(true);
    expect(existsSync(HLD_ROUTING_TEMPLATE_PATH)).toBe(true);

    const lenses = readIfExists(HLD_LENSES_PATH);
    expect(lenses).toContain('C4 / arc42 altitude');
    expect(lenses).toContain('Quality attribute scenarios');
    expect(lenses).toContain('Security posture');
    expect(lenses).toContain('Data lifecycle / API contract');
    expect(lenses).toContain('UX journey / screen-flow');
    expect(lenses).toContain('Operability');
  });

  it('HLD authoring routing stays separate; epic review reads delegate-routing through the shared panel reference', () => {
    expect(skill).toContain('high-level-design-skill-routing.md');
    expect(skill).not.toContain('delegate-routing.md');
    expect(contract).not.toContain('delegate-routing.md');
    expect(planRoutingTemplate).toContain(
      'Per-project delegate mappings for `/tdk-plan` phase generation.',
    );
    expect(skill).toContain('.specify/_shared/skills/epic-review-panel.md');
    for (const literal of ['delegate-routing.md', '--domain epic-review']) expect(panel).toContain(literal);
  });

  it('parses flags, runs the panel after update or overwrite, and validates output', () => {
    for (const literal of [
      '/tdk-epic-hld <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]', '### Step 0.2 - Parse Flags', 'Unknown flag: <flag>.',
      '--review runs alone: it cannot be combined with --force, --no-review, or --interview. Run them one at a time.',
      '### Step 6.7 - Validate Output', 'When the `## Readiness Gate` verdict is FAIL, mark `/tdk-epic-prd {TASK_ID} --interview`',
    ]) expect(skill).toContain(literal);
    const order = ['### Step 6 -', '### Step 6.1', '### Step 6.2a', '### Step 6.3', '### Step 6.5'].map((heading) => skill.indexOf(heading));
    expect(order[0]).toBeGreaterThan(0);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const literal of ['no-subagent-tool', 'tier1-not-ready', '[MUST NAME]']) expect(skill).not.toContain(literal);
  });

  it('interviews material assumptions on a complete set or a new HLD, without writing the epic PRD', () => {
    for (const literal of [
      '.specify/_shared/skills/interview-alignment-protocol.md', 'set `HLD_REPLAY_INTERVIEW=true`',
      '--interview needs the complete HLD set or none of it.', '--judge and --no-judge need --interview or the review panel.',
      'Never write an epic PRD', 'design assumptions not confirmed yet',
    ]) expect(skill).toContain(literal);
    for (const literal of ['## Interview Alignment', 'An assumption is **material** when', 'assumed (confirmed by user)']) {
      expect(contract).toContain(literal);
    }
  });

  it('writes carried blocking rows in the first write of an overwrite', () => {
    expect(skill).toContain('Never delete\n    `high-level-design.md` itself');
    expect(panel).toContain('Verdict: FAIL — carried blocking rows, review not finished');
  });

  it('treats missing HLD routing as non-blocking', () => {
    const routing = readIfExists(HLD_ROUTING_PATH);
    expect(routing).toContain(
      '{docs.path}/custom-workflow/high-level-design-skill-routing.md',
    );
    expect(routing).toContain('Missing file behavior: continue with built-in lenses');
    expect(readIfExists(HLD_ROUTING_TEMPLATE_PATH)).toContain(
      '{docs.path}/custom-workflow/high-level-design-skill-routing.md',
    );
    expect(skill).toContain('missing HLD routing file is non-blocking');
  });

  it('documents consumer HLD skills as advisory and file-read only', () => {
    const routing = readIfExists(HLD_ROUTING_PATH);
    expect(routing).toContain('advisory output only');
    expect(routing).toContain('must not write files');
    expect(routing).toContain('must not create new requirement IDs');
    expect(skill).toContain('Consumer HLD skills are advisory only');
    expect(skill).toContain('Do not create `## Delegate Skills`');
  });

  it('offers task-breakdown handoff after HLD completion', () => {
    expect(skill).toContain('### Step 8 - Recommend Next Step');
    expect(skill).toContain('Use `AskUserQuestion` with header "Next Step"');
    expect(skill).toContain('/tdk-task-breakdown {TASK_ID}` (Recommended)');
    expect(skill).toContain('/tdk-epic-hld {TASK_ID} --force');
    expect(skill).toContain('Answer the pending confirmation');
  });
});
