import { describe, expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const IMPLEMENT_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-core/skills/tdk-implement/SKILL.md',
);
const IMPLEMENT_REFERENCES_DIR = resolve(dirname(IMPLEMENT_SKILL), 'references');

const STATUS_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-core/skills/tdk-status/SKILL.md',
);

const STATUS_SOURCE = resolve(import.meta.dir, '../src/commands/feature/status.ts');
const LADDER_SOURCE = resolve(import.meta.dir, '../src/commands/feature/next-action-recommendation.ts');
const EVIDENCE_SOURCE = resolve(import.meta.dir, '../src/commands/feature/next-action-evidence.ts');

function read(path: string): string {
  return readFileSync(path, 'utf-8');
}

describe('status preflight skill contract', () => {
  const implementSkill = read(IMPLEMENT_SKILL);
  const implementReferenceText = readdirSync(IMPLEMENT_REFERENCES_DIR)
    .filter((file) => file.endsWith('.md'))
    .map((file) => read(resolve(IMPLEMENT_REFERENCES_DIR, file)))
    .join('\n');
  const implementContract = `${implementSkill}\n${implementReferenceText}`;
  const statusSkill = read(STATUS_SKILL);

  it('tdk-status matches a fix group to phases per report, because finding IDs repeat across reports', () => {
    expect(statusSkill).toMatch(/with a finding ID that no phase covers\s+through a `Review:` line in `## Context Links` naming that report/);
  });

  it('tdk-status names the runnable and the waiting phases from the plan table', () => {
    expect(statusSkill).toMatch(/Ready now: 02, 06\n\s+Waiting: 08 \(needs 02, 06\)/);
    expect(statusSkill).toContain('the blockers from the `BlockedBy` column of the `## Phases` table');
    expect(statusSkill).toContain('A blocker is finished only when its phase is `done` or `skipped`');
    expect(statusSkill).toContain('Leave both lines out when no phase is `todo` or `blocked`');
    expect(statusSkill).toContain('They never change the Recommendation');
  });

  it('tdk-status routes an epic to its own report instead of the collector', () => {
    const epicReport = read(resolve(dirname(STATUS_SKILL), 'references/epic-status.md'));
    const route = statusSkill.slice(statusSkill.indexOf('## Step 1.5'), statusSkill.indexOf('## Step 2'));
    expect(statusSkill).toContain('proceed to Step 1.5');
    expect(route).toContain('it has `tasks-breakdown.md`');
    expect(route).toContain('it has no `spec.md`, and has');
    expect(route).toContain('load `references/epic-status.md`');
    expect(route).toContain('Do not run the collector on the epic');
    expect(epicReport).not.toContain('/tdk-specify <epic-id>');
    expect(epicReport).toContain('only a passed review finishes its seed');
    expect(epicReport).toMatch(/An in-progress child on the\s+Waiting line is never in either/);
    expect(epicReport).toContain('write no file');
    expect(epicReport).toContain('A child with an error is never `Do next`');
    expect(epicReport).toMatch(
      /1\. In-progress children[\s\S]+2\. Children that need review[\s\S]+3\. Ready seeds without[\s\S]+4\. Ready seeds with an[\s\S]+5\. Children that are finished/
    );
  });

  it('tdk-status points a child of an epic back to the epic', () => {
    expect(statusSkill).toContain('Print nothing for any other value');
    expect(statusSkill).toMatch(/`promoted_from`[\s\S]+`<epic-id>#<slice_key>`[\s\S]+\nEpic: \/tdk-status <epic-id>\n/);
  });

  it('tdk-implement runs the status collector before execution', () => {
    expect(implementSkill).toContain('### Step 2: Status Preflight');
    expect(implementContract).toContain('src/commands/feature/status.ts {TASK_ID}');
    expect(implementContract).toContain('Do NOT invoke `/tdk-status`');
  });

  it('tdk-implement branches on structured status fields', () => {
    for (const term of [
      'feature_status',
      'phases.currentPhase',
      'phases.nextPhase',
      'planned',
      'in_progress',
      'blocked',
      'done',
    ]) {
      expect(implementContract).toContain(term);
    }
  });

  it('tdk-implement stops on every lifecycle status that has nothing to implement', () => {
    const rows = new Map<string, string>();
    for (const line of implementContract.split('\n')) {
      const match = /^\| `([a-z_]+)`[^|]*\| (.+) \|$/.exec(line);
      if (match) rows.set(match[1]!, match[2]!);
    }
    for (const status of ['draft', 'ready', 'blocked', 'done', 'cancelled', 'archived', 'empty']) {
      expect(rows.get(status)).toMatch(/^STOP/);
    }
    expect(rows.get('draft')).toContain('/tdk-clarify {TASK_ID}');
    expect(rows.get('ready')).toContain('/tdk-plan {TASK_ID}');
    expect(rows.get('planned')).toStartWith('Show todo count');
    expect(rows.get('in_progress')).toBeDefined();
    // Done plus only blocked rows derives in_progress with no runnable phase.
    expect(implementContract).toMatch(
      /^\| `in_progress` \+ no `nextPhase` \+ no `currentPhase` \| STOP\..*`\/tdk-plan \{TASK_ID\}`/m,
    );
  });

  it('feature-status vocabulary no longer uses the pre-lifecycle values', () => {
    const statusSource = read(STATUS_SOURCE);
    const lifecycleSource = read(resolve(dirname(STATUS_SOURCE), 'feature-lifecycle-status.ts'));
    for (const text of [implementContract, statusSkill, statusSource, lifecycleSource]) {
      expect(text).not.toMatch(/feature_status[^\n]*`(specified|complete)`/);
      expect(text).not.toMatch(/\| `(specified|complete)` \|/);
      expect(text).not.toMatch(/FeatureStatus[^\n]*'(specified|complete)'/);
      expect(text).not.toMatch(/case '(specified|complete)'/);
    }
  });

  it('tdk-implement keeps parser as execution source of truth', () => {
    expect(implementContract).toContain('This preflight is read-only');
    expect(implementContract).toContain('phase parser below remains the execution source of truth');
    expect(implementContract).toContain('parse-phases-table.ts "{FEATURE_DIR}/plan.md" --json');
  });

  it('tdk-status documents the shared JSON contract', () => {
    expect(statusSkill).toContain('## Shared JSON Contract');
    expect(statusSkill).toContain('(cd "$PROJECT_DIR" && node "${CLAUDE_PLUGIN_ROOT}/scripts/commands/feature/status.js" <feature-id>)');
    expect(statusSkill).toContain('Use structured JSON fields');
    expect(statusSkill).toContain('phases.rows[].phase_status');
  });

  it('status recommendations point to /tdk-plan test-mode flags, not the retired /tdk-ut-backfill-plan skill', () => {
    const ladderSource = read(LADDER_SOURCE);
    expect(read(STATUS_SOURCE)).not.toContain('/tdk-ut-backfill-plan');
    expect(ladderSource).not.toContain('/tdk-ut-backfill-plan');
    expect(ladderSource).toContain('`/tdk-plan ${taskId} --tdd`');
    expect(ladderSource).toContain('`/tdk-plan ${taskId} --ut-backfill`');
  });

  it('status treats canonical plan test modes as UT workflow presence', () => {
    const statusSource = read(STATUS_SOURCE);
    const evidenceSource = read(EVIDENCE_SOURCE);
    expect(statusSource).toContain('extractFrontmatter');
    expect(statusSource).toContain('readPlanTestMode');
    expect(statusSource).toContain("frontmatter?.parsed['test_mode']");
    expect(statusSource).toContain("value === 'tdd' || value === 'ut_backfill'");
    expect(statusSource).toContain('testMode,');
    expect(statusSource).toContain('collectTestEvidence(featureDir, testMode, phasesData.rows)');
    expect(statusSource).toContain("testEvidence.strength !== 'none'");
    expect(evidenceSource).toContain("testMode !== 'none'");
    expect(evidenceSource).toContain("'plan_test_mode'");
    expect(evidenceSource).toContain('TEST_SHAPED_HEADINGS');
  });
});
