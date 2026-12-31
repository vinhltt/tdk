# Scenario: Progress Tracking

> **When to use**: You want to check the current state of a feature — what's done, what's remaining, and what to do next.

## Command Sequence

```
/tdk-status
```

## Step-by-Step

### 1. Check feature status

```
/tdk-status feat-001
```

**What happens**: Claude runs a read-only status check and displays:

- **Artifact checklist** — which files exist (spec.md, plan.md) with last modified dates
- **Progress bar** — visual 22-character bar showing completion percentage (derived from plan.md ## Phases)
- **Phase breakdown** — completed vs. remaining phases from plan.md ## Phases table
- **Artifact host** — the branch the workspace holding the artifacts is on. Informational only: a
  milestone belongs to a code repository, and on a polyrepo the artifact host is not one of them
- **Sub-workspaces** — on a polyrepo project, the branch each repository is live on, the branch `git-map.md`
  records for it, its own milestone, and whether the two agree. Omitted entirely on single-repo
  projects, where the milestone is reported under `git` instead
- **Recommendations** — what command to run next based on current state
- **Warnings** — stale artifacts (>7 days unchanged) or outdated artifacts (>14 days)

### 2. Interpret the output

Example output:

```
Feature: feat-001
Status: In Progress
Artifact host: epic-1

Artifacts:
  ✓ spec.md      (2026-02-10)
  ✓ plan.md      (2026-02-10)

Progress: [████████████░░░░░░░░░░] 55% (19/35 items)

Phases (from plan.md ## Phases):
  ✓ Phase 1: Setup (3/3)
  ✓ Phase 2: Core Models (8/8)
  → Phase 3: API Endpoints (8/12)    ← current
  · Phase 4: Integration (0/7)
  · Phase 5: Polish (0/5)

Next: Continue with /tdk-implement feat-001
```

On a polyrepo project the report adds a per-repository section between the header and the artifacts:

```
Sub-workspaces (3)
  api   apps/api   feature/feat-001  ✅ matches git-map
  web   apps/web   develop           ⚠️ git-map records feature/feat-001
  jobs  apps/jobs  —                 ⏸️ not created (seed: origin/main)
```

A ⚠️ line means that repository is on a different branch than the task recorded — often because it is busy
with other work. `/tdk-repo-worktree create` gives the task its own working root without disturbing it.

### 3. Check epic progress

```
/tdk-status epic-001
```

**What happens**: for an epic id, the report covers the epic's child specs, with one line per child and one for each
seed of `tasks-breakdown.md` that has none. Before `tasks-breakdown.md` exists, it prints the next epic command instead.

Example output:

```text
Epic: epic-001    Progress: 1/7 seeds finished

001 sample-core    feat-011  finished (archived)
002 sample-store   feat-012  in progress, 1/2 phases
003 sample-api     feat-013  done, not reviewed
004 sample-ui      -         not started
005 sample-report  feat-015  draft
006 sample-export  -         not started
007 sample-login   -         not started

Ready to start: 004, 007 (check: SSO rollout)
Waiting: 005 (002 in progress), 006 (003 needs review, 004 not started)

Do next: /tdk-implement feat-012 --phase 02
Also possible:
- /tdk-review feat-013
- 004 sample-ui: run the Suggested Child Spec Command in tasks-breakdown/task-004-sample-ui.md
- 007 sample-login: run the Suggested Child Spec Command in tasks-breakdown/task-007-sample-login.md (check: SSO rollout)

A child spec created without its "Seed ref:" line is not linked and shows as not started.
```

How to read it:

- **Progress** counts finished seeds. A seed is finished only after its child passed review; an implemented child
  without a passed review does not count. The exception is a child archived from `done`: it counts, and shows
  `finished (archived without review)` when it never had a full review.
- **Ready to start** lists seeds not started whose dependencies on other seeds are all finished. `(check: ...)` names
  an external dependency that only you can confirm.
- **Waiting** lists seeds held back by an unfinished seed, with that seed's state.
- **Do next** is the work to take first; **Also possible** lists what else you can do now.
- The report is computed on each call and never stored.
- A child spec created without its `Seed ref:` line is not linked, so its seed shows as not started.

`/tdk-status` on a child of an epic also prints an `Epic: /tdk-status <epic-id>` line after the recommendation.

## Tips

- `status` is read-only — safe to run at any time without side effects.
- Run it after breaks to quickly recall where you stopped.
- Stale warnings (>7 days) suggest the feature may need attention or cleanup.
- No task ID? Claude will try to infer it from conversation context.
- A `done` feature gets the first unmet close-out step: tests (`/tdk-plan <id> --ut-backfill`), then `/tdk-review <id>`, then `/tdk-archive <id>` once the review passes. A `cancelled` feature gets `/tdk-archive <id>` directly. Archived specs of the default folder stay in the list (flagged `archived`) and readable with `/tdk-status archive/<folder>/<id>`; the report also shows the retro status (`none`, `collected`, `proposed`, `done`).
