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
/tdk-epic-hld epic-001
/tdk-task-breakdown epic-001

# Then choose one seed and implement one child.
# Paste the seed's suggested command; its seed ends with the Seed ref line:
/tdk-specify feat-001 "Seed text from tasks-breakdown/task-001-slice.md
Seed ref: epic-001#slice-key"
/tdk-clarify feat-001
/tdk-plan feat-001
/tdk-implement feat-001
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
| 2 | `/tdk-epic-prd` | `epic-prd.md` + `epic-prd/` | Blocking questions are empty and `slice-map.md` has no catch-all slice |
| 3 | `/tdk-epic-hld` | `high-level-design.md` + `high-level-design/` | Parent design boundaries, dependencies, risks, and assumptions are recorded |
| 4 | `/tdk-task-breakdown` | `tasks-breakdown.md` + `tasks-breakdown/` | Each seed cites a source slice and is independently specifiable |
| 4a | `/tdk-tracker-sync` (optional) | Tracker issues + `tracker-sync.json` | Only with the `tdk-tracker` plugin and a `tracker` block; the preview matches what you expect |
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

Continue only if:

- Blocking questions are empty.
- `slice-map.md` does not hide unrelated work inside a catch-all slice.

If not:

- Resolve the blocking questions or re-run the epic PRD interview before HLD.

## Step 3: Add Parent Design Context

Run:

```text
/tdk-epic-hld epic-001
```

Expected result:

- `high-level-design.md` exists.
- HLD detail files capture slice boundaries, dependencies, data flow, screen flow, decisions, risks, and assumptions.

Continue only if:

- HLD traces back to epic PRD slices without minting `UR-*`, `FR-*`, `SC-*`, or child implementation phases.

If not:

- Fix epic PRD or HLD readiness issues before task breakdown.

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
  `Seed ref: epic-001#<slice_key>`.

Continue only if:

- You can choose one seed without implementing the entire parent epic.

If not:

- Split oversized seeds or fix missing PRD/HLD traceability before child specification.

## Optional: Sync The Epic To Your Issue Tracker

Skip this step unless the project installed the `tdk-tracker` plugin and has a
`tracker` block; see [Issue Tracker Sync](../setup/setup-guide.md#issue-tracker-sync-optional).
With access `comment` or `write`, `/tdk-task-breakdown` ends with:

```text
Tracker: /tdk-tracker-sync epic-001
```

Run:

```text
/tdk-tracker-sync epic-001 --dry-run
/tdk-tracker-sync epic-001
```

Expected result:

- The preview lists one action per unit: the epic, then each seed of
  `tasks-breakdown.md`.
- Each issue text in the preview has been through the bundled `redact`
  command. `redact` replaces credentials only: private key blocks,
  recognizable tokens (such as `ghp_…`), URLs that carry a password or a
  signature, and secret-named assignments whose value is a single
  credential-like token. It leaves paths, routes and hosts unchanged, so keep
  local machine paths out of composed text yourself. It runs only on text the
  skill composed (titles, managed blocks and comments), never on a body read
  from the tracker.
- With access `write`, after one confirmation, the epic issue and one child
  issue per seed exist, and `tracker-sync.json` in the epic directory records
  them. With access `comment`, the preview shows each unit as `unlinked` and
  creates nothing: `comment` only comments on issues that already exist.
- With `auto: true`, the sync runs right after `/tdk-task-breakdown` without
  asking.

Continue only if:

- The preview shows the actions you expect.

If not:

- Fix the `tracker` block or the seeds and preview again. Child specification
  does not depend on this step.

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

## Common Mistakes

| Mistake | Fix |
|---|---|
| Running discovery for every small feature | Use [Child Feature Implementation](01-child-feature-implementation.md) for feature-sized work. |
| Treating discovery as requirements | Treat child `spec.md` as the requirement authority. |
| Running HLD before epic PRD is ready | Resolve PRD blocking questions and catch-all slices first. |
| Planning the parent epic immediately after task breakdown | Create child specs from seeds, then plan each child. |
| Expecting TDK core to create tracker issues | Task breakdown stays tracker-neutral. To create issues, install the opt-in `tdk-tracker` plugin, add a `tracker` block, and run `/tdk-tracker-sync`. |
| Dropping the `Seed ref:` line from the child seed | Paste the whole suggested command; without the ref, the child has no `promoted_from` link to its seed. |
| Typing `/tdk-*` in the terminal | Type workflow commands in Claude Code chat. |

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| HLD stops before writing files | Epic PRD has blocking questions or catch-all slices | Update or interview the epic PRD. |
| Task breakdown stops before writing files | Epic HLD is missing or parent readiness gates fail | Run `/tdk-epic-hld <id>` and resolve readiness issues. |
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
