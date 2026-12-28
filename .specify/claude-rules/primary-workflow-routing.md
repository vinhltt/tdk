# TDK primary workflow routing

Use this map to pick the TDK skill for a user's intent and to run the steps in
order.

- Skill names use the default `tdk-` prefix. If this install configured a custom
  prefix, substitute it (e.g. `tdk-specify` -> `<prefix>specify`).
- Route only to workflow commands available in the current session. If a command
  in the recommended route is unavailable, say which one and point the user to
  the setup guide.
- Package identifiers are install labels, not skill names. Invoke concrete
  workflow skills only.

## Canonical order

Steps in brackets are optional. The epic lane is optional as a whole: once
started, run its four steps in order, because each needs the previous artifacts.

```text
PROJECT INCEPTION, optional project-level lane

[tdk-project-bootstrap]                 one command for the whole lane below, plus memory,
                                        constitution, and AGENTS.md; one config confirmation
        or step by step:
tdk-greenfield-start or tdk-brownfield-start
[tdk-architecture-advisor]              report-only architecture options/decision
[tdk-workspace-layout-propose]          proposal-only layout markdown/json
[tdk-workflow-config-apply]             guarded config dry-run/apply
[tdk-workspace-dependency-policy]       advisory policy + snippets
[tdk-sub-workspace-bootstrap]           docs, skills, agents, routes per sub-workspace; review report
[tdk-golden-path-scaffold]              dry-run/approved skeleton recipe

PROJECT AUTHORITY

tdk-constitution               once, or when project principles change

PARENT EPIC LANE, optional, for broad work only

[tdk-discovery] -> [tdk-epic-prd] -> [tdk-epic-hld] -> [tdk-task-breakdown]
 -> each child spec runs the feature lane

FEATURE LANE, default for small or clear work and for child specs

tdk-specify -> tdk-clarify -> tdk-plan -> [tdk-consistency-check] -> tdk-implement
 -> [tdk-review] -> tdk-plan (append fix phases) when the review finds issues
 -> tdk-archive [--auto-upmem] once done or cancelled

tdk-status                     progress, at any point
```

- `tdk-greenfield-start` and `tdk-brownfield-start` classify the project shape
  and recommend a safe route. Use one when the project shape is unknown; a
  single project-level need can go straight to its skill.
- Project-level skills give guidance or scaffolds. They do not replace feature
  specs and are not required for every feature.
- Child specs do not run the HLD step by default.

## Artifact authority

Each parent epic stage has a manifest beside its detail folder:

```text
<epic-folder>/index.md                  epic dashboard, read first: links, readiness, next command
<epic-folder>/discovery.md              discovery/*.md
<epic-folder>/epic-prd.md               epic-prd/*.md: PRD, slice map, open questions
<epic-folder>/high-level-design.md      high-level-design/*.md
<epic-folder>/tasks-breakdown.md        tasks-breakdown/task-*.md: child spec seeds
```

- Child `spec.md` owns `UR-*`, `FR-*`, and `SC-*`. Parent-lane artifacts are
  context only and must not mint `UR-*`, `FR-*`, `SC-*`, or `FS-*`.
- Task breakdown creates tracker-neutral seeds, not implementation plans or
  external tracker issues.
- Nested stage manifests (`discovery/index.md`, `epic-prd/index.md`,
  `high-level-design/index.md`, `tasks-breakdown/index.md`) are the old layout.
  Stop with legacy-layout guidance instead of migrating them automatically.

## Intent -> skill

| User intent | Skill | Boundary |
|---|---|---|
| Start a greenfield or brownfield project in one go | `tdk-project-bootstrap` | One command, one config confirmation; greenfield keeps its interview, and missing evidence halts it |
| Start a new project or repo, one stage at a time | `tdk-greenfield-start` | First stage only; the user runs each later command |
| Start from an existing codebase, one stage at a time; find out what kind of project it is | `tdk-brownfield-start` | First stage only; the user runs each later command |
| Decide or recover the architecture | `tdk-architecture-advisor` | Report only |
| Propose a workspace layout | `tdk-workspace-layout-propose` | Proposal only; never writes config |
| Apply an approved layout to runtime config | `tdk-workflow-config-apply` | Guarded writer; dry-run first |
| Get dependency rules and snippets | `tdk-workspace-dependency-policy` | Guidance only; creates no structure |
| Set up docs, skills, agents and routes for every sub-workspace after config apply | `tdk-sub-workspace-bootstrap` | Docs only: `tdk-sub-workspace-docs` |
| Create a guarded, approved skeleton recipe or project structure | `tdk-golden-path-scaffold` | Not source-code implementation |
| Set or change project-wide principles and product context | `tdk-constitution` | One feature: `tdk-specify` |
| Explore an epic's problem, personas, MVP | `tdk-discovery` | Epic only; mints no requirements |
| Align an epic's product intent and slice map | `tdk-epic-prd` | Child specs own the requirements |
| Epic PRD ready: design the whole epic | `tdk-epic-hld` | Phases for one spec: `tdk-plan` |
| Epic design (HLD) ready: split it into child spec seeds | `tdk-task-breakdown` | Seeds, not phases |
| Turn an idea or seed into a spec | `tdk-specify` | One feature or child slice |
| Resolve vague or missing parts of a spec | `tdk-clarify` | Asks the user and edits `spec.md` |
| Design a phased implementation plan for one clear spec | `tdk-plan` | Designs, does not build; splitting an epic is `tdk-task-breakdown` |
| Plan unit tests: tests first, or backfill | `tdk-plan --tdd` / `tdk-plan --ut-backfill` | Same plan file |
| Challenge a plan before building | `tdk-plan --red-team` | Reads the plan, not code |
| Check that spec and plan agree, before building | `tdk-consistency-check` | Read-only; recommended for non-trivial plans; `--deep` checks claims against source |
| Build plan phases | `tdk-implement` | Executes the plan |
| Check implemented code against the spec | `tdk-review` | After phases are done; writes one report, fixes nothing |
| Try a finished change on the running app, with before and after evidence for the pull request | `tdk-test-evidence` | The implementer's own check; QA test cases: `tdk-test-e2e-viewpoint` first |
| Close out a done or cancelled spec | `tdk-archive` | Retrospective on an implemented spec: `tdk-retro-collect` |
| See progress | `tdk-status` | Read-only |

## Supporting skills

- Config: `tdk-config-index`, `tdk-config-diff`, `tdk-config-sync`.
- Sub-workspaces: `tdk-sub-workspace-init`, `tdk-sub-workspace-list`,
  `tdk-sub-workspace-docs`.
- Optional scaffolds: `tdk-golden-path-scaffold` for the starter project
  structure; `tdk-sub-workspace-automation-recommend` for skills and agents.
- Research and navigation: `tdk-scout`, `docs-seeker`, research and
  problem-solving utilities.
- Memory and learning: `tdk-memory-*` and `tdk-retro-*`.
