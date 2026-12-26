---
name: tdk-epic-prd
description: "EPIC-ONLY product alignment and slice-map step after tdk-discovery; writes tracker-neutral epic PRD artifacts without minting requirements"
argument-hint: "<epic-id> [--force] [--interview] [--review | --no-review]"
metadata:
  version: "1.0.4"
---

# tdk-epic-prd

Create bounded epic PRD context after `/tdk-discovery` and before child
`/tdk-specify` commands.

Triggers:

```text
/tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review]
```

## Boundary Declaration

This command is **EPIC-ONLY** and tracker-neutral. It is product alignment for a
broad epic; it is **not requirement authority**.

**This command produces:**
- Epic dashboard at `{FEATURE_DIR}/index.md`
- Epic PRD stage manifest at `{FEATURE_DIR}/epic-prd.md`
- `epic-prd/prd.md`
- `epic-prd/slice-map.md`
- `epic-prd/open-questions.md`

**This command does not create `spec.md`, plans, HLD artifacts, task breakdown
artifacts, code, tracker issues, product-memory updates, or requirement IDs.**

Only child `spec.md` artifacts mint `UR-*`, `FR-*`, and `SC-*`. Epic PRD slice
keys are slugs and must not mint `FS-*`.

Feature-sized work skips epic PRD and starts at `/tdk-specify`.

## Skill References

Load before writing any epic PRD file:
- `references/epic-prd-output-contract.md`
- `references/epic-prd-quality-guidelines.md`
- `${CLAUDE_SKILL_DIR}/references/shared/interview-alignment-protocol.md` when `--interview` is set
- `${CLAUDE_SKILL_DIR}/references/shared/epic-review-panel.md` on every run, `--no-review`
  included: Step 5.2 runs its `## Memory Status` block, Step 5.7 follows it for
  the review panel, and its `## Review Log` defines the session that
  `--no-review` still writes

Agent names are plugin-qualified (`<plugin>:<agent>`); if the runtime lists the agent without the plugin prefix, use the bare name.

### Scripts and templates

In `references/*.md`, including the copies under `references/shared/`,
`<tdk-script:REL>`, `<tdk-template:NAME>` and `<tdk-shared:NAME>` mean the
path in this table; substitute it before reading a file or running a command.
Run every script from the project root with Node 22 or newer, never from the
script directory.

| Placeholder | Path |
|---|---|
| `<tdk-script:commands/routing/phase-delegates.js>` | `${CLAUDE_PLUGIN_ROOT}/scripts/commands/routing/phase-delegates.js` |
| `<tdk-script:commands/util/memory-gate.js>` | `${CLAUDE_PLUGIN_ROOT}/scripts/commands/util/memory-gate.js` |
| `<tdk-script:commands/feature/status.js>` | `${CLAUDE_PLUGIN_ROOT}/scripts/commands/feature/status.js` |
| `<tdk-script:commands/util/update-phase-frontmatter-status.js>` | `${CLAUDE_PLUGIN_ROOT}/scripts/commands/util/update-phase-frontmatter-status.js` |
| `<tdk-script:commands/util/update-phase-status.js>` | `${CLAUDE_PLUGIN_ROOT}/scripts/commands/util/update-phase-status.js` |
| `<tdk-script:commands/util/validate-phase-file.js>` | `${CLAUDE_PLUGIN_ROOT}/scripts/commands/util/validate-phase-file.js` |
| `<tdk-shared:epic-review-panel.md>` | `${CLAUDE_SKILL_DIR}/references/shared/epic-review-panel.md` |
| `<tdk-shared:review-orchestration.md>` | `${CLAUDE_SKILL_DIR}/references/shared/review-orchestration.md` |
| `<tdk-shared:phase-execution.md>` | `${CLAUDE_SKILL_DIR}/references/shared/phase-execution.md` |
| `<tdk-shared:gates.md>` | `${CLAUDE_SKILL_DIR}/references/shared/gates.md` |
| `<tdk-shared:code-reviewer-agent.md>` | `${CLAUDE_SKILL_DIR}/references/shared/code-reviewer-agent.md` |
| `<tdk-template:epic-prd/epic-prd.md.tpl>` | `${CLAUDE_SKILL_DIR}/references/templates/epic-prd/epic-prd.md.tpl` |
| `<tdk-template:epic-prd/prd.md.tpl>` | `${CLAUDE_SKILL_DIR}/references/templates/epic-prd/prd.md.tpl` |
| `<tdk-template:epic-prd/slice-map.md.tpl>` | `${CLAUDE_SKILL_DIR}/references/templates/epic-prd/slice-map.md.tpl` |
| `<tdk-template:epic-prd/open-questions.md.tpl>` | `${CLAUDE_SKILL_DIR}/references/templates/epic-prd/open-questions.md.tpl` |

Templates: for each template file, read the consumer override
`<project root>/.specify/templates/epic-prd/<same file>` when it exists, else the
plugin copy in this table. When neither exists, stop with an error; never write
from an empty template.

Confirmation stops: Step 5.2 (the impact table, its rerun after an interview
mismatch included) and Step 5.7 (the third-session question and the panel
decision) stop the turn under `## User Decision` of the review panel
reference. For that rule, this skill's validate-output and report steps are:
create or update the generated dashboard section of `{FEATURE_DIR}/index.md`
as `## Epic Dashboard` in `references/epic-prd-output-contract.md` defines,
then Step 6 and Step 7. After the reply is applied, update only the readiness
and the next command in that dashboard section and rerun Step 6 and Step 7, then
resume where the stop left off; after the panel decision or a declined
third-session question, that is Step 8.

## Error Recovery

| Situation | Action |
|---|---|
| Any required discovery artifact is missing | STOP before writing. Tell the user to run `/tdk-discovery <epic-id> <brief\|file>` first. |
| `epic-prd/index.md` exists and `epic-prd.md` is missing | STOP with `legacy layout detected`; tell the user to rerun with `--force` or recreate the test epic. do not auto-migrate. |
| `epic-prd.md` exists and `--force` is not set | STOP unless `--interview` is replaying existing PRD artifacts or `--review` is set. |
| `--review` is combined with `--force`, `--no-review`, or `--interview` | STOP before any artifact is read or written, with the combination message of Step 2. |
| `--review` is set and any of the four epic PRD files is missing | STOP without writing: `--review needs the complete epic PRD set. Run /tdk-epic-prd <epic-id> first.` |
| `--force` is set | Regenerate exactly the four epic PRD files in the new layout. Do not archive or migrate prior files; only the existing `## Review Log` and the existing Blocking Questions the user has not cleared are carried forward (Step 5). |
| `--interview` is set and all four PRD files exist | Set `PRD_REPLAY_INTERVIEW=true` and run interview replay against the current artifacts. |
| `--interview` is set and PRD files do not exist | Generate draft PRD artifacts, then interview them before validation. |

Recovery stays inside the same four epic PRD files. No `interview.md`, tracker
record, requirement ID, spec, plan, HLD, or task file may be created.

## Execution Steps

### Step 0 - Validate Epic ID

Invoke `tdk-validate-task-id` with `$ARGUMENTS` and host skill name
`/tdk-epic-prd`. If STOP -> halt execution.

Store: `TASK_ID`, `TASK_ID_SOURCE`.

### Step 1 - Load Project Context

Invoke `tdk-load-project-context` with validated `TASK_ID` and:

```text
require_feature_dir:false
require_prefix_validation:false
```

Store: `PROJECT_CONTEXT`.

### Step 1.5 - Resolve Feature Directory

Determine paths from `PROJECT_CONTEXT` and validated `TASK_ID`:

- `SPECS_ROOT` = project's `.specify` root
- `FOLDER` = parsed from `TASK_ID` prefix folder or `PROJECT_CONTEXT.featureEnv.defaultFolder` fallback `feature`
- `TICKET_ID` = parsed ticket identifier, e.g. `tdk-001`
- `FEATURE_DIR` = `$SPECS_ROOT/$FOLDER/$TICKET_ID`

Do not create `FEATURE_DIR` yet. Epic PRD requires existing discovery artifacts.

Store: `SPECS_ROOT`, `FOLDER`, `TICKET_ID`, `FEATURE_DIR`.

### Step 2 - Parse Flags

Supported flags:

- `--force`
- `--interview`
- `--review`
- `--no-review`

Unknown flags STOP before any file is read or written. Report:

```text
Unknown flag: <flag>. Usage: /tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review]
```

If a positional argument other than the epic ID remains after flag parsing, STOP
and show the same usage. This command reads discovery artifacts; it does not
accept a separate brief.

If `--force` is present, set `FORCE_PRD=true`.
If `--interview` is present, set `INTERVIEW_PRD=true`.
If `--review` is present, set `REVIEW_PRD=true`.
If `--no-review` is present, set `NO_REVIEW_PRD=true`.

`--review` reviews the existing epic PRD set without regenerating it.
`--no-review` skips only the review panel of Step 5.7. When `--review` appears
together with `--force`, `--no-review`, or `--interview`, STOP before any file is
read or written and report:

```text
--review runs alone: it cannot be combined with --force, --no-review, or --interview. Run them one at a time.
```

### Step 3 - Require Discovery Artifacts

Before writing epic PRD artifacts, require:

```text
discovery.md
discovery/problem.md
discovery/personas.md
discovery/mvp-scope.md
```

If any file is missing, STOP before writing with:

```text
Epic PRD requires existing discovery artifacts. Run /tdk-discovery <epic-id> <brief|file> first.
```

Read the four discovery files as context. Discovery remains context; it is not
requirement authority.

### Step 4 - Prepare Epic PRD Directory

Set:

```text
PRD_DIR="$FEATURE_DIR/epic-prd"
```

If `epic-prd/index.md` exists and `epic-prd.md` is missing, STOP with:

```text
legacy layout detected: epic-prd/index.md is from the old nested-manifest layout. Re-run with --force to regenerate epic PRD in the new layout, or recreate the test epic. TDK does not auto-migrate old epic-prd/index.md content.
```

If all four epic PRD files exist and `INTERVIEW_PRD=true` and `FORCE_PRD` is not
true, set `PRD_REPLAY_INTERVIEW=true`.

If `epic-prd.md` exists and none of `FORCE_PRD`, `PRD_REPLAY_INTERVIEW`, or
`REVIEW_PRD` is true, STOP with:

```text
Epic PRD already exists. Re-run with --force only when you intend to replace epic PRD artifacts, or use --interview to replay alignment against the existing PRD.
```

If `PRD_REPLAY_INTERVIEW=true` or `REVIEW_PRD=true`, verify `epic-prd/` contains exactly:

```text
epic-prd/prd.md
epic-prd/slice-map.md
epic-prd/open-questions.md
```

Also require sibling `epic-prd.md`. If any file is missing or any extra file
exists in `epic-prd/`, STOP before interviewing or reviewing. With
`REVIEW_PRD=true`, a missing file STOPs with:

```text
--review needs the complete epic PRD set. Run /tdk-epic-prd <epic-id> first.
```

When neither `PRD_REPLAY_INTERVIEW` nor `REVIEW_PRD` is true, create the directory:

```bash
mkdir -p "$FEATURE_DIR/epic-prd"
```

### Step 5 - Write Epic PRD Artifacts

If `PRD_REPLAY_INTERVIEW=true` or `REVIEW_PRD=true`, skip generation and read the
existing four files.

If `FORCE_PRD=true` and `epic-prd.md` exists, read its `## Review Log` before
anything is overwritten and copy it verbatim into the new `epic-prd.md`. When
this run writes `epic-prd/open-questions.md` over an existing one, read its
`## Blocking Questions` before it is overwritten and carry them into the new
file as `## Review And No-Review Flags` of the review panel reference defines.

Load `references/epic-prd-output-contract.md` and
`references/epic-prd-quality-guidelines.md`, then write exactly:

```text
epic-prd.md
epic-prd/prd.md
epic-prd/slice-map.md
epic-prd/open-questions.md
```

Use the templates of `### Scripts and templates` (consumer override first).
Derive content only from
discovery artifacts, project context, memory/constitution context when already
available, explicit user input from the optional interview, and the carried
Blocking Questions.

Do not create `spec.md`, requirement IDs, task files, HLD files, implementation
plans, source code, tracker records, product-memory updates, or any other PRD
file. Keep `slice-map.md` entries as slug slice keys and child spec seeds.

### Step 5.1 - Self-Review

Run the two-pass self-review in `references/epic-prd-quality-guidelines.md`
`## Self-Review` on the four epic PRD files.

- With `REVIEW_PRD=true`, run it report-only: each item it raises becomes a
  finding for the panel of Step 5.7, never an edit.
- With `PRD_REPLAY_INTERVIEW=true`, skip Step 5.1 and Step 5.2 here. They run
  after Step 5.5, followed by Step 5.7, only when the replay changed
  `slice-map.md` or the scope in `prd.md`.

### Step 5.2 - Impact Scan

Run the `## Memory Status` block of `${CLAUDE_SKILL_DIR}/references/shared/epic-review-panel.md`
once for this run; Step 5.7 reuses its result. Then scan impact as
`references/epic-prd-quality-guidelines.md` `## Impact Scan` describes, from docs
and config only.

Write the result into `epic-prd/slice-map.md`: the `Impact` cell of each slice
and the `## Impact Surface` table, added after the slice table when it is
missing. When the existing slice table has no `Impact` column and this run does
not regenerate it, keep the table as is and record impact by slice key in
`## Impact Surface` only. Write the answers to the three cross-epic questions
into the slice's `Depends on` and `prd.md` `## Risks And No-Gos`.

Show the table the way `tdk-specify/references/input-routing-and-mode-workflow.md`
`## Step 1.5: Impact Surface Detection` shows its impact table, but confirm it
under the stop rule of `## User Decision` in the review panel reference, not
through `AskUserQuestion`:

1. Write the table as scanned and this run's session, which `## User Decision`
   of the review panel reference defines for a stop before the panel, then print
   the table and stop the turn.
2. The next reply confirms the table or corrects labels. Apply the corrections,
   update that session, then resume at the next step of this run.
3. No reply keeps the written table and that session as written. The review
   panel of this run has then not run; `/tdk-epic-prd <epic-id> --review` runs
   it later.

When the table holds only fixed rows, because no sub-workspace, module, memory
domain, or in-flight work was found, print it and continue without stopping.

### Step 5.5 - Optional Interview Alignment Gate

If `INTERVIEW_PRD=true`, run the interview after draft PRD artifacts exist for
creation, or after the current artifacts are loaded for
`PRD_REPLAY_INTERVIEW=true`, and before validation:

1. Load `${CLAUDE_SKILL_DIR}/references/shared/interview-alignment-protocol.md`.
2. Read `epic-prd.md`, `epic-prd/prd.md`, `epic-prd/slice-map.md`, and `epic-prd/open-questions.md`.
3. When `high-level-design.md` exists in `FEATURE_DIR`, read the
   `| Slice | Blocking item | Proposal |` table in its `## Readiness Gate`. Ask
   about each row first, one at a time, before the regular questions.
4. Build an internal claim map from product objective, MVP appetite, no-gos,
   slice boundaries, build order, and blocking questions.
5. Ask 3-6 artifact-grounded questions, one at a time.
6. Classify each answer, including the answers about gate rows, as `aligned`,
   `mismatch`, or `unclear`.

Integration rules:

- `aligned`: leave artifacts unchanged unless a concise wording correction helps.
- `mismatch`: update only the relevant section in the four epic PRD files.
- `unclear`: add a recommended item under `## Blocking Questions` or
  `## Non-Blocking Questions`.
- An answer that resolves a Blocking Question removes it, except an item that
  needs a name and a reason (below).

Critical mismatch must be integrated or accepted as an open question before
completion. Persist durable decisions only. No `interview.md`; update only the four epic PRD files.

Named decisions: an answer may concern a Blocking Question, a pending item, or
a gate row of `high-level-design.md` that `## Disposition Mapping` of the review
panel reference marks as needing a name and a reason. Clear such a Blocking
Question or pending item only when the user names that item and gives a reason,
and, for a change to scope or to the slice set, only when the user names it to
dismiss or lower it or this interview makes the change, as `## User Decision` of
that reference defines. Then record the decision and the reason in `prd.md`
`## Risks And No-Gos`, remove the blocking question or pending item, and add a
`replay` session to `epic-prd.md` `## Review Log` whose `- Decisions:` line
records the item and the reason; Step 5.7 of the same replay writes into that
session. Without the name and the reason, the item stays. A gate row stays in
`high-level-design.md`: this replay records the answer, and the user clears the
row at HLD.

When an integrated `mismatch` changed `slice-map.md` or the scope in `prd.md`
during a replay, run Step 5.1, Step 5.2, then Step 5.7, as
`## When The Panel Runs` of the review panel reference describes.

When `--interview` creates the PRD, Step 5.2 ran before the interview. If an
integrated `mismatch` changed the slice set, a slice's scope, or the scope in
`prd.md`, rerun Step 5.2 for the changed slices before Step 5.7, under its
confirmation rule and with this run's `## Memory Status` result.

### Step 5.7 - Review Panel

Run this step whenever `## When The Panel Runs` of
`${CLAUDE_SKILL_DIR}/references/shared/epic-review-panel.md` says the panel runs for this run,
`--no-review` included: the flag changes what this step writes, not whether it
runs.

- Unless `NO_REVIEW_PRD=true`, run the review panel of that reference for stage
  `prd`. The reviewed artifacts are the four epic PRD files: `epic-prd.md`,
  `epic-prd/prd.md`, `epic-prd/slice-map.md`, and `epic-prd/open-questions.md`.
- Apply the settled dispositions only to those four files, through the PRD
  column of `## Disposition Mapping`.
- Write the session into `epic-prd.md` `## Review Log`, adding the section when
  it is missing.
- With `NO_REVIEW_PRD=true`, spawn no member, write the session in its
  `skipped by --no-review` form, and continue at Step 6 without stopping.

When the panel ran, the reply that settles its decision updates the same
session; `## Skill References` sets what runs around that stop. When the panel
leaves nothing to decide, `## User Decision` does not stop the turn; continue at
Step 6.

### Step 6 - Validate Output

Before completion, verify:

- `epic-prd.md` exists as the stage manifest.
- `{FEATURE_DIR}/index.md` exists as the epic dashboard.
- Only the three allowed detail files exist under `epic-prd/`.
- No `interview.md` or other extra epic PRD file exists.
- `epic-prd.md` links all three detail artifacts.
- `{FEATURE_DIR}/index.md` links `epic-prd.md`, states current stage, readiness, and next command.
- `slice-map.md` has at least one independently specifiable slice.
- No slice key is a catch-all such as "all features" or "entire MVP".
- `open-questions.md` separates Blocking Questions from Non-Blocking Questions.
- Blocking questions make the readiness gate not ready.
- When Step 5.2 stopped for its confirmation, Step 5.7 ran, or `--no-review`
  skipped it, `epic-prd.md` has `## Review Log` with the session of this run.
- Every earlier blocking item the user has not cleared is still in
  `open-questions.md` or on this run's `- Pending:` line, as
  `## Review And No-Review Flags` of the review panel reference defines.
- When Step 5.2 ran, `slice-map.md` has `## Impact Surface` with a label on every
  row and the `code-level collisions not checked` row, and its slice table has the
  `Impact` column after `Priority`, unless it is an older table without that
  column that this run did not regenerate.
- Settled review findings changed only the four epic PRD files.
- No `UR-*`, `FR-*`, `SC-*`, `FS-*`, tracker command, `spec.md`, HLD, task,
  plan, code, or product-memory update was created.

### Step 7 - Report Completion

Report:

- Epic PRD directory path
- Epic dashboard path: `index.md`
- Files written or updated
- Interview alignment: `creation`, `existing artifact`, or `disabled`
- Blocking question count
- Review panel: `ran`, `skipped by --no-review`, `pending` while a
  confirmation stop of this run waits for its reply (name that confirmation),
  or not run because the replay changed nothing; when it ran, the status of each
  member, the count per disposition, and the pending items
- Readiness for `/tdk-epic-hld <epic-id>` when blocking questions are empty, and for child `/tdk-specify <child-id> "<slice seed>"` only after downstream breakdown creates seeds; while this run has pending review items or a waiting confirmation, name `Answer the pending confirmation` as the next step, as Step 8 does

### Step 8 - Recommend Next Step

Use `AskUserQuestion` with header "Next Step" after reporting completion:

| Option | Action |
|--------|--------|
| `/tdk-epic-hld {TASK_ID}` (Recommended when blocking question count is 0) | Invoke `/tdk-epic-hld {TASK_ID}` |
| `/tdk-epic-prd {TASK_ID} --interview` | Invoke `/tdk-epic-prd {TASK_ID} --interview` to resolve or confirm PRD alignment before HLD |
| End session | Stop |

If blocking question count is greater than 0, mark `/tdk-epic-prd {TASK_ID} --interview` as the recommended option and do not invoke HLD unless the user explicitly selects it after acknowledging the readiness gate.

When the blocking question count is 0 but this run's `## Review Log` session has
pending items, or a confirmation stop of this run is still waiting, do not mark
`/tdk-epic-hld {TASK_ID}` as recommended: offer `Answer the pending confirmation`
in its place, marked as the recommended option. Selecting it prints the open
confirmation and the pending items again and stops the turn; the reply is then
handled as the stop that asked it. The gate of `epic-prd.md` does not change.
The next command of the dashboard follows the same rule.
