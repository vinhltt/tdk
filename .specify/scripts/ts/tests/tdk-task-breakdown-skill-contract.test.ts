import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const SKILL_PATH = resolve(
  import.meta.dir,
  '../../../plugins/tdk-epic/skills/tdk-task-breakdown/SKILL.md',
);
const REFERENCE_PATH = resolve(
  dirname(SKILL_PATH),
  'references/task-breakdown-output-contract.md',
);

function readIfExists(path: string): string {
  return existsSync(path) ? readFileSync(path, 'utf-8') : '';
}

describe('tdk-task-breakdown skill contract', () => {
  const skill = readIfExists(SKILL_PATH);
  const reference = readIfExists(REFERENCE_PATH);

  it('declares the parent epic child-spec-seed breakdown command and hard boundary', () => {
    expect(existsSync(SKILL_PATH)).toBe(true);
    expect(skill).toContain('tdk-task-breakdown');
    expect(skill).toContain('child-spec-seed');
    expect(skill).toContain('Use before child /tdk-specify loops');
    expect(skill).toContain('Create GitHub, GitLab, Backlog, or other tracker issues');
    expect(skill).toContain('Mint `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifiers');
    expect(skill).not.toMatch(/\bgh\s+issue\s+create\b/);
    expect(skill).not.toMatch(/\bglab\s+issue\s+create\b/i);
    expect(skill).not.toMatch(/\bbacklog\s+(issue|ticket)\s+create\b/i);
  });

  it('blocks unready parent epic artifacts before writing seed files', () => {
    expect(skill).toContain('epic-prd/open-questions.md');
    expect(skill).toContain('high-level-design.md');
    expect(skill).toContain('STOP before writing any file');
    expect(skill).toContain('Blocking Questions');
  });

  it('restricts output to the tasks-breakdown manifest and child spec seed files', () => {
    expect(skill).toContain('tasks-breakdown.md');
    expect(skill).toContain('tasks-breakdown/task-NNN-{slice}.md');
    expect(skill).toContain('`tasks-breakdown.md` is the authoritative manifest');
    expect(reference).toContain('tasks-breakdown.md');
    expect(reference).toContain('task-NNN-{slice}.md');
    expect(reference).toContain('Child Spec Seeds');
  });

  it('updates the epic dashboard and detects legacy nested manifests', () => {
    const combined = `${skill}\n${reference}`;

    expect(combined).toContain('{FEATURE_DIR}/index.md');
    expect(combined).toContain('stage manifest');
    expect(combined).toContain('next command');
    expect(combined).toContain('legacy layout detected');
    expect(combined).toContain('tasks-breakdown/index.md');
    expect(combined).toContain('--force');
    expect(combined).toContain('do not auto-migrate');
  });

  it('requires seed files to cite parent slice and PRD/HLD sources, not child requirement IDs', () => {
    expect(reference).toContain('slice_key');
    expect(reference).toContain('Source PRD refs');
    expect(reference).toContain('Source HLD refs');
    expect(reference).toContain('Suggested Child Spec Command');
    expect(reference).toContain('must not mint `UR-*`, `FR-*`, `SC-*`, or `FS-*`');
  });

  it('offers child-specify handoff after breakdown completion', () => {
    expect(skill).toContain('### Step 8 - Recommend Next Step');
    expect(skill).toContain('Use `AskUserQuestion` with header "Next Step"');
    expect(skill).toContain('Start first child `/tdk-specify` (Recommended)');
    expect(skill).toContain('Read the first seed in `tasks-breakdown.md` whose `Depends on` names no other seed');
    expect(skill).toContain('Choose a different child seed');
    expect(skill).toContain('Reminder: `/tdk-status {TASK_ID}` shows');
  });

  it('keeps child implementation lane out of HLD by default', () => {
    expect(skill).toMatch(/Child specs are the\s+implementation units after this stage/);
    expect(skill).toContain('/tdk-specify <child-id> "<seed>"');
    expect(skill).toContain('use child `/tdk-plan`');
    expect(skill).not.toContain('child /tdk-epic-hld');
  });

  it('gives each seed a canonical ref and leaves tracker sync to the opt-in plugin', () => {
    expect(reference).toContain('Seed ref: <epic-task-id>#<slice_key>');
    expect(reference).toContain('promoted_from: "<epic-task-id>#<slice_key>"');
    expect(skill).toContain('`Tracker: /tdk-tracker-sync {TASK_ID}`');
    expect(skill).toContain('opt-in sync is the `tdk-tracker` plugin');
  });

  it('reads the HLD readiness verdict and Review Log, self-reviews seeds, and carries impact hints', () => {
    for (const token of ['Verdict: FAIL', 'Verdict: CONCERNS', 'this is a legacy HLD', '## Review Log', 'skipped by --no-review']) {
      expect(skill).toContain(token);
    }
    expect(reference).toContain('## Self-Review');
    const seedCommand = reference.slice(reference.indexOf('## Suggested Child Spec Command'), reference.indexOf('## Boundary'));
    expect(seedCommand).toMatch(/\nImpact: [^\n]+\nSeed ref: /);
  });

  it('derives the dependency graph from the seed table and stops on a cycle before writing', () => {
    const rulePath = '_shared/skills/dependency-graph-section.md';
    expect(existsSync(resolve(import.meta.dir, '../../..', rulePath))).toBe(true);
    expect(skill).toContain(`- \`.specify/${rulePath}\``);
    expect(reference).toMatch(/## Child Spec Seeds\n[\s\S]+\n## Dependency Graph\n[\s\S]+\n## Tracker Boundary\n/);
    expect(skill).toMatch(/On a cycle, write no\s+file[\s\S]+### Step 6 - Write Markdown Artifacts/);
    expect(reference).toContain('in the order of the `Slice Table`');
    expect(reference).toContain('](./tasks-breakdown/task-001-');
    expect(reference).not.toContain('](./task-001-');
  });
});
