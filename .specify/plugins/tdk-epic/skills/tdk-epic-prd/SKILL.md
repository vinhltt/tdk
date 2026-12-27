---
name: tdk-epic-prd
description: "EPIC-ONLY product alignment and slice-map step after tdk-discovery; writes tracker-neutral epic PRD artifacts without minting requirements"
argument-hint: "<epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]"
metadata:
  version: "1.0.6"
---

# tdk-epic-prd

Create bounded epic PRD context after `/tdk-discovery` and before child
`/tdk-specify` commands.

Triggers:

```text
/tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]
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
- `.specify/_shared/skills/interview-alignment-protocol.md` when `--interview` is set
- `.specify/_shared/skills/epic-review-panel.md` on every run, `--no-review`
  included: Step 5.2 runs its `## Memory Status` block, Step 5.7 follows it for
  the review panel, and its `## Review Log` defines the session that
  `--no-review` still writes

Confirmation stops: Step 5.2 (the impact table, and its rerun after an interview
mismatch when that changes the table) and Step 5.7 (the third-session question and the panel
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
| `--force` is set | Regenerate exactly the four epic PRD files in the new layout. Do not archive or migrate prior files; only the existing `## Review Log`, the interview decisions it records, and the existing Blocking Questions the user has not cleared are carried forward (Step 5). |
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
- `--judge`, `--no-judge`

Unknown flags STOP before any file is read or written. Report:

```text
Unknown flag: <flag>. Usage: /tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]
```

If a positional argument other than the epic ID remains after flag parsing, STOP
and show the same usage. This command reads discovery artifacts; it does not
accept a separate brief.

If `--force` is present, set `FORCE_PRD=true`.
If `--interview` is present, set `INTERVIEW_PRD=true`.
If `--review` is present, set `REVIEW_PRD=true`.
If `--no-review` is present, set `NO_REVIEW_PRD=true`.
If `--judge` or `--no-judge` is present, set `JUDGE_FLAG` for the judge consults of
the interview and of the review panel; never echo it or mention its absence. STOP before any file is read or
written when both are present, with `--judge and --no-judge are mutually exclusive.`,
or when either is present with `--no-review` and without `--interview`, so that neither
consult can run, with
`--judge and --no-judge need --interview or the review panel.`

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

If `INTERVIEW_PRD=true` and `FORCE_PRD` is not true, and some but not all four
epic PRD files exist, STOP without writing:

```text
--interview needs the complete epic PRD set or none of it. Missing: <files>. Re-run /tdk-epic-prd <epic-id> --force --interview to regenerate it.
```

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
Use the `(interview)` entries of the old `## Review Log` as input for the new
files, as the same section defines: a decision the user made in an interview is
never dropped silently because discovery still says the old thing.

Load `references/epic-prd-output-contract.md` and
`references/epic-prd-quality-guidelines.md`, then write exactly:

```text
epic-prd.md
epic-prd/prd.md
epic-prd/slice-map.md
epic-prd/open-questions.md
```

Use templates from `.specify/templates/epic-prd/`. Derive content only from
discovery artifacts, project context, memory/constitution context when already
available, explicit user input from the optional interview, the recorded `(interview)`
decisions, and the carried Blocking Questions.

Do not create `spec.md`, requirement IDs, task files, HLD files, implementation
plans, source code, tracker records, product-memory updates, or any other PRD
file. Keep `slice-map.md` entries as slug slice keys and child spec seeds.

### Step 5.1 - Self-Review

Run the two-pass self-review in `references/epic-prd-quality-guidelines.md`
`## Self-Review` on the four epic PRD files.

- With `REVIEW_PRD=true`, run it report-only: each item it raises becomes a
  finding for the panel of Step 5.7, never an edit.
- With `PRD_REPLAY_INTERVIEW=true`, skip Step 5.1 and Step 5.2 here. After Step
  5.5, Step 5.1 runs when the replay changed any of the four files, and Step 5.2
  and Step 5.7 run only when it changed `slice-map.md` or the scope in `prd.md`.

### Step 5.2 - Impact Scan

Run the `## Memory Status` block of `.specify/_shared/skills/epic-review-panel.md`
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

1. Load `.specify/_shared/skills/interview-alignment-protocol.md`.
2. Read `epic-prd.md`, `epic-prd/prd.md`, `epic-prd/slice-map.md`, and `epic-prd/open-questions.md`.
3. When this run created or regenerated the PRD, open this run's session, or
   update the one Step 5.2 opened, as `## User Decision` of the review panel
   reference defines for an interview, then run the dashboard update and Step 6.
   A replay writes nothing yet.
4. Collect the must-settle items for the first turn of the protocol:
   - when `high-level-design.md` exists in `FEATURE_DIR`, every row of the
     `| Slice | Blocking item | Proposal |` table in its `## Readiness Gate`;
   - every question under `## Blocking Questions`;
   - every item on the `- Pending:` line of the latest session of `## Review Log`
     that needs a name and a reason, or is marked `(split)`.
   List an item that appears in more than one of these places once.
5. Build an internal claim map from product objective, MVP appetite, no-gos,
   slice boundaries, and build order.
6. Ask 3-6 artifact-grounded questions in the turns of the protocol. The sources
   for recommended answers and the judge consult are the four discovery files,
   project context, memory, and constitution.
7. Classify each answer, including the answers about must-settle items, as
   `aligned`, `mismatch`, or `unclear`.

Integration rules:

- `aligned`: leave artifacts unchanged unless a concise wording correction helps.
- `mismatch`: update only the relevant section in the four epic PRD files.
- `unclear`: add a recommended item under `## Blocking Questions` or
  `## Non-Blocking Questions`. An unanswered must-settle item stays where it is
  instead.
- An answer that resolves a Blocking Question removes it, except an item that
  needs a name and a reason (below).
- Record each integrated `mismatch` and each answered Blocking Question as an
  `(interview)` entry on the `- Decisions:` line of this run's session, as
  `## Review Log` of the review panel reference defines, so `--force` can keep it.

Critical mismatch must be integrated or accepted as an open question before
completion. Persist durable decisions only. No `interview.md`; update only the four epic PRD files.

Named decisions: an answer may concern a Blocking Question, a pending item, or
a gate row of `high-level-design.md` that `## Disposition Mapping` of the review
panel reference marks as needing a name and a reason. Clear such a Blocking
Question or pending item only when the user names that item and gives a reason,
and, for a change to scope or to the slice set, only when the user names it to
dismiss or lower it or this interview makes the change, as `## User Decision` of
that reference defines. Then record the decision and the reason in `prd.md`
`## Risks And No-Gos`, remove the blocking question or pending item, and record
the item and the reason on the `- Decisions:` line of this run's session in
`epic-prd.md` `## Review Log`. Without the name and the reason, the item stays.
An item that is only `(split)` needs its name and a decision, and no reason; an
answer to its question is such a decision. A
gate row stays in `high-level-design.md`: this run records the answer. When this
run changed a slice or the scope, the user regenerates the HLD with
`/tdk-epic-hld <epic-id>` and clears the row by name in reply to its panel
decision. A row dismissed or lowered without such a change can also be cleared by
name through `/tdk-epic-hld <epic-id> --interview`.

One run has one session. Open a `replay` session only in a replay, and only when
this run has not opened a session yet; a create or `--force` run writes the
interview's decisions into the session Step 5.2 or item 3 above opened, and
Step 5.7 writes into that same session.

When the answers changed any of the four files, rerun Step 5.1 with the user's
answers winning over discovery. When an integrated `mismatch` changed
`slice-map.md` or the scope in `prd.md` during a replay, continue with Step 5.2,
then Step 5.7, as `## When The Panel Runs` of the review panel reference
describes.

When `--interview` creates the PRD, Step 5.2 ran before the interview. If an
integrated `mismatch` changed the slice set, a slice's scope, or the scope in
`prd.md`, rerun Step 5.2 for the changed slices before Step 5.7, with this run's
`## Memory Status` result. Stop for confirmation again only when the rerun adds or
removes an item or changes a label of the table the user confirmed; otherwise
write any changed note and continue.

### Step 5.7 - Review Panel

Run this step whenever `## When The Panel Runs` of
`.specify/_shared/skills/epic-review-panel.md` says the panel runs for this run,
`--no-review` included: the flag changes what this step writes, not whether it
runs.

- Unless `NO_REVIEW_PRD=true`, run the review panel of that reference for stage
  `prd`. The reviewed artifacts are the four epic PRD files: `epic-prd.md`,
  `epic-prd/prd.md`, `epic-prd/slice-map.md`, and `epic-prd/open-questions.md`.
- Apply the settled dispositions only to those four files, through the PRD
  column of `## Disposition Mapping`.
- Write the session into `epic-prd.md` `## Review Log`, adding the section when
  it is missing. When Step 5.2 or Step 5.5 already opened this run's session,
  write into that one.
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
- When Step 5.2 stopped for its confirmation, Step 5.5 opened a session, Step 5.7
  ran, or `--no-review` skipped it, `epic-prd.md` has `## Review Log` with the session of this run, and
  only one.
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
  or not run because the replay changed no slice and no scope; when it ran, the status of each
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
When `## Readiness Gate` of the review panel reference calls this stage
unreviewed, offer `/tdk-epic-prd {TASK_ID} --review` there instead, marked as the
recommended option. The next command of the dashboard follows the same rules.
