---
name: tdk-epic-hld
description: "Turn epic PRD artifacts into parent high-level design context before /tdk-task-breakdown, or check the design assumptions of an existing HLD with the user through --interview. Use after /tdk-epic-prd; child specs do not run HLD by default."
argument-hint: "<epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]"
metadata:
  version: "1.0.6"
---

# tdk-epic-hld

Produce parent epic high-level design (HLD) artifacts from `/tdk-epic-prd`
output before `/tdk-task-breakdown`.

## User Input

```text
$ARGUMENTS
```

Trigger: `/tdk-epic-hld <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]`

- `--force` skips the duplicate-directory prompt and takes the overwrite path.
  It never bypasses the epic PRD readiness gates.
- `--interview` asks the user about the assumptions and design decisions of the
  HLD (Step 6.2a). On an existing complete set, and without `--force`, it
  replays against the current files and regenerates nothing.
- `--review` runs the review panel on the existing HLD set without regenerating
  it, as `## Review And No-Review Flags` in
  `.specify/_shared/skills/epic-review-panel.md` defines.
- `--no-review` skips only the review panel, as the same section of that
  reference defines; self-review and impact refinement still run.
- `--judge` always consults the decision judge before the interview's option
  questions and after counsel in the review panel, and `--no-judge` never does.
  Both need `--interview` or the review panel.

## Boundary Declaration

**This command produces:**
- Epic dashboard update at `{FEATURE_DIR}/index.md`
- HLD stage manifest at `{FEATURE_DIR}/high-level-design.md`
- Five detail artifacts under `{FEATURE_DIR}/high-level-design/`: `requirement-overview.md`, `project-and-technical-overview.md`, `data-flow.md`, `screen-flow.md`, `decisions-and-risks.md`

**This command does NOT:**
- Create child `spec.md` files (use `/tdk-specify` from task-breakdown seeds)
- Create implementation plans (use `/tdk-plan` on a clarified child spec)
- Implement code (use `/tdk-implement`)
- Create portable child spec seeds (use `/tdk-task-breakdown`)
- Create GitHub, GitLab, Backlog, or other tracker issues, or call tracker APIs/CLIs
- Mint `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifiers

HLD is parent epic design context for safe decomposition. Child specs are the
requirement authority and do not run HLD by default.

## Skill References

Load before generating any artifact:
- `references/high-level-design-output-contract.md`
- `references/high-level-design-lenses.md`
- `references/high-level-design-skill-routing.md`
- `.specify/_shared/skills/epic-review-panel.md` on every run, `--no-review`
  included, because it also defines the gate and the Review Log written when the
  panel is skipped
- `.specify/_shared/skills/interview-alignment-protocol.md` when `--interview` is set

## Execution Steps

### Step 0 - Validate Epic ID

Invoke `tdk-validate-task-id` with `$ARGUMENTS` and host skill name `/tdk-epic-hld`.
If STOP, halt execution.

Store: `TASK_ID`, `TASK_ID_SOURCE`.

### Step 0.1 - Load Project Context

Invoke `tdk-load-project-context` with validated `TASK_ID`.

Store: `PROJECT_CONTEXT`, `FEATURE_DIR`.

### Step 0.2 - Parse Flags

Parse every argument after the epic ID before reading or writing any artifact:

| Flag | Sets |
|------|------|
| `--force` | `FORCE_HLD=true` |
| `--interview` | `INTERVIEW_HLD=true` |
| `--review` | `REVIEW_HLD=true` |
| `--no-review` | `NO_REVIEW_HLD=true` |
| `--judge`, `--no-judge` | `JUDGE_FLAG`; never echo it or mention its absence |

Check in this order and STOP at the first failure:

1. Any other flag stops with:

   ```text
   Unknown flag: <flag>. Usage: /tdk-epic-hld <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]
   ```

2. A positional argument after the epic ID stops with:

   ```text
   Unexpected argument: <argument>. Usage: /tdk-epic-hld <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]
   ```

3. `--review` together with `--force`, `--no-review`, or `--interview` stops with:

   ```text
   --review runs alone: it cannot be combined with --force, --no-review, or --interview. Run them one at a time.
   ```

4. `--judge` together with `--no-judge` stops with
   `--judge and --no-judge are mutually exclusive.`, and either of them with
   `--no-review` and without `--interview` stops with
   `--judge and --no-judge need --interview or the review panel.`

### Step 1 - Read Epic PRD

Require and read exactly these parent epic PRD artifacts:

```text
{FEATURE_DIR}/epic-prd.md
{FEATURE_DIR}/epic-prd/prd.md
{FEATURE_DIR}/epic-prd/slice-map.md
{FEATURE_DIR}/epic-prd/open-questions.md
```

If any file is missing, STOP before writing and tell the user to run
`/tdk-epic-prd {TASK_ID}` first.

### Step 2 - Epic PRD Readiness Gates

STOP before writing any file when:

- `epic-prd/open-questions.md` has any item under `## Blocking Questions`.
- `epic-prd/slice-map.md` has no independently specifiable slice.
- `epic-prd/slice-map.md` contains catch-all slices such as "all features",
  "entire MVP", or "whole epic".

These gates are never bypassable. `--force` does not override them.

Then, without stopping, read the `- Pending:` line of the latest session of
`## Review Log` in `epic-prd.md`. `## Review And No-Review Flags` in the panel
reference says which of its items this run carries into the gate. Name the other
items of that line in the Step 7 report as still pending at PRD; they do not
change the gate.

### Step 3 - Load Output Contract

Read `references/high-level-design-output-contract.md` from this skill directory.

Use that reference as the single source of truth for:
- Output filenames and directory
- `high-level-design.md` schema and per-artifact section schemas
- Epic PRD source mapping
- Slice-boundary and breakdown-readiness rules
- Requirement-authority rules
- Self-review and impact refinement rules

### Step 3.1 - Load Built-In HLD Lenses

Read `references/high-level-design-lenses.md` from this skill directory.

Use the built-in lenses to enrich parent epic design with slice boundaries,
quality attributes, security posture, data/API assumptions, user journey
touchpoints, and operability concerns. Lens findings may become assumptions,
risks, decisions, or follow-ups only.

### Step 3.2 - Load Optional HLD Skill Routing

Read `references/high-level-design-skill-routing.md` from this skill directory.

Resolve optional project routing from:

```text
{PROJECT_CONTEXT.docs.path}/custom-workflow/high-level-design-skill-routing.md
```

The missing HLD routing file is non-blocking; continue with built-in lenses when
it does not exist.

When routing exists, read matching consumer `SKILL.md` files as advisory design
lenses. Consumer HLD skills are advisory only: they may provide design notes,
risks, assumptions, or questions, but they must not write files, create
requirement IDs, invoke implementation skills, or change status.

Do not create `## Delegate Skills` in any HLD artifact. Do not write outside the
six contracted HLD artifacts.

### Step 4 - Extract Parent Design Context

From epic PRD artifacts, extract:

- product objective and scope boundaries from `prd.md`
- slice keys, boundaries, dependencies, and child spec seeds from `slice-map.md`
- blocking/non-blocking ambiguity from `open-questions.md`
- source discovery links from `epic-prd.md`

Do not invent file paths, APIs, database tables, owners, estimates, labels, or
formal requirement IDs. If the PRD or slice map is too vague for decomposition,
STOP and tell the user to rerun `/tdk-epic-prd {TASK_ID} --interview` or update
the epic PRD.

### Step 5 - Generate Artifacts

When `REVIEW_HLD=true` or Step 6 sets `HLD_REPLAY_INTERVIEW=true`, skip this
step: neither regenerates content. Write the generated content only after Step 6
has chosen update or overwrite and has read the old `## Review Log`.

Generate the six artifacts from the templates under
`.specify/templates/high-level-design/`, following the contract:

- Use epic PRD slice keys and source artifact references for traceability.
- Do not cite or mint `UR-*`, `FR-*`, `SC-*`, or `FS-*`.
- Optimize output for `/tdk-task-breakdown`: slice boundaries, dependencies,
  interfaces, data/user flow assumptions, design risks, and child spec seed
  impact.
- Fold lens and advisory consumer findings into existing artifact sections as
  assumptions, risks, decisions, or follow-ups only.
- Text-first; Mermaid optional.
- On a regenerate, use the `(interview)` entries of the old `## Review Log` as
  input, as `## Review And No-Review Flags` in the panel reference defines.

### Step 6 - Duplicate Directory Handling

Run this step before any write of Step 5, for every flag, `--review` included.

If `high-level-design/index.md` exists and sibling `high-level-design.md` is
missing, STOP with:

```text
legacy layout detected: high-level-design/index.md is from the old nested-manifest layout. Re-run with --force to regenerate HLD in the new layout, or recreate the test epic. TDK does not auto-migrate old high-level-design/index.md content.
```

When `{FEATURE_DIR}/high-level-design.md` exists, read its `## Review Log` and
the blocking table of its `## Readiness Gate` now, before update or overwrite
deletes anything, and keep both in this session for the carry rule of
`## Review And No-Review Flags` in the panel reference. When this run rewrites
the file, copy that log back verbatim as its last section, and write the carried
rows into the gate of the same write, as that section defines.

When `INTERVIEW_HLD=true` and `FORCE_HLD` is not true, look at the six contracted
HLD files before anything else in this step is decided:

- All six exist: set `HLD_REPLAY_INTERVIEW=true`. Regenerate nothing, do not ask
  update or overwrite, and read the six files.
- None exists: create the HLD, then interview it.
- Some exist: STOP without writing:

  ```text
  --interview needs the complete HLD set or none of it. Missing: <files>. Re-run /tdk-epic-hld <epic-id> --force --interview to regenerate it.
  ```

When `REVIEW_HLD=true`, regenerate nothing and do not ask update or overwrite.
Require all six contracted HLD files; when one is missing, STOP with:

```text
--review needs the complete HLD set. Run /tdk-epic-hld <epic-id> first.
```

Otherwise, if `{FEATURE_DIR}/high-level-design.md` or `{FEATURE_DIR}/high-level-design/` already exists:
- Without `--force`: ask the user (AskUserQuestion) whether to **update** or **overwrite**.
  - **update** = regenerate the skill-generated artifacts in place; do NOT delete the directory; preserve user-edited and non-generated files.
  - **overwrite** = fully regenerate. Replace `high-level-design.md` first, in one
    write that already holds the old `## Review Log` and the carried rows, and only
    then delete the directory and write the detail files. Never delete
    `high-level-design.md` itself: a run interrupted in between would lose both.
- With `--force`: skip the prompt and take the overwrite path.

The Step 2 gates still run first regardless of `--force`.

Then write the Step 5 artifacts, `high-level-design.md` first, unless
`REVIEW_HLD=true` or `HLD_REPLAY_INTERVIEW=true`.

### Step 6.1 - Self-Review

Run for every flag; a replay interview runs it only after Step 6.2a changed a
file. Review the HLD set in two passes as `## Self-Review` in
`references/high-level-design-output-contract.md` defines. When
`REVIEW_HLD=true`, run it report-only: each item it raises becomes a panel
finding instead of an edit.

### Step 6.2 - Impact Refinement

Run for every flag; a replay interview runs it only after Step 6.2a calls for the
panel. Refine the epic PRD impact as `## Impact Refinement` in the
output contract defines, and write the result by slice into the Dependency Map
and the Breakdown Readiness Map. Set the tier from the refined impact with
`## Tier` in the panel reference; the gate records it even when the panel is
skipped. HLD has no separate impact confirmation stop: the refined impact
appears in the panel's decision message, or in the Step 7 report under
`--no-review`.

### Step 6.2a - Optional Interview Alignment Gate

Run only when `INTERVIEW_HLD=true`. Follow
`.specify/_shared/skills/interview-alignment-protocol.md` for the turns, the
recommended answers, the judge consult and the replies, and
`## Interview Alignment` in the output contract for what to ask and where each
answer is written.

1. When this run created or regenerated the HLD, first write the session and the
   gate that `## User Decision` of the panel reference defines for an interview,
   and run Step 6.5 and Step 6.7. A replay writes nothing yet.
2. Must-settle items: every row of the blocking table of `## Readiness Gate`, and
   every pending item that `## Review And No-Review Flags` of the panel reference
   carries into this run.
3. Regular questions: 3-6, from the sources of the output contract in their order.
4. Integrate the answers into the six HLD files only. Never write an epic PRD
   file: an answer that changes a slice or the scope becomes a blocking row.
5. When an HLD file changed, rerun Step 6.1 with the user's answers winning over
   the epic PRD. After that, whether or not a file changed:
   - a create or regenerate continues with Step 6.2 for the changed parts, then
     Step 6.3;
   - a replay runs Step 6.2 and Step 6.3 only when `## When The Panel Runs` of the
     panel reference says the panel runs again. Otherwise it recomputes the
     verdict and the box as `## Readiness Gate` of that reference defines, writes
     its session when that reference asks for one, and continues with Step 6.5.

### Step 6.3 - Review Panel

Run this step only when `## When The Panel Runs` of the panel reference says the
panel runs for this run, `--no-review` included. A replay it excludes has already
continued with Step 6.5.

Label this run's `## Review Log` session `--review` when `REVIEW_HLD=true`,
`replay` when `HLD_REPLAY_INTERVIEW=true`, `--force` when `FORCE_HLD=true`, and
`create` otherwise, a prompted update or overwrite included. When Step 6.2a
already opened this run's session, write into that one.

When `NO_REVIEW_HLD=true`, skip the panel: write the session and the gate in
`high-level-design.md` as `## Review And No-Review Flags` in the panel
reference defines, then continue with Step 6.5.

Otherwise run the panel of `.specify/_shared/skills/epic-review-panel.md` for
stage `hld`:

- Reviewed material: the six HLD artifacts. The four epic PRD files from Step 1
  are read-only context.
- Apply settled dispositions to HLD files only, through `## Disposition Mapping`.
  A blocking or slice-changing finding becomes a row of the gate's blocking
  table; never write an epic PRD file.
- Write `## Readiness Gate` and the session of `## Review Log` in
  `high-level-design.md` by the rule of `## User Decision` in the reference.
  For every stop of that rule in this step, the third-session question of
  `## When The Panel Runs` included, this skill's validate-output and report
  steps are Step 6.5, Step 6.7 and Step 7. Once those steps have run again
  after a reply, a reply that says to run the panel returns to this step to
  spawn the members; a declined third-session question, or the reply to the
  panel decision applied as `## User Decision` defines, continues with Step 8.
- When that rule does not stop the turn, because the panel leaves nothing to
  decide, continue with Step 6.5.

### Step 6.5 - Update Epic Dashboard

Update the generated HLD section in `{FEATURE_DIR}/index.md`. Link the
`high-level-design.md` stage manifest, summarize readiness with the gate
verdict, and show the next step by the same rule as Step 8:

- `/tdk-task-breakdown {TASK_ID}` only while the `Ready for /tdk-task-breakdown`
  box is ticked;
- otherwise `/tdk-epic-hld {TASK_ID}`, to regenerate, when the slices no longer
  match `epic-prd/slice-map.md` and no blocking row needs a change the epic PRD
  has not made yet;
- otherwise `/tdk-epic-prd {TASK_ID} --interview` when the `## Readiness Gate`
  verdict is FAIL;
- otherwise the command that `## Readiness Gate` of the panel reference names for
  an unreviewed stage or an old HLD: `/tdk-epic-hld {TASK_ID} --review`;
- otherwise, as when the verdict is CONCERNS or an item is pending, answering
  the pending confirmation.

Preserve user-owned content outside generated sections. Replace an existing
generated HLD section only after confirmation or when `--force` is supplied.
When `REVIEW_HLD=true` or `HLD_REPLAY_INTERVIEW=true`, and whenever this step runs
again in the same run, update only the readiness summary and the next step inside
the generated HLD section.

### Step 6.7 - Validate Output

Check before reporting. Fix a failed content check inside the six HLD files in
place; never delete or move a file:

- The six contracted HLD files exist, and this run wrote no other file under
  `high-level-design/`. Report a pre-existing extra file there; leave it as is.
- `## Readiness Gate` in `high-level-design.md` has the `Tier:` line, the
  `| Check | Status | Note |` table, the `Verdict:` line, the
  `| Slice | Blocking item | Proposal |` table, and the existing checklist whose
  last box is `Ready for /tdk-task-breakdown`. A replay interview on an old HLD
  without a `Verdict:` line is the exception: it adds none of these.
- That box is ticked only when `## Readiness Gate` in the panel reference
  allows it.
- `## Review Log` in `high-level-design.md` has this run's session, and only one;
  a replay interview that had nothing to record there has none.
- Every earlier blocking item the user has not cleared, and every PRD item the
  panel reference carries into this run, is in the gate's blocking table or on
  this run's `- Pending:` line.
- No `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifier appears.
- No file other than `{FEATURE_DIR}/index.md` and the six HLD files was written,
  apart from the panel's temporary memory report, which is already removed.

When a check fails and cannot be fixed in place, STOP and report it.

### Step 7 - Report Results

Report:
- Relative paths for `{FEATURE_DIR}/index.md`, `high-level-design.md`, and each detail artifact written
- Whether update or overwrite was taken (when the directory pre-existed)
- Interview alignment: `creation`, `existing artifact`, or `disabled`, and the
  number of material assumptions the user has not confirmed, as
  `## Interview Alignment` in the output contract defines them
- Readiness for `/tdk-task-breakdown {TASK_ID}`
- The tier and its reason
- Each panel member's status, or that `--no-review` skipped the panel
- The gate verdict and every pending item
- The PRD items still pending that Step 2 named
- The refined impact, when `--no-review` skipped the decision message
- The next step, picked by the rule of Step 6.5

### Step 8 - Recommend Next Step

Use `AskUserQuestion` with header "Next Step" after reporting results:

| Option | Action |
|--------|--------|
| `/tdk-task-breakdown {TASK_ID}` (Recommended) | Invoke `/tdk-task-breakdown {TASK_ID}` |
| `/tdk-epic-prd {TASK_ID} --interview` | Invoke `/tdk-epic-prd {TASK_ID} --interview` to resolve the blocking rows of `## Readiness Gate` |
| `/tdk-epic-hld {TASK_ID} --force` | Invoke `/tdk-epic-hld {TASK_ID} --force` only when the user wants to regenerate the HLD artifacts |
| End session | Stop |

When the verdict is not FAIL and at least one material assumption is not confirmed
by the user, offer `/tdk-epic-hld {TASK_ID} --interview`, with
`<n> design assumptions not confirmed yet` in its description, in place of the `--force` option, because the question holds at most four options.
The recommended option stays the same.

When the `## Readiness Gate` verdict is FAIL, mark `/tdk-epic-prd {TASK_ID} --interview`
as the recommended option and do not invoke `/tdk-task-breakdown` unless the user
explicitly selects it. When Step 6.5 names a regenerate instead, recommend that.

`/tdk-task-breakdown {TASK_ID}` is the recommended option only while the
`Ready for /tdk-task-breakdown` box is ticked. When the box is unticked, never
present it as recommended: at FAIL, follow the rule above; when Step 6.5 names
`--review` or a regenerate, offer that command in its place, marked as the
recommended option; otherwise, when the verdict is
CONCERNS or an item is pending, offer `Answer the pending confirmation` in its
place, marked as the recommended option. Selecting it prints the open
confirmation question and the pending items again and stops the turn; the reply
is then handled as Step 6.3 handles the reply to the panel decision.

## Quality Gates

- [ ] Epic PRD artifacts exist before any write
- [ ] `epic-prd/open-questions.md` has no blocking questions
- [ ] `epic-prd/slice-map.md` contains independently specifiable slices
- [ ] `references/high-level-design-output-contract.md` was loaded
- [ ] `references/high-level-design-lenses.md` was loaded
- [ ] `references/high-level-design-skill-routing.md` was loaded
- [ ] `.specify/_shared/skills/epic-review-panel.md` was loaded
- [ ] `## Readiness Gate` in `high-level-design.md` has a `Verdict:` line, except after a replay interview on an old HLD
- [ ] `## Review Log` in `high-level-design.md` has at most one session for this run
- [ ] Only `{FEATURE_DIR}/index.md`, `high-level-design.md`, and the five contracted detail artifacts under `high-level-design/` were written
- [ ] No `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifiers were minted
- [ ] No child spec, implementation plan, code, task file, or tracker issue was produced
