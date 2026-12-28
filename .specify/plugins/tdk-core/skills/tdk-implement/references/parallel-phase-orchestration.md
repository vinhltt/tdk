# Parallel Phase Orchestration

Use for the default `/tdk-implement <TASK_ID>` mode — no `--serial` and no `--phase` — after shared read-only
parsing, the F3 recovery gate, and the execution preview. Scheduling is prompt-driven: you select each wave from `plan.md` yourself. Two helpers stay
authoritative and must not be reimplemented in prose — `check-phase-write-disjointness.ts` is the sole
write-safety authority, and `transition-phase-status.ts` is the sole status write path for every wave and every
phase this mode runs. The only other status writes are Step 4's F3 recovery writes in
`project-and-phase-contract.md`, which finish before this reference starts.

The contract is harness-agnostic. It states what to dispatch and when to join; how subagents actually run —
concurrently or one after another — is the harness's business. Do not probe the harness or infer its identity
to decide whether a wave runs. The one per-harness choice is the dispatch parameter that Tier 1 selects in step 5.

## Main Agent Contract

Six steps, in order, once per wave.

### 1. Read the graph

Read the `## Phases` table from `plan.md` and the `parallel_safe` frontmatter key of every phase file that is
not already `done` or `skipped`. `plan.md` stays status source of truth. Phase frontmatter keeps its existing
schema unchanged: `parallel_safe` is exactly `auto` or `never`, with `parallel_reason` explaining the value.
Never schedule from `## Dependency Graph`: it is a drawing of this table for readers.

### 2. Build the candidate set

A phase is a candidate when `parallel_safe: auto` **and** every `BlockedBy` entry is `done` or `skipped`.
`parallel_safe: never`, legacy phases without the key, and spike phases are never candidates; the serial step
below runs them per `phase-execution.md`.

Validate each candidate before it goes further. `--mode parallel` requires `--project-root`:

```bash
(cd "$PROJECT_DIR/.specify/scripts/ts" && bun src/commands/util/validate-phase-file.ts "{phasePath}" --plan "{FEATURE_DIR}/plan.md" --phase-number {row.number} --mode parallel --project-root "$PROJECT_DIR" --json)
```

A candidate that fails this parallel validation leaves the candidate set for this iteration and goes to the
serial step instead of stopping the run. Here the validator's exit `1` with `valid: false` is a result, not a
script error. Parallel validation also rejects states a retried phase legitimately leaves behind, such as a
`Create:` target that already exists or a `Delete:` target that is already gone. The serial step validates the
phase again in serial mode (`phase-execution.md` step d1); serial validation does not check access sets, so the
phase then runs exactly as it would under `--serial`.

A TDD- or backfill-shaped phase without `## Test Quality Gate` (the old shape in `phase-execution.md`) is not a
candidate either; the serial step runs it and applies that old-shape rule.

Then apply the unit-test guard from `phase-execution.md` (Row-Order Execution step 3) to each candidate: a phase
that appears to be a unit-test phase with **neither** a usable `## Delegate Skills` entry **nor** a routed
`## Delegate Agents` entry STOPs with that guard's message before any status mutation. A worker never writes
tests inline in place of the missing delegate.

### 3. Infer each candidate's access set

For each candidate, read its `## Related Code Files` section and map the `Read:`, `Modify:`, `Create:`, and
`Delete:` bullets to one JSON element:

```json
{ "phase": 3, "read": ["docs/sample-notes.md"], "modify": ["src/sample-service.ts"], "create": [], "delete": [] }
```

Infer the access set directly from the bullets; do not shell out to a markdown parser. Malformed-bullet
detection is not your job — the validation in step 2 reports it, and a phase that failed it never reaches
this step.

### 4. Call the checker once per wave

Pass the complete candidate array on stdin in exactly one call, never once per phase:

```bash
printf '%s' "$ACCESS_SETS_JSON" | bun src/commands/util/check-phase-write-disjointness.ts --project-root "$PROJECT_DIR"
```

Scheduling mode is the default and the only mode this path uses; the host-independent plan-time gate mode
belongs to `/tdk-plan`. Output is `{ "safe": [...], "conflicts": [...], "rejected": [...] }`. Exit `0` means
the check ran, with or without conflicts; exit `2` means at least one phase hit a write-policy rejection;
exit `1` is an unexpected failure and STOPs the invocation, reporting `/tdk-implement {TASK_ID} --serial {RERUN_FLAGS}` as
the way to run the task without waves. Exit `2` is a result, not a script error: dispatch `safe` and leave every
`rejected` phase to the serial step.

### 5. Dispatch the safe set

Spawn one subagent per phase in `safe`, **at most four workers per wave**. This cap is a hard prompt
constraint, not a suggestion; `transition-phase-status` enforces the same one-to-four bound on the completion
batch. When `safe` holds more than four phases, take the four lowest phase numbers and leave the rest for the
next wave. Every phase named in `conflicts` or `rejected` runs serially per `phase-execution.md`; never widen
a wave to admit one.

Pick each worker's executor and dispatch parameter per phase, from that phase's own delegate sections:

- **Phase has `## Delegate Agents`** — use the routed executor binding and dispatch parameter selected by
  Tier 1 of `### Delegate Skill Loading Requirement` in `phase-execution.md` (`subagent_type` for Claude
  `Agent`/`Task`, `agent` for OMP `task`). Its `## Delegate Skills` is the executor's toolset, not controller work.
  The same Tier 1 requirement and literal `Status:` protocol apply unchanged. Check every routed agent
  before any wave status transition; a missing/failed/unverified binding or loader STOPs admission without
  dispatch, leaves all unstarted phases `todo`, and emits no F3 recovery reminder. An agent-only route still
  resolves its binding but needs no skill-loader.
- **Phase has no `## Delegate Agents`** — dispatch the current generic worker exactly as before, carrying the
  phase's `## Delegate Skills` as delegates in the worker's boundary.

The resolved worker binding is a per-phase dispatch parameter, so phases in one wave may use different
workers. Store it and `delegateReadiness` in the immutable wave admission snapshot from
`routing-preflight.md`: per agent, include the exact dispatch primitive, resolved definition path/hash,
ordered skill locators and definition hashes, effective-loader evidence, `autoloadSkills` coverage when proven,
verdict, and failing delegates/reason codes. Admission requires every routed result to be `ready`.
Immediately before the first status write, re-read the snapshotted agent/skill definitions as well as the
phase/routing hashes; any changed binding, definition, skill, or dispatch primitive discards and rebuilds
the complete wave before mutation.

Mark each dispatched phase `in_progress` with one status call per phase before spawning it, then dispatch the
wave as one batch of subagents in a single message, one invocation per phase, and join every
started worker before continuing. Whether the harness runs that batch concurrently or one worker after another
is its own decision; the wave contract is the same either way. A harness with no subagent dispatch primitive at
all runs the batch's phases itself, one after another, under the same Worker Boundary, and the wave keeps its
all-or-nothing status rule. A failed dispatch returns its own error result while siblings still return.

### 6. Read reports and persist status

Each worker returns a prose report, not a strict JSON result; there is no result schema to validate. Read
each report and judge it against that phase's success criteria. A report that claims completion without
satisfying those criteria, or that asks for an undeclared path, is not a completion.

After every worker joins, run the controller gates for each TDD- or backfill-shaped phase whose worker
completed, one phase at a time, before any `done` write, even when a sibling failed or an earlier gate failed, so
every such phase leaves the wave with a known gate result. First write the `## Test Matrix` `Impl` evidence or
`N/A: <reason>` deferrals and the `## Test Quality Gate` row evidence that the worker reported into that phase file, then run
`## Test Quality Gate Enforcement` and the rest of that phase's shape section in `phase-execution.md` — *TDD
Phase Execution* steps 5–6 or *UT Backfill Phase Execution* steps 3–5. A failing gate is a wave failure.

Write status only through the one status CLI. Statuses are exactly `todo`, `in_progress`, `done`, `skipped`,
`blocked`, and `cancelled`:

```bash
bun src/commands/util/transition-phase-status.ts --project-root "$PROJECT_DIR" \
  --plan "$FEATURE_DIR/plan.md" --feature-dir "$FEATURE_DIR" --phase 3 --to in_progress
```

A fully successful wave persists in one batch with `--wave-id`, repeating `--phase`/`--to` in matching
ascending pairs, one to four phases, every pair `in_progress` -> `done`:

```bash
bun src/commands/util/transition-phase-status.ts --project-root "$PROJECT_DIR" \
  --plan "$FEATURE_DIR/plan.md" --feature-dir "$FEATURE_DIR" --wave-id "$WAVE_ID" \
  --phase 3 --to done --phase 4 --to done
```

If any worker in the wave fails, blocks, or asks for context, or any controller gate fails, mark no sibling
`done`: leave the whole wave `in_progress`. Before reporting, consult the `tdk-counsel` agent once for each
failed phase, exactly as `phase-execution.md` → *Counsel Before Escalating a Failed Phase* defines (once per
failed phase per run; an unavailable consult never blocks the report), and fold each diagnosis into the failure
report. When every counsel answer is in, run the *Judge cross-check* of that section once for the whole wave. The report lists every phase of the wave with its outcome — completed, completed with gates passed, gate
failed, failed, blocked, or needs context — so each recovery answer on the rerun is an informed one; Mark done
fits only a phase that completed and, when it has gates, passed them. Then STOP and report
`/tdk-implement {TASK_ID} {RERUN_FLAGS}` as the recovery path: the F3 gate in `project-and-phase-contract.md`
asks about every stale row of the wave before the rerun dispatches anything. This rerun line replaces the
per-phase `--phase NN` reminder for every failure inside a wave.

A wave is dispatched only when `safe` is non-empty. When the candidate set is empty, skip steps 3–5 and go
straight to the serial step. After a fully successful wave, or when this iteration
dispatches no wave, run the serial step: every `todo` phase whose blockers are all `done` or `skipped` and that
this iteration did not dispatch, except `safe` phases held back only by the four-worker cap. That covers
`parallel_safe: never`, legacy, and spike phases, phases with any other `parallel_safe` value, candidates that
left the set in step 2, and every phase named in `conflicts` or `rejected`. Print one line for each candidate
that left the set in step 2, with the validator's reason. Compute the serial set once when the step begins and
run it one phase at a time in row order per `phase-execution.md`; every member's blockers are already `done` or
`skipped`, so that path's blocker check passes. Then reparse `plan.md` and restart at step 1. Each iteration
therefore runs at least one phase or stops. Stop when no `todo` row has every blocker `done` or `skipped`, so
neither a wave nor the serial step has anything left to run. When that stop leaves `todo` rows behind, list each
with its unfinished blocker in the serial path's wording, `phase NN blocked by MM which is status='X'`. With `LOOP`, return to step 1 of `review-fix-loop.md` at that final stop and print no next step here. Otherwise, when that final stop leaves every phase done or skipped, end with the same next step as the serial completion summary (`phase-execution.md` Completion Summary): the `src/commands/feature/status.ts` collector runs after the last wave's status writes, and its `recommendation.primary` / `recommendation.alternative` are printed verbatim, with `/tdk-status {task_id}` as the only fallback.

## Worker Boundary

Each worker receives its phase file path, work context, declared reads, its own `Modify`/`Create`/`Delete`
targets, delegates, and success criteria. When `GIT_MAP` exists, the worker also receives the mapping from
sub-workspace repository to branch and worktree path. A repository whose record carries a worktree path uses
that path as its working root, while the phase file keeps declaring workspace-logical paths — see
`## Sub-Workspace Branch Context` in `phase-execution.md`. When no `GIT_MAP` exists, no mapping is injected
and nothing below about branch records applies. Workers may read only declared reads plus their own write targets,
and may read back a `Create` target after creating it. A TDD- or backfill-shaped phase's worker runs its routed
`test` delegate first and keeps the delegate order of *TDD Phase Execution* steps 1–4 or *UT Backfill Phase
Execution* steps 1–2 in `phase-execution.md`; the controller runs the remaining gates after join (step 6). Such a worker never edits its phase file: it reports
each `## Test Matrix` row's `Impl` evidence or its `N/A: <reason>` deferral and the evidence for each
`## Test Quality Gate` row, and the controller writes them. Before touching any undeclared path, delegate, or
command, a worker reports `NEEDS_CONTEXT` instead of widening its own scope.

For routed executors, carry the passing `delegateReadiness` and copy the serial Execution Context's
`Load before writing:` block unchanged, filling one entry per skill with the selected rule-set locator:

```text
Load before writing:
- /{skill-name}: {skill://{skill-name} for task; Skill invocation or proven full-body preload with resolved locator for Agent/Task}
  Repeat one entry for every delegated skill in listed order; an empty toolset is "none — no skill load required".
  Load every listed skill's full instructions before your first write. Autoload/preload presence alone is not a load receipt.
  Report each loaded skill, its locator/loading method, and its nonce-free first heading.
  On any load failure, name the failing skill and error, do not write, and end with exactly Status: BLOCKED.
```

Each exact snapshotted skill locator is a declared read for this mandatory load, not permission to read
unrelated code. OMP executors read every supplied URI even with autoload coverage; Claude executors use
effective `Skill` or verify proven full-body preload in their own context. Empty toolsets need no load or
load receipt. Tier 2 load failure leaves the already-started wave `in_progress` and follows step 6's failure
path, unlike Tier 1. Missing per-skill load receipts are not success even with `Status: DONE`.
End routed reports with exactly one selected literal line: `Status: DONE`, `Status: DONE_WITH_CONCERNS`,
`Status: BLOCKED`, or `Status: NEEDS_CONTEXT`; never emit a pipe-separated alternatives line.

Workers never write `plan.md`, phase frontmatter, routing or configuration authorities, or another phase's
targets; never run Git index/ref commands, commit, stash, reset, checkout, or clean, with a single named
exception — a worker may run exactly one read-only Git command,
`git -C "$WORKING_ROOT" rev-parse --abbrev-ref HEAD`, with `WORKING_ROOT` as defined in `phase-execution.md`
(the row's `Worktree path` when it holds a value, else its `Repo path`), to confirm its sub-workspace repository
still matches the injected branch record before it writes, and STOPs on a mismatch; and never spawn agents
of their own. This is cooperative policy plus your review of each report, not a filesystem sandbox: ignored
writes, undeclared reads, and external side effects stay residual risks — review them with `git diff`.

## Concurrency Boundaries

No polling, sleeping, retry loop, background dispatch, worker timeout, or wait-state machine. Concurrency
comes only from the harness synchronous batch primitive. Nothing fences two concurrent invocations against
each other, so do not run two commands on the same `TASK_ID` at the same time.

The default wave mode runs phases concurrently inside **one** working root per repository. Concurrent tasks get
their isolation from worktrees — one task per worktree — never from wave mode.
