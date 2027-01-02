# TDK - TiHon Development Kit

**TDK (TiHon Development Kit)** is a specification-driven development toolkit for AI coding agents.
It moves a consumer project from intent to specs, plans, implementation, review, and durable project
memory.

Core idea: write the work down first. Broad work becomes discovery, epic PRD, high-level design, and
child spec seeds. Small clear work starts at a feature spec.

Targets **Claude Code**, with generated **Codex** and [**OMP**](packages/tdk-setup/README.md) harness
artifacts. Cursor, Copilot, and Antigravity are coming soon.

![TDK lifecycle workflow](assets/lifecycle-share-graph.svg)

## Supported platforms

Linux and WSL, macOS, and Windows with Git Bash are supported for everything a consumer project
runs: the toolkit scripts, `.specify/setup.sh`, plugin hooks and bundles, and `tdk-setup`.
[CI](.github/workflows/ci.yml) runs every test suite, typecheck, and release check on Linux, macOS,
and Windows for pull requests, manual runs, and pushes to `main`, `feat/**`, and `ci/**`.
Maintainer tooling (`bootstrap.sh`, `distribute.sh`, `tdk-bump`, docs sync) runs on Linux and WSL
only, and its tests are skipped elsewhere.

## Install

Run from a TDK source checkout against the consumer project:

```bash
CONSUMER_ROOT=/path/to/consumer-project

# 1. Copy the .specify/ payload (plugins, templates, scripts, schemas, docs, setup script)
bash distribute.sh "$CONSUMER_ROOT" --dry-run
bash distribute.sh "$CONSUMER_ROOT" --yes

# 2. Bootstrap: prerequisites (optional Python, asks before installing), TypeScript deps, plugin metadata registration
(cd "$CONSUMER_ROOT" && bash .specify/setup.sh)

# 3. Install the Claude Code harness
cd packages/tdk-setup
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --all-plugins --dry-run
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --all-plugins --yes
```

Codex is a separate install run; a combined Claude+Codex install is unsupported. It also needs
materialized Codex packages and a consumer-local manifest first, because the default payload omits
`.specify/codex-plugins/**`. Full sequence: [tdk-setup README](packages/tdk-setup/README.md).

Commands not visible, or setup failing? [Setup Guide](.specify/docs/en/guides/setup/setup-guide.md).

## Usage

`/tdk-*` commands run in the agent chat, not in a terminal. Use the terminal only for shell
snippets such as `bash`, `bun`, `git`, or test runners.

### Greenfield project and sub-workspaces

```text
/tdk-project-bootstrap "Project brief..."  # or run the commands below one at a time
/tdk-greenfield-start "Project brief..." --full
/tdk-constitution --init .specify/configurations/inception/project-inception.md
/tdk-architecture-advisor .specify/configurations/inception/project-inception.md
/tdk-workspace-layout-propose .specify/configurations/architecture/architecture-decision.md
/tdk-workflow-config-apply
/tdk-workspace-dependency-policy .specify/configurations/workspace-layout/workspace-layout-proposal.json
/tdk-sub-workspace-bootstrap  # without tdk-scaffold: /tdk-sub-workspace-docs --all
```

`/tdk-workflow-config-apply` previews changes first. Approve only when the diff matches the intended
workspace layout.

`/tdk-project-bootstrap` runs that chain except `/tdk-workspace-dependency-policy`, plus memory domains
and a root `AGENTS.md`, for a new or existing repository. Apart from the greenfield interview, the config
preview is its only question; everything else goes to
`.specify/configurations/inception/project-bootstrap-report.md` for review afterwards.

### Broad epic to child specs

Use when the work is vague or likely to split into multiple features:

```text
/tdk-discovery epic-001 "Broad epic brief"
/tdk-epic-prd epic-001 --interview
/tdk-epic-hld epic-001
/tdk-task-breakdown epic-001
```

Then promote one generated child seed into a spec and deliver it with the small-spec flow below.
For selective harness installs, make sure the parent epic commands are included, plus the child
feature commands to continue past task breakdown.

### Small feature or fix

Use when the work is already clear enough to skip the epic flow:

```text
/tdk-specify feat-001 "Small feature or fix description"
/tdk-clarify feat-001
/tdk-plan feat-001
/tdk-implement feat-001
```

Run `/tdk-clarify` until unresolved questions are gone or explicitly deferred. `spec.md` is the
requirement authority.

### Review, status, and tests

```text
/tdk-status feat-001
/tdk-plan feat-001 --validate       # validation interview: counsel recommends, you confirm once
/tdk-plan feat-001 --red-team       # adversarial plan review
/tdk-plan feat-001 --tdd            # fold tests-first phases into the plan
/tdk-plan feat-001 --ut-backfill --sub-workspace backend
```

`--ut-backfill` plans unit-test coverage for existing code and routes test implementation through
the configured consumer test skill.

### Memory and retrospectives

```text
/tdk-memory-update "Accepted business rule, architecture decision, or domain fact"
/tdk-retro-collect
/tdk-retro-propose
/tdk-retro-apply
```

Memory stores accepted durable domain knowledge. Retrospectives only propose changes.

## Implementation Modes

| Form | Behavior |
|---|---|
| `/tdk-implement <task-id>` | Default: parallel waves, at most four workers per wave |
| `/tdk-implement <task-id> --serial` | Serial: ready phases one at a time, in plan-table order |
| `/tdk-implement <task-id> --phase NN` | One phase, serially, after its dependencies |

`--parallel` is still accepted as a no-op alias of the default, so older commands keep working; it
cannot be combined with `--serial`. `--serial` keeps the routing, recovery, review, test, and status
behavior of the earlier default and is the way to run a task strictly one phase at a time.

Parallel essentials:

- **Ownership comes from `## Related Code Files`.** `Read` grants read access; `Modify`, `Create`,
  and `Delete` grant exact write ownership. Read/read overlap is fine; write/write and either
  direction of read/write overlap, including ancestor/descendant paths, cannot share a wave.
- **Plans classify phases.** `parallel_safe: auto` only when the complete access set is known;
  otherwise `parallel_safe: never` with a factual reason. `never`, legacy (no metadata), and spike
  phases never join a wave; the same run executes them one at a time through the serial path.
- **Only declared dependencies order phases.** A phase with no `BlockedBy` edge may run before a
  lower-numbered phase. A plan written for the old serial default that relies on row order instead
  of `BlockedBy` edges should run with `--serial`, or gain the missing edges first.
- **The checker decides what can share a wave.** Waves need a Git-backed project and case-sensitive
  POSIX paths (WSL with exact case); on a case-insensitive root the checker compares them
  case-folded. Outside Git, and on native Windows, DrvFS, an unknown root, or a nested mount under
  an access path, the phases are rejected from the wave and the same run executes them serially
  instead of stopping.
- **Dispatch is harness-agnostic.** The skill dispatches each wave as one batch of subagents and
  joins every worker before writing status; whether they run concurrently is the harness's choice.
  Dispatch is synchronous, so there is no worker timeout or polling loop.
- **Waves are all-or-nothing.** `transition-phase-status` writes each status file atomically, and a
  wave's `done` writes go in one batch call after every worker joins and TDD or backfill gates pass.
  Any worker failure, block, unmet success criterion, or failed gate leaves the whole wave
  `in_progress`; the next run's F3 recovery asks about each of those phases, then continues.

Full contract:
[parallel phase orchestration](.specify/plugins/tdk-core/skills/tdk-implement/references/parallel-phase-orchestration.md).

## Plugins

| Plugin | Purpose |
|---|---|
| **tdk-core** | Child feature delivery: specify, clarify, plan, analyze, implement, status, test-planning modes; owns the shared hook/runtime gateway |
| **tdk-inception** | Project foundation: greenfield/brownfield start, constitution, architecture, workspace layout/config, dependency policy, sub-workspace docs |
| **tdk-epic** | Parent epic discovery, epic PRD, HLD, task breakdown |
| **tdk-utils** | Scout, research, docs-seeker, context engineering, brainstorming, problem-solving |
| **tdk-memory** | Domain memory init, update, query, changelog, checksum, memory agent |
| **tdk-test-api** | API test planning, testcase generation, Playwright TypeScript codegen |
| **tdk-test-e2e** | Opt-in E2E UI tests (Beta): viewpoints, step-by-step test cases, browser runs with evidence, optional Playwright recording (`/tdk-test-e2e-viewpoint`, `-testcase`, `-run`, `-a2z`); see the [setup guide](.specify/docs/en/guides/setup/setup-guide.md#e2e-ui-tests-optional-beta) |
| **tdk-retro** | Retrospective collection, learning proposal, approved learning application |
| **tdk-scaffold** | Sub-workspace automation recommendations, one-command sub-workspace bootstrap, skill/agent scaffolding, delegate routing, guarded golden-path recipes |
| **tdk-tracker** | Opt-in issue tracker sync for epics, seeds and specs (`/tdk-tracker-sync`) and spec start from a tracker issue (`/tdk-tracker-pull`), through the skill, MCP server or CLI the project declares in `tracker`; see the [setup guide](.specify/docs/en/guides/setup/setup-guide.md#issue-tracker-sync-optional) |

Every install includes the coupled base `tdk-core`, `tdk-inception`, `tdk-memory`, and `tdk-utils`.
Selection adds optional workflows to that base; there is no runtime-independent core-only install.
`--plugins tdk-core` is accepted as base-only compatibility syntax.

## Tech Stack

Bun runtime, TypeScript in strict mode with `noUncheckedIndexedAccess`, Commander.js CLI, Zod
validation, Bun test runner, `.specify.json` config, setup CLI in `packages/tdk-setup/`.

## Tests

The repo has two independent test suites, each run from its own directory. Run `bash bootstrap.sh`
first if `bun` is missing or does not match `.bun-version`.

```bash
bun test                                           # from the repo root: runs both suites in full
(cd packages/tdk-setup && bun test --parallel)     # setup CLI suite
(cd .specify/scripts/ts && bun test --parallel --timeout 30000)  # toolkit scripts suite; CI uses the same timeout
(cd packages/tdk-setup && bun test tests/cli.test.ts)  # filter by file or -t pattern inside a suite
```

The root `bunfig.toml` preloads `bun-test-dispatch.ts`, which runs each suite in its own directory
with `--parallel` and exits non-zero if either fails. It cannot forward filters, so filter from
inside a suite. `--parallel` runs test files in worker processes; `bunfig.toml` cannot enable it,
so pass the flag when running a whole suite directly.
Typecheck with `bunx tsc --noEmit` in each suite directory.

## Documentation

| Topic | Start here |
|---|---|
| Install or troubleshoot setup | [Setup Guide](.specify/docs/en/guides/setup/setup-guide.md) |
| Harness install and Codex conversion | [tdk-setup README](packages/tdk-setup/README.md) |
| Greenfield project and sub-workspaces | [Greenfield Full Start](.specify/docs/en/guides/scenarios/10-greenfield-full-start-architecture-topology.md) |
| Broad epic to child specs | [Epic Start Guide](.specify/docs/en/guides/scenarios/00-epic-start-guide.md) |
| Small child feature delivery | [Child Feature Implementation](.specify/docs/en/guides/scenarios/01-child-feature-implementation.md) |
| Command and artifact relationships | [Workflow Map](.specify/docs/en/guides/workflow-map.md) |
| Command catalog and tips | [Skills Guide](.specify/docs/en/guides/skills-guide.md) |
| All guides and scenarios | [Docs Index](.specify/docs/README.md) · [Scenario Catalog](.specify/docs/en/guides/scenarios/scenario-catalog.md) |
| Shipping a payload (maintainers) | [Maintainer Distribution Notes](docs/maintainer-distribution.md) |
| Code-quality checks (maintainers) | [Code-quality CI](docs/code-quality-ci.md) |
