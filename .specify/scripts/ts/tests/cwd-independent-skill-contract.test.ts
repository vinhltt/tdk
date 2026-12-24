import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const IMPLEMENT_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-core/skills/tdk-implement/SKILL.md',
);
const IMPLEMENT_REFERENCES_DIR = resolve(
  import.meta.dir,
  '../../../plugins/tdk-core/skills/tdk-implement/references',
);
const IMPLEMENT_REFERENCES = readdirSync(IMPLEMENT_REFERENCES_DIR)
  .filter((file) => file.endsWith('.md'))
  .map((file) => resolve(IMPLEMENT_REFERENCES_DIR, file));

const STATUS_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-core/skills/tdk-status/SKILL.md',
);

const PLAN_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-core/skills/tdk-plan/SKILL.md',
);

const PLAN_REFERENCES_DIR = resolve(
  import.meta.dir,
  '../../../plugins/tdk-core/skills/tdk-plan/references',
);

const PLAN_REFERENCES = readdirSync(PLAN_REFERENCES_DIR)
  .filter((file) => file.endsWith('.md'))
  .map((file) => resolve(PLAN_REFERENCES_DIR, file));

const LOAD_PROJECT_CONTEXT_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-utils/skills/tdk-load-project-context/SKILL.md',
);

const RETRO_COLLECT_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-retro/skills/tdk-retro-collect/SKILL.md',
);

const RETRO_PROPOSE_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-retro/skills/tdk-retro-propose/SKILL.md',
);

const RETRO_APPLY_SKILL = resolve(
  import.meta.dir,
  '../../../plugins/tdk-retro/skills/tdk-retro-apply/SKILL.md',
);

const INCEPTION_SCRIPT_SKILLS = [
  '../../../plugins/tdk-inception/skills/tdk-config-sync/SKILL.md',
  '../../../plugins/tdk-inception/skills/tdk-config-diff/SKILL.md',
  '../../../plugins/tdk-inception/skills/tdk-config-index/SKILL.md',
].map((path) => resolve(import.meta.dir, path));

const RETAINED_CORE_SCRIPT_SKILLS = [
  '../../../plugins/tdk-core/skills/tdk-consistency-check/SKILL.md',
  '../../../plugins/tdk-core/skills/tdk-clarify/SKILL.md',
].map((path) => resolve(import.meta.dir, path));

const UTILS_SCRIPT_SKILLS = [
  '../../../plugins/tdk-utils/skills/tdk-setup-guide/SKILL.md',
].map((path) => resolve(import.meta.dir, path));

const INCEPTION_AGENT_ROOT_GUIDANCE_SKILLS = [
  '../../../plugins/tdk-inception/skills/tdk-sub-workspace-docs/SKILL.md',
].map((path) => resolve(import.meta.dir, path));

const UTILS_AGENT_ROOT_GUIDANCE_SKILLS = [
  '../../../plugins/tdk-utils/skills/tdk-scout/SKILL.md',
].map((path) => resolve(import.meta.dir, path));

const AGENT_PROJECT_ROOT_ARG = '-- "<agent-resolved-project-root>"';

function read(path: string): string {
  return readFileSync(path, 'utf-8');
}

function expectNoPowerShellSyntax(skillText: string): void {
  expect(skillText).not.toMatch(/\$env:/);
  expect(skillText).not.toMatch(/\belseif\b/);
  expect(skillText).not.toContain('2>$null');
  expect(skillText).not.toMatch(/\$[A-Z_]+\s+=\s+if \(/);
}

function expectNoShellRootDiscovery(skillText: string): void {
  expectNoPowerShellSyntax(skillText);
  expect(skillText).not.toContain('CLAUDE_PROJECT_DIR');
  expect(skillText).not.toContain('GITHUB_WORKSPACE');
  expect(skillText).not.toContain('git rev-parse --show-toplevel');
  expect(skillText).not.toContain('$PWD');
  expect(skillText).not.toContain('PROJECT_DIR=""');
  expect(skillText).not.toContain('Cannot resolve project root. Run from a git workspace');
}

function expectAgentProvidedProjectRoot(skillText: string): void {
  expectNoShellRootDiscovery(skillText);
  expect(skillText).toContain('PROJECT_DIR="${1}"');
  expect(skillText).toContain('[ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR/.specify/scripts/ts" ]');
  expect(skillText).toContain('Invalid project root: $PROJECT_DIR');
  expect(skillText).toContain(AGENT_PROJECT_ROOT_ARG);
  expect(skillText).toContain('Ask the user for the project root');
}

function expectPluginProjectRoot(skillText: string): void {
  expectNoShellRootDiscovery(skillText);
  expect(skillText).toContain('PROJECT_DIR="${1}"');
  expect(skillText).toContain('[ -z "$PROJECT_DIR" ] || [ ! -f "$PROJECT_DIR/.specify/.specify.json" ]');
  expect(skillText).not.toContain('$PROJECT_DIR/.specify/scripts/ts');
  expect(skillText).toContain('Invalid project root: $PROJECT_DIR');
  expect(skillText).toContain(AGENT_PROJECT_ROOT_ARG);
  expect(skillText).toContain('Ask the user for the project root');
}

// SKILL.md names the bundled script through ${CLAUDE_PLUGIN_ROOT}; references use the
// <tdk-script:REL> placeholder that SKILL.md maps. Both run from the project root.
function expectSkillPluginCommand(skillText: string, rel: string, args: string): void {
  expect(skillText).toContain(`(cd "$PROJECT_DIR" && node "\${CLAUDE_PLUGIN_ROOT}/scripts/${rel}" ${args})`);
}

function expectReferencePluginCommand(referenceText: string, rel: string, args: string): void {
  expect(referenceText).toContain(`(cd "$PROJECT_DIR" && node "<tdk-script:${rel}>" ${args})`);
}

function expectSafeScriptCommand(skillText: string, command: string): void {
  expect(skillText).toContain(`(cd "$PROJECT_DIR/.specify/scripts/ts" && bun ${command})`);
}

function expectNoFragilePlanCommand(skillText: string): void {
  expect(skillText).not.toContain('cd .specify/scripts/ts');
  expect(skillText).not.toContain('cd $CLAUDE_PROJECT_DIR/.specify/scripts/ts');
  expect(skillText).not.toContain('cd "$CLAUDE_PROJECT_DIR/.specify/scripts/ts"');
  expect(skillText).not.toContain('bun .specify/scripts/ts/src/commands/');
}

describe('cwd-independent skill command contract', () => {
  const implementSkill = read(IMPLEMENT_SKILL);
  const implementReferenceText = IMPLEMENT_REFERENCES.map((path) => read(path)).join('\n');
  const implementContract = `${implementSkill}\n${implementReferenceText}`;
  const statusSkill = read(STATUS_SKILL);
  const planSkill = read(PLAN_SKILL);
  const planReferenceText = PLAN_REFERENCES.map((path) => read(path)).join('\n');
  const loadProjectContextSkill = read(LOAD_PROJECT_CONTEXT_SKILL);
  const retroCollectSkill = read(RETRO_COLLECT_SKILL);
  const retroProposeSkill = read(RETRO_PROPOSE_SKILL);
  const retroApplySkill = read(RETRO_APPLY_SKILL);

  it('tdk-implement receives project root as an agent-provided argument before script calls', () => {
    expectAgentProvidedProjectRoot(implementContract);
  });

  it('tdk-implement wraps critical script calls in a PROJECT_DIR subshell', () => {
    for (const command of [
      'src/commands/util/check-prerequisites.ts {task_id} --json',
      'src/commands/feature/status.ts {TASK_ID}',
      'src/commands/util/parse-phases-table.ts "{FEATURE_DIR}/plan.md" --json',
      'src/commands/util/update-phase-frontmatter-status.ts "{phasePath}" {status}',
      'src/commands/util/update-phase-status.ts "{FEATURE_DIR}/plan.md" {phaseNumber} {status}',
      'src/commands/util/update-phase-frontmatter-status.ts "{phasePath}" in_progress',
      'src/commands/util/update-phase-status.ts "{FEATURE_DIR}/plan.md" {row.number} in_progress',
      'src/commands/util/update-phase-frontmatter-status.ts "{phasePath}" done',
      'src/commands/util/update-phase-status.ts "{FEATURE_DIR}/plan.md" {row.number} done',
    ]) {
      expectSafeScriptCommand(implementContract, command);
    }
  });

  it('tdk-implement does not use cwd-fragile script command examples', () => {
    expect(implementContract).not.toContain('cd .specify/scripts/ts');
    expect(implementContract).not.toContain('cd $CLAUDE_PROJECT_DIR/.specify/scripts/ts');
    expect(implementContract).not.toContain('cd "$CLAUDE_PROJECT_DIR/.specify/scripts/ts"');
  });

  it('helper skills use the same portable script command contract', () => {
    expectPluginProjectRoot(loadProjectContextSkill);
    expectPluginProjectRoot(statusSkill);

    expectSkillPluginCommand(statusSkill, 'commands/feature/status.js', '<feature-id>');
    expect(loadProjectContextSkill).toContain(
      '(cd "$PROJECT_DIR" && node "${CLAUDE_PLUGIN_ROOT}/scripts/commands/detect-config.js")',
    );
  });

  it('tdk-plan uses the same portable script command contract', () => {
    const allPlanText = `${planSkill}\n${planReferenceText}`;

    expectPluginProjectRoot(planSkill);
    expectNoShellRootDiscovery(planReferenceText);
    expectSkillPluginCommand(
      planSkill,
      'commands/util/scan-cross-plan-deps.js',
      '--current <TASK_ID> --json',
    );
    expectSkillPluginCommand(
      planSkill,
      'commands/util/setup-plan.js',
      '{task_id} --json --template "${CLAUDE_SKILL_DIR}/references/templates/plan-template.md.tpl"',
    );
    expectReferencePluginCommand(
      planReferenceText,
      'commands/util/setup-plan.js',
      '{task_id} --force --json --template "<tdk-template:plan-template.md.tpl>"',
    );
    expectReferencePluginCommand(planReferenceText, 'commands/util/plan-prose-validator.js', '<plan-md-path> --json');
    expectReferencePluginCommand(planReferenceText, 'commands/util/plan-status-validator.js', '<plan-md-path> --json');
    expect(planReferenceText).toContain('(cd "$PROJECT_DIR" && node "<tdk-script:commands/util/spec-plan-drift.js>" \\');
    expectReferencePluginCommand(
      planReferenceText,
      'commands/util/update-phase-frontmatter-status.js',
      '"{phasePath}" {status}',
    );
    expectReferencePluginCommand(
      planReferenceText,
      'commands/util/update-phase-status.js',
      '"{FEATURE_DIR}/plan.md" {phaseNumber} {status}',
    );
    expectNoFragilePlanCommand(allPlanText);
    expect(allPlanText).not.toContain('.specify/scripts/ts');
    expect(allPlanText).not.toContain('bun src/');
  });

  it('retro skills use the same portable script command contract', () => {
    for (const skillText of [retroCollectSkill, retroProposeSkill, retroApplySkill]) {
      expectAgentProvidedProjectRoot(skillText);
    }

    expectSafeScriptCommand(retroCollectSkill, 'src/commands/util/check-prerequisites.ts {task_id} --json --allow-archived');
    expectSafeScriptCommand(retroProposeSkill, 'src/commands/util/check-prerequisites.ts {task_id} --paths-only --json --allow-archived');
    expectSafeScriptCommand(retroApplySkill, 'src/commands/util/check-prerequisites.ts {task_id} --paths-only --json --allow-archived');
    expectSafeScriptCommand(retroCollectSkill, 'src/commands/util/parse-phases-table.ts "{FEATURE_DIR}/plan.md" --json');
    // The session id now arrives from the union reader loop, but the portable
    // `cd "$PROJECT_DIR" &&` wrapper is still the contract under test.
    expect(retroCollectSkill).toContain('(cd "$PROJECT_DIR" && langfuse --env .env api traces list --session-id "$session_id")');
  });

  it('requires moved config script examples under tdk-inception', () => {
    for (const skillPath of INCEPTION_SCRIPT_SKILLS) {
      expect(existsSync(skillPath)).toBe(true);
      const skillText = read(skillPath);
      expectAgentProvidedProjectRoot(skillText);
      expectNoFragilePlanCommand(skillText);
    }
  });

  it('keeps retained core and utils script examples portable', () => {
    for (const skillPath of [...RETAINED_CORE_SCRIPT_SKILLS, ...UTILS_SCRIPT_SKILLS]) {
      const skillText = read(skillPath);
      expectAgentProvidedProjectRoot(skillText);
      expectNoFragilePlanCommand(skillText);
    }
  });

  it('requires inception docs root guidance under tdk-inception', () => {
    for (const skillPath of INCEPTION_AGENT_ROOT_GUIDANCE_SKILLS) {
      expect(existsSync(skillPath)).toBe(true);
      const skillText = read(skillPath);
      expectNoShellRootDiscovery(skillText);
      expect(skillText).toContain('<agent-resolved-project-root>');
      expect(skillText).toContain('Ask the user for the project root');
    }
  });

  it('keeps utils project-root guidance free of shell-side root discovery', () => {
    for (const skillPath of UTILS_AGENT_ROOT_GUIDANCE_SKILLS) {
      const skillText = read(skillPath);
      expectNoShellRootDiscovery(skillText);
      expect(skillText).toContain('<agent-resolved-project-root>');
      expect(skillText).toContain('Ask the user for the project root');
    }
  });
});
