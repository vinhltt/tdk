# Workflow: Start An Epic And Create Child Specs

> Use this when: The work is broad, vague, or likely to split into multiple independently specifiable child features.
> Reader level: fresher-safe
> Main path: `/tdk-discovery -> /tdk-epic-prd -> /tdk-epic-hld -> /tdk-task-breakdown -> child /tdk-specify -> /tdk-clarify -> /tdk-plan -> /tdk-implement`

For selective harness installs, make sure both parent epic commands and child
feature commands are available before following this guide. If a command is
unavailable, rerun the harness installer with the needed workflow commands
enabled.

## Fast Path

Type these in Claude Code chat, not in a terminal:

```text
/tdk-discovery epic-001 "Broad epic brief"
/tdk-epic-prd epic-001 --interview
# Reply when PRD or HLD stops for interview questions, the impact table, or the review panel decision.
/tdk-epic-hld epic-001
# Breakdown runs once the HLD Readiness Gate ticks its breakdown box.
/tdk-task-breakdown epic-001

# Then choose one seed and implement one child.
# Paste the seed's suggested command; its seed ends with the Seed ref line:
/tdk-specify feat-001 "Seed text from tasks-breakdown/task-001-slice.md
Seed ref: epic-001#slice-key"
/tdk-clarify feat-001
/tdk-plan feat-001
/tdk-implement feat-001
# See child progress and what to do next.
/tdk-status epic-001
```

If the work is already one small clear feature, use [Child Feature Implementation](01-child-feature-implementation.md) instead.

## Before You Start

- TDK setup is complete. If not, start with [Setup Guide](../setup/setup-guide.md).
- Claude Code is open at the consumer project root.
- The brief is too broad to write concrete requirements immediately.
- You are ready to create child specs after the parent epic is decomposed.

Do not use this workflow just to add detail to a small feature. Start at `/tdk-specify` when the scope, users, acceptance criteria, and edge cases are already clear.

## What You Will Produce

| Step | Command | Main artifact | Gate |
|---|---|---|---|
| 1 | `/tdk-discovery` | `discovery.md` + `discovery/` | Problem, personas, and MVP cut are clear enough for product alignment |
| 2 | `/tdk-epic-prd` | `epic-prd.md` + `epic-prd/` | Blocking questions are empty, `slice-map.md` has no catch-all slice, and no review panel item is pending |
| 3 | `/tdk-epic-hld` | `high-level-design.md` + `high-level-design/` | Parent design boundaries, dependencies, risks, and assumptions are recorded, and `## Readiness Gate` ticks `Ready for /tdk-task-breakdown` |
| 4 | `/tdk-task-breakdown` | `tasks-breakdown.md` + `tasks-breakdown/` | Each seed cites a source slice and is independently specifiable |
| 4a | `/tdk-tracker-sync` (optional) | Tracker issues + `tracker-links.md` | Only with the `tdk-tracker` plugin and a `tracker` declaration; the preview matches what you expect |
| 5 | Child `/tdk-specify` | child `spec.md` | One child scope owns concrete requirements and success criteria |
| 6 | Child `/tdk-clarify` | updated child `spec.md` | `## 9. Unresolved Questions` is `None` |
| 7 | Child `/tdk-plan` -> `/tdk-implement` | child `plan.md` and source changes | Plan phases match the accepted child spec |

## Step 1: Capture Epic Discovery

Run:

```text
/tdk-discovery epic-001 "Broad epic brief" --interview
```

Expected result:

- `discovery.md` exists.
- `discovery/problem.md`, `discovery/personas.md`, and `discovery/mvp-scope.md` exist.
- Discovery frames context only; it does not create `spec.md` or requirement IDs.

Continue only if:

- The problem, affected users, and MVP boundary are good enough for product alignment.

If not:

- Re-run `/tdk-discovery epic-001 --interview` to challenge the current discovery artifacts without regenerating them.

## Step 2: Align Product Slices

Run:

```text
/tdk-epic-prd epic-001 --interview
```

Expected result:

- `epic-prd.md` exists.
- `epic-prd/prd.md`, `epic-prd/slice-map.md`, and `epic-prd/open-questions.md` exist.
- Epic PRD remains product alignment; it does not create child requirements or tracker issues.
- `slice-map.md` has an `Impact` column and `## Impact Surface`, scanned from docs and config only, never code. When the table names a sub-workspace, module, memory domain, or in-flight work, the command prints it and stops: reply once to confirm it or correct labels. A table with only fixed rows does not stop. If an interview answer changes a slice, the scan reruns for the changed slices.
- A review panel of read-only agents then reviews the four PRD files. Counsel proposes one disposition per finding, and you settle them in one reply. Some items, such as accepting a change to the slice set, need you to name the item and give a reason. `## Review Log` in `epic-prd.md` records the session. When the panel leaves nothing to decide, the command finishes without stopping.
- PRD and HLD stop for the impact table or the panel decision only after the files are written, validated, and reported, so a run that ends without a reply still leaves a valid set. Interview questions also come after a new draft is written and validated, but before the report; an interview on existing files writes nothing until your last answer. If the PRD stopped at the impact table, the panel has not run yet: `## Review Log` records that session with every reviewer not checked and the table confirmation pending, and `/tdk-epic-prd epic-001 --review` runs the panel later.

Continue only if:

- Blocking questions are empty.
- `slice-map.md` does not hide unrelated work inside a catch-all slice.
- No review panel item is pending.

If not:

- Resolve the blocking questions or re-run the epic PRD interview before HLD.
- Answer the pending confirmation when the command offers it.

## Step 3: Add Parent Design Context

Run:

```text
/tdk-epic-hld epic-001
```

Expected result:

- `high-level-design.md` exists.
- HLD detail files capture slice boundaries, dependencies, data flow, screen flow, decisions, risks, and assumptions.
- HLD self-reviews its draft, refines the PRD impact by slice, and runs the review panel. The tier sets the panel size: `full` when the epic touches two or more sub-workspaces, a shared contract or schema, a seam outside the epic (another sub-workspace, an epic or spec in flight, or a part another owner or team owns), or security; otherwise `light`, which leaves out the security and reliability reviewers.
- `## Readiness Gate` in `high-level-design.md` shows the tier, a status for each check, and a verdict. PASS ticks `Ready for /tdk-task-breakdown` at once when the panel leaves nothing to decide. CONCERNS ticks it only after you answer the confirmation. FAIL never ticks it. An item you must name that is still pending in the PRD also keeps the box unticked until you name it.

Optional: check the design assumptions with an interview, for example when the report counts assumptions you have not confirmed:

```text
/tdk-epic-hld epic-001 --interview
```

It asks about the current HLD files and regenerates nothing. Assumptions you confirm are marked `assumed (confirmed by user)`. An answer that changes a slice or the scope becomes a blocking row, so the verdict turns to FAIL.

Continue only if:

- HLD traces back to epic PRD slices without minting `UR-*`, `FR-*`, `SC-*`, or child implementation phases.
- The `Ready for /tdk-task-breakdown` box is ticked.

If not:

- With `Verdict: FAIL`, run `/tdk-epic-prd epic-001 --interview`. It asks about the blocking rows in its first message; then rerun `/tdk-epic-hld epic-001`, which regenerates the HLD on the new slices. A row stays in the HLD until you clear it there, by name with a reason: in reply to the panel decision of that rerun, or, when no slice changed, in `/tdk-epic-hld epic-001 --interview`.
- With CONCERNS, answer the pending confirmation.

## Step 4: Generate Child Spec Seeds

Run:

```text
/tdk-task-breakdown epic-001
```

Expected result:

- `tasks-breakdown.md` exists.
- `tasks-breakdown/task-NNN-*.md` seed files exist.
- Every seed describes one independently specifiable child feature.
- Each seed's Suggested Child Spec Command ends with
  `Seed ref: epic-001#<slice_key>`. When the slice has impact data, an
  `Impact:` line comes right before it.
- Breakdown reads the HLD verdict first. It stops on `Verdict: FAIL` or an
  unticked box, and warns with each concern on `Verdict: CONCERNS` or when the
  panel was skipped. An HLD made before the review panel has no `Verdict:` line:
  breakdown decides from the box alone and suggests `/tdk-epic-hld epic-001 --review`.

Continue only if:

- You can choose one seed without implementing the entire parent epic.

If not:

- Split oversized seeds or fix missing PRD/HLD traceability before child specification.

## Optional: Review An Existing Epic Or Skip The Panel

- `/tdk-epic-prd epic-001 --review` or `/tdk-epic-hld epic-001 --review` runs the
  review panel on the existing files without regenerating them. On an epic created
  before the panel existed, it adds the missing sections, such as `## Review Log`
  or the HLD verdict. A finding an earlier session rejected is not raised again.
  `--review` runs alone: do not combine it with `--force`, `--no-review`, or `--interview`.
- `--no-review` skips only the panel; self-review and the impact scan still run.
  The HLD gate records `Verdict: CONCERNS — no-review (user chọn)` and ticks the
  breakdown box, unless an earlier session left a blocking row or an item you must
  name, in the HLD or still pending in the PRD. Breakdown then warns.
- A rerun keeps the earlier blocking questions of the PRD, `--force` included,
  the blocking rows of the HLD, and the items you must name at either stage,
  marked `(carried)`, even when the run stops midway. It also keeps the decisions
  you made in earlier interviews. No run drops one by itself: only you clear it, by naming it
  with a reason, by answering a PRD question in `--interview`, or by replying to a
  decision message in which counsel proposes to clear an item you need not name.
  Naming a slice or scope change to accept it keeps its row until
  `/tdk-epic-prd epic-001 --interview` makes the change. When a run no longer
  raises a kept item, it lists the item and asks whether to clear it; silence
  clears nothing.
- To add your own architect to the panel, declare an `@agent` for the
  `epic-review` domain in `delegate-routing.md`.

## Optional: Sync The Epic To Your Issue Tracker

Skip this step unless the project installed the `tdk-tracker` plugin and has a
`tracker` declaration; see [Issue Tracker Sync](../setup/setup-guide.md#issue-tracker-sync-optional).
`/tdk-task-breakdown` then ends with:

```text
Tracker: /tdk-tracker-sync epic-001
```

Run:

```text
/tdk-tracker-sync epic-001
```

Expected result:

- The preview lists one row per unit: the epic, then each seed of
  `tasks-breakdown.md`, with its action (`create`, `update`, `adopt`, `link`
  or `skip`).
- After one confirmation, the epic issue and one child issue per seed exist,
  each seed issue linked under the epic issue, and `tracker-links.md` in the
  epic directory records them. Commit it: uncommitted files block
  `/tdk-archive`.
- When the declaration asks to sync automatically, the sync runs right after
  `/tdk-task-breakdown` without asking.

Continue only if:

- The preview shows the actions you expect.

If not:

- Decline the confirmation, fix the `tracker` declaration or the seeds, and run
  the sync again. Child specification does not depend on this step.

## Step 5: Promote One Seed Into A Child Spec

Choose one seed and paste its Suggested Child Spec Command. Keep the seed's last
line, `Seed ref:`:

```text
/tdk-specify feat-001 "Seed text from tasks-breakdown/task-001-slice.md
Seed ref: epic-001#slice-key"
```

Expected result:

- `.specify/specs/feat-001/spec.md` exists.
- Its frontmatter has `promoted_from: "epic-001#slice-key"` and no `parent_spec`.
- `.specify/specs/feat-001/spec.md` contains a passing or non-blocking
  `## Specification Quality Gate`.
- The child spec owns its own `UR-*`, `FR-*`, and `SC-*` IDs.

Continue only if:

- The child spec covers one seed, not the whole parent epic.

If not:

- Re-scope the child spec before clarify or planning.

## Step 6: Clarify The Child Spec

Run:

```text
/tdk-clarify feat-001
```

Expected result:

- Accepted answers are written into `spec.md`.
- `## Clarifications` records decision history.
- `## 9. Unresolved Questions` becomes `None` before planning.

Continue only if:

- The child spec is clear enough to plan.

If not:

- Keep clarifying or revise the child scope.

## Step 7: Plan And Implement The Child

Run:

```text
/tdk-plan feat-001
/tdk-implement feat-001
```

Expected result:

- `plan.md` has an actionable `## Phases` table.
- Implementation follows the child plan.
- Tests or focused verification run when the plan requires them.

Continue only if:

- The plan does not add unrelated parent-epic work.

If not:

- Ask Claude Code to revise `plan.md` before implementation.

When the child is done, run `/tdk-status epic-001` to see what comes next. The child's seed counts as finished only
after the child passed review; see [Check epic progress](04-progress-tracking.md#3-check-epic-progress).

## Common Mistakes

| Mistake | Fix |
|---|---|
| Running discovery for every small feature | Use [Child Feature Implementation](01-child-feature-implementation.md) for feature-sized work. |
| Treating discovery as requirements | Treat child `spec.md` as the requirement authority. |
| Running HLD before epic PRD is ready | Resolve PRD blocking questions and catch-all slices first. |
| Planning the parent epic immediately after task breakdown | Create child specs from seeds, then plan each child. |
| Expecting TDK core to create tracker issues | Task breakdown stays tracker-neutral. To create issues, install the opt-in `tdk-tracker` plugin, add a `tracker` declaration, and run `/tdk-tracker-sync`. |
| Dropping the `Seed ref:` line from the child seed | Paste the whole suggested command; without the ref, the child has no `promoted_from` link to its seed. |
| Typing `/tdk-*` in the terminal | Type workflow commands in Claude Code chat. |

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| HLD stops before writing files | Epic PRD has blocking questions or catch-all slices | Update or interview the epic PRD. |
| Task breakdown stops before writing files | Epic HLD is missing or parent readiness gates fail | Run `/tdk-epic-hld <id>` and resolve readiness issues. |
| HLD gate shows `Verdict: FAIL` | The review panel found a blocking item for a slice | Run `/tdk-epic-prd <id> --interview`, then rerun `/tdk-epic-hld <id>`. |
| HLD reports design assumptions not confirmed yet | The HLD holds assumptions that affect several slices, a shared contract, another team's part, or security | Run `/tdk-epic-hld <id> --interview`. |
| The next step is `--review` although you already ran the command | An earlier run stopped before the review panel, and nobody has reviewed the files since | Run the named command with `--review`. |
| `/tdk-epic-hld <id> --interview` stops and lists missing files | Only some of the HLD files exist | Run `/tdk-epic-hld <id> --force --interview`. |
| Task breakdown stops with `Verdict: CONCERNS` | The HLD panel decision is still pending, so the breakdown box is unticked | Answer the pending confirmation, or run `/tdk-epic-hld <id> --review`. |
| A seed feels too large | The parent slice still contains multiple children | Split the seed before child `/tdk-specify`. |
| Child plan includes parent-wide work | The child spec scope is too broad | Re-scope the child spec and re-run planning. |

## Go Deeper

- Concept: [Promote Convention](../concepts/promote-convention.md)
- Concept/reference: [Workflow Map](../workflow-map.md)
- Related workflow: [Child Feature Implementation](01-child-feature-implementation.md)
- Related catalog: [Scenario Catalog](scenario-catalog.md)
- Reference: [TDK Skills Guide](../skills-guide.md)
- Vietnamese guide: [Hướng Dẫn Bắt Đầu Epic](../../../vi/guides/scenarios/00-epic-start-guide.md)

## Maintainer Notes

- Source of truth for command syntax and flags: [TDK Skills Guide](../skills-guide.md).
- Source of truth for file inputs/outputs: [Workflow Map](../workflow-map.md).
- Keep this page as the runnable epic workflow. Do not duplicate the full command reference or artifact matrix here.
