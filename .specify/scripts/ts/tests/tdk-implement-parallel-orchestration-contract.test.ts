import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const skillPath = resolve(import.meta.dir, '../../../plugins/tdk-core/skills/tdk-implement/SKILL.md');
const referencePath = resolve(dirname(skillPath), 'references/parallel-phase-orchestration.md');
const projectPath = resolve(dirname(skillPath), 'references/project-and-phase-contract.md');
const executionPath = resolve(dirname(skillPath), 'references/phase-execution.md');
const read = (path: string): string => readFileSync(path, 'utf8');
const flat = (path: string): string => read(path).replace(/\s+/g, ' ');

// Every operation the retired repo-wide controller CLI exposed. Word-boundary matched
// because plain substrings collide with ordinary prose ("Preserve" contains "reserve",
// "recovery" contains "recover") and with the surviving `transition-phase-status` name.
const RETIRED_CONTROLLER_OPERATIONS = [
  'acquire', 'reserve', 'recover', 'assert-owner', 'inspect-status', 'reconcile-status',
  'snapshot-plan', 'finalize-plan', 'recover-plan', 'transition-status', 'snapshot-wave',
  'audit-wave', 'release',
];

describe('tdk-implement parallel orchestration contract', () => {
  it('defaults to parallel waves, opts out with --serial, and keeps --parallel as a no-op alias', () => {
    const skill = read(skillPath); const project = flat(projectPath);
    expect(skill).toContain('Load: `references/parallel-phase-orchestration.md`');
    expect(skill.indexOf('### Step 0 — Parse Args')).toBeLessThan(skill.indexOf('### Step 0.1 — Validate Task ID'));
    expect(project).toContain('`/tdk-implement <TASK_ID>` — parallel waves (the default)');
    expect(project).toContain('`/tdk-implement <TASK_ID> --serial` — serial, plan-table row order');
    expect(project).toContain('SERIAL_MODE = true only when one --serial token is provided');
    expect(project).toContain('PARALLEL_MODE = true when SERIAL_MODE is false and PHASE_FILTER_PRESENT is false');
    expect(project).toContain('so `--parallel --phase NN` runs exactly like `--phase NN`');
    for (const rule of ['- duplicate `--serial`', '- a value attached to `--serial`', '- `--serial` together with `--parallel`', '- duplicate `--parallel`']) {
      expect(project).toContain(rule);
    }
    expect(project).not.toContain('reject `--parallel` with either `--phase` form');
    expect(project).toContain('`RERUN_FLAGS` = whichever of `--serial`, `--no-branch`, `--worktree`, `--judge` and `--no-judge` this run has');
    expect(project).toContain('- `--judge` together with `--no-judge`');
  });

  it('documents all six prompt-driven main-agent steps with the unchanged frontmatter schema', () => {
    const parallel = read(referencePath);
    for (const heading of [
      'Six steps, in order, once per wave.',
      '### 1. Read the graph', '### 2. Build the candidate set', "### 3. Infer each candidate's access set",
      '### 4. Call the checker once per wave', '### 5. Dispatch the safe set', '### 6. Read reports and persist status',
    ]) expect(parallel).toContain(heading);
    expect(parallel).toContain('A phase is a candidate when `parallel_safe: auto` **and** every `BlockedBy` entry is `done` or `skipped`.');
    expect(parallel).toContain('`parallel_safe` is exactly `auto` or `never`, with `parallel_reason` explaining the value');
    expect(parallel).toContain('Infer the access set directly from the bullets; do not shell out to a markdown parser.');
    expect(parallel).toContain('Each worker returns a prose report, not a strict JSON result');
  });

  it('calls the checker once per wave and writes every status through the one status CLI', () => {
    const parallel = read(referencePath);
    expect(parallel).toContain('Pass the complete candidate array on stdin in exactly one call, never once per phase');
    expect(parallel).toContain('printf \'%s\' "$ACCESS_SETS_JSON" | bun src/commands/util/check-phase-write-disjointness.ts --project-root "$PROJECT_DIR"');
    expect(parallel).toContain('bun src/commands/util/transition-phase-status.ts --project-root "$PROJECT_DIR"');
    expect(parallel).toContain('--phase 3 --to in_progress');
    expect(parallel).toContain('--wave-id "$WAVE_ID"');
    expect(parallel).toContain('Statuses are exactly `todo`, `in_progress`, `done`, `skipped`,\n`blocked`, and `cancelled`');
    expect(parallel).toContain('Every phase named in `conflicts` or `rejected` runs serially per `phase-execution.md`');
  });

  it('caps a wave at four workers as an explicit prompt constraint', () => {
    const parallel = read(referencePath);
    expect(parallel).toContain('**at most four workers per wave**');
    expect(parallel).toContain('This cap is a hard prompt\nconstraint, not a suggestion');
    expect(parallel).toContain('take the four lowest phase numbers and leave the rest for the');
    expect(parallel).toContain('one to four phases, every pair `in_progress` -> `done`');
  });

  it('names no retired controller operation and no repo-wide mutex anywhere', () => {
    const parallel = read(referencePath);
    for (const operation of RETIRED_CONTROLLER_OPERATIONS) {
      expect(parallel).not.toMatch(new RegExp(`\\b${operation}\\b`));
    }
    expect(parallel).not.toMatch(/lease/i);
    const contract = [read(skillPath), read(projectPath), read(executionPath), parallel].join('\n');
    expect(contract).not.toMatch(/parallel-controller|controllerId|--controller-id|resolve-parallel-phase-wave/);
  });

  it('dispatches one harness-agnostic worker batch with no capability canary', () => {
    const parallel = read(referencePath);
    expect(parallel).not.toContain('Capability Proof');
    expect(parallel).not.toContain('"probe"');
    expect(parallel).not.toContain('READY');
    expect(parallel).not.toMatch(/canar/i);
    expect(parallel).not.toContain('does not add OMP');
    expect(parallel.replace(/\s+/g, ' ')).toContain('Do not probe the harness or infer its identity to decide whether a wave runs.');
    expect(parallel.replace(/\s+/g, ' ')).toContain('The one per-harness choice is the dispatch parameter that Tier 1 selects in step 5.');
    expect(parallel).toContain('wave as one batch of subagents in a single message');
    expect(parallel).toContain('Whether the harness runs that batch concurrently or one worker after another\nis its own decision');
    expect(parallel).toContain('join every\nstarted worker before continuing');
    expect(parallel).toContain('No polling, sleeping, retry loop, background dispatch, worker timeout, or wait-state machine.');
    expect(parallel).not.toMatch(/while\s*\(/);
    expect(parallel).not.toContain('setTimeout');
  });

  it('reduces the serial path to run-phase then one status transition', () => {
    const execution = read(executionPath); const project = read(projectPath);
    expect(execution).toContain('single `transition-phase-status` call per transition');
    expect(execution).toContain('Nothing is retained\nbetween phases and no ownership is asserted');
    expect(project).toContain('## Mutation Preconditions');
    expect(project).toContain('No invocation holds a repo-wide mutex.');
    expect(project).toContain('writes every status through the single `transition-phase-status` call defined in');
  });

  it('consults tdk-counsel and points a failed wave at a plain rerun that F3 recovers', () => {
    const parallel = flat(referencePath);
    expect(parallel).toContain('consult the `tdk-counsel` agent once for each failed phase');
    expect(parallel).toContain('*Counsel Before Escalating a Failed Phase*');
    expect(parallel).toContain('report `/tdk-implement {TASK_ID} {RERUN_FLAGS}` as the recovery path');
    expect(parallel).toContain('The report lists every phase of the wave with its outcome');
    expect(parallel).toContain('This rerun line replaces the per-phase `--phase NN` reminder for every failure inside a wave.');
    expect(parallel).toContain('Tier 2 load failure leaves the already-started wave `in_progress` and follows step 6\'s failure path');
    expect(parallel).not.toContain('--parallel` STOPs at the preview');
  });

  it('cross-checks the recovery advice once per report and never blocks recovery', () => {
    const execution = flat(executionPath);
    expect(flat(referencePath)).toContain('run the *Judge cross-check* of that section once for the whole wave');
    expect(execution).toContain('Consult the judge once per failure report.');
    expect(execution).toContain('one Decision points row that picks among exactly those actions');
    expect(execution).toContain('neither answer selects or runs a recovery action');
    expect(execution).toContain('The judge never blocks recovery.');
  });

  it('runs TDD and backfill controller gates after join and before any done write', () => {
    const parallel = flat(referencePath);
    const gates = parallel.indexOf('run the controller gates for each TDD- or backfill-shaped phase whose worker completed');
    expect(gates).toBeGreaterThanOrEqual(0);
    expect(gates).toBeLessThan(parallel.indexOf('A fully successful wave persists in one batch with `--wave-id`'));
    expect(parallel).toContain('`## Test Quality Gate Enforcement` and the rest of that phase\'s shape section');
    expect(parallel).toContain('even when a sibling failed or an earlier gate failed, so every such phase leaves the wave with a known gate result');
    expect(parallel).toContain('Mark done fits only a phase that completed and, when it has gates, passed them.');
    expect(parallel).toContain('Such a worker never edits its phase file');
    expect(parallel).toContain('the controller writes them.');
    expect(parallel).toContain('A failing gate is a wave failure.');
    expect(parallel).toContain('or any controller gate fails, mark no sibling `done`');
    expect(parallel).toContain('runs its routed `test` delegate first');
    expect(parallel).toContain('without `## Test Quality Gate` (the old shape in `phase-execution.md`) is not a candidate');
  });

  it('sends a candidate that fails parallel validation to the serial step instead of stopping', () => {
    const parallel = flat(referencePath);
    expect(parallel).toContain('A candidate that fails this parallel validation leaves the candidate set for this iteration and goes to the serial step instead of stopping the run.');
    expect(parallel).toContain('a `Create:` target that already exists or a `Delete:` target that is already gone');
    expect(parallel).toContain('Print one line for each candidate that left the set in step 2, with the validator\'s reason.');
    expect(parallel).toContain('Here the validator\'s exit `1` with `valid: false` is a result, not a script error.');
    expect(parallel).toContain('serial validation does not check access sets');
    expect(parallel).not.toContain('Validation failure STOPs before status mutation.');
  });

  it('treats checker exit 2 as a result and points exit 1 at --serial', () => {
    const parallel = flat(referencePath);
    expect(parallel).toContain('Exit `2` is a result, not a script error');
    expect(parallel).toContain('reporting `/tdk-implement {TASK_ID} --serial {RERUN_FLAGS}` as the way to run the task without waves');
  });

  it('applies the unit-test guard before a candidate joins a wave', () => {
    const parallel = flat(referencePath);
    const guard = parallel.indexOf('apply the unit-test guard from `phase-execution.md`');
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(parallel.indexOf('### 3. Infer each candidate'));
    expect(parallel).toContain('A worker never writes tests inline in place of the missing delegate.');
  });

  it('runs the phases a wave cannot take and stops only when nothing is runnable', () => {
    const parallel = flat(referencePath);
    expect(parallel).toContain('When the candidate set is empty, skip steps 3–5 and go straight to the serial step.');
    expect(parallel).toContain('A wave is dispatched only when `safe` is non-empty.');
    expect(parallel).toContain('or when this iteration dispatches no wave, run the serial step: every `todo` phase whose blockers are all `done` or `skipped` and that this iteration did not dispatch, except `safe` phases held back only by the four-worker cap.');
    expect(parallel).toContain('phases with any other `parallel_safe` value');
    expect(parallel).toContain('Each iteration therefore runs at least one phase or stops.');
    expect(parallel).toContain('Stop when no `todo` row has every blocker `done` or `skipped`');
    expect(parallel).toContain("`phase NN blocked by MM which is status='X'`");
    expect(parallel).not.toContain('Stop when no candidate remains.');
  });

  it('gives the complete parallel validation command before access sets are inferred', () => {
    const reference = read(referencePath);
    const flags = '--mode parallel --project-root "$PROJECT_DIR" --json';

    expect(reference).toContain(flags);
    expect(reference.indexOf(flags)).toBeLessThan(reference.indexOf('### 3. Infer each candidate'));
    expect(reference).not.toContain('already reported it earlier in');
  });
});

describe('tdk-implement working root', () => {
  it('re-verifies HEAD at the working root in serial dispatch and in workers', () => {
    const execution = flat(executionPath); const parallel = flat(referencePath);
    expect(execution).toContain('WORKING_ROOT="$PROJECT_DIR/<Worktree path>"');
    expect(execution).toContain('WORKING_ROOT="$PROJECT_DIR/<Repo path>"');
    for (const text of [execution, parallel]) {
      expect(text).toContain('git -C "$WORKING_ROOT" rev-parse --abbrev-ref HEAD');
      expect(text).not.toContain('"$PROJECT_DIR/$SUB_PATH" rev-parse --abbrev-ref');
    }
    expect(execution).toContain('git -C "$WORKING_ROOT" diff');
    expect(execution).toContain('Never fall back to writing in the main checkout');
  });

  it('stops dispatch on a path inside a repository without a repo-level sub-workspace', () => {
    expect(flat(executionPath)).toContain(
      'path <p> is inside repository <T>, which has sub-workspaces but no repo-level sub-workspace; add one for <T>',
    );
  });

  it('parses --worktree as a per-run flag that rejects duplicates, values and --no-branch', () => {
    const project = flat(projectPath); const skill = flat(skillPath);
    expect(project).toContain('WORKTREE_MODE = true only when one --worktree token is provided');
    expect(project).toContain('/tdk-implement <TASK_ID> --serial --worktree');
    expect(project).toContain('- duplicate `--worktree`');
    expect(project).toContain('- a value attached to `--worktree`');
    expect(project).toContain('- `--worktree` together with `--no-branch`');
    expect(project).toContain('there is no config field for it');
    expect(skill).toContain('`PROJECT_CONTEXT`, `TARGET_ROWS`, `WORKTREE_MODE`');
    // A single-repository project skips preflight, so the flag must stop here rather than be ignored.
    expect(skill).toContain('when `WORKTREE_MODE` is true and `PROJECT_CONTEXT.subWorkspaces` is empty or absent, STOP');
    expect(skill).toContain('`--worktree needs a sub-workspace repository; root-repository worktrees are not supported`');
  });

  it('separates the default wave mode from concurrent tasks', () => {
    const parallel = flat(referencePath);
    expect(parallel).toContain('The default wave mode runs phases concurrently inside **one** working root per repository');
    expect(parallel).toContain('isolation from worktrees — one task per worktree — never from wave mode');
  });
});

