---
name: tdk-task-breakdown
description: "Generate parent epic child-spec-seed breakdown artifacts from epic PRD plus /tdk-epic-hld context. Use before child /tdk-specify loops."
metadata:
  version: "1.0.8"
---

# tdk-task-breakdown

Create parent epic child-spec-seed Markdown from epic PRD and epic HLD context.

## User Input

```text
$ARGUMENTS
```

Trigger: `/tdk-task-breakdown <epic-id> [--force]`

## Boundary Declaration

**This command produces:**
- Epic dashboard update at `{FEATURE_DIR}/index.md`
- Task-breakdown stage manifest at `{FEATURE_DIR}/tasks-breakdown.md`
- Markdown child spec seed artifacts under `{FEATURE_DIR}/tasks-breakdown/`
- `tasks-breakdown/task-NNN-{slice}.md` files

**This command does NOT:**
- Create child `spec.md` files (use `/tdk-specify <child-id> "<seed>"`)
- Clarify child specs (use child `/tdk-clarify`)
- Create implementation plans (use child `/tdk-plan`)
- Implement code (use child `/tdk-implement`)
- Create GitHub, GitLab, Backlog, or other tracker issues
- Call external tracker APIs or CLIs in its own steps (opt-in sync is the separate `tdk-tracker-sync` skill)
- Mint `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifiers

Core output is tracker-neutral child spec seed Markdown. Child specs are the
implementation units after this stage.

## Skill References

Load before deriving any breakdown content:
- `references/task-breakdown-output-contract.md`
- `.specify/_shared/skills/dependency-graph-section.md`

## Execution Steps

### Step 0 - Validate Epic ID

Invoke `tdk-validate-task-id` with `$ARGUMENTS` and host skill name `/tdk-task-breakdown`.
If STOP, halt execution.

Store: `TASK_ID`, `TASK_ID_SOURCE`.

### Step 0.1 - Load Project Context

Invoke `tdk-load-project-context` with validated `TASK_ID`.

Store: `PROJECT_CONTEXT`, `FEATURE_DIR`.

### Step 1 - Read Epic PRD

Require and read:

```text
{FEATURE_DIR}/epic-prd.md
{FEATURE_DIR}/epic-prd/prd.md
{FEATURE_DIR}/epic-prd/slice-map.md
{FEATURE_DIR}/epic-prd/open-questions.md
```

If any file is missing, STOP before writing and tell the user to run
`/tdk-epic-prd {TASK_ID}` first.

### Step 1.5 - Require Epic HLD Context

Require `{FEATURE_DIR}/high-level-design.md` and read the artifacts it
lists. If it is missing, STOP and tell the user to run `/tdk-epic-hld {TASK_ID}`
first.

HLD is parent design context only: it sharpens boundaries, dependencies,
assumptions, risks, and child spec seed wording. It is not requirement authority.

### Step 2 - Parent Readiness Gates

STOP before writing any file when:

- `epic-prd/open-questions.md` has any item under `## Blocking Questions`.
- `epic-prd/slice-map.md` has no independently specifiable slice.
- `epic-prd/slice-map.md` contains catch-all slices such as "all features",
  "entire MVP", or "whole epic".
- `high-level-design.md` does not mark the HLD set ready for task breakdown.

Read `## Readiness Gate` in `high-level-design.md` to apply the last condition:

- A `Verdict: FAIL` line, or an unchecked `Ready for /tdk-task-breakdown` box: STOP under that
  condition and print the fix command the gate records, when it records one.
- `Verdict: CONCERNS` with the box checked: continue, and print a warning that lists each concern
  the gate records with its slice key.
- `Verdict: PASS` with the box checked: continue.
- No `Verdict:` line: this is a legacy HLD. Decide readiness from the box alone, warn that the
  HLD has no readiness verdict, and suggest `/tdk-epic-hld {TASK_ID} --review`. Recognize a legacy HLD by the
  missing `Verdict:` line, not by the heading, which older HLDs already have.

Warn, without stopping, when `epic-prd.md` or `high-level-design.md` has no `## Review Log`, or when
the latest session of either log records `skipped by --no-review` or a `- Pending:` line other than `none`.

### Step 3 - Load Output Contract

Read `references/task-breakdown-output-contract.md` from this skill directory.

Use that reference as the single source of truth for:
- Output filenames
- Frontmatter schema
- Required sections
- Slice granularity rules
- Child spec seed rules
- Requirement-authority boundaries

### Step 4 - Extract Source Slices

From `epic-prd/slice-map.md`, extract slice keys, capability, actor, outcome,
dependencies, suggested child spec title, priority, and seed text. Also read the
`Impact` column and `## Impact Surface`. An older slice map without the `Impact`
column: read only `## Impact Surface`. Then read the impact `/tdk-epic-hld` refined
by slice key in the Breakdown Readiness Map of `high-level-design.md` and the
Dependency Map of `high-level-design/project-and-technical-overview.md`; when both
sources label the same item, the HLD label wins. A slice that none of these sources
names has no impact data: its seed carries no impact hint, and the Step 7 report
says so.

From HLD artifacts, extract only boundary, dependency, data/user flow,
interface, assumption, risk, and follow-up context that affects child spec seed
quality.

Do not invent file paths, APIs, database tables, owners, estimates, tracker
labels, or formal requirement IDs unless the epic PRD or HLD explicitly states
them as assumptions to validate.

### Step 5 - Derive Child Spec Seeds

Create one breakdown file for each independently specifiable slice:

- Each item must cite a source slice key.
- Each item must include source PRD/HLD references.
- Each item must include suggested `/tdk-specify <child-id> "<seed>"` text whose
  seed ends with the line `Seed ref: <epic-task-id>#<slice_key>`, where
  `<epic-task-id>` is `{TASK_ID}` (the category folder included when
  non-default) and `<slice_key>` is the item's source slice key.
- Each item must define boundary, dependencies, assumptions/risks, and what to
  clarify in the child spec.
- Each item must carry its slice's impact hints, when Step 4 found any, into
  `## Dependencies` and `## Assumptions And Risks`, and add one impact sentence to the seed
  text before the `Seed ref:` line, which stays the last line.
- Prefer fewer coherent child specs over fragmented one-line seeds.

Before writing, self-review every seed with `## Self-Review` in the output contract. List
each question it adds to `## Clarify In Child Spec` in the Step 7 report.

If a slice is too broad to become a child spec, STOP and tell the user to refine
the epic PRD slice map before writing output.

Then check the final seed set, after any grouping, for a dependency cycle as
`.specify/_shared/skills/dependency-graph-section.md` defines it. On a cycle, write no
file, the dashboard included, and take the first case that applies:

- The slice map already contains the cycle: STOP, print the `Dependency cycle:` line, name
  the slices, and tell the user to correct their dependencies with `/tdk-epic-prd {TASK_ID}`.
- The HLD's `## Slice Boundary Decisions` require the grouping that creates it: STOP, print
  the line, name the grouped slices, and tell the user to correct that decision with
  `/tdk-epic-hld {TASK_ID}`.
- This run chose the grouping: do not stop. Split the grouped seed and check again.

### Step 6 - Write Markdown Artifacts

If `tasks-breakdown/index.md` exists and sibling `tasks-breakdown.md` is missing,
STOP with:

```text
legacy layout detected: tasks-breakdown/index.md is from the old nested-manifest layout. Re-run with --force to regenerate task breakdown in the new layout, or recreate the test epic. TDK does not auto-migrate old tasks-breakdown/index.md content.
```

Create or update only:
- `{FEATURE_DIR}/tasks-breakdown.md`
- `{FEATURE_DIR}/tasks-breakdown/task-NNN-{slice}.md`

Do not write `tasks.md`, child `spec.md`, plan files, tracker config, or
implementation files.

`tasks-breakdown.md` is the authoritative manifest for the current generated
set. Consumers and agents must read the child spec seed files listed in the
stage manifest, not glob every file in `tasks-breakdown/`.

Write `## Dependency Graph` in `tasks-breakdown.md` from the seed table of the same run.

### Step 6.5 - Update Epic Dashboard

Update the generated task-breakdown section in `{FEATURE_DIR}/index.md`. Link
the `tasks-breakdown.md` stage manifest and its `## Dependency Graph` section
without copying the graph, summarize seed count and tracker boundary (this
skill's own steps never create tracker issues; opt-in sync is the
`tdk-tracker` plugin), and show the next command for child `/tdk-specify`. Preserve
user-owned content outside generated sections. Replace an existing generated
task-breakdown section only after confirmation or when `--force` is supplied.

### Step 7 - Report Results

Report:
- Number of child spec seed files written
- The wave list and the longest chain from `## Dependency Graph`
- Relative paths for `{FEATURE_DIR}/index.md`, `tasks-breakdown.md`, and each seed file
- Reminder: child specs start with `/tdk-specify <child-id> "<seed>"`
- Reminder: `/tdk-status {TASK_ID}` shows, at any time, which seeds are finished, ready, or waiting, and what to do next
- Reminder: this skill's own steps never create tracker issues; opt-in sync is the `tdk-tracker` plugin
- Readiness: the verdict read in Step 2 (`PASS`, `CONCERNS`, or `legacy HLD`) with each concern and its slice key
- Review Log: the Step 2 warning, when `## Review Log` is missing or its latest session was skipped by `--no-review` or has pending items
- Seed self-review: the questions added to `## Clarify In Child Spec`, by seed file, and a note when the slice map has no impact data

Tracker handoff (after the report above):
- When `tracker` is present in the project config (TRACKER_CONFIG or TRACKER_CONFIG_ERROR is set) and `tdk-tracker-sync` is in the live skill catalog, print `Tracker: /tdk-tracker-sync {TASK_ID}`. Otherwise print nothing about trackers. Do not check or report the declaration here; `/tdk-tracker-sync` does that.
- When that line is printed and the declaration clearly asks for automatic sync (for example "sync automatically"), finish this skill first: write as reply text, exactly as you would if the run ended here, every part of the report above that the user has not been shown yet, and always that `Tracker:` line as the last line. Reasoning is not shown to the user and does not count. Then, in that same reply, after that text, invoke `/tdk-tracker-sync {TASK_ID}` as a separate skill. The sync reports only its own work, so anything not written before the call is lost; it is a handoff, not a step of this skill. When the wording is unclear, do not sync automatically.

Step 8 asks its question after this handoff, so an automatic sync of the epic
finishes before any child `/tdk-specify` starts.

### Step 8 - Recommend Next Step

Use `AskUserQuestion` with header "Next Step" after reporting results:

| Option | Action |
|--------|--------|
| Start first child `/tdk-specify` (Recommended) | Read the first seed in `tasks-breakdown.md` whose `Depends on` names no other seed, then invoke its suggested `/tdk-specify <child-id> "<seed>"` command exactly |
| Choose a different child seed | Stop and tell the user to choose one seed file from `tasks-breakdown.md`; do not infer a different child order |
| End session | Stop |

## Quality Gates

- [ ] Epic PRD artifacts exist before any write
- [ ] Epic HLD artifacts exist before any write
- [ ] `epic-prd/open-questions.md` has no blocking questions
- [ ] `references/task-breakdown-output-contract.md` was loaded
- [ ] Only `{FEATURE_DIR}/index.md`, `tasks-breakdown.md`, and `tasks-breakdown/task-NNN-{slice}.md` were written
- [ ] Every seed cites a source slice key and PRD/HLD refs
- [ ] The seed set has no dependency cycle, and `## Dependency Graph` matches the seed table
- [ ] No `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifiers were minted
- [ ] No child spec, plan, code, tracker API, or tracker CLI call was made by this skill's own steps
