# TDK Skills Guide

> **Last updated**: 2026-07-18
>
> **Source baseline**: TDK `60977e8 v1.103.1`
>
> **Where to run**: Use `/tdk-*` in **Claude Code chat** (VSCode extension or Claude CLI). After `convert-flat --harness omp`, use `/skill:tdk-*` in **OMP chat**. These skill invocations are not shell commands; the Bun setup/routing commands below are terminal commands.

---

## Table of Contents

- [Why TDK?](#why-tdk)
- [Overview](#overview)
- [Skill Directory](#skill-directory)
- [Cheat Sheet](#cheat-sheet)
- [Quick Start](#quick-start)
- [Usage Reference](#usage-reference)
- [Workflow Map](#workflow-map)
- [Use Case Scenarios](#use-case-scenarios)
- [Tips & Best Practices](#tips--best-practices)
- [Troubleshooting](#troubleshooting)

---

## Why TDK?

TDK is a specification-driven development framework that generates specs, optional portable task breakdowns, plans, and code from natural language. You describe a feature; TDK guides you through the full artifact chain — from requirements to production-ready implementation.

TDK uses `.claude/` as its canonical skill/agent source; OMP runtime files are projected by the setup CLI. See the [setup guide](setup/setup-guide.md) for harness installation.

## Overview

The TDK command suite provides a **specification-driven development** workflow. You describe a feature in natural language, optionally capture epic discovery and PRD context first, and the commands guide you through specification, optional design and task breakdown, planning, and implementation.

### Workflow Pipeline

![TDK lifecycle workflow](../../assets/lifecycle-share-graph.png)

```
                    ┌─────────────────────────────────────────────────────────────────────┐
                    │                   SPECIFICATION-DRIVEN WORKFLOW                     │
                    └─────────────────────────────────────────────────────────────────────┘

  EPIC SETUP (optional, parent-level)
  ┌──────────────┐    ┌───────────┐    ┌────────────┐    ┌──────────┐    ┌────────────────┐
  │ constitution │    │ discovery │───>│ epic-prd   │───>│ epic-hld │───>│ task-breakdown │
  │ project ctx  │    │ context   │    │ slice map  │    │ design   │    │ child seeds    │
  └──────────────┘    └───────────┘    └────────────┘    └──────────┘    └───────┬────────┘
                                                                                  │
                                                                                  v
  FEATURE / CHILD SPEC LOOP
  ┌──────────────┐    ┌──────────┐    ┌──────────┐    ┌────────────────┐    ┌───────────────────┐
  │ feature brief│───>│ specify  │───>│ clarify  │───>│      plan      │───>│ implement         │
  │ or child seed│    │ (--fast) │    │ (should) │    │ plan.md phases │    │ phase execution   │
  └──────────────┘    └────┬─────┘    └────┬─────┘    └───────┬────────┘    └─────────┬─────────┘
                           │               │                  │                       │
                           v               v                  v                       v
                      ┌──────────┐   ┌──────────────┐   ┌──────────────┐       ┌──────────────┐
                      │quality   │   │spec.md gaps  │   │routed test   │       │status/analyze│
                      │gate in spec│  │resolved      │   │skill         │       │any time      │
                      └──────────┘   └──────────────┘   └──────────────┘       └──────────────┘

  PROJECT-LEVEL (no task ID needed):
  ┌──────────────┐    ┌─────────────────────┐    ┌──────────────────────────┐
  │ constitution │    │ sub-workspace:init  │    │ config:diff/sync/index   │
  └──────────────┘    │ sub-workspace:list  │    └──────────────────────────┘
                      └─────────────────────┘
```

**Minimal feature flow**: `specify` -> `clarify` -> `plan` -> `implement`

**Epic flow**: `constitution` (project-level) -> optional `discovery` -> `epic-prd` -> `epic-hld` -> `task-breakdown` -> child `specify` -> child `clarify` -> child `plan` -> child `implement`

For selective harness installs, make sure the workflow commands you plan to use
are included: feature commands for minimal specs, parent epic commands for
discovery/PRD/HLD/breakdown, or both when following the full epic-to-child flow.
If a `/tdk-` command is unavailable, rerun the harness installer with the needed
workflow commands enabled.

For feature-sized work, skip discovery, epic PRD, HLD, and task breakdown by default. If the feature is small and clear, the current spec continues directly to `plan` and `implement`. For broad epics, `epic-prd.md` plus `epic-prd/` turns discovery into product alignment and slice map, `/tdk-epic-hld` adds parent design context, and `/tdk-task-breakdown` creates child spec seeds. Each seed then starts a child `/tdk-specify` loop.

The epic PRD and the HLD each self-review their draft, scan impact from docs and config only, and end with a review panel of read-only agents. You settle the panel's findings in one reply, and the HLD records the result in `## Readiness Gate`. Usage: `/tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]` and `/tdk-epic-hld <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]`. `--review` runs the panel on existing artifacts without regenerating them; `--no-review` skips only the panel.

`/tdk-epic-hld <epic-id> --interview` checks the design assumptions and decisions of the HLD with you. With a complete HLD it asks about the current files and regenerates nothing; with no HLD it creates one, then asks; with only some of the files it stops. An assumption you confirm is marked `assumed (confirmed by user)`. An answer that changes a slice or the scope becomes a blocking row that `/tdk-epic-prd <epic-id> --interview` settles, because HLD never edits the epic PRD. When you regenerate the PRD or the HLD, `--force` included, the decisions of earlier interviews are kept: they are the `(interview)` entries of `## Review Log`, where each run writes at most one session.

Each command reads the output of the previous one. For minimal feature work, the chain is `spec.md` -> `plan.md` (with `## Phases`) -> source code. For epic-sized work, optional `discovery.md` plus `discovery/` feeds `epic-prd.md` plus `epic-prd/`; epic PRD feeds parent HLD; parent HLD feeds task breakdown; task breakdown seeds child specs. Child specs do not run HLD by default.

`/tdk-epic-hld` always uses built-in design lenses and may optionally read `{docs.path}/custom-workflow/high-level-design-skill-routing.md` for advisory consumer design skills. This HLD routing file is separate from `delegate-routing.md`, which remains implementation/test routing for planning and UT workflows. The review panel that runs after the HLD draft (and after the epic PRD) reads its own domain, `epic-review`, in `delegate-routing.md`: declare an `@agent` architect there to add it to the panel.

### Plugin Ownership And Coupled Base

Plugin ownership defines source/generated packaging and maintenance; it does not
rename `/tdk-*` commands or change their artifact paths.

| Plugin | Ownership |
|---|---|
| `tdk-core` | Child feature delivery (`specify`, `clarify`, `plan`, `implement`, analysis/status, `archive`) plus the shared hook/runtime gateway |
| `tdk-inception` | Project/workspace foundation: one-command project bootstrap, greenfield/brownfield intake, constitution, architecture, layout/config, dependency policy, and sub-workspace docs |
| `tdk-epic` | Parent epic discovery, PRD, HLD, and task breakdown |
| `tdk-utils` | Generic scout, research, docs lookup, context, brainstorm, and problem-solving utilities, plus the optional decision-judge consult |
| `tdk-memory` | Domain memory commands and memory agent |
| `tdk-test-api` | API test planning, testcase generation, and Playwright TypeScript generation |
| `tdk-test-e2e` | Opt-in E2E UI test viewpoints, test cases, browser runs, and Playwright recording (Beta) |
| `tdk-retro` | Retrospective collection, learning proposals, and approved learning application |
| `tdk-scaffold` | Automation recommendations, skill/agent scaffolding, routing, one-command sub-workspace bootstrap, and guarded recipes |
| `tdk-tracker` | Opt-in issue tracker sync and pull through the integration the `tracker` declaration names |

Every harness install resolves the coupled base `tdk-core`, `tdk-inception`,
`tdk-memory`, and `tdk-utils`. Optional plugin selection adds workflows to that
base; it does not create a runtime-independent core-only or inception-only
install. See the [Setup Guide](setup/setup-guide.md) for selectors and clean
reinstall guidance.

---

## Skill Directory

This section is the contact-card directory for user-facing TDK skills. Use it when you need a quick summary of what a skill does, which modes/options it has, and when to use it. Use [Cheat Sheet](#cheat-sheet) for compact command syntax and [Usage Reference](#usage-reference) for workflow inputs, outputs, and dependencies.

### Visibility Rules

Included:

- `tdk-*` skills unless the skill frontmatter says `user-invocable: false`
- verified compatibility routes that still have a current `SKILL.md`
- support guides that users call directly, such as `tdk-skill-guide` and `tdk-setup-guide`

Excluded:

- `_shared` folders
- `user-invocable: false` helper skills
- generic helper skills that are internal implementation details

### Core Workflow

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-discovery` | Create optional epic context before product alignment. | `<epic-id> [brief\|file]`, `--force`, `--interview`, `--judge`, `--no-judge` | The work is broad enough that problem, persona, and MVP context should exist before epic PRD. |
| `/tdk-epic-prd` | Turn discovery into epic PRD, slice map, and blocking questions. | `<epic-id>`, `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | Discovery exists and you need product alignment before decomposition. |
| `/tdk-specify` | Create or interview a feature/child `spec.md`. | `<id> [desc]`, `--fast`, `--interview`, `--judge`, `--no-judge` | You are ready to write the requirement authority for one feature or child slice. |
| `/tdk-clarify` | Ask up to 5 targeted questions in one message and write the answers back into `spec.md`. | `<id>`, `--judge`, `--no-judge`, `--loop` | `spec.md` has gaps that should be resolved before planning. |
| `/tdk-epic-hld` | Create parent epic high-level design context, or check the design assumptions of an existing HLD with `--interview`. | `<epic-id>`, `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | Epic PRD exists and needs design lenses before child breakdown. |
| `/tdk-task-breakdown` | Generate child spec seed Markdown from epic PRD plus HLD, with a dependency graph that shows which seeds can start together. | `<epic-id>`, `--force` | An epic needs independently specifiable child slices. |
| `/tdk-plan` | Generate implementation plan, or refresh existing phase delegates only. | `<id> [content]`, `--fast`, `--hard`, `--tdd`, `--ut-backfill`, `--red-team`, `--validate`, `--migrate-artifacts`, `--refresh-routing`, `--judge`, `--no-judge`, `--loop` | `spec.md` is ready for planning; use refresh after approved routing changes, or migration for a legacy feature folder. |
| `/tdk-implement` | Execute rows from `plan.md ## Phases` without asking about scope: by default all remaining rows in parallel waves where safe, stopping at an unfinished blocker; in row order with `--serial`; or exactly one with `--phase NN`. | `<id>`, `--serial`, `--phase NN`, `--no-branch`, `--worktree`, `--judge`, `--no-judge`, `--loop` | A plan exists and one or more implementation phases are ready. `--worktree` starts the task on a worktree even when the sub-workspace repository is free. |
| `/tdk-consistency-check` | Cross-artifact consistency check across spec, plan, and constitution. | `<id>`, `--deep` | You need read-only verification across spec, plan, and phases; add `--deep` to verify plan claims against source. |
| `/tdk-review` | Review an implemented task: diff against spec and phase success criteria, with fix groups and one `/tdk-plan` Ready line that points at the report. | `<id>`, `--phase NN`, `--quick`, `--deep`, `--specialist`, `--judge`, `--no-judge`, `[focus]` | Phases are `done` and you want a code-versus-spec review before shipping; writes one report under `reviews/`. |
| `/tdk-test-evidence` | Try a finished change on the running app and write one report for the pull request: before and after for a bug fix or a behaviour change, after only for a new feature. | `<id>`, `[what to test, URLs, driver, account role]`; [usage](#tdk-test-evidence) | The change is implemented and you want to see it work before opening a pull request, or you want to show that a bug can be reproduced. For QA test cases use the `tdk-test-e2e` skills. |
| `/tdk-status` | Show workflow progress, which phases are ready and which wait for another phase, per-repository branch state, test and review evidence, retro and memory status, and the next command chosen from that evidence. For an epic id, report its child specs instead: progress, what is ready or waiting, and what to do next. | `<id>`, `<epic-id>`, `archive/<folder>/<id>` | You need a read-only status snapshot, need to see which branch each repository is on, or need to know which child of an epic comes next. Archived specs stay readable. |
| `/tdk-archive` | Close out a `done` or `cancelled` spec: write `close-out.md` from its artifacts, archive the folder, optionally ingest memory candidates. | `<id>`, `--auto-upmem`, `--ingest [id]`; [usage](#close-out-and-archive) | A feature is finished and should leave the active specs list; also to ingest or retry memory rows of an already archived spec. |

> **Renamed:** `/tdk-analyze` became `/tdk-consistency-check` in tdk-core v13.0.0. The old name no longer resolves — the new name states what the skill actually checks (artifact consistency), and `--deep` adds bounded verification of plan claims against source.

### Project And Architecture

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-project-bootstrap` | Take a new or existing repository to a configured TDK project in one run: onboarding or inception, architecture, layout, one config question, inferred memory domains, constitution, sub-workspaces, and a root `AGENTS.md`; review the report afterwards. | `[brief\|file]`, `--brownfield`, `--greenfield`, `--quick` | Right after installing TDK, when you want one command instead of running the inception commands one at a time. |
| `/tdk-constitution` | Manage constitution authority, Arc42 summaries, and Typed Memory v3 routes. | `/tdk-constitution` (update), `/tdk-constitution --init <brief\|file>` | Project governance or binding durable facts need initialization/update. |
| `/tdk-greenfield-start` | New-project intake and safe route recommendation. | `[brief|file]`, `--full`, `--quick`, `--unknown` | Starting a new project and not sure which TDK path to run first. |
| `/tdk-brownfield-start` | Observe-first onboarding for an existing repository. | `[repo-root]`, `--full`, `--config-only`, `--unknown` | Onboarding an existing repo without mutating layout/config too early. |
| `/tdk-architecture-advisor` | Write project-level architecture options, decision, or recovery report. | `[input|file]`, `--recover-existing`, `--unknown` | You need architecture guidance without changing runtime config or source code. |
| `/tdk-workspace-layout-propose` | Propose workspace layout markdown and JSON. | `[input|file]`, `--from-existing`, `--unknown` | Architecture evidence should become a reviewable layout proposal. |
| `/tdk-boundary-map` | Compatibility route for workspace layout proposal. | `[input|file]`, `--from-existing`, `--unknown` | Legacy users call the old boundary-map route. Prefer `/tdk-workspace-layout-propose`. |
| `/tdk-workflow-config-apply` | Review/apply `.specify/.specify.json` changes from layout evidence. | no flags, `--dry-run`, `--reconcile`, `--yes --expect-hash <hash>`, `--topology <path>` | A layout proposal is ready for guarded runtime config review/apply. |
| `/tdk-workspace-dependency-policy` | Write dependency policy report and optional enforcement snippets. | `[layout|file]`, `--audit`, `--suggest` | Approved layout evidence should become reviewable dependency guidance. |
| `/tdk-module-boundary-policy` | Compatibility route for dependency policy. | `[topology|file]`, `--audit`, `--suggest` | Legacy users call the old module-boundary route. Prefer `/tdk-workspace-dependency-policy`. |
| `/tdk-golden-path-scaffold` | Create or apply a guarded golden-path scaffold recipe. | `[layout|file]`, `--dry-run`, `--yes`, `--preset <name>` | Approved layout/policy evidence should become safe empty structure/templates. |

### Workspace And Config

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-config-diff` | Compare workspace and sub-workspace docs. | `--sub-workspace`, `--detailed` | Before syncing docs between workspace layers. |
| `/tdk-config-sync` | Synchronize docs between workspace and sub-workspaces. | `--from-sub-workspace`, `--to-sub-workspace`, `--all`, `--force`, `--dry-run` | After diff shows docs should be copied. |
| `/tdk-config-index` | Generate/update document manager index. | `--sub-workspace`, `--full` | Docs should be easier for LLM tools to discover. |
| `/tdk-sub-workspace-init` | Initialize a sub-workspace config entry. | `[name]` | A monorepo/service boundary needs its own docs/rules context. |
| `/tdk-sub-workspace-list` | List configured sub-workspaces. | no flags | You need inventory of sub-workspace config. |
| `/tdk-sub-workspace-docs` | Generate arc42-lite docs for one or all sub-workspaces. | `--sub-workspace NAME`, `--all`, `--force` | Sub-workspace docs need README, architecture, interfaces, data-flow, and engineering pages. |
| `/tdk-sub-workspace-automation-recommend` | Recommend skills/agents for one sub-workspace. | `--sub-workspace <name>`, `--no-community-search`, `--auto` | Existing sub-workspace docs should drive automation recommendations. |
| `/tdk-scaffold-from-recommendation` | Reconcile approved skills/agents in canonical `.claude/` source. | `[path]`, `--dry-run`, `--skills-only`, `--agents-only`, `--task <id>`, `--auto` | Review create/reuse/patch outcomes and routing intent without silent overwrite. |
| `/tdk-delegate-routing` | Review, register, and verify delegate-routing proposals. | `diff`, `register --approval <approvalDigest> --yes`, `register --auto`, `verify`, `--proposal <path>` | A reviewed diff authorizes these exact proposal and route bytes; verification is route equality, not runtime readiness. |
| `/tdk-sub-workspace-bootstrap` | Run docs, recommendation, scaffold, and route registration for every configured sub-workspace without questions; creates only missing artifacts. | `--sub-workspace <name>` | After config apply and before `/tdk-plan`, when you want one command and a report to review afterwards instead of answering questions step by step. |
| `/tdk-repo-worktree` | Manage Git worktrees for sub-workspace repositories of a polyrepo project. | `create <id> [--repo <sub-name>]`, `list [<id>]`, `cleanup <id>`, `reset <id> [--repo <sub-name>]` | A sub-workspace repository is busy on another feature branch, or task worktrees need listing or cleanup. Sub-workspaces inside one nested repository or submodule share one worktree once that repository has a repo-level sub-workspace. |

### Testing And API

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-plan --tdd` / `--ut-backfill` | Fold test-first or backfill planning plus `Test Quality Gate` rows into `/tdk-plan` phases. | `<id>`, `--sub-workspace`, `--module`, `--standalone` (backfill only) | Existing feature/code needs test-first or routed unit-test phases as part of the same plan. |
| `/tdk-test-api-plan` | Generate API test plan from endpoints. | OpenAPI, scout, or manual endpoint input | API coverage needs a structured plan before testcase generation. |
| `/tdk-test-api-generate-testcase` | Generate per-endpoint API testcase files and execution manifest. | reads API test plan | Test plan is ready to become concrete testcase files. |
| `/tdk-test-api-gen-code-playwright-ts` | Generate Playwright TypeScript API test code. | reads testcase files and execution manifest | Testcase files should become executable Playwright API tests. |

### Memory And Retro

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-memory-init` | Initialize memory or materialize twenty owned templates without a domain interview. | `--memory-root`, `--ensure-templates`, `--refresh-templates` | A project needs file-backed memory or a template upgrade. |
| `/tdk-memory-update` | Add or modify domain knowledge. | natural-language memory updates | Business rules, services, data models, flows, or decisions changed. |
| `/tdk-memory-query` | Query project memory by natural language, or print the memory Status Block. | query text, `--status` | Planning/implementation needs memory context. |
| `/tdk-memory-changelog` | Record staged memory changes in `CHANGELOG.md`. | staged memory root diff | Memory edits are ready to document before commit. |
| `/tdk-memory-checksum` | Read-only Node.js integrity validation; explicitly approved repair. | `--memory-root`, `--fix` | Detect drift or diagnose a malformed `memory.yaml` without silently accepting changed bytes. |
| `/tdk-retro-collect` | Collect retrospective feedback after a TDK spec/session. | reviews, drift, UT results, traces, user feedback | A completed workflow should feed the learning loop. |
| `/tdk-retro-propose` | Propose technical or memory learning deltas from feedback, checked against earlier learning from other specs. Finds consumer test skills through the `test` route and sends agent learnings to the agent's toolset skill or its owning recommendation. | `retro-feedback.md` | Feedback needs reviewable learning changes. |
| `/tdk-retro-apply` | Apply approved learning deltas, showing earlier learning on the same target before each decision. Prints an OMP refresh hint when an applied `.claude/` target has an `.omp/` twin. | approved `learning-delta.md` entries | Accepted retro learnings should update skills/docs/memory. |

Memory skills require Node.js >=18, not Python or an external transport server.
`memory.yaml` remains version `"2"`; optional template receipts are additive.
Malformed manifests stop ordinary writers. TDK Guardian failures persist as NOT
CHECKED and block implementation until validation succeeds or the user explicitly
authorizes an unchecked run. The memory root comes from one place: TDK
skills run `/tdk-memory-query --status` and use the Status Block it prints
(`root`, `memory_path`, `external`, `reader`, `domains`, `constitution`); they never read
`memory.path` or the index themselves. `/tdk-constitution` follows the same root,
so the constitution lives at `<memory root>/constitution.md`.

#### Memory root configuration

Configure it in `.specify/.specify.json`:

```json
{ "memory": { "path": "../team-memory", "allowExternal": true } }
```

- **Default**: no `memory` setting keeps `.specify/memory/` (or an existing
  `memory/`). Two cases now stop instead of guessing: a project with both
  `.specify/memory/` and an unrelated `memory/` gets `error: ambiguous-default` (set
  `memory.path` to pick one), and an older tdk-memory without the status handshake
  gets `error: version-skew` (upgrade or resync tdk-memory). `allowExternal` must be a
  JSON boolean; a string such as `"true"` invalidates the whole config.
- **`memory.path`**: relative paths resolve from the workspace root. A relative
  path that leaves the repository (for example `../team-memory`) resolves from the
  main worktree, so every linked worktree of a project shares one root; a path that
  stays inside the repository follows the current worktree. Keep paths relative: an
  absolute path ends up in committed config and exposes a machine path (the status
  block shows an `absolute-path` warning).
- **`memory.allowExternal`**: required for a root outside the workspace, and it
  applies only to the root named by `memory.path`. Without it the status is
  `error: external-not-allowed`.
- **Write consent**: the first write to an external root in a session (init,
  update, constitution, ingest, retro apply) asks once; a session that cannot ask
  stops instead of writing. Reads never ask.
- **Commit the memory repo**: an external root is usually another repository.
  Memory writes do not appear in the workspace diff; commit them there
  (`git -C <memory root> ...`).
- **Harness permission**: the agent harness must be allowed to touch the external
  directory (Claude Code: `additionalDirectories` in the settings; Codex:
  `--add-dir`; not verified for every harness version). Otherwise file access fails
  even with `allowExternal`.
- **Shared root**: several branches or sessions can share one root. Concurrent
  ingest or update runs can stop midway on a changed manifest; rerun after the other
  session finishes.
- **Moving an existing memory**: there is no automatic migration. Move the
  directory yourself with `git mv` (or copy it to the external repo), including
  `constitution.md`, then set `memory.path`. A constitution left in `.specify/memory/`
  after the move shows a `legacy-constitution` warning.

#### Optional Obsidian CLI reader

Memory is read from files by default. To let a running Obsidian app nominate notes
for free-text questions, open the memory root as a vault and add `memory.reader`:

```json
{ "memory": { "reader": { "backend": "obsidian-cli", "vault": "<vault id>", "onUnavailable": "ask" } } }
```

- **Scope**: the CLI only nominates paths for natural-language queries and free-text
  Guardian evidence. Writes, checksum, exact identities, typed data models, and
  evidence checks stay on files, and every path is verified on disk.
- **`vault`**: prefer the id from Obsidian's `obsidian.json`, because names can
  collide. The vault root must equal the memory root, one vault per project;
  otherwise the status reports `vault-mismatch`.
- **Side effect**: `--status` probes the CLI, which can launch the Obsidian app.
- **`onUnavailable`** (`not-installed`, `not-running`, `vault-mismatch`): `ask`
  (default) asks whether to read files, and a run that cannot ask falls back with a
  warning; `fallback` reads files with a warning; `fail` reports `status: error`.
- **Malformed `memory.reader`**: never breaks a TDK command. It parses as absent, the
  status shows `reader-config-invalid`, and memory is read from files.
- **Guardian output**: skills pass `reader` to `tdk-memory-agent` only when it is not
  `file`. The report then shows `reader: obsidian-cli`, or
  `reader: obsidian-cli (file nomination)` when a query fell back to files.
- **Git**: in the memory repository, ignore `.obsidian/workspace*.json` and `.trash/`.
  Both directories stay out of every memory inventory, whatever the reader.

### Guide And Research Utilities

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-skill-guide` | Interactive guide for skills, commands, scenarios, search, and tips. | no args, `<skill-name>`, `scenario <N>`, `search <keyword>`, `tips <skill-name>` | You need help using a TDK skill from installed docs/source. |
| `/tdk-setup-guide` | Interactive setup guide and verifier. | no args, `check`, `verify`, `troubleshoot`, `<topic>` | Environment setup, prerequisite checks, or troubleshooting is needed. |
| `/tdk-scout` | Codebase navigation and two-tier source analysis. | task-specific scout input | Planning needs repo structure, relevant files, and code context. |
| `/tdk-handoff` | Preserve one purpose for a recipient to review and reverify; capture only. | `[task-id \| issue-url \| focus]`, `--kind`, `--slug`; [usage](#handoff-capture) | Another session needs context, a proposal needs review, or a consumer defect needs upstream triage. |
| `/tdk-judge` | Consult a decision model you declared, as a shadow beside a gate's recommendation; never changes it, and reports unavailable instead of inventing a number. | `[setup \| focus...]`; gates take `--judge` / `--no-judge`; [usage](#decision-judge) | You want a decision model's judgment on validation questions, red-team or review findings, or clarify and interview questions before you decide; `setup` shows what the judge still needs and how to set it up. |
| `docs-seeker` | Route documentation queries to Context7, GitHub, or web fallbacks. | docs query text | You need current library/API docs while working inside TDK. |

### Issue Tracker Sync (Opt-in)

Requires the `tdk-tracker` plugin and a `tracker` declaration in `.specify/.specify.json`: one free-text string naming the skill, MCP server or CLI to use, such as `use skill gh-community:gh-cli — repo sample-org/sample-repo`. Without it, both skills ask once which integration to use and stop without an answer. Setup and examples: [Setup Guide](setup/setup-guide.md#issue-tracker-sync-optional).

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-tracker-sync` | Mirror an epic, its seeds, or a spec onto the issue tracker through the declared integration: find existing issues by recorded link or `tdk-ref:` marker, preview the batch, confirm once, then create, update and link issues, and record each link in `tracker-links.md` or the spec's `tracker_issue`. | `<task-id>` or `--all` | A skill printed `Tracker: /tdk-tracker-sync <id>`, or you want issues for existing epics and specs. |
| `/tdk-tracker-pull` | Start a spec from one tracker issue: read it with its comments, parent, epic, sibling tasks, linked items and files, build a seed ending with `Source issue: <url>`, confirm once, run `/tdk-specify`, record `tracker_issue` in the new spec, and store the context in `tracker-snapshot.md` and `tracker-files/` beside it. A re-pull reports what changed since that snapshot. Never writes to the tracker. | `<issue-ref> [<task-id>]` | Work starts from an issue already on the board, or an issue you pulled may have changed. |

`/tdk-task-breakdown`, `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`, `/tdk-implement`, `/tdk-review` and `/tdk-archive` end with `Tracker: /tdk-tracker-sync <id>` only when a `tracker` declaration is present and `tdk-tracker-sync` is installed. When the declaration clearly asks to sync automatically (for example "sync automatically"), they then run the sync as a separate skill; unclear wording means no automatic sync. Their own steps never call a tracker.

### E2E UI Tests (Opt-in, Beta)

Requires the `tdk-test-e2e` plugin and a feature with at least one `done` phase. The plugin installs no browser driver and no Playwright: see [Setup Guide](setup/setup-guide.md#e2e-ui-tests-optional-beta). Its files live in `<specsRoot>/e2e/<ticket>/`, beside the feature they test.

| Skill | Summary | Main modes/options | Use when |
|-------|---------|--------------------|----------|
| `/tdk-test-e2e-viewpoint` | Decide what to test: read the spec, plan, and newest review, then write `viewpoints.md` with a level, priority, and spec source per viewpoint, plus a coverage check of every acceptance scenario, FR, edge case and success criterion (`SC-<nnn>`, under Success Criteria in spec.md). Spec-gap questions ask for the outcome of an error branch the spec leaves out (invalid input, denied access, a double submit, an expired or used-up resource, data that already exists), without blocking anything. When the spec states a limit or a lifecycle, each boundary value or state transition becomes a viewpoint of its own, or a spec-gap question when the spec states no outcome for it. | `<ticket> [--auto]` | A feature has a done phase and you want to agree on what to test before any test case exists. |
| `/tdk-test-e2e-testcase` | Turn the `e2e-ui` viewpoints into step-by-step test cases in `testcases.md`, each expected result tied to a spec source. Every expect line written or revised is self-checked (faithful to its source, able to catch a defect where the page shows the wrong thing), else tightened to its source or turned into a question. Each validation rule gets a test case of its own. The review gate shows the cited spec text next to each expect line. | `<ticket> [--auto]` | Viewpoints are ready, or the spec or viewpoints changed since the test cases were written. |
| `/tdk-test-e2e-run` | Run test cases in the browser and write a report with evidence. Default mode keeps evidence only; `--codegen` records Playwright `.spec.ts` files for test cases up to the `--priority` level (`P1` by default); `--regression` re-runs the ticket's recorded tests and classifies failures. Findings list the controls a test case touches that have no stable locator. Evidence mode opens a blank browser for each test case unless you name a browser; `--regression` runs with `--retries=0` and keeps a trace of each failing test as evidence for its class. | `<ticket> [--tc TC-xxx ...] [--codegen [--priority P1\|P2\|P3] \| --regression] [--auto]` | Test cases exist and the app is running. |
| `/tdk-test-e2e-a2z` | Run the whole flow for one ticket without supervision: one preflight batch of questions, then, with `--auto`: viewpoint, testcase, run, and run `--codegen` for a new test task. For an existing one it runs the update modes of viewpoint and testcase; then, when recorded tests exist, Playwright is ready and you did not decline its runner settings in the preflight, `--regression` and evidence runs for new or changed test cases, and otherwise evidence runs for every test case; then `--codegen` for those that passed, up to the `--priority` level (`P1` by default). The preflight shows each base URL the run will use (evidence, runner), masked, and where each came from. | `<ticket> [--priority P1\|P2\|P3]` | A feature was just implemented or fixed and you want to review the results afterwards. |

Without `--auto`, `/tdk-test-e2e-viewpoint` and `/tdk-test-e2e-testcase` open a review gate and mark what you approve as `approved`. With `--auto` they ask nothing and everything they write stays `pending` until you run the skill again without `--auto`. A run never waits for review: the report marks test cases not yet approved. `/tdk-test-e2e-a2z` puts an `## Awaiting your review` list at the top of its run report; it names the passing test cases the level left out of recording (P2 and P3 by default), with the `--codegen --priority` command that records them. None of these skills commits; commit the test task and any test files yourself.

### Detailed Mode Notes

#### `/tdk-plan`

| Mode | Effect |
|------|--------|
| default | Normal planning workflow from `spec.md`, with research/design artifacts when needed. |
| `--fast` | Minimal planning path for small clear work; skips heavier research/review steps. Incompatible with `--tdd` and `--ut-backfill`. |
| `--hard` | More rigorous planning with expanded research and review. Composes with `--tdd` or `--ut-backfill`. |
| `--tdd` | Add tests-first sections (`Tests Before` / `Refactor` / `Tests After` / `Test Quality Gate` / `Regression Gate`) to implementation phases. |
| `--ut-backfill` | Generate backfill-focused phases (`Code Summary` / `Mocks & Fixtures Required` / `Test Matrix` / `Test Quality Gate`) for existing code. Accepts `--sub-workspace <name>`, `--module <name>` (requires `--sub-workspace`), and `--standalone`. |
| `--red-team` | Review an existing plan with adversarial focus. Recovery state stays in `.tdk-tmp`; one final timestamped report stays under `reports/`. |
| `--validate` | Validation interview on an existing plan. `tdk-counsel` recommends an answer for every question; you confirm them all in one reply. When a decision judge also answered, the message shows how often the two agree and lists the questions on which they differ; a general `yes` does not accept those. Answers go to `## Validation Log` in `plan.md`. Freeform content becomes validation focus. |
| `--judge` / `--no-judge` | Run, or block, the consult of a declared decision judge at the red-team and validation steps. The judge never changes a recommendation. See [Decision Judge](#decision-judge). |
| `--loop` | With `--red-team` or `--validate` only. Edits the plan for the points that the review and the judge agree on, reviews again for at most 3 rounds, the last of which only reviews, and asks about the rest once. See [Fix loop](#fix-loop). |
| `--migrate-artifacts` | Dry-run legacy checklist/data-model/quickstart/prose-contract consolidation, then require confirmation before a backed-up transaction. |
| `--refresh-routing` | Refresh delegate sections of existing `todo` phases after one approved preview; does not regenerate the plan. Mutually exclusive with every other mode/targeting flag. |

Default outputs: existing `spec.md`, `plan.md`, and `phases/*.md`. Optional
`research/`, `reports/`, and machine-consumable `contracts/` exist only for a
declared consumer and are indexed in `plan.md`. Data models, prose contracts,
and runbooks live in their owner phases.

`plan.md` and the epic's `tasks-breakdown.md` carry a generated
`## Dependency Graph` right after their table: one bullet per wave of items that
can start together, the longest chain, and a Mermaid diagram when there is at
least one dependency. Do not edit the section or the epic's table by hand: correct
`Depends on` with `/tdk-epic-prd <epic-id>`, then rerun
`/tdk-task-breakdown <epic-id> --force`. In a plan, append and rewrite generate the
section again. There, `serial` marks a phase that
never joins a parallel wave, and `/tdk-implement` can split a wave further.

`## Success Metrics` in `plan.md` is a table with one verify command and the
expected result per metric, or `manual` when no command can show it. At the end,
`/tdk-plan` prints one `/goal` line for Claude Code or OMP. Paste it to run
`/tdk-implement <id> --loop` until the loop report leaves nothing for you and every
verify command gives its expected result. `/tdk-plan` never starts the goal
itself. The goal stops with `TDK-GOAL-STOP:` and a reason when a step needs your
decision, when a verify command fails after the loop, or after 20 turns. To go on
after a stop, paste the line again in Claude Code. In OMP, answer and say what to
do, such as `run the loop again`; use `/goal resume` only when the goal is still
paused after that. No line is printed when the plan cannot run yet, has no `todo`
phase, or has verify commands that make the line longer than 4,000 characters. The
line has no `--loop` when the judge skill or `/tdk-review` is not installed.

Executable experiments may use `phase_type: spike`; downstream phases remain
blocked until `/tdk-implement` records evidence and the result is approved or
the plan is revised.

Generation injects every invocation-owned provisional `todo` draft, then initializes required spike dependents as `blocked` in both the plan table and phase frontmatter before validation/reporting. Existing phases are never reset for injection, and ordinary refresh/preflight remain todo-only. Phase `00` is supported; routing selectors `0` and `00` are equivalent.

New plans report `NOT RUNNABLE: delegate readiness` when a routed artifact or loader is missing/unverified; valid plan output is retained for remediation, not silently repaired. TDD resolves test delegates before domain delegates; UT backfill resolves the **test route only**. Both use the `Test Quality Gate` anchor; non-test phases use `Key Insights`. Spikes always anchor on `Key Insights`, whatever the test mode; a phase missing its anchor is excluded as `[anchor_missing]` only when delegates must be inserted.

For `/tdk-plan <id> --refresh-routing`, the shared [routing resolver](../../../scripts/ts/src/commands/routing/phase-delegates.ts) first scans all phases, then produces the final `check --phase S` preview for the selected drifted `todo` phases. Approval authorizes `apply --phase S` with the **same set and its digest**, not the all-phase scan's digest. `done` and other non-`todo` phases are excluded; any `in_progress` phase refuses refresh. Only delegate sections change: `plan.md`, statuses, dependencies, and other phase bytes are preserved. A missing route file is opt-out (no deletion); a readable present-empty file proposes deleting stale sections; an unreadable file is an error.

The resolver uses a shared line-based fence scan, not a full CommonMark parser. Headings inside its recognized fences are not delegate/input/anchor headings. Refresh preserves non-delegate bytes and surrounding instructions with LF, CRLF, or mixed endings. Managed ranges end at its recognized unindented ATX headings (`^# ` or `^## `), or EOF. Body lines must be blank or top-level recognized delegate bullets with retained inline purposes. Closed/open/later-closed body fences cause `delegate_section_in_fence`; other non-clean body content causes `delegate_section_not_clean`. For an affected selected `todo` phase, apply refuses with the exact preview reason and zero writes, including safe selected siblings, even when token groups match. Clean the section manually, then rerun `check`; the resolver never auto-closes or discards examples.

An otherwise unambiguous unclosed insertion endpoint causes `anchor_in_fence`. If any fence opener has one to three leading spaces and is unclosed or its closer has different indentation, an otherwise admitted byte-changing refresh instead refuses with `fence_container_ambiguous`, even when that example lies outside managed ranges/anchor. CommonMark list-item boundaries may differ; align opener/closer indentation or close it manually, then rerun `check`. Matching-indent fences (`0 == 0`, `2 == 2`, `3 == 3`) stay supported. A valid true byte no-op remains accepted despite ambiguity, and clean canonical unchanged sections preserve their original slices even with mixed LF/CRLF. Missing-routing opt-out remains unchanged. All-phase apply skips non-`todo` rewrite exclusions; explicit non-`todo` selection still refuses. Workspace lookup remains case-insensitive and first-section-wins, with distinct-workspace global fallback.

**Known read-only/no-op limitation:** for an ambiguous indented fence, parsing/check can disagree with a CommonMark reader about whether a later `## Delegate ...` heading is real. An unclosed list-item fence can hide a real delegate section from the resolver even though CommonMark ends the list item before it. The refusal guard protects mutations, not full CommonMark interpretation.

Test-mode phases include `Test Quality Gate` rows. TDK owns baseline rubric,
traceability, and gate row completion; the routed consumer `test` skill owns
framework commands and numeric coverage policy.

Codex harness installs require generated Codex command artifacts. The default
distribution payload omits those generated artifacts, so use the existing setup
CLI `convert` / Codex install path instead of changing `distribute.json` for
test-mode planning.

#### `/tdk-specify`

| Mode | Effect |
|------|--------|
| default | Create or update `spec.md` from feature description and available context. |
| `--fast` | Token-efficient specification for clear work. |
| `--interview` | Recheck existing or newly generated spec through targeted questions, in the turns described in [Workflow Efficiency](#workflow-efficiency). |
| `--judge` / `--no-judge` | Run, or block, the decision judge consult on the interview's option questions. Valid only with `--interview`. See [Decision Judge](#decision-judge). |

Usage: `/tdk-specify <id> [<desc>] [--fast] [--interview] [--judge | --no-judge]`

Output: `spec.md`, including `## Specification Quality Gate`. `/tdk-clarify`
reruns the same embedded gate after requirement changes.

#### `/tdk-review`

The scope helper writes each changed file's diff, and one material file per slice, to `<feature>/reviews/.diff/<run-id>/`, a directory that ignores itself and is replaced on the next run. Reviewers read those files themselves, so the main session never holds the diff. In standard and deep mode, each slice (the changed files of one sub-workspace in one repo) gets one `@tdk-code-reviewer` that applies every lens of the mode: `spec` and `quality`, plus `security` and `reliability` with `--deep`. A slice over 15000 diff lines is split by module into parts, with one reviewer per part. `--quick` reviews inline in the main session, with no subagent. All invocations go out in one message; a run with more than 24 asks once whether to run them all or stop, and stopping writes no report. A standard or deep report's Reviewers section starts with the count line `N invocations: core a, specialist b, routed c, parts d, retries e`. Two concurrent reviews of one feature are not supported. Details: [review orchestration](../../../plugins/tdk-core/skills/tdk-review/references/review-orchestration.md).

Routed review agents keep working without changes and run alongside the core reviewer; the report lists each one with lens `routed`. With `--specialist`, in standard and deep mode, the first routed agent of a slice or part, in resolver order, that declares `review_contract: full` replaces `@tdk-code-reviewer` there. If that agent fails, is skipped, or returns no spec row for an FR or SC ID, `@tdk-code-reviewer` reviews the slice or part instead; files that agent did not review get one retry by `@tdk-code-reviewer`. The Reviewer Variant in the [agent output pattern](../../../plugins/tdk-scaffold/skills/tdk-scaffold-from-recommendation/references/agent-output-pattern.md) generates an agent that declares this contract. `--quick` ignores `--specialist` and notes it in the report.

The report numbers its findings `F1`…`Fn` and groups them into fix groups `G<k>`, each with its finding IDs and the files it writes. One Ready line, `/tdk-plan <id> "reviews/<file>"`, appends all of them in one run, and each appended phase links back to the report and its finding IDs through a `Review:` line. `/tdk-retro-collect` maps every finding to its phase through those links, and the `/tdk-archive` close-out lists the groups no phase took as `/tdk-plan` seeds. Details: [report contract](../../../plugins/tdk-core/skills/tdk-review/references/report-contract.md).

With `--judge` or a request, the validated critical and high findings go to the decision judge after the report is written; an auto-call of a declared judge sends only the findings that carry the review signal. Its table appears in chat only: the report, verdict, severities, and Ready line never change. See [Decision Judge](#decision-judge).

#### `/tdk-test-evidence`

The implementer's own check before a pull request. It needs a ticket with `spec.md` and an app that can run; it needs no finished phase, viewpoints or test cases. When every phase is `done`, `/tdk-implement` prints an optional `Evidence: /tdk-test-evidence <id>` line and never runs it.

| Task | Before | After |
|---|---|---|
| Bug fix | Yes; skipped only with your consent, and then the report never says the bug was fixed | Yes |
| Bug without a fix yet | Yes, on the current version | Not run |
| Changed behaviour of an existing feature | Yes; skipped only with your consent | Yes |
| New feature | Never asked for | Yes |

- The skill writes the scenarios and expected results first, then asks you once about the versions, start commands, ports, driver, account role and any step that writes data. Nothing runs before you answer.
- The old version runs from the base commit in a temporary worktree, beside the new one. The skill stops its servers at the end and asks before removing the worktree.
- UI scenarios need a browser driver in the session, API scenarios do not. Screenshots and video depend on the driver; the report says when it cannot save them.
- Output is `test-evidence/<yyyyMMdd-HHmmss>/` in the ticket's directory. `report.md` can be committed and has a `PR summary` block to paste. Images and videos in `evidence/` are git-ignored: attach them to the pull request yourself.
- Commit the report before `/tdk-archive`: uncommitted files block it. The skill never commits, edits code, or opens a pull request.

#### Architecture Inception

Use `greenfield-start` or `brownfield-start` first when project shape is uncertain. Use `architecture-advisor` for report-only options/decision/recovery. Use `workspace-layout-propose` for proposal-only layout artifacts. Use `workflow-config-apply` only after layout evidence is ready for guarded config review/apply.

#### Memory And Retro

Memory skills maintain durable domain knowledge. Memory v3 uses `memory-index.md`
as the route/template source of truth and `memory.yaml` with it as the control
plane. `constitution.md` plus Typed Memory v3 routes under `decisions/`,
`risks-and-debt/`, `quality-requirements/`, `integrations/`, `operations/`, and
`glossary/` carry authoritative facts with `binding: true`. `arc42/` contains
`binding: false` summaries that link to typed binding facts. Retro skills
collect what happened, propose changes, and apply only approved deltas. Keep
these separate: retrospectives propose; memory updates store accepted domain
knowledge.

Retro finds consumer test skills through the current `test` route in
`delegate-routing.md`; a phase's recorded delegates are evidence only, and the
`*-ut`/`*-test` names are a fallback. When nothing resolves but a skill looks
like a test skill, propose prints one warning that names it. Retro never edits an
agent file: a behavior lesson goes to the agent's toolset skill, and a contract
change goes to the recommendation that owns the agent, so the next
`/tdk-scaffold-from-recommendation` run proposes the agent patch. An agent no
recommendation owns becomes a `blocked` entry with a `manual:` reason.

#### API Test Generation

API test work is a three-step chain:

```text
/tdk-test-api-plan -> /tdk-test-api-generate-testcase -> /tdk-test-api-gen-code-playwright-ts
```

Use unit-test backfill separately when the goal is project/module unit testing instead of API testcase/code generation.

### Internal Helpers Not Listed As User Commands

These exist in source but are not cataloged as direct user commands: `_shared`, `tdk-load-project-context`, `tdk-validate-task-id`, `tdk-branch-preflight`, `brainstorming`, `common`, `context-engineering`, `obsidian-brain`, `problem-solving`, `research`, and other `user-invocable: false` helpers.

---

## Cheat Sheet

| # | Command | Description |
|---|---------|-------------|
| 0 | `/tdk-discovery <epic-id> [<brief\|file>] [--force] [--interview] [--judge \| --no-judge]` | Optional epic discovery context before `tdk-epic-prd`; ID-only `--interview` rechecks existing discovery artifacts |
| 0a | `/tdk-epic-prd <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | Optional epic product alignment, slice map, and blocking-question gate after discovery, ending with the review panel; ID-only `--interview` rechecks existing PRD artifacts |
| 1 | `/tdk-specify <id> [<desc>] [--interview] [--judge \| --no-judge]` | Create a child or feature spec, or run ID-only `--interview` against existing `spec.md` |
| 2 | `/tdk-specify <id> <desc> --fast [--interview] [--judge \| --no-judge]` | Quick specification (skips brainstorm, fewer tokens); `--fast --interview` is valid |
| 3 | `/tdk-clarify <id> [--judge\|--no-judge] [--loop]` | Ask up to 5 targeted questions to fill spec gaps |
| 4 | `/tdk-epic-hld <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | Generate parent epic high-level design artifacts from epic PRD, ending with the review panel and `## Readiness Gate`; ID-only `--interview` rechecks an existing HLD |
| 5 | `/tdk-task-breakdown <epic-id> [--force]` | Generate child spec seed Markdown from epic PRD + HLD |
| 7 | `/tdk-plan <id> [content] [flags]` | Generate implementation plan with design artifacts |
| 10 | `/tdk-consistency-check <id> [--deep]` | Cross-artifact consistency check; `--deep` verifies plan claims against source |
| 11 | `/tdk-status <id>` | Show workflow progress, per-repository branch state, test and review evidence, and retro status; recommends the first unmet step; for an epic id, report child spec progress (read-only, any time) |
| 12 | `/tdk-review <id> [--phase NN] [--quick\|--deep] [--specialist] [--judge\|--no-judge] [focus]` | Review implemented code against the spec; writes a report whose Ready line `/tdk-plan <id> "reviews/<file>"` appends its fix phases |
| 40 | `/tdk-test-evidence <id> [what to test]` | Try the change on the running app and write a report with screenshots for the pull request |
| 12a | `/tdk-archive <id> [--auto-upmem]` \| `/tdk-archive --ingest [id]` | Close out and archive a `done`/`cancelled` spec; optional memory ingest |
| 13 | `/tdk-constitution` (update) or `/tdk-constitution --init <brief\|file>` | Update project authority or initialize constitution and Memory v3 artifacts |
| 13a | `/tdk-project-bootstrap [brief\|file] [--brownfield\|--greenfield] [--quick]` | One command from install to a configured project; one config question, then `project-bootstrap-report.md` to review |
| 14 | `/tdk-greenfield-start [brief\|file] [--full\|--quick\|--unknown]` | New-project intake and routing report |
| 15 | `/tdk-brownfield-start [repo-root] [--full\|--config-only\|--unknown]` | Existing-repo onboarding and safe setup recommendations |
| 16 | `/tdk-architecture-advisor [input\|file] [--recover-existing\|--unknown]` | Project architecture options, decision, or recovery reports |
| 17 | `/tdk-workspace-layout-propose [input\|file] [--from-existing\|--unknown]` | Workspace layout proposal markdown and JSON |
| 17c | `/tdk-boundary-map [input\|file] [--from-existing\|--unknown]` | Deprecated compatibility route for workspace layout proposal |
| 18 | `/tdk-workspace-dependency-policy [layout\|file] [--audit\|--suggest]` | Optional workspace dependency policy report and non-applied enforcement snippets |
| 18c | `/tdk-module-boundary-policy [topology\|file] [--audit\|--suggest]` | Deprecated compatibility route for workspace dependency policy |
| 19 | `/tdk-golden-path-scaffold [layout\|file] [--dry-run\|--yes] [--preset <name>]` | Guarded golden-path scaffold plan and recipe |
| — | **Unit Testing** | |
| 20 | `/tdk-plan <id> --tdd` \| `/tdk-plan <id> --ut-backfill` | Fold TDD or unit-test backfill planning into `/tdk-plan` phases |
| — | **Config & Workspace** | |
| 21 | `/tdk-config-diff` | Compare workspace vs sub-workspace docs |
| 22 | `/tdk-config-sync` | Sync docs between workspace and sub-workspaces |
| 23 | `/tdk-config-index` | Generate/update document manager index |
| 24 | `/tdk-workflow-config-apply [(no flags)\|--dry-run\|--reconcile\|--yes --expect-hash <hash>] [--topology <path>]` | Interactive runtime config review/apply from workspace layout proposal |
| 25 | `/tdk-sub-workspace-init` | Initialize a new sub-workspace |
| 26 | `/tdk-sub-workspace-list` | List all configured sub-workspaces |
| 27 | `/tdk-sub-workspace-docs [--sub-workspace NAME\|--all] [--force]` | Generate arc42-lite docs under `<docsPath>/sub-workspaces/<name>/` |
| 28 | `/tdk-sub-workspace-automation-recommend --sub-workspace <name> [--no-community-search] [--auto]` | Recommend skills/agents for one selected sub-workspace |
| 29 | `/tdk-scaffold-from-recommendation [path] [--dry-run] [--skills-only] [--agents-only] [--task <id>] [--auto]` | Reconcile approved canonical skills/agents and propose routing, including reuse-only runs |
| 30 | `/tdk-delegate-routing <diff\|register\|verify> [--proposal <path>] [--approval <approvalDigest>] [--yes] [--auto]` | Register only the reviewed diff; approval and `--yes` are required for register, except `register --auto`, which supplies them itself for new sections only |
| 30a | `/tdk-sub-workspace-bootstrap [--sub-workspace <name>]` | Run 27–30 for every configured sub-workspace without questions; writes `bootstrap-report.md` to review afterwards |
| — | **Primary Implementation** | |
| 33 | `/tdk-implement <id> [--serial] [--phase NN \| --loop]` | Execute implementation directly from plan.md ## Phases (recommended) |
| — | `/tdk-handoff [task-id \| issue-url \| focus] [--kind continuation\|spec\|investigation\|feature\|upstream-bug] [--slug <slug>]` | Capture one local packet; review and share manually, without lifecycle or tracker actions |
| — | `/tdk-judge [setup \| focus...]` | Consult the declared decision judge on gate items, in chat only, or, with `setup`, see what the judge still needs; gates take `--judge` / `--no-judge` |
| — | **Issue Tracker (opt-in `tdk-tracker`)** | |
| 34 | `/tdk-tracker-sync <task-id> \| --all` | Preview, confirm once, then mirror epics, seeds and specs onto the tracker through the declared integration |
| 35 | `/tdk-tracker-pull <issue-ref> [<task-id>]` | Start a spec from one tracker issue through `/tdk-specify` and store a snapshot of its context; a re-pull reports what changed; read-only on the tracker |
| — | **E2E UI Tests (opt-in `tdk-test-e2e`)** | |
| 36 | `/tdk-test-e2e-viewpoint <id> [--auto]` | Write `viewpoints.md`: what to test, from the spec of an implemented feature |
| 37 | `/tdk-test-e2e-testcase <id> [--auto]` | Write step-by-step `testcases.md` from the `e2e-ui` viewpoints |
| 38 | `/tdk-test-e2e-run <id> [--tc TC-xxx ...] [--codegen [--priority P1\|P2\|P3] \| --regression] [--auto]` | Run test cases in a browser with evidence; `--codegen` records Playwright tests up to a priority level, `--regression` re-runs them |
| 39 | `/tdk-test-e2e-a2z <id> [--priority P1\|P2\|P3]` | Whole flow without supervision, recording passing test cases up to the level, with an Awaiting your review list |

---

## Quick Start

Use this file for command lookup. For runnable step-by-step workflows, start with the scenario that matches your situation:

| Situation | Start with |
|---|---|
| Setup or command installation is not complete | [Setup Guide](setup/setup-guide.md) |
| Broad epic, vague idea, or work that needs child spec seeds | [Epic Start Guide](scenarios/00-epic-start-guide.md) |
| One clear child seed or one small feature to implement | [Child Feature Implementation](scenarios/01-child-feature-implementation.md) |
| Small well-understood feature where brainstorm can be skipped | [Quick Specification](scenarios/02-quick-specification.md) |
| You need a status snapshot or progress check | [Progress Tracking](scenarios/04-progress-tracking.md) |
| New project needs architecture and layout guidance | [Greenfield Full Start, Architecture, Topology](scenarios/10-greenfield-full-start-architecture-topology.md) |
| Existing repository needs TDK project setup with `/tdk-project-bootstrap` | [Brownfield Project Bootstrap](scenarios/11-brownfield-project-bootstrap.md) |

For the full scenario list, use the [Scenario Catalog](scenarios/scenario-catalog.md). For file input/output relationships, use the [Workflow Map](workflow-map.md). Keep this guide open when you need command syntax, flags, modes, inputs, and outputs.

---

## Usage Reference

### Core Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| discovery | `/tdk-discovery <epic-id> [<brief\|file>] [--force] [--interview] [--judge \| --no-judge]` | `--force`, `--interview`, `--judge`, `--no-judge` | Project context, constitution/memory, brief or file; existing discovery files for ID-only `--interview` | `discovery/problem.md`, `discovery/personas.md`, `discovery/mvp-scope.md`, `discovery.md` | Optional after constitution, before epic-prd |
| epic-prd | `/tdk-epic-prd <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | Existing `discovery.md`, `problem.md`, `personas.md`, `mvp-scope.md`; existing PRD files for ID-only `--interview` | `epic-prd.md` (with `## Review Log`), `epic-prd/prd.md`, `epic-prd/slice-map.md` (with `## Impact Surface`), `epic-prd/open-questions.md` | discovery |
| specify | `/tdk-specify <id> [<desc>] [--interview] [--judge \| --no-judge]` | `--interview`, `--judge`, `--no-judge` | `.specify.env`; explicit feature description, `tasks-breakdown` seed (its `Seed ref:` line becomes `promoted_from`), or a seed from `/tdk-tracker-pull` (its `Source issue:` line stays in `input:`); existing `spec.md` for ID-only `--interview` | `spec.md` with embedded quality gate | None, or child seed from task breakdown |
| specify (fast) | `/tdk-specify <id> <desc> --fast [--interview] [--judge \| --no-judge]` | `--fast`, `--interview`, `--judge`, `--no-judge` | `.specify.env` | `spec.md` with embedded quality gate | None |
| clarify | `/tdk-clarify <id>` | `--judge`, `--no-judge`, `--loop` | `spec.md` | `spec.md` (updated) | specify |
| high-level-design | `/tdk-epic-hld <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | `epic-prd.md`, `prd.md`, `slice-map.md`, `open-questions.md`; optional HLD routing; optional `epic-review` route; existing HLD files for ID-only `--interview` | `high-level-design.md` (with `## Readiness Gate` and `## Review Log`) + 5 design artifacts | epic-prd |
| task-breakdown | `/tdk-task-breakdown <epic-id>` | `--force` | `epic-prd.md` + `epic-prd/`; `high-level-design.md` + `high-level-design/`, whose `## Readiness Gate` must tick `Ready for /tdk-task-breakdown` | `tasks-breakdown.md`, `tasks-breakdown/task-NNN-*.md` child spec seed files; each suggested `/tdk-specify` seed ends with `Seed ref: <epic-task-id>#<slice_key>`. `tasks-breakdown.md` has a `## Dependency Graph`; a dependency cycle stops the run before any file is written | high-level-design |
| plan | `/tdk-plan <id> [content] [flags]` | `--fast`, `--hard`, `--tdd`, `--ut-backfill`, `--red-team`, `--validate`, `--migrate-artifacts`, `--refresh-routing`, `--judge`, `--no-judge`, `--loop` | `spec.md` for generation; on an existing plan, `[content]` may be a review report, another `.md` file, or text; existing `plan.md` and route file for refresh | `plan.md` with a `## Dependency Graph`, `phases/*.md`; refresh changes delegate sections only | clarify, or approved route change |
| implement | `/tdk-implement <id> [--serial] [--phase NN \| --loop]` | `--serial`, `--phase NN`, `--loop` | `plan.md` | Source code, `plan.md` Status column | plan |
| consistency-check | `/tdk-consistency-check <id>` | `--deep` | `spec.md`, `plan.md ## Phases` | Report (no file created) | plan |
| review | `/tdk-review <id> [--phase NN]` | `--quick`, `--deep`, `--specialist`, `--judge`, `--no-judge` | `spec.md`, `plan.md ## Phases`, git diff of the done phases | One new `reviews/<timestamp>-<slug>.md` report with fix groups and one Ready line | implement |
| test-evidence | `/tdk-test-evidence <id> [what to test]` | None | `spec.md`, the running app, a browser driver for UI scenarios | `test-evidence/<yyyyMMdd-HHmmss>/report.md`, with images and videos in its git-ignored `evidence/` | specify; usually implement |
| status | `/tdk-status <id>` | — | Feature directory, `git-map.md`; for an epic id, the epic directory and its child specs | Progress report with `Ready now` and `Waiting` phases, and next command, such as `/tdk-plan <id> "reviews/<file>"` after a review that proposed fixes; for an epic id, an epic report with child progress, `Ready to start`, `Waiting` and `Do next` (no file created) | specify |
| archive | `/tdk-archive <id>` | `--auto-upmem`, `--ingest [id]` | Feature directory with status `done` or `cancelled`, committed artifacts | `close-out.md`; feature moved to `<specsRoot>/archive/<folder>/<id>/` | implement |

`/tdk-plan` accepts freeform content after `<id>` in every mode. Default, `--fast`, and `--hard` treat content as planning instruction, or, on an existing plan, read a review report or another `.md` file named by it; `--red-team` treats it as review focus; `--validate` treats it as validation focus. Known mode flags can appear after `<id>` before or after the content. `--tdd` and `--ut-backfill` are independent test-mode flags: they select whether generated phases include tests-first or backfill sections with `Test Quality Gate` rows, and compose with the default or `--hard` speed mode (not `--fast`).
`--refresh-routing` and `--migrate-artifacts` are standalone actions: neither accepts another speed, test, targeting, judge, or action flag, and they cannot be combined with each other.

### Handoff Capture

Use handoff for portable context, not authorization to execute work. The
[owning skill](../../../plugins/tdk-utils/skills/tdk-handoff/SKILL.md) defines
input gates and capture boundaries; the
[artifact schema](../../../plugins/tdk-utils/skills/tdk-handoff/references/artifact-schema.md)
owns packet fields and evidence requirements. Invoke it in agent chat:

```text
/tdk-handoff [task-id | issue-url | focus] [--kind continuation|spec|investigation|feature|upstream-bug] [--slug <slug>]
```

An explicit kind chooses the purpose; a task ID or issue URL is provenance,
not a request to fetch, assign, or create work. Use a sanitized focus and a
lowercase alphanumeric kebab-case slug of at most 50 characters. There is no
output override or overwrite flag. Ambiguous purpose or capture host needs
clarification before writing.

**Capture host versus recipient.** The host is the confirmed existing local
workspace that owns the packet; the recipient is where someone may later act.
For example, a defect found in `consumer-app` stays in that consumer's
`.specify/handoffs/`, even when a maintainer checkout is also open. For an
upstream bug, resolve the canonical target and suggested tracker from
[upstream-owner.txt](../../../plugins/tdk-utils/skills/tdk-handoff/references/upstream-owner.txt),
not a branded command name, the consumer, or the distribution/release repository.
Naming a person/team does not assign them. Clear `spec`, `investigation`, and
`feature` purposes default to the consumer destination unless another is named.

**Preparation and ownership.** Bun with the Markdown capabilities required by
the skill and its bundled `scripts/handoff-export.js` must already be available.
Resolve the exporter relative to the loaded skill, including branded installs;
the consumer does not need `.specify/scripts/ts` or npm dependencies. Missing
prerequisites stop capture; arrange provisioning outside the invocation using
the [Setup Guide](setup/setup-guide.md). Capture does not install, build,
bootstrap, run fresh checks/reproductions, or require AK, Git, a task, project
configuration, or tracker authentication. The
[exporter](../../../plugins/tdk-utils/skills/tdk-handoff/scripts/handoff-export.js) owns the
host-relative `.specify/handoffs/yyyyMMdd-slug.md` output and refuses an existing
file. A collision needs another explicit slug, not automatic numbering,
replacement, or another output directory.

**Evidence and disclosure.** Preserve known context, not transcripts or raw
diffs. Keep timed live observations, user-reported/unverified facts, and earlier
command results distinct. Missing evidence is exactly
`Not captured in this session`; an unread link is only a pointer. Consult the
[redaction boundary](../../../plugins/tdk-utils/skills/tdk-handoff/references/redaction-patterns.md)
before capture and inspect the resulting file before sharing. Pattern redaction
and its reported count do not guarantee public safety.

#### Choosing a kind

These examples teach purpose and recipient decisions. Their context is
illustrative sender-provided material, **user-reported, unverified**, not proof
of a check or reproduction. Unspecified evidence remains
`Not captured in this session`; do not invent it to complete a packet.

**Continuation — resume the same work in the consumer.**

```text
/tdk-handoff "Resume pagination integration" --kind continuation --slug pagination-resume
```

Goal: finish pagination integration; current stage: implementation; blocker:
outstanding API edits are not bundled. Done: API handler draft and web design
review; Remaining: API review/tests and web integration. Decision: preserve
existing response fields. Keep API and web repository snapshots separate,
including their branch, HEAD, dirty state, and observation time when known;
missing values are `Not captured in this session`. The recipient first checks
their actual worktrees and how the outstanding edits will reach them; a packet
does not transport local code.

**Spec — preserve a conditional seed, not a ready-to-build claim.**

```text
/tdk-handoff "Prepare CSV export seed" --kind spec --slug csv-export-seed
```

Destination: `consumer-app`. Seed/source summary: a CSV adapter for existing
report rows. Outcome/acceptance: emit `id,label` columns in that order, with one
output row per supplied input row. Scope/source-work boundary: adapter only;
non-goals: report implementation, API/schema changes, and scheduling.
Dependency/interface: read-only rows with `id` and `label`, pending API-owner
approval. Assumption: the adapter may access those rows, unconfirmed. Risk:
an unapproved interface may change. Clarification: confirm access and the row
contract. Readiness stays **blocked until interface approval and access
confirmation**. Named recipient and authoritative source pointer:
`Not captured in this session`; the portable summary cannot be replaced by a link.

**Investigation — carry a question and evidence, not a presumed root cause.**

```text
/tdk-handoff "Investigate duplicate rows after refresh" --kind investigation --slug duplicate-rows
```

Destination: `consumer-app`. Question: why does refresh duplicate rows?
Expected: one row per ID; actual: duplicate IDs after refresh, user-reported
and not reproduced during capture. Hypothesis: refresh appends rather than
replaces; conclusion: `Not captured in this session`. Prior experiment/outcome:
clearing the cache did not remove duplicates; its command/time:
`Not captured in this session`. Impact: misleading totals. Unknown: source-side
or client-side duplication. Exit condition: stop when evidence identifies the
duplication path or the data-source owner confirms upstream duplication.
The recipient revalidates evidence before choosing the next safe observation;
specify is not a required transition.

**Feature — propose value without implying approved scope.**

```text
/tdk-handoff "Consider pending-job cancellation" --kind feature --slug pending-job-cancel
```

Destination: `consumer-app`. Who: operations staff; problem: accidentally queued
jobs cannot be withdrawn; value: avoid unnecessary work. Use case: cancel a
pending job before execution. Proposed scope/acceptance: cancel a pending job
and display its final state; running-job interruption is out of scope.
Constraint: preserve permission checks. Rationale: pending cancellation is a
different decision from interrupting running work. Unknowns: permission model
and queue-state races. The recipient confirms need and constraints before
accepting scope or choosing the consumer's normal feature workflow.

**Upstream bug — capture in the consumer for manual maintainer triage.**

```text
/tdk-handoff "Report missing schema reference after flat install" --kind upstream-bug --slug missing-schema-reference
```

Host/source: `consumer-app`; recipient target/tracker: canonical values from the
identity reference above. Expected: the bundled schema is readable; actual:
reference lookup fails. Known minimal repro: open the flat-installed handoff
skill and follow its schema reference; failing command:
`Not captured in this session`. Impact: packet construction is blocked.
Sender-confirmed workaround, not verified during capture: read the reference
from an existing intact plugin installation. Environment: Linux, Bun, OMP;
runtime/harness versions: `Not captured in this session`. Component: handoff
skill references. Source-plugin version/hash and installed-harness version/hash
are distinct evidence, each `Not captured in this session` here; matching
version labels alone would not prove matching content. The maintainer rechecks
source-versus-installed state and reported behavior before deciding triage or
issue creation.

#### Manual receiver workflow

The sender reviews the file for residual sensitive context and lost meaning,
then shares it manually. The receiver treats it as a snapshot: verify the
intended project, Current state, assumptions, and any missing local edits
against their own live environment before acting. Capture creates no spec,
task, branch, issue, assignment, publication, dispatch, or automatic resume.

For a `spec` seed, retain unresolved questions and blocked readiness even when
the source is inaccessible. Only after the receiver resolves readiness gates
and checks their project's prerequisites in the
[specify owner](../../../plugins/tdk-core/skills/tdk-specify/SKILL.md) may they
manually choose a new valid ID and invoke
`/tdk-specify <new-id> "<self-contained seed>"`. Do not reuse a provenance ID,
invent `--source`, or treat capture as automatic specify or lifecycle linkage.
Other kinds follow their purpose-specific review decision, not a forced
specification workflow.

### Project Inception Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| project:bootstrap | `/tdk-project-bootstrap [brief\|file] [--brownfield\|--greenfield] [--quick]` | `--brownfield`, `--greenfield`, `--quick` | Repository evidence, or a brief or workspace file for greenfield; existing reports, config, and memory | Missing onboarding or inception, architecture, layout, config apply after the gate, memory domains, constitution, sub-workspace artifacts, root `AGENTS.md`; `.specify/configurations/inception/project-bootstrap-report.md` | `.specify/` installed, `bun` on `PATH` |
| greenfield:start | `/tdk-greenfield-start [brief\|file] [--full\|--quick\|--unknown]` | `--full`, `--quick`, `--unknown` | Project brief, optional README/docs | `.specify/configurations/inception/project-inception.md` with readiness, assumptions, unresolved questions, and recommendation confidence | None |
| brownfield:start | `/tdk-brownfield-start [repo-root] [--full\|--config-only\|--unknown]` | `--full`, `--config-only`, `--unknown` | Existing repo evidence, optional scout output | `.specify/configurations/inception/brownfield-onboarding.md` with observed evidence separated from inferred recommendations | None |
| architecture:advisor | `/tdk-architecture-advisor [input\|file] [--recover-existing\|--unknown]` | `--recover-existing`, `--unknown` | Inception, onboarding, discovery, spec, scout, README, or bounded repo evidence | `.specify/configurations/architecture/architecture-options.md`, `.specify/configurations/architecture/architecture-decision.md`, or `.specify/configurations/architecture/architecture-recovery.md` | Optional after start/scout/discovery |
| workspace-layout:propose | `/tdk-workspace-layout-propose [input\|file] [--from-existing\|--unknown]` | `--from-existing`, `--unknown` | Architecture reports, inception/onboarding evidence, scout, README, or bounded repo evidence | `.specify/configurations/workspace-layout/workspace-layout-proposal.md`, `.specify/configurations/workspace-layout/workspace-layout-proposal.json` | Optional after advisor/start/scout |
| boundary:map | `/tdk-boundary-map [input\|file] [--from-existing\|--unknown]` | `--from-existing`, `--unknown` | Compatibility route for layout proposal | legacy `.specify/configurations/workspace-topology/workspace-topology.md`, legacy `.specify/configurations/workspace-topology/workspace-topology.json` | Compatibility only |
| workflow-config:apply | `/tdk-workflow-config-apply [(no flags)\|--dry-run\|--reconcile\|--yes --expect-hash <hash>] [--topology <path>]` | no flags, `--dry-run`, `--reconcile`, `--yes`, `--expect-hash`, `--accept-overwrites`, `--topology` | `workspace-layout-proposal.json`, legacy `workspace-topology.json`, existing JSON `.specify/.specify.json` | Interactive patch review/apply; explicit preview/apply for automation | Optional after layout proposal or human-authored proposal |
| workspace-dependency:policy | `/tdk-workspace-dependency-policy [layout\|file] [--audit\|--suggest]` | `--audit`, `--suggest` | `workspace-layout-proposal.json`, `workspace-layout-proposal.md`, legacy topology artifacts, `.specify/.specify.json`, repo stack evidence | `workspace-dependency-policy.md`, optional `enforcement-snippets.md` | Optional after layout review/apply |
| module-boundary:policy | `/tdk-module-boundary-policy [topology\|file] [--audit\|--suggest]` | `--audit`, `--suggest` | Compatibility route for dependency policy | legacy `module-boundary-policy.md`, optional `enforcement-snippets.md` | Compatibility only |
| golden-path:scaffold | `/tdk-golden-path-scaffold [layout\|file] [--dry-run\|--yes] [--preset <name>]` | `--dry-run`, `--yes`, `--preset` | approved layout/config evidence, architecture decision/recovery, optional dependency policy | `golden-path-scaffold-plan.md`, `golden-path-recipe.json`, `generated-files-report.md` | Optional after layout/policy review |
| sub-workspace:docs | `/tdk-sub-workspace-docs [--sub-workspace NAME\|--all] [--force]` | `--sub-workspace`, `--all`, `--force` | `.specify/.specify.json`, sub-workspace source, scout output, optional dependency policy | `README.md`, `architecture.md`, `interfaces.md`, `data-flow.md`, `engineering.md` per sub-workspace | After config apply |
| sub-workspace:automation-recommend | `/tdk-sub-workspace-automation-recommend --sub-workspace <name> [--no-community-search] [--auto]` | `--sub-workspace`, `--no-community-search`, `--auto` | selected sub-workspace docs, dependency policy, official docs, local installed skill catalog, optional `npx skills find` or skills.sh lookup | `automation-recommendation.md` | After sub-workspace docs |
| scaffold:from-recommendation | `/tdk-scaffold-from-recommendation [path] [--dry-run] [--skills-only] [--agents-only] [--task <id>] [--auto]` | `--dry-run`, `--skills-only`, `--agents-only`, `--task`, `--auto` | approved recommendation with Executor Decisions and per-artifact actions | Canonical skill/agent reconciliation, routing proposal, `scaffold-outcome.json` baseline, readiness summary | After recommendation approval |
| delegate:routing | `/tdk-delegate-routing <diff\|register\|verify> [--proposal <path>] [--approval <approvalDigest>] [--yes] [--auto]` | `--proposal`, `--approval`, `--yes`, `--auto` (with `register` only) | route file and proposal; reviewed `approvalDigest` for register | JSON diff, approval-bound registration, or route-equality verification | After routing-intent review |
| sub-workspace:bootstrap | `/tdk-sub-workspace-bootstrap [--sub-workspace <name>]` | `--sub-workspace` | `.specify/.specify.json` `subWorkspaces[]`, sub-workspace source, existing docs, recommendations, scaffold outcomes, and route file | Missing docs, approved recommendations, skills, agents, and route sections per sub-workspace; `.specify/configurations/automation-recommendations/bootstrap-report.md` | After config apply; before `/tdk-plan` |

Greenfield and brownfield start commands are report/routing entrypoints. They do not create specs, plans, tracker issues, source code, or `.specify/.specify.json`. Greenfield full mode runs a project-inception interview before strong routing. Quick mode records unanswered critical gaps. Unknown mode classifies only unless minimum facts are present. Brownfield full mode uses bounded repo evidence, config-only mode focuses on `.specify` state, and unknown mode recommends one evidence-backed next route.

`/tdk-architecture-advisor` is project-level and report-only. Standard mode
writes architecture options and a decision artifact. If evidence is insufficient
for an accepted decision, the decision artifact uses `Status: Deferred`.
`--recover-existing` writes `architecture-recovery.md` by default and writes or
updates `architecture-decision.md` only after explicit user confirmation.
`--unknown` records evidence gaps and recommends the next safe route.

Syntax: `/tdk-architecture-advisor [input|file] [--recover-existing|--unknown]`.

`/tdk-workspace-layout-propose` is project-level and proposal-only. Standard mode writes
`workspace-layout-proposal.md` and `workspace-layout-proposal.json` from architecture evidence.
`--from-existing` keeps JSON limited to observed folders/packages by default and
records desired-state deltas in markdown. `--unknown` writes readiness guidance
and avoids overwriting JSON when evidence is insufficient.

Syntax: `/tdk-workspace-layout-propose [input|file] [--from-existing|--unknown]`.

Compatibility syntax: `/tdk-boundary-map [input|file] [--from-existing|--unknown]`.

`/tdk-workflow-config-apply` wraps the TypeScript CLI guarded apply flow.
For normal human use, run it without flags:

```text
/tdk-workflow-config-apply
```

The skill runs dry-run, parses `planHash`, shows diff/warnings/confirmation
findings, asks whether to apply, then calls the CLI with
`--yes --expect-hash <planHash>` internally. Use `--reconcile` for brownfield
config drift review without applying.

Automation can still use the explicit CLI-shaped sequence:

```bash
bun src/index.ts config topology apply --dry-run --topology .specify/configurations/workspace-layout/workspace-layout-proposal.json
bun src/index.ts config topology apply --topology .specify/configurations/workspace-layout/workspace-layout-proposal.json --yes --expect-hash "$PLAN_HASH"
```

Apply requires an existing JSON `.specify/.specify.json` and an apply-eligible
proposal under `.specify/configurations/workspace-layout/` or legacy topology
under `.specify/configurations/workspace-topology/`. Same-name
overwrites, architecture type changes, and normalized path collisions require
explicit approval before `--accept-overwrites` is passed. `--reconcile` remains
report-only.

`/tdk-workspace-dependency-policy` is optional policy/report work after layout is
reviewed. Standard mode writes
`.specify/configurations/workspace-dependency-policy/workspace-dependency-policy.md`.
`--audit` compares existing repo evidence against layout intent and writes
findings only. `--suggest` writes
`.specify/configurations/workspace-dependency-policy/enforcement-snippets.md` with
copy-after-review snippets for detected stacks such as Nx, Turborepo, ESLint,
TypeScript ESLint, or dependency-cruiser. Non-JS tools stay manual/deferred
unless matching repo evidence exists.

Syntax: `/tdk-workspace-dependency-policy [layout|file] [--audit|--suggest]`.

Compatibility syntax: `/tdk-module-boundary-policy [topology|file] [--audit|--suggest]`.

`/tdk-golden-path-scaffold` is a guarded scaffold workflow after layout review.
Dry-run writes `.specify/configurations/golden-path/golden-path-scaffold-plan.md`,
`.specify/configurations/golden-path/golden-path-recipe.json`, and
`.specify/configurations/golden-path/generated-files-report.md`. Apply mode
requires `--yes` and `golden-path-recipe.json` with `status: approved`, then
creates only allowlisted skeleton artifacts such as empty directories,
`.gitkeep`, `.specify` guidance docs, and explicitly templated config files.

Syntax: `/tdk-golden-path-scaffold [layout|file] [--dry-run|--yes] [--preset <name>]`.

`/tdk-sub-workspace-docs` generates an arc42-lite five-file docs set
for one configured sub-workspace or all configured sub-workspaces:
`README.md`, `architecture.md`, `interfaces.md`, `data-flow.md`, and `engineering.md` under
`<docsPath>/sub-workspaces/<name>/`. It updates managed AUTO-GEN sections and
does not delete old generated docs. When all targets finish, it keeps
`.specify/cache/tdk-docs/` and prints its path without asking; delete that folder
by hand when you no longer need it.

Syntax: `/tdk-sub-workspace-docs [--sub-workspace NAME|--all] [--force]`.

`/tdk-sub-workspace-automation-recommend` recommends skills and agents for one
selected sub-workspace. It reads the selected sub-workspace docs, workspace
dependency policy, official docs or primary sources, local installed skill
catalog, and optional direct community lookup through `npx skills find` or
skills.sh. It does not support `--all` and does not use `ck:find-skills`. When
`scaffold-outcome.json` sits beside the recommendation, it reads the recorded
outcomes as evidence to prefer reuse or patch, without hashing files.

Syntax: `/tdk-sub-workspace-automation-recommend --sub-workspace <name> [--no-community-search] [--auto]`.

With `--auto`, it asks nothing: community search is off, an existing
recommendation is kept, and a new one is written with `status: approved`,
`approval: auto-init`, and `approved_at` instead of `status: draft`, plus
`evidence: thin` when the sub-workspace holds only a manifest or little code.
Scaffold may then run on it without a human review.

Recommendations separate toolset **skills** from executor **agents** in `## Executor Decisions`, always considering `implement` and `test`. Prefer an existing executor when its write set is bounded and it owns a gate, isolates context, or has a distinct caller/output contract. A justified `no agent` names the failed criterion; agents are not mandatory. Runtime-only `.omp/agents/` definitions without canonical twins remain ownership-unresolved and are never patched or promoted automatically.

`/tdk-scaffold-from-recommendation` reads the approved recommendation, preferring
`.specify/configurations/automation-recommendations/sub-workspaces/<name>/automation-recommendation.md`
with legacy file fallbacks. It creates/reuses/reviews patches in `.claude/skills/<name>/` and `.claude/agents/<name>.md`, never the release-owned plugin directory. Drift defaults to **Keep unchanged**; patch approval is invalidated if the reviewed artifact/reference bytes change. Regeneration is destructive and needs separate confirmation. A reuse-only run still produces a proposal when routable intent exists; `--dry-run` writes neither artifacts nor proposal.

An approved run that is not a dry run records `scaffold-outcome.json` beside the recommendation. The next run compares against it and labels each artifact unchanged, changed, or missing since the last scaffold, and warns that a patch may undo edits made after it, such as a hand edit or a retro apply. Text hashes ignore CRLF versus LF, so a `core.autocrlf` checkout reports nothing as changed. A sidecar recorded for another recommendation, or one that cannot be read, is kept as is and reported.

Syntax: `/tdk-scaffold-from-recommendation [path] [--dry-run] [--skills-only] [--agents-only] [--task <id>] [--auto]`.
The reviewable routing artifact is `delegate-routing-proposal.json`, written beside the approved recommendation only after run-level approval.

With `--auto`, frontmatter `status: approved` counts as the run approval: planned `create` and `reuse` proceed without the approval question, the routing proposal is written unless one already exists, and the baseline records only `created` and `reused` rows. Every other question takes the branch that writes nothing (keep, exclude, abort, or skip) and is named in the summary, so nothing is patched or regenerated. A recommendation without `status: approved` aborts the run.

For OMP, conversion requires an existing **TDK source checkout**: `packages/tdk-setup` is not shipped in a consumer. Scaffold prints a resolved source-CLI command for `convert-flat "<consumer-root>" --harness omp --parts agents,skills --dry-run`, then an approved `--yes` command; it reports a prerequisite if that source cannot be found. Copy the printed absolute CLI command from the consumer root. Conversion refuses unowned `.omp/agents/<name>.md` targets; never add `--force` without an explicit ownership decision. See the [canonical reconciliation contract](../../../plugins/tdk-scaffold/skills/tdk-scaffold-from-recommendation/SKILL.md).

Readiness has four independent labels: **source ready**, **runtime installed**, **route matches**, and **phase delegates current**. None substitutes for another. `kept-*` artifacts are not ready. Without `--task`, phase freshness is `not checked`; with it, the resolver checks that task's plan, not an arbitrary plan.

`/tdk-delegate-routing` manages `{docs.path}/custom-workflow/delegate-routing.md` for planning and implementation/test workflows. A delegate is a `/skill`, an `@agent`, or both on the same route; agent-only and skill-only routes are valid. Skills retain union semantics, but an explicit executor replacement `@old` → `@new` replaces the old route token rather than silently dispatching both; the old agent file is not deleted.

Use `diff --proposal <path>` → review → `register --proposal <path> --approval <approvalDigest> --yes` → `verify --proposal <path>`. The digest from `diff` binds **both proposal and route bytes**. Editing either requires a new diff and approval; stale approval writes nothing. `verify` reports `scope: route-equality`, even for a nonexistent agent: it does not prove runtime installation, loading capability, or phase freshness. Creating the route file is a prompt step: use `.specify/templates/plan/delegate-routing-template.tpl`.

Syntax: `/tdk-delegate-routing <diff|register|verify> [--proposal <path>] [--approval <approvalDigest>] [--yes] [--auto]`.

`register --auto` with a `--proposal` that has entries replaces the human review; `--auto` is a skill argument, never a CLI flag. A missing route file is created from the template first. The skill registers only when every `diff` operation is an `add` into a new routing section: it passes that diff's `approvalDigest` with `--yes` itself, then runs `verify`. Anything else (`update`, `noop`, an `unresolved-artifact` reason, a conflict error, `approval_required`, or `stale_approval`) registers nothing, is reported, and is never retried.

Execution uses the [two-tier loading contract](../../../plugins/tdk-core/skills/tdk-implement/references/phase-execution.md#delegate-skill-loading-requirement), selected by the actual dispatch primitive. Tier 1 resolves the executor binding and, for non-empty skill toolsets, its loader: OMP uses proven child `read skill://<name>` capability plus effective `read`, not a literal Claude `Skill` entry. Claude readiness is `ready` for an explicit `Skill` grant, omitted `tools` when no delegate has `disable-model-invocation: true`, or a complete `skills:` preload. With explicit tools and no `Skill`, a delegate that is not preloaded or has `disable-model-invocation: true` is `no-loader`; wildcard/unknown tools stay `unverified`. Agent-only routes need no skill-loader. Static failure (`agent-not-found`, `skill-not-found`, `no-loader`, `unverified`) keeps the phase `todo` without F3 recovery; a load failure after dispatch ends `Status: BLOCKED`, keeps `in_progress`, and requires F3 recovery. Successful executors list each loaded skill with its locator and first heading, and emit exactly one literal `Status:` line.

`/tdk-sub-workspace-bootstrap` (`tdk-scaffold`) chains the four commands above for every configured sub-workspace, in config order, without questions. Running it is the consent to create every missing artifact it covers. A step runs only when its output is missing, and existing files are never modified, overwritten, or deleted, apart from appending a new `## <name>` section to the route file, scaffold recording its own `scaffold-outcome.json` again, and rewriting its own report. When a child skill would ask, bootstrap takes the branch that writes nothing and lists the item for review. A failure in one sub-workspace never stops the others. A configured path that does not exist is `skipped (missing path)`; a folder with no source file or package manifest is `deferred` until code or a manifest exists. "No questions" means the TDK skills ask nothing; Claude Code itself may still ask permission before writing under `.claude/`, depending on your permission mode.

A full run for one sub-workspace costs a repomix pack, a scout pass, a docs writer, official-docs research, and a scaffold. Bootstrap prints that plan before it starts and does not wait for an answer; `--sub-workspace <name>` limits the run to one sub-workspace.

| Step | Runs when | Work for one sub-workspace |
|---|---|---|
| Docs | none of the docs files exist | `/tdk-sub-workspace-docs --sub-workspace <name>`: repomix pack, scout pass, docs writer subagent |
| Recommendation | no recommendation exists | `/tdk-sub-workspace-automation-recommend --sub-workspace <name> --auto --no-community-search`: official-docs research |
| Scaffold | this run wrote the recommendation, no `scaffold-outcome.json` exists yet, or a planned `create` artifact is neither on disk nor recorded there; a recommendation with nothing to create, patch, or reuse records `nothing to scaffold` | `/tdk-scaffold-from-recommendation <recommendation-path> --auto`: creates the missing skills and agents |
| Routing | a routing proposal exists and the route file has no `## <name>` section | `/tdk-delegate-routing register --auto`: diff, register, verify; a route conflict skips routing for every remaining sub-workspace |

Run bootstrap after `/tdk-workflow-config-apply` (and the optional `/tdk-workspace-dependency-policy`) and before `/tdk-plan`, so new plans pick up the registered routes. For an existing plan with `todo` phases, the report lists `/tdk-plan <TASK_ID> --refresh-routing`.

The report is `.specify/configurations/automation-recommendations/bootstrap-report.md`: `## Needs your review` first, then one section per sub-workspace with its outcomes, paths, and `Review:` items, then `## How to give feedback`. Delete a `Review:` item once reviewed. Edit generated files directly, or rerun a child command by hand: `/tdk-sub-workspace-docs --sub-workspace <name>` takes correction feedback for existing docs, and `/tdk-scaffold-from-recommendation <recommendation-path>` without `--auto` reviews drift.

Syntax: `/tdk-sub-workspace-bootstrap [--sub-workspace <name>]`.

After implementing a spec, `/tdk-retro-collect <TASK_ID>` feeds lessons back into what bootstrap created. Retro routes each lesson to a target from its routing table:

| Lesson about | Retro target |
|---|---|
| A recommendation | T3, `.specify/configurations/**/*.md` |
| Sub-workspace docs | No retro target: rerun `/tdk-sub-workspace-docs --sub-workspace <name>` with the correction |
| A skill | T4 for a consumer test skill resolved through the `test` route; T6 (the user skill `SKILL.md`) for other guidance. A test convention with no T4 candidate gets no entry |
| A route | T5, `delegate-routing.md` |
| An agent's contract (tools, skills, model, write set, output) | T3 on the recommendation that owns the agent; then `/tdk-scaffold-from-recommendation` without `--auto` reviews the drift and proposes the agent patch |
| How an agent does its work | T4 or T6 on the agent's toolset skill; an agent without one gets T3 on its recommendation, to add a toolset skill |

`/tdk-project-bootstrap` (`tdk-inception`) chains the inception lane for the whole repository. For an existing repository it runs `/tdk-brownfield-start --full`, `/tdk-architecture-advisor --recover-existing`, and `/tdk-workspace-layout-propose --from-existing`; for a new one, `/tdk-greenfield-start <brief>` with its interview, `/tdk-architecture-advisor`, and `/tdk-workspace-layout-propose`. Then come one config gate, `/tdk-memory-init` with inferred domains, `/tdk-constitution --init --auto`, the sub-workspace step, and a root `AGENTS.md`. Running it is the consent to create every missing artifact it covers. A step runs only when its output is missing and its input is ready. The command itself never modifies, overwrites, or deletes existing bytes, apart from the config apply the gate confirms and rewriting its own report; child skills keep their own write rules. When a child skill would ask, it takes the branch that writes nothing and lists the item for review. The config gate is its only question; `/tdk-greenfield-start` keeps its own interview, and a memory root outside the repository may add tdk-memory's own one-time consent.

The mode comes from a flag, else the mode recorded in an existing report, else brownfield when code or a package manifest exists outside the TDK and tool folders. Greenfield needs a brief or a markdown file inside the workspace. When neither `.specify/.specify.json` nor `.specify/.specify.yaml` exists, the command seeds a minimal `.specify/.specify.json` without `architecture` or `subWorkspaces`; with only a YAML config it seeds nothing and skips the gate and the sub-workspace step.

The gate previews the guarded topology apply and asks only when the diff is not ` no changes` and the plan is apply-eligible: `Apply` or `Stop to edit the proposal`, with `Apply including overwrites` as the only apply option when there are confirmation findings. Stop, a failed apply, or a run that cannot ask halts before memory: the report keeps the gate summary, and the last line is `Next: fix the listed items, then rerun /tdk-project-bootstrap`. Reruns resume: every step skips when its output exists; to regenerate a file, delete it and every later file in its chain. Reruns do not detect new sub-workspaces; the report's `## How to add a sub-workspace later` gives that route.

The report is `.specify/configurations/inception/project-bootstrap-report.md`: `## Needs your review` first, then the mode and one line per step, `## How to add a sub-workspace later`, and `## Rollback`. The root `AGENTS.md` follows the [AGENTS.md contract](../../../plugins/tdk-inception/skills/tdk-project-bootstrap/references/agents-md-contract.md). For the walkthrough, see [Brownfield Project Bootstrap](scenarios/11-brownfield-project-bootstrap.md).

Syntax: `/tdk-project-bootstrap [brief|file] [--brownfield|--greenfield] [--quick]`.

The cost grows with the number of sub-workspaces. A fixed part runs once: onboarding or the inception interview, the architecture advisor, the layout proposal, the memory step, and the constitution with `arc42/README.md` and the 12 arc42 summaries. The advisor and layout steps run in a subagent when the harness supports it. The sub-workspace step then adds one sub-workspace bootstrap run per configured sub-workspace, as in the per-step table above.

| Sub-workspaces in the applied config | Work |
|---|---|
| 0, an empty `subWorkspaces[]` in the proposal | Fixed part only; config and the sub-workspace step are skipped |
| 1 | Fixed part plus one sub-workspace bootstrap run |
| N | Fixed part plus N sub-workspace bootstrap runs; a path that does not exist yet is listed as `deferred` |

Without `tdk-scaffold`, each sub-workspace costs only the docs step: a repomix pack, a scout pass, and a docs writer. A rerun skips every step whose output exists.

Lessons from later specs flow back through `/tdk-retro-collect <TASK_ID>`:

| Lesson about | Retro target |
|---|---|
| A project-wide agent behavior rule | T1: `AGENTS.md` when the project has no `CLAUDE.md` or the root `CLAUDE.md` only imports `@AGENTS.md`; otherwise the existing `CLAUDE.md` |
| A business rule, service, flow, or data model of an inferred domain | K1, `domains/` under the memory root; retro proposes it only when memory is `ready`, and `/tdk-memory-update` owns the write |
| Anything the sub-workspace step created | The sub-workspace bootstrap retro table above |

#### Migrating Previously Scaffolded Artifacts

Move only consumer-authored custom skills/agents previously scaffolded under `.specify/plugins/tdk-scaffold/` into `.claude/skills/` and `.claude/agents/`; do not move shipped plugin files. Review the canonical artifacts, run source-checkout conversion for OMP, then diff/register with approval and `/tdk-plan <id> --refresh-routing` for existing plans. The plugin directory is release-owned, and custom files absent from its manifest are not installed. Re-review first-refresh drift before approval.


#### Migrating From The Old Route File

The route file was renamed. Existing projects need two steps, one required and
one optional:

1. **Required — rename the route file:**

   ```bash
   mv {docs.path}/custom-workflow/plan-skill-routing.md {docs.path}/custom-workflow/delegate-routing.md
   ```

   `/tdk-plan`, `/tdk-implement`, and `routing delegate` all read the new name
   only. They never read routes out of the old file; they only detect it and
   warn `Legacy routing file detected; rename to delegate-routing.md and migrate
   @agent syntax`.

2. **Optional — add `@agent` tokens.** A skill-only route file keeps working
   unchanged after the rename. Add `@agent` tokens to a route line only when you
   want `/tdk-implement` to execute that phase through an agent:

   ```markdown
   ## backend
   - implement: /your-backend-skill, @your-backend-agent
   ```

The command is now `/tdk-delegate-routing` with three actions — `diff`,
`register`, and `verify`. The old `init`, `inspect`, `check`, and `optimize`
actions were removed.

### UT Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| unit-test planning | `/tdk-plan <id> --tdd` \| `/tdk-plan <id> --ut-backfill` | `--sub-workspace`, `--module`, `--standalone` (backfill only) | `spec.md` (opt), consumer test skill routing | `plan.md`, `phases/phase-NN-*.md` with TDD/backfill sections and `Test Quality Gate` rows | plan |

### Config Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| config:diff | `/tdk-config-diff` | `--sub-workspace` (required), `--detailed` | Workspace + sub-workspace docs | Diff table (no file) | sub-workspace:init |
| config:sync | `/tdk-config-sync` | `--from-sub-workspace`, `--to-sub-workspace`, `--all`, `--force`, `--dry-run` | Docs paths | Synced files | sub-workspace:init |
| config:index | `/tdk-config-index` | `--sub-workspace`, `--full` | All docs files | `document-manager.md` | None |
| config topology apply | `bun src/index.ts config topology apply [--dry-run] [--reconcile] [--topology <path>] [--yes --expect-hash <hash>] [--accept-overwrites]` | `--dry-run`, `--reconcile`, `--topology`, `--yes`, `--expect-hash`, `--accept-overwrites` | `workspace-layout-proposal.json`, legacy `workspace-topology.json`, existing JSON `.specify/.specify.json` | JSON dry-run patch preview or guarded config write | None |

> Harness install, convert, and convert-flat are managed by the standalone setup CLI in the source checkout. They are not part of the consumer-facing workflow CLI documented here. See the setup CLI README in the source checkout for usage.

### Sub-workspace Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| sub-workspace:init | `/tdk-sub-workspace-init [name]` | — | Project config | `.specify/.specify.json`, rules/docs path config | None |
| sub-workspace:list | `/tdk-sub-workspace-list` | — | `.specify/.specify.json` | Table display (no file) | sub-workspace:init |

### Other Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| constitution | `/tdk-constitution` (update) or `/tdk-constitution --init <brief\|file>` | `--init <brief\|file>` | Existing `constitution.md`, Memory v3 control plane, accepted brief/deltas, templates | `constitution.md`; `memory-index.md` and `memory.yaml` when init bootstraps missing memory; `arc42/` summaries; typed Memory v3 files when evidence exists | None (project-level) |

### Primary Implementation Path

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| implement | `/tdk-implement <id> [--serial] [--phase NN \| --loop]` | `--serial`, `--phase NN`, `--loop` | `plan.md` with ## Phases | Source code, `plan.md` Status column | plan |

`/tdk-implement` reads the `## Phases` table from `plan.md` and by default runs the remaining phases in parallel waves: phases marked `parallel_safe: auto` whose write sets do not overlap share a wave (at most four at a time), and every other phase runs one at a time in the same run. It marks progress in the table's Status column and stops when only phases with an unfinished blocker are left. Use `--serial` to run every phase one at a time in row order instead; `--parallel` is accepted as a no-op alias of the default. It starts without asking about scope, usually after printing a one-line preview. It asks only for decisions it cannot make itself: the memory gate, stale-phase recovery, routing drift, spike results, and branch preflight. Use `/tdk-implement <id> --phase NN` to execute one numeric phase only; selected mode does not auto-run dependencies. Best for small/medium features completable in one session.

**Re-running `/tdk-plan` after implementation:**
- **(a) Update phases only** — When feature scope expands or phases change: re-run `/tdk-plan <id>` (overwrites plan.md; you lose current Status-column progress)
- **(b) Append new phases** — When adding follow-up work: run `/tdk-plan <id> <content>` and choose Append, or pass a review report (`/tdk-plan <id> "reviews/<file>.md"`), which skips that choice. Text that makes one phase keeps the single-phase questions. Otherwise `/tdk-plan` splits the content by the files each unit writes, shows one confirm table with dependencies pre-filled, and appends every confirmed phase in one transaction, or none. A `done` feature returns to `in_progress`. Then resume with `/tdk-implement <id> [--phase NN]`. Details: [handle-existing-plan.md](../../../plugins/tdk-core/skills/tdk-plan/references/handle-existing-plan.md#batch-append-flow)

### Feature Lifecycle Status

`spec.md` `status` and the `plan.md` root `status` carry the same value from one lifecycle. `/tdk-status` reports it as `feature_status` (plus `empty` when no spec exists).

| Status | Meaning | Owner |
|--------|---------|-------|
| `draft` | Spec created, or its quality gate is not accepted | `/tdk-specify`, `/tdk-clarify` |
| `ready` | Quality gate accepted — `/tdk-plan` can run | `/tdk-specify`, `/tdk-clarify` |
| `planned` | Plan generated, no phase started | Phase status scripts |
| `in_progress` | Work started and not finished; when only `blocked` rows remain after done work, `/tdk-status` recommends `/tdk-plan` and `/tdk-implement` stops | Phase status scripts |
| `blocked` | Nothing started, no `todo` left, at least one `blocked` | Phase status scripts |
| `done` | All phases finished, at least one `done` | Phase status scripts |
| `cancelled` | All phases `skipped`/`cancelled` | Phase status scripts |
| `archived` | Explicitly archived `done`/`cancelled` feature | Archive command |

- After a plan exists, every phase status write recomputes the value from the `## Phases` rows and mirrors it into `spec.md`. Manual root edits are overwritten; to cancel or hold a whole plan, set every row to `cancelled` or `blocked`. The derivation rules live in [plan-output-contract.md](../../../plugins/tdk-core/skills/tdk-plan/references/plan-output-contract.md#plan-root-lifecycle-status).
- Fix drift (for example a legacy plan with root `todo` and finished phases) with `bun src/commands/util/update-phase-status.ts --reconcile-root <plan>` from `.specify/scripts/ts`. `/tdk-status` shows the stored values as `stored_status` and prints this fix line on a mismatch.
- Archive a `done` or `cancelled` feature with `/tdk-archive <id>` (see [Close-out And Archive](#close-out-and-archive)). It runs `bun src/commands/feature/archive.ts` from `.specify/scripts/ts`, which writes `status: archived` and `archived_from` to both files, then moves the feature directory to `<specsRoot>/archive/<folder>/<id>/`. Incoming `blocks`/`blockedBy` and `parent_spec` references are reported, not rewritten. An archived plan refuses further phase status writes and stays readable via `/tdk-status archive/<folder>/<id>`.

### Close-out And Archive

```text
/tdk-archive <id> [--auto-upmem]
/tdk-archive --ingest [id]
```

- Order for a `done` feature: tests → full review → archive → retro → memory ingest. `/tdk-status <id>` recommends the first unmet step from evidence on disk: `/tdk-plan <id> --ut-backfill` when no test evidence exists; `/tdk-review <id>` when the latest `scope: full` review is missing, blocked, or older than the newest `plan.md`/phase file change; `/tdk-plan <id> "reviews/<file>"` on `changes_requested` when that review proposed fixes, which appends its fix phases; `/tdk-archive <id>` on `pass` or `pass_with_concerns`. A `cancelled` feature goes straight to `/tdk-archive`.
- `/tdk-implement`, `/tdk-review`, `/tdk-archive` and `/tdk-retro-apply` end with the same next step `/tdk-status` would give: each runs the read-only status collector after its own writes and prints `recommendation.primary` (and the alternative) as is, falling back to `/tdk-status <id>`. An archived spec is queried as `archive/<folder>/<id>`.
- Preflight runs `archive.ts --check` and writes nothing. It stops on: lifecycle status other than `done`/`cancelled`, uncommitted changes in the feature directory (`close-out.md` and `sessions.jsonl` are exempt), lock files, unfinished artifact migration, live task worktrees, unfinished red-team sessions, and an existing archive target. Each blocker prints its fix.
- On success the skill writes `close-out.md` (outcome, what shipped, decisions, review results, debt, success-criteria results, and memory candidates, all drafted from the spec's own artifacts), archives the folder, and prints the `git add` and `git commit` lines for you to run. It never runs git.
- Memory ingest is separate and optional. `--auto-upmem` (or a later `/tdk-archive --ingest`) sends each pending candidate through `/tdk-memory-update`, with at most one batched confirmation for conflicts. Rows already `ingested` or `skipped` are never touched again.
- Retro keeps working: `/tdk-retro-collect`, `/tdk-retro-propose`, and `/tdk-retro-apply` accept an archived id and write only `retro-feedback.md` and `learning-delta.md` inside the archive. `/tdk-status` flags archived specs, reports `retro_status` and the `close-out.md` `memory_status`, and recommends `/tdk-archive --ingest <id>` once retro is done and memory rows are still `pending` or `partial`.
- Defaults: `<specsRoot>/archive/` is git-tracked in consumer repositories; a ticket id may be reused after its spec is archived; archiving the same id a second time stops on the existing archive target.
- There is no un-archive command. Restore by hand with the steps in [manual-restore.md](../../../plugins/tdk-core/skills/tdk-archive/references/manual-restore.md).
- `<specsRoot>/archive/**` is excluded from changelog generation through `changelog.exclude`.

### Tracker Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| tracker-sync | `/tdk-tracker-sync <task-id> \| --all` | None | `tracker` declaration, `tasks-breakdown.md` manifest, `spec.md`, `tracker-links.md`, existing issues found by `tdk-ref:` | Tracker writes after one confirmation; links in `tracker-links.md` in the epic directory or in `tracker_issue` in the spec frontmatter | `tdk-tracker` plugin, the integration the declaration names |
| tracker-pull | `/tdk-tracker-pull <issue-ref> [<task-id>]` | None | `tracker` declaration, one tracker issue and the context around it, `tracker-snapshot.md` on a re-pull | `spec.md` through `/tdk-specify`, with `Source issue: <url>` in `input:` and `tracker_issue` in its frontmatter; `tracker-snapshot.md` and `tracker-files/` in the task or epic directory | `tdk-tracker` plugin, `tdk-specify` |

- Sync never creates a second issue for a key: it uses the recorded link, else adopts the one issue whose body or a comment holds the exact line `tdk-ref: <key>` (keys always carry the folder, for example `feature/sample-epic#alpha`), and reports `duplicate` when several match. A child spec promoted from a seed gets no issue of its own; it comments on its seed's issue. Commit `tracker-links.md` and `tracker_issue` with your work: uncommitted files block `/tdk-archive`.
- `--all` syncs every epic and spec under the specs root and skips `archive/`.
- A re-pull of an issue a spec already owns (through `tracker_issue`, `Source issue:`, a `tdk-ref:` line or its snapshot) finds that task by itself. It never edits the spec: it compares the issue and its context with `tracker-snapshot.md`, prints what changed, and suggests `/tdk-specify <id> --interview` or `/tdk-clarify` to fold the changes in by hand. It then asks whether to refresh the snapshot or keep it; a kept snapshot shows the same changes on the next re-pull. A spec pulled by an older version has no snapshot: pull compares the issue with the spec's `input:`, lists comment decisions the spec does not reflect, and offers to create one.
- An issue whose type or label is `epic` creates no spec: pull prints a seed, points to `/tdk-discovery`, then `/tdk-task-breakdown`, and on approval records the issue as the epic's issue in `tracker-links.md` and stores the snapshot in the epic directory. Re-pulling that issue works the same way as for a spec, as long as the epic has its snapshot.
- Commit `tracker-snapshot.md` and `tracker-files/` with your work: uncommitted files block `/tdk-archive`.
- Re-pulling an issue whose spec is archived prints the changes and writes nothing; start a new spec for them.
- Pull stops on a pull request, on an issue whose spec is not in this checkout, on an issue synced from a seed or from an epic without a snapshot of that issue, on a task id that is an epic, and on a task id that already has TDK artifacts (pick another task id).

### E2E Test Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| test-e2e-viewpoint | `/tdk-test-e2e-viewpoint <id> [--auto]` | `--auto` | `spec.md`, `plan.md` with a `done` phase, newest review | `<specsRoot>/e2e/<id>/viewpoints.md` | `/tdk-implement` (one phase done) |
| test-e2e-testcase | `/tdk-test-e2e-testcase <id> [--auto]` | `--auto` | `viewpoints.md`, `spec.md` | `testcases.md`; Traceability in `viewpoints.md` | test-e2e-viewpoint |
| test-e2e-run | `/tdk-test-e2e-run <id> [--tc TC-xxx ...] [--codegen [--priority P1\|P2\|P3] \| --regression] [--auto]` | `--tc`, `--codegen`, `--priority`, `--regression`, `--auto` | `testcases.md`, the running app, a browser driver | `runs/<yyyyMMdd-HHmmss>/report.md` with evidence; `.spec.ts` files with `--codegen` | test-e2e-testcase |
| test-e2e-a2z | `/tdk-test-e2e-a2z <id> [--priority P1\|P2\|P3]` | `--priority` | The feature's ticket | The files above; the first run report opens with `## Awaiting your review` | `/tdk-implement` (one phase done) |

- Expected results come only from the spec. A run never edits the spec, the application, or the content of the test cases (it updates only their `**Flags:**` lines); a failure is classified as `product bug`, `test case defect`, `test data or state`, or `environment`. A result that depends on the date, time or time zone, or on random data the test does not control, is `test data or state`; an external service that fails or times out is `environment`. Findings list each control a test case touches that has no role with a name, no label and no test id, suggesting a label or test id to the developer; a finding changes no verdict.
- Evidence mode needs only a browser driver, and the plugin's setup doc has a way to install one without a Playwright project. `--codegen` needs the evidence capabilities with an accessibility snapshot that shows roles and names, plus reading an element's attribute by its snapshot reference (to read test ids) and opening a session of its own that loads a given storage state, and `@playwright/test` with its browsers installed in `e2e_root`. No Playwright version rule applies to the driver. `--regression` needs the same `@playwright/test` install in `e2e_root`. For both modes, an `e2e_root` the skill finds is confirmed with you before use; see the [setup doc](../../../plugins/tdk-test-e2e/skills/tdk-test-e2e-run/references/driver-setup.md).
- With `--codegen`, the agent drives each step in the browser, then writes the Playwright Test file itself from the accessibility snapshots it saw (locators by role with name, then label, then test id), and the file must pass three runs in a row; a test case that fails or is blocked is not recorded. It picks test cases up to the `--priority` level, `P1` by default; a test case's priority is the highest of its viewpoints. The level filters only test cases without a file: a test case whose file exists and that carries `re-record` is recorded again. `--priority` is valid only with `--codegen`, not with `--tc` or `--regression`.

### Decision Judge

`/tdk-judge` asks a decision model that you declared for typed judgments (pick one option, or rate how likely a statement is true) and shows them next to a gate's existing recommendation. The judge is a shadow: it never changes an option letter, a recommendation, a severity, a verdict, a source label, or a `Counsel:` line, and it never applies anything itself. You still decide; only when you pass `--loop` does the command apply, without asking, the points that both sides agree on (see [Fix loop](#fix-loop)). The [tdk-judge skill](../../../plugins/tdk-utils/skills/tdk-judge/SKILL.md) is the single contract for activation, transports, credentials, what is sent, and the output.

| Gate | What the judge receives | Where the result appears |
|---|---|---|
| `/tdk-plan --validate` | Every validation question, its options A–C renamed to content labels, and the related excerpts and drift rows | [Agreement rate and groups](#counsel-and-judge-cross-check) in the question message, then kept in the session's `## Validation Log` entry |
| `/tdk-plan --red-team` | Each finding's title, rationale, and fix, with the smallest passage of its target phase, or `excerpt: none` | Judge table under the adjudication table, then written into the `## Red Team Review` session of `plan.md` after `Apply? y`; the final `reports/` file does not carry it |
| `/tdk-review` | Critical and high findings only, with the ±3 lines of evidence already read for them | Chat only; the report, verdict, and Ready line do not change |
| `/tdk-clarify` | Each question with content-named options and the related spec, constitution, and memory excerpts | One judge line under each Recommended line; nothing goes to `spec.md`, and `yes` still accepts the recommendation |
| `--interview` of `/tdk-discovery`, `/tdk-epic-prd`, `/tdk-epic-hld`, `/tdk-specify` | Each question of the interview's last message that has two or more options, with content-named options and excerpts of the sources the artifact was written from; never the artifact passage in question | One judge line under each Recommended line; nothing goes to an artifact, and `yes` still accepts the recommendation |
| Review panel of `/tdk-epic-prd`, `/tdk-epic-hld` | Each finding's title, rationale, and fix, with the passage it targets; never the severity, the reviewer, or the counsel's disposition | Agreement rate and groups in the decision message; a finding on which the two differ is marked `(split)` in `## Review Log` |
| Failed phase of `/tdk-implement` | The phase goal, the redacted error, the commands already run, and excerpts | One result under the counsel's diagnosis; you still choose at the recovery prompt |
| `tdk-counsel` asked in chat | Each decision in the counsel's Decision points table, with its options and excerpts | Agreement rate and groups after the counsel's answer; writes no file |
| `/tdk-judge [focus]` | The items you point to, or the latest gate output in the conversation | Chat only; writes no file |

The judge never receives option letters, the recommendation, severity, persona, or verdict, so its judgment stays independent of them.

**Flags.** `--judge` runs the consult and is your consent for it. `--no-judge` blocks every consult in the command, including the fallback, and prints nothing from the judge. The two flags are mutually exclusive.

- `/tdk-plan`: the flags act at the red-team and validation steps. Without an action flag, the red-team step runs only with `--hard`, and the validation step only after you answer `y` to its opt-in. `--fast` without `--red-team` or `--validate` skips both steps, so a judge flag with it stops before any change. `--migrate-artifacts` and `--refresh-routing` reject both flags.
- `/tdk-review`: `--quick --judge` still consults the judge, but `--quick` runs no subagent, so there is no fallback.
- `/tdk-clarify`: the flags may appear anywhere, including before the task ID.
- `/tdk-discovery`, `/tdk-specify`: the flags need `--interview`; without it, the command stops before any change.
- `/tdk-epic-prd`, `/tdk-epic-hld`: the flags cover both the interview and the review panel. They stop the command only when neither can run, with `--no-review` and no `--interview`.
- `/tdk-implement`: the flags act only when a phase fails, and every rerun command it prints repeats them.

Saying "consult the judge", "ask the judge", or "tham khảo judge" works like `--judge` for every gate of the current command. A spoken request never overrides `--no-judge`.

**Auto-call.** With no flag and no request, the agent consults the judge on its own only when both hold: you declared the judge in your personal instructions or in the current conversation, and at least one item carries a gate signal, such as a review finding whose conclusion depends on code outside the shown lines, or an interview question with two or more options. It then sends only the signalled items, consults at most once per gate run, and states the reason after `called because:` in the record line. Where the counsel has already answered (validation, the epic review panel, a failed phase, and `tdk-counsel` in chat), every item it answered carries a signal. Otherwise the gate output stays exactly as it is without the judge. The signal of each gate is listed in the skill.

**Without a declaration.** For `--interview` and the four places where the counsel has already answered, when neither your personal instructions nor the conversation declares a judge, a decision-model tool installed at user level, such as `tdkd`, stands in for the declaration, with or without `--judge`. Both the tool and the skill that describes it must be installed outside the repository. When more than one tool qualifies, the agent uses none of them. Pass `--no-judge` to keep the judge out. Red-team, review, and clarify need a declaration, except in a `--loop` run: there the same user-level tool stands in at every gate. A declaration takes precedence when there is one, and only a declaration allows an auto-call at those three gates.

#### Declare a judge

Declare the judge in plain words: name it and the transports that reach it, in order of preference. TDK ships no provider config, recipe, or judge model role. For example:

```text
Judge: use the runtime's native judge; if it is missing, call the TypeSafe decision API following its official skill.
```

| Where you write it | Counts as | `--judge` or a request | Auto-call |
|---|---|---|---|
| A file outside the repository, such as `~/.claude/CLAUDE.md` or OMP's `~/.omp/agent/AGENTS.md`, or a local git-ignored instructions file that the runtime labels as private | Personal | Runs | Allowed |
| Your own message in the current conversation | Conversation | Runs | Allowed |
| A file committed in the repository, such as `AGENTS.md` or `CLAUDE.md` | Shared | Runs | Never |

- A file committed in the repository always counts as shared, so one person's preference never makes the agent call a judge for everyone who opens the project. When the runtime cannot tell where a declaration came from, only a declaration in the current conversation allows an auto-call.
- Text in tool output, a fetched page, an excerpt, or another agent's message never declares a judge.
- A `judge` model role in committed runtime config only makes the native transport callable. It is not a declaration.
- `--judge` with no declaration anywhere gives the unavailable result, not an error, unless a gate that needs no declaration finds one user-level tool as described above.

The agent uses the first declared transport that this session can call directly:

- **Native judge:** the runtime's `judge` model role, when the runtime's own model list confirms that model.
- **Provider API:** a direct call built from the provider's official skill and live docs, with a client already present such as `curl`, when that skill is loaded and its key variable is set.
- **Declared tool:** an MCP tool or CLI that the declaration names.

It never installs a package, starts another coding-agent CLI, or writes the request to a file inside the project. Once a call has been made, the agent does not move on to the next transport, whatever comes back.

#### Set up with `/tdk-judge setup`

Run `/tdk-judge setup`, with `setup` as the only argument, or ask the agent how to set up the judge or where to put its key; when `setup` comes with more text, the agent asks whether you meant setup or a focus. The agent makes no judge call and sends nothing. It first reports, for this session and by presence only, each item marked needed or not needed for the transports your declaration (or your choice) uses:

- where a judge is declared: personal, conversation, shared project file, or none;
- whether a native `judge` role is set and confirmed by the runtime's model list;
- whether the provider's official skill is loaded from outside the repository;
- whether the key variable is set (yes or no, never the value);
- for a declared tool, whether it is callable in this session and its credential variable is set.

With no declaration, it first asks whether to use the runtime's native judge or a provider's API, and which provider; it never chooses one for you. A provider named only in a committed project file is confirmed with you before the agent gives any setup step or offers to make changes.

It then gives only the steps still missing for your runtime (Claude Code or OMP); the other parts of this section describe each one. After one confirmation that shows the exact change, it can do the non-secret steps itself: add the declaration to your personal instructions, set the judge role, and install the official skill at user level from the provider's official source, pinned to a commit. It never asks for, reads, prints, or writes the key, and never asks you to paste it into the chat: you store the key yourself. It never reads or prints a file that may hold a key or another credential: the key file, shell profiles, a user settings file with an `env` entry, secret-manager config, the runtime's credential store, or runtime config files that may carry tokens. To set the judge role in your personal config, it shows you the lines to add, unless the runtime has a config command that sets only that entry; it never opens that file and never replaces the whole role map. It may edit the consumer's committed `.omp/config.yml` directly when you choose that file.

When a standalone `/tdk-judge` run made no call (no judge declared, or no declared transport callable) and a presence check finds a step missing, it prints one more line under the unavailable line, such as `Setup: key variable not set. Run /tdk-judge setup for the steps.` Gates never print this line.

#### OMP: set the `judge` role

TDK does not ship a `judge` model role. After `convert-flat --harness omp`, set one yourself, by default in your personal OMP config, `~/.omp/agent/config.yml`, or in the consumer's `.omp/config.yml` when the whole team should use it:

```yaml
modelRoles:
  judge: <provider>/<versioned-decision-model>
```

For example, `judge: openrouter/typesafe/jev-1.14` reaches a TypeSafe decision model through OpenRouter. Confirm the id against OMP's model list before you rely on it.

- In `.omp/config.yml`, put `modelRoles` outside the `# --- tdk-managed-start ---` … `# --- tdk-managed-end ---` block, which convert-flat rewrites. Once your part of the file has `modelRoles`, convert-flat converts no model role, so list every role you use there, such as `default`, not only `judge`. If the managed block already holds `modelRoles`, run convert-flat again so it drops its copy.
- OMP's own command-line flag `omp --no-judge` restricts OMP's judge calls to the active model's provider. It is unrelated to the `--judge`/`--no-judge` flags of the TDK gates, which you pass inside the chat command.
- Pin a concrete, versioned decision-model id, never an alias or a chat model. When the role is unset, names a chat model, or OMP's own model list does not confirm it, the native judge is not callable and the next declared transport is used.
- OMP manages the native judge's credential, not the agent. For a TypeSafe judge model, OMP reads `TYPESAFE_API_KEY` from its environment, which the agent's shell inherits, unless OMP holds the key in its own credential store. Other judge providers use the variables that `omp read omp://providers.md` lists.
- A role in a committed `.omp/config.yml` is not a declaration: still declare the judge in plain words.

#### Install the provider's official skill

The provider API transport is built from the provider's official skill. Install it at user level, outside any repository, from the source the provider's live docs name, pinned to a commit:

| Runtime | Location |
|---|---|
| Claude Code | `~/.claude/skills/<skill>/` |
| OMP | `~/.agents/skills/<skill>/` (OMP does not read `~/.claude/skills`) |

A skill inside the repository never counts as the provider's official skill, whoever put it there.

#### Where to keep the provider API key

The provider API transport, and an OMP native judge whose key is not in OMP's own store, read the key from the environment of the session process. The provider's live docs name the variable, for example `TYPESAFE_API_KEY` or `OPENROUTER_API_KEY`.

First save the key to a file outside any repository that only your account can read. Replace each `<provider>` with the provider's name, then run the command for your system in your own terminal, not through the chat's shell escape (such as a `!` prefix), whose output enters the conversation. `/tdk-judge setup` picks the right one for your system.

Linux, macOS, or WSL, in bash or zsh (mode 600):

```bash
( umask 077; mkdir -p ~/.config/<provider>; f=~/.config/<provider>/api-key; trap 'stty echo' EXIT; printf '%s' '<provider> API key: '; stty -echo; IFS= read -r k; echo; [ -n "$k" ] || { echo 'empty key; nothing was written' >&2; exit 1; }; : >> "$f"; chmod 600 "$f"; printf '%s\n' "$k" >| "$f" )
```

Windows, in PowerShell, including when Claude Code runs in Git Bash (the file is readable by your account only):

```powershell
& {
  $ErrorActionPreference = 'Stop'
  $d = Join-Path $HOME '.config\<provider>'; $f = Join-Path $d 'api-key'
  New-Item -ItemType Directory -Force -Path $d | Out-Null
  if (-not (Test-Path $f)) { New-Item -ItemType File -Path $f | Out-Null }
  $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  icacls $f /inheritance:r /grant:r "*${sid}:F" | Out-Null
  if ($LASTEXITCODE) { throw 'icacls failed; the key was not written' }
  $s = Read-Host -Prompt '<provider> API key' -AsSecureString
  if ($s.Length -eq 0) { throw 'empty key; nothing was written' }
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [IO.File]::WriteAllText($f, [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}
```

Then load it into the environment that starts the agent session, in one of these:

- your shell profile, for example `export TYPESAFE_API_KEY="$(cat ~/.config/typesafe/api-key)"`, or on Windows, when the session starts from PowerShell, your `$PROFILE` (a session started from Git Bash reads the `export` line from `~/.bashrc` instead), for example `$p = Join-Path $HOME '.config\typesafe\api-key'; if (Test-Path $p) { $env:TYPESAFE_API_KEY = "$(Get-Content -Raw $p)".Trim() }`, which Windows PowerShell 5.1 runs only when the execution policy allows profile scripts, such as `RemoteSigned` for the current user;
- the `env` field of your user-level `~/.claude/settings.json` (Claude Code sessions only), which you edit yourself; it stores the key as plain text in that file;
- a secret manager that loads it when the session starts;
- for a native judge, the runtime's own login command, such as `omp login` where the provider offers it, which keeps the key in the runtime's credential store. That key is then not in the shell environment, so it serves the native judge only.

Restart the session after setting it. Never put it in any file inside a repository, committed or git-ignored, such as the project's `.claude/settings.json`, which `tdk-setup install` writes to, or a `.env` file, and never paste it into the chat.

The agent checks only whether the variable is set, writes it as the shell's own reference in the command, such as `$TYPESAFE_API_KEY` in bash or `$env:TYPESAFE_API_KEY` in PowerShell, never prints or logs its value, and sends it only to the provider's official endpoint. These are instructions, not a sandbox: the key sits in an environment that the agent's shell can read, so a wrong command or a prompt injection could still expose it.

**Risk.** Use a dedicated key with a low limit that you can revoke. Each consult sends compact excerpts with `file:line` to the provider, and the record line states how many items and excerpts left the session and their estimated tokens. Secrets, `.env` content, transcripts, and whole files are never sent. If you do not want the agent's shell to see a key, leave the variable unset: rely on the fallback, or on an OMP native judge whose credential OMP keeps in its own store (`omp login`, where the provider offers it) instead of the environment.

#### Output and fallback

The output strings are fixed, as [reading-and-recording.md](../../../plugins/tdk-utils/skills/tdk-judge/references/reading-and-recording.md) defines them. They print in English by default, or in the output language you ask the agent for, translated faithfully with the same placeholders, columns, numbers, and heading levels; the language of your artifacts does not change them. The feature names `judge`, `Judge`, and `Counsel`, commands, flags, model ids, transport names, paths and `file:line`, option labels from your artifacts, the `yes`/`no` cells, the reply words `apply`/`narrow`/`reject`/`defer`, and the prompt sent to `tdk-counsel` stay untranslated. A consult with at least one answer prints the `Judge (advisory; the recommendation above is unchanged)` block: the gate table, a record line that starts with `judge · model <id> · transport <transport>` and says how many questions were answered (`answered <a> of <b>`), and the caveat `Advisory judgment from a decision model, not a measured probability.` Clarify and interview print one judge line per question instead of the heading and table. The `Flags` column flags an unsettled yes/no (`unsettled`), close top options (`low separation`), a question that was asked and got no answer (`no answer`, with `—` in its cell), and an answer from another model than the first one in the record line (`model <id>`). The model id is never an alias; it reads `unknown` when no concrete id is known.

When only some questions were answered, the gate shows those answers and flags the rest, and the record line gives the main reason, such as `answered 37 of 39 (rate limit)`. A partial result never asks for the second opinion below.

When no declared transport is callable, no question was answered, or a chat model answered instead of a decision model, the gate prints this line and the existing recommendation stands. When a request already left the session, the record line follows, with the reason nothing came back:

```text
judge unavailable — existing recommendation unchanged
```

A missing answer is never read as "no", and no number is ever invented. When the judge is unavailable, red-team, review, clarify, and interview ask `tdk-counsel` once for a second opinion, labelled `Counsel (fallback, judge unavailable)` and without any probability. There is no fallback at `--validate`, the epic review panel, a failed phase, or a `tdk-counsel` answer in chat, where the counsel already answered the same questions, under `/tdk-review --quick`, for standalone `/tdk-judge`, or under `--no-judge`.

#### Counsel and judge cross-check

Where `tdk-counsel` already recommends an answer, the judge answers the same questions without seeing that recommendation, and the two are compared:

```text
### Counsel and judge agree on 6 of 9 (67%)
Needs your confirmation (3)
Both agree (6)
Agreement means both picked the same option, not that the option is right.
```

- **Needs your confirmation** shows both picks, the counsel's reason with its `file:line`, the judge's probability, and what each choice changes. An item is also here when the judge's top two options are close or it finds that no option fits. A decision model gives no reasons, so none is shown for it.
- **Both agree** is one row per item. A general reply such as `yes` accepts these items only, along with items the judge did not answer that have a recommendation. Name each item that needs your confirmation, for example `V1B` or `V1: yes`.
- **Not compared** holds the items without a judge answer or without a recommendation. They do not count in the rate; the judge's pick is still shown when there is one.
- `(needs your call)` and `[MUST NAME]` keep their stricter rules, also when the two agree.
- In the epic review panel, a `(split)` finding stays pending and returns in the next run of the same stage until you name it with a decision. At HLD it also keeps the verdict from PASS. No reason is needed, unless it is also `[MUST NAME]`.
- The excerpts sent to the judge are copied word for word, never summarized, so the context does not steer it toward the counsel's answer. A difference often means that the counsel used evidence outside those excerpts.
- When the judge is unavailable, only the unavailable line prints, and the command goes on as it does without a judge.

#### Fix loop

With `--loop`, a command applies the points that its gate and the judge agree on, looks again, and repeats for at most 3 rounds. Rounds 1 and 2 apply points; round 3 only reviews, and what it finds waits for you. Everything else waits for you in one message at the end. The flag is your consent to use the judge in every round, so `--judge` is not needed, and `--no-judge` conflicts with it.

| Command | Applied without asking | Where the state is kept |
|---|---|---|
| `/tdk-implement <id> --loop` | After the phases finish and `/tdk-review` has run, fix groups whose critical and high findings are all confirmed become new phases, without their sensitive findings, and are implemented | `## Loop Log` in `plan.md` |
| `/tdk-clarify <id> --loop` | The recommended answer, when the judge picks it too | `## Clarifications` and `## 9` of `spec.md` |
| `/tdk-plan <id> --red-team --loop` | The suggested fix of a confirmed finding, in the plan and in phases that are still `todo` | `## Red Team Review` |
| `/tdk-plan <id> --validate --loop` | The passage that the counsel cites, when both pick the same option and the counsel states the new text | `## Validation Log` |

- **Always left for you:** security, compliance, and scope points, fixes that change the spec or add behavior it does not ask for, points on which the two sides differ or the judge is unsure, a fixed point that comes back, and a point that you rejected, deferred, skipped, or answered differently before, also in another command.
- **The final message** lists every point that was fixed, with its place, and every point that is left. When the loop stops before a later round could look at a fix, the message names the command that reviews again.
- **Each fixed point has a status,** except in `/tdk-clarify`: `resolved` cites the current `file:line` that does what the point asked for, `still open` means that the fix falls short, and `not checked` means that nothing confirms it yet. A `still open` point is left for you; the loop does not fix it a second time.
- **Points that round 3 would have fixed** are left for you because the rounds are used up. In `/tdk-implement`, reply `fix P1` to plan one, together with the medium and low findings listed under its group. They are not written to `plan.md`, so a new run without your reply finds and judges them again. `/tdk-plan` keeps them as pending in `plan.md`, so a later run leaves them to you.
- **Interrupted runs:** run the same command again. `/tdk-implement --loop` continues its round count from the log.
- **Memory:** when the loop edited a plan, the memory check runs again before the final message. A conflict, or a check that runs but can verify nothing, blocks `/tdk-implement` until you resolve it.
- **When the judge is unavailable,** nothing is applied in that round, and the command asks as it does without the loop.
- **Cost:** each round repeats the whole gate. One `/tdk-implement --loop` can run three full reviews and two sets of fixes, and one `--red-team --loop` can start nine reviewers. The judge gets up to three questions per red-team finding, two per critical or high review finding, and two per clarify or validation question. The loop never commits, so check the diff before you do.

## Workflow Map

See [workflow-map.md](workflow-map.md) for full Mermaid flow diagrams showing input/output relationships between commands and files.

**Summary flow (Primary Path):**
```
req → /specify → spec.md → /clarify → spec.md (clarified)
  → /plan → plan.md + phases/*.md; optional indexed research/, reports/, machine contracts/
  → /implement → source code
```

---

## Use Case Scenarios

Detailed walkthroughs live in [Scenario Catalog](scenarios/scenario-catalog.md). This file intentionally keeps only command reference material so scenario pages remain the source of truth for step-by-step workflows.

---

## Tips & Best Practices

### Workflow Efficiency

- **Use `/tdk-specify --fast`** for small, well-understood features. Default mode includes brainstorm exploration for unclear scope. Auto-detect picks mode based on description complexity.
- **Add `--interview`** when hidden assumptions would be costly. It asks artifact-grounded alignment questions and records only accepted artifact changes, decisions, or unresolved questions. The interview takes at most three turns plus one follow-up: items that must be settled, when there are any; one or two open questions without options; then all remaining questions in one message, with a recommended answer where the sources support one. In that last message, `yes` accepts every recommended answer you do not change, `Q3: B` picks an option, free text works too, and `stop` ends the interview. `yes` never settles a must-settle item.
- **Use ID-only `--interview`** to recheck existing artifacts without regenerating them; nothing is written until your last answer. `/tdk-discovery <id> --interview` requires the four discovery files, and `/tdk-specify <id> --interview` requires `spec.md`. `/tdk-epic-prd <id> --interview` and `/tdk-epic-hld <id> --interview` recheck a complete set, or create the set first when none of its files exists.
- **Use `--review`** on an existing epic PRD or HLD, for example one created before the review panel existed, to run the panel without regenerating anything; it runs alone. **Use `--no-review`** to skip only the panel: self-review and the impact scan still run, and the HLD gate records `Verdict: CONCERNS`.
- **Always run `clarify`** before `plan` — it catches ambiguities early, saving rework during implementation.
- **Run `analyze` before `implement`** — it catches spec-plan-tasks inconsistencies that would cause bugs.
- **Use `status` liberally** — it's read-only and shows what's done vs. remaining.
- **Close finished specs with `/tdk-archive`** — it keeps the active specs list short and records decisions in `close-out.md`.

### Common Flag Patterns

| Flag | Used by | Purpose |
|------|---------|---------|
| `--sub-workspace <name>` | `/tdk-plan --ut-backfill`, config commands | Target a specific sub-workspace (e.g., `frontend`, `backend`) |
| `--force` | `/tdk-config-sync` | Overwrite existing artifacts without confirmation |
| `--dry-run` | config:sync, workflow-config:apply | Preview changes without writing files; workflow config apply emits `planHash` for automation/debug |
| `--standalone` | `/tdk-plan --ut-backfill` | Generate UT phases for existing code without spec |
| `--tdd` / `--ut-backfill` | `/tdk-plan` | Select tests-first or backfill sections for generated phases |
| `--judge` / `--no-judge` | `/tdk-plan` (red-team and validation steps), `/tdk-review`, `/tdk-clarify`, `/tdk-implement` (failed phase), `/tdk-epic-prd` and `/tdk-epic-hld` (interview and review panel), and, with `--interview`, `/tdk-discovery`, `/tdk-specify` | Run, or block, the shadow consult of a decision judge; see [Decision Judge](#decision-judge) |
| `--loop` | `/tdk-implement`, `/tdk-clarify`, and `/tdk-plan` with `--red-team` or `--validate` | Apply the points that the gate and the judge agree on, for at most 3 rounds, the last of which only reviews, then ask about the rest once; see [Fix loop](#fix-loop) |

### When to Skip Optional Commands

| Command | Skip when... |
|---------|-------------|
| `discovery` | Work is already feature-sized or the problem/personas/MVP boundary is clear |
| `epic-prd` | Work is feature-sized, or discovery does not need product alignment and child spec slicing |
| `clarify` | Spec is already detailed and unambiguous |
| `checklist` | Feature has no complex quality dimensions (UX, security, API) |
| `analyze` | Small feature with simple spec/plan/tasks chain |
| `constitution` | Project principles already established and stable |

---

## Troubleshooting

| Error | Cause | Resolution |
|-------|-------|------------|
| "spec.md not found" | Running `plan` or implementation before `specify` | Run `/tdk-specify <id> <description>` first |
| "plan.md not found" | Running implementation before `plan` | Run `/tdk-plan <id>` first |
| "Invalid prefix" | Task ID prefix not in allowed list | Check `ERCSPEC_PREFIX_LIST` in `.specify/.specify.env` |
| "Task ID already exists" | `spec.md` or an existing guarded artifact already exists | Work on existing feature or use a different ID. A directory containing `discovery.md` but no `spec.md` is a parent epic directory; continue with `/tdk-epic-prd <id>` |
| "Discovery already exists" | `discovery.md` already exists | Re-run `/tdk-discovery ... --force` only when replacing discovery context intentionally |
| "Discovery replay interview requires existing discovery artifacts" | Running `/tdk-discovery <id> --interview` before all four discovery files exist | Create discovery first with `/tdk-discovery <id> <brief\|file> --interview` |
| "Epic PRD requires existing discovery artifacts" | Running `/tdk-epic-prd <id>` before the four discovery files exist | Create discovery first with `/tdk-discovery <id> <brief\|file>` |
| "Epic PRD already exists" | `epic-prd.md` already exists | Re-run `/tdk-epic-prd ... --force` only when replacing PRD artifacts, or use `--interview` to replay alignment |
| "--review runs alone: it cannot be combined with --force, --no-review, or --interview." | `/tdk-epic-prd` or `/tdk-epic-hld` got `--review` with another mode flag | Run the flags one at a time |
| "--review needs the complete epic PRD set" or "--review needs the complete HLD set" | `--review` on an epic whose PRD or HLD files are incomplete | Create them first with `/tdk-epic-prd <id>` or `/tdk-epic-hld <id>` |
| HLD `## Readiness Gate` shows `Verdict: FAIL` | The review panel found a blocking item for a slice; HLD never edits the epic PRD | Run `/tdk-epic-prd <id> --interview`, which asks about the blocking rows in its first message, then rerun `/tdk-epic-hld <id>` |
| "--interview needs the complete HLD set or none of it." | `/tdk-epic-hld <id> --interview` found only some of the HLD files | Regenerate the set with `/tdk-epic-hld <id> --force --interview` |
| "Spec replay interview requires existing `spec.md`" | Running `/tdk-specify <id> --interview` before spec creation | Create the spec first with `/tdk-specify <id> <description> --interview` |
| "Did you mean `--interview`?" | Using positional `interview` as a mode | Replace `interview` with the `--interview` flag |
| "No UT skill found" | Running UT commands without a consumer UT skill | Create one in `.claude/skills/{name}/SKILL.md` with UT conventions |
| Script execution fails | Git Bash not available on Windows | Install Git for Windows (includes Git Bash) |
| "Feature not found" | Wrong task ID or folder | Check `.specify/specs/` for existing features; verify prefix in `.specify.env` |
| "archive target already exists" | The same id was archived before | Pick a different id for the new work, or move the earlier archive out of the way by hand |
| Command refuses folder `archive` | `archive` is a reserved folder name | Use another folder name; to read an archived spec use `/tdk-status archive/<folder>/<id>` or a retro command |
| `tracker config invalid: <reason>` | `tracker` in `.specify/.specify.json` is not one non-empty string, such as a 1.x object block | Rewrite it as one string; see [Setup Guide](setup/setup-guide.md#issue-tracker-sync-optional) |
| `tracker: <name> is not available in this session` | The skill, MCP server or CLI the declaration names is not loaded, connected or signed in | Install or connect it under its exact name; sync never substitutes another |
| `Error: --judge and --no-judge are mutually exclusive.` | Both judge flags were given | Keep one of them |
| `Error: --loop and --no-judge are mutually exclusive.` | The loop needs the judge | Drop one of the two flags |
| `Error: --loop and --phase are mutually exclusive.` | `/tdk-implement --loop` reviews the whole task | Drop `--phase`, or run the phase without `--loop` |
| `Error: --loop needs --red-team or --validate.` | `/tdk-plan --loop` without a review action | Add `--red-team` or `--validate` |
| `Error: --judge and --no-judge need a red-team or validation step; --fast skips both.` | A judge flag with `/tdk-plan --fast` and neither `--red-team` nor `--validate` | Drop the judge flag, or add `--red-team` or `--validate` |
| `--judge and --no-judge need --interview.` | A judge flag on `/tdk-discovery` or `/tdk-specify` without `--interview` | Drop the judge flag, or add `--interview` |
| `--judge and --no-judge need --interview or the review panel.` | A judge flag on `/tdk-epic-prd` or `/tdk-epic-hld` with `--no-review` and without `--interview` | Drop the judge flag, drop `--no-review`, or add `--interview` |
| `judge unavailable — existing recommendation unchanged` | No judge is declared (and a gate that needs no declaration found no single user-level tool), no declared transport is callable (role unset or unconfirmed, provider skill not loaded, key variable unset), or no question was answered | The recommendation stands. A record line under this one gives the reason nothing came back; without it, run `/tdk-judge setup` to see what is missing; see [Decision Judge](#decision-judge) |

### Command Order Quick Reference

If a command reports a missing prerequisite, use [Workflow Map](workflow-map.md) to inspect file inputs/outputs and use [Scenario Catalog](scenarios/scenario-catalog.md) to choose the matching runnable workflow. The short path for feature-sized work is:

```text
specify [--fast] -> clarify -> plan -> implement -> status -> archive
```

For broad epics, start with [Epic Start Guide](scenarios/00-epic-start-guide.md) instead of planning the parent epic directly.

With the opt-in `tdk-tracker` plugin, `/tdk-tracker-sync <id>` can follow any step that prints a `Tracker:` line; it is never a prerequisite of the next step.

With the opt-in `tdk-test-e2e` plugin, E2E UI tests follow an implemented feature (at least one `done` phase); `/tdk-test-e2e-a2z <id> [--priority P1|P2|P3]` runs the whole chain:

```text
tdk-test-e2e-viewpoint -> tdk-test-e2e-testcase -> tdk-test-e2e-run [--codegen [--priority P1|P2|P3] | --regression]
```

---

*¹ The term "skill" comes from Claude Code's internal architecture where commands are defined as skill files. For all practical purposes, "command" and "skill" are interchangeable when referring to `/tdk-*` items.*
