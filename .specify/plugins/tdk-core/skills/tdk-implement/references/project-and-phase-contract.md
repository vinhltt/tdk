# Project and Phase Contract

Use this reference for `/tdk-implement` Steps 0-6 and all phase status writes.

## Step 0 - Parse Args

Accepted forms:
- `/tdk-implement <TASK_ID>` — parallel waves (the default)
- `/tdk-implement <TASK_ID> --serial` — serial, plan-table row order
- `/tdk-implement <TASK_ID> --phase NN`
- `/tdk-implement <TASK_ID> --phase=NN`
- `/tdk-implement <TASK_ID> --no-branch`
- `/tdk-implement <TASK_ID> --serial --no-branch`
- `/tdk-implement <TASK_ID> --serial --phase NN` — `--serial` is redundant here; `RERUN_FLAGS` can produce it
- `/tdk-implement <TASK_ID> --phase NN --no-branch`
- `/tdk-implement <TASK_ID> --phase=NN --no-branch`
- `/tdk-implement <TASK_ID> --worktree`
- `/tdk-implement <TASK_ID> --serial --worktree`
- `/tdk-implement <TASK_ID> --phase NN --worktree`
- `/tdk-implement <TASK_ID> --phase=NN --worktree`
- `/tdk-implement <TASK_ID> --parallel` — no-op alias of `/tdk-implement <TASK_ID>`, kept so older commands and
  scripts still parse; `--parallel --no-branch`, `--parallel --worktree`, and `--parallel --phase NN` parse the same
  as the forms without `--parallel`
- any form above with `--judge` or `--no-judge`
- any form above without `--phase`, with `--loop`

Contract:

```text
INPUT_TOKENS = split $ARGUMENTS
TASK_ID = first positional token
PHASE_FILTER = optional numeric value from --phase NN or --phase=NN
PHASE_FILTER_PRESENT = true when --phase is provided
SERIAL_MODE = true only when one --serial token is provided
PARALLEL_MODE = true when SERIAL_MODE is false and PHASE_FILTER_PRESENT is false
NO_BRANCH = true only when one --no-branch token is provided
WORKTREE_MODE = true only when one --worktree token is provided
JUDGE_FLAG = judge | no-judge from one --judge or --no-judge token; otherwise none
LOOP = true when one --loop token is provided, or the user plainly asks for the fix loop; it sets JUDGE_FLAG to judge
```

`--serial` takes no value. It runs the remaining phases one at a time in plan-table row order instead of in
parallel waves. It combines with either `--phase` form, where it is redundant because a selected phase already runs
alone, and with `--no-branch` or `--worktree`, in any token order.

`--parallel` takes no value and sets nothing: it is a no-op alias for the default, kept for older commands. It
combines with every form except `--serial`, so `--parallel --phase NN` runs exactly like `--phase NN`.

`--no-branch` takes no value. It is valid on its own and in combination with either `--phase` form, `--serial`,
or `--parallel`, in any token order — `--no-branch --serial` and `--serial --no-branch` parse identically.

`--worktree` takes no value either. It asks branch preflight to put this task on a worktree even when the
repository's main checkout is free, for this run only — there is no config field for it. It combines with either
`--phase` form, `--serial`, and `--parallel`, in any token order, but never with `--no-branch`: a worktree is a
branch step.

`--judge` and `--no-judge` take no value and combine with every form above, in any token order, but never with
each other. They control only the judge cross-check of a failed phase (`phase-execution.md` → *Counsel Before
Escalating a Failed Phase*): `--judge` runs it whenever the counsel answered, `--no-judge` never does, and a plain request to
leave the judge out sets `--no-judge`. Never echo `JUDGE_FLAG` or mention
its absence.

`--loop` takes no value. It runs the review and fix loop of `review-fix-loop.md` after the phases, and counts as
`--judge` for every gate of the run. It combines with `--serial`, `--parallel`, `--no-branch`, `--worktree`, and
`--judge`, in any token order, but never with `--phase` or `--no-judge`: a review of one phase cannot decide the whole task. A plain request for
the loop together with either of them gets the same error.

Reject and STOP before task-id validation if any of these are present:
- missing `TASK_ID`
- unknown flags
- duplicate --phase
- missing value
- non-numeric value
- negative value
- extra positional tokens
- duplicate `--serial`
- a value attached to `--serial`
- `--serial` together with `--parallel`
- duplicate `--parallel`
- duplicate `--no-branch`
- a value attached to `--no-branch`
- duplicate `--worktree`
- a value attached to `--worktree`
- `--worktree` together with `--no-branch`
- duplicate `--judge` or duplicate `--no-judge`
- a value attached to `--judge` or `--no-judge`
- `--judge` together with `--no-judge`
- duplicate `--loop`
- a value attached to `--loop`
- `--loop` together with either `--phase` form: `Error: --loop and --phase are mutually exclusive.`
- `--loop` together with `--no-judge`: `Error: --loop and --no-judge are mutually exclusive.`
- any unknown value or positional after `--serial` or `--parallel`, where `--no-branch`, `--worktree`, `--judge`,
  `--no-judge`, `--loop`, and either `--phase` form are known flags rather than unknown tokens and are therefore accepted in that position

Run these checks before task-id validation, prerequisite collection, or project mutation. Do not infer a harness
from environment variables, installation metadata, or paths: the execution mode comes from the flags alone.

Normalize `PHASE_FILTER` to a non-negative number, so `00` and `0` select phase 0. Display may use padded or unpadded phase numbers, but comparisons MUST use the numeric value.

`RERUN_FLAGS` = whichever of `--serial`, `--no-branch`, `--worktree`, `--judge` and `--no-judge` this run has, plus `--loop` when `LOOP` is true, otherwise empty. Every rerun command this skill prints carries RERUN_FLAGS. In a command that holds `--phase NN`, print `--judge` in place of `--loop`, once, because the two flags exclude each other.

## Task ID and Project Context

Invoke `tdk-validate-task-id` with cleaned `TASK_ID` and host skill name `/tdk-implement`, not raw `$ARGUMENTS`. If STOP -> halt execution.

Invoke `tdk-load-project-context` with validated `TASK_ID`. Store: `PROJECT_CONTEXT`, `FEATURE_DIR`.

## Script Command Contract

Before any direct TDK TypeScript script call, resolve the project root at the agent layer using the active coding harness/session context. Ask the user for the project root if you cannot identify it confidently before running the command. Replace `<agent-resolved-project-root>` with the actual absolute project root; do not pass the placeholder literally.

```bash
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR/.specify/scripts/ts" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR/.specify/scripts/ts" && bun src/commands/<path>.ts ...)
' -- "<agent-resolved-project-root>"
```

Do not run TDK scripts by changing into the scripts directory with a relative path.

## Step 1 - Check Prerequisites

Run:

```bash
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR/.specify/scripts/ts" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR/.specify/scripts/ts" && bun src/commands/util/check-prerequisites.ts {task_id} --json)
' -- "<agent-resolved-project-root>"
```

Parse JSON output. If `availableDocs` does not include `plan.md`, STOP:

```text
❌ plan.md not found for {task_id}
Run /tdk-plan {task_id} first to generate the implementation plan.
```

## Step 2 - Status Preflight

Run the same read-only status collector used by `/tdk-status` before reading phase files or mutating statuses:

```bash
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR/.specify/scripts/ts" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR/.specify/scripts/ts" && bun src/commands/feature/status.ts {TASK_ID})
' -- "<agent-resolved-project-root>"
```

Parse JSON output. If `error` or `phasesParseError` exists, report the exact message and STOP.

Use structured fields only. Do NOT invoke `/tdk-status` and do NOT parse formatted status output or recommendation prose.

Store `feature_status`, phase counts, `phases.currentPhase`, `phases.nextPhase`, and `phases.rows[]`.

Decision table:

| Status result | Behavior |
|---|---|
| `planned` | Show todo count and first todo phase; continue to parse and preview. |
| `in_progress` + `nextPhase` + no `currentPhase` | Show progress and resume target; continue to parse and preview. With `--serial`, the run resumes at `nextPhase`; the default wave mode starts from every runnable row; with `--phase NN`, `nextPhase` is informational and the target stays NN. |
| `in_progress` + `currentPhase` | Continue to parse, then Step 4 before any status mutation: every mode enters the F3 recovery gate. |
| `in_progress` + no `nextPhase` + no `currentPhase` | STOP. Only blocked rows remain after done work; show blocked rows and recommend resolving them with `/tdk-plan {TASK_ID}`. |
| `blocked` | STOP. No actionable phase is left; show blocked rows and recommend resolving them with `/tdk-plan {TASK_ID}`. |
| `done` | STOP. Report done. Appended phases must be present in `plan.md` `## Phases` to be detected. The one exception is `LOOP`: do not stop, continue at step 2 of `review-fix-loop.md`. |
| `cancelled` | STOP. Every phase is skipped or cancelled; nothing to implement. |
| `archived` | STOP. Feature is archived; it is no longer an active feature. |
| `ready` | STOP. No plan yet; recommend `/tdk-plan {TASK_ID}`. |
| `draft` | STOP. Spec has not passed the quality gate; recommend `/tdk-clarify {TASK_ID}`. |
| `empty` | STOP. Recommend `/tdk-specify {TASK_ID}`. |

This preflight is read-only. The phase parser below remains the execution source of truth before writes.

## Mutation Preconditions

No invocation holds a repo-wide mutex. Nothing fences two concurrent runs, so do
not run two TDK commands on the same `TASK_ID` at the same time.

Immediately before the first persistent write, re-read every status, phase,
routing, and dependency input used for that mutation, and stop on any drift. A
cancel before the first write leaves the project untouched. A crash after writes
begin leaves whatever was written; `plan.md` is the source of truth for what to
recover, and the F3 gate below is the entry point.

Step 6A is the one exception to the sentence above. Its Git side effects — a branch in each affected
sub-workspace repository plus `git-map.md` — happen before the remaining cancel points, so a later cancel
does not leave the project untouched. Those side effects are reclaimed by the resume and adopt paths of
`tdk-branch-preflight` on the next run, never by rolling back or deleting a branch. Do not delete a branch to
restore the untouched state. Step 6A re-reads the Mutation Precondition inputs above before it writes
`git-map.md`.

## Step 3 - Parse Phases Table

Run:

```bash
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR/.specify/scripts/ts" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR/.specify/scripts/ts" && bun src/commands/util/parse-phases-table.ts "{FEATURE_DIR}/plan.md" --json)
' -- "<agent-resolved-project-root>"
```

Parse JSON output. If exit code 1, report errors and STOP.

JSON shape: `{ "phases": [{ "number": 1, "file": "phase-01-x.md", "fileLabel": "...", "status": "todo", "blocks": [], "blockedBy": [], "rowLineNumber": 11 }], "errors": [] }`

Phase frontmatter sync CLI, called before plan.md write at every status transition:

```bash
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR/.specify/scripts/ts" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR/.specify/scripts/ts" && bun src/commands/util/update-phase-frontmatter-status.ts "{phasePath}" {status})
' -- "<agent-resolved-project-root>"
```

Update phase status in plan.md table:

```bash
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -d "$PROJECT_DIR/.specify/scripts/ts" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR/.specify/scripts/ts" && bun src/commands/util/update-phase-status.ts "{FEATURE_DIR}/plan.md" {phaseNumber} {status})
' -- "<agent-resolved-project-root>"
```

If `## Phases` section is missing, STOP with `"plan.md has no ## Phases table section. Regenerate with /tdk-plan."`. Store `rows = result.phases` sorted ascending by `row.number`.

## Step 4 - F3 Recovery Gate

In every mode — parallel waves, `--serial`, and `--phase NN` — before resolving selected targets or entering execution, scan all rows:

```text
for each row in rows:
  if row.status === 'in_progress':
    EMIT: "Phase NN currently in_progress. Likely previous run interrupted."
    ask explicit recovery action before any mutation
```

Use AskUserQuestion with Retry this phase, Mark done, Mark skipped, and Cancel. Ask about one stale row per AskUserQuestion call, lowest row first, and never batch rows into one call: what the next question says depends on this answer. Each answer only writes this row's status (Retry this phase writes `todo`); none of them executes a row, and the next step below happens after every other stale row has been answered. The description of Retry this phase, Mark done, and Mark skipped must state what the run does next. Without --phase: it continues through the remaining phases — by default in parallel waves, stopping when every `todo` row left has an unsatisfied blocker; with --serial in row order, stopping at the first `todo` row whose blocker is unfinished. With --phase NN when this row is phase NN: Retry this phase runs it if its blockers are done or skipped; Mark done and Mark skipped end the run with nothing executed. With --phase NN when this row is another phase: the answer only changes this row; then phase NN runs if it is `todo` and its blockers are done or skipped, the run ends with nothing executed if phase NN is already done or skipped, otherwise the run STOPs. The description of Cancel must say that to run only this phase after recovering it, the user cancels and reruns with --phase {row.number}, and that any other stale row is still asked. Recovery writes MUST use the same order as normal status transitions: `update-phase-frontmatter-status.ts "{phasePath}" {todo|done|skipped}` first, then `update-phase-status.ts "{FEATURE_DIR}/plan.md" {row.number} {todo|done|skipped}`. After any recovery write, re-run `parse-phases-table.ts` and restart this scan before proceeding.

For an `in_progress` spike, validate the phase file before showing recovery.
Never offer direct `Mark done` or `Mark skipped`, because either would bypass
the spike decision gate. Offer Retry experiment, Resume decision gate when a
non-pending `## Spike Result` exists, Replan, and Cancel. Approval/replan then
follows the spike lifecycle in `phase-execution.md`. Retry experiment follows the same next-step cases as Retry this phase. Resume decision gate runs that gate on this row now, then the run continues under those cases unless the gate STOPs. Cancel carries the same --phase {row.number} hint.

On phase-work failure during execution, emit: `"Phase NN left in_progress. Recover it with /tdk-implement {TASK_ID} --phase NN {RERUN_FLAGS}."`

Parallel mode runs this same gate, with the same two recovery writes, before it selects any wave, so no stale row ever reaches a wave. After recovery it writes every status through the single `transition-phase-status` call defined in `parallel-phase-orchestration.md`.

## Step 5 - Resolve Target Rows

After parsing rows and completing global F3 recovery, build:

```text
phaseByNumber = new Map(rows.map(row => [row.number, row]))
TARGET_ROWS = PHASE_FILTER_PRESENT
  ? rows.filter(row => row.number === PHASE_FILTER)
  : rows
PHASE_FILTER_PRESENT ? rows.filter(row => row.number === PHASE_FILTER) : rows
```

If `PHASE_FILTER` is set and no matching row exists, STOP with `No phase found for --phase {PHASE_FILTER}.`

If selected row is `done`, `skipped`, `blocked`, or `cancelled`, report no runnable selected phase and STOP without mutation.

Dependency checks must read blocker rows from `phaseByNumber.get(id)`. Missing blockers or blockers with status other than `done` / `skipped` stop execution. Do not auto-run dependencies for selected mode.

## Step 6 - Execution Preview

The preview line and how to print it are in `SKILL.md` Step 6. The invocation already chose the scope, so this step asks the user nothing. The preview is read-only.

Step 4 has already recovered every stale `in_progress` row in every mode, so the preview never stops on one. A frontmatter/table mismatch on a `todo` row is left to routing preflight, which STOPs before any status mutation.
