# Changelog

All notable changes to the project configuration (.specify/, .claude/, .github/)
will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html)

## [1.152.0] - 2027-01-02

### Added
- **[tdk-core]** `/tdk-plan` ends with one `/goal` line for Claude Code or OMP that runs the plan with `/tdk-implement --loop` and stops when the work needs your decision

### Changed
- **[tdk-core]** New plans list `## Success Metrics` as a table with one verify command and its expected result per metric, or `manual`
- **[Docs]** The skills guide describes the `/goal` line, its stop rules and the acceptance table in English and Vietnamese

## [1.151.2] - 2027-01-01

### Changed
- **[tdk-utils]**
  - Round 3 of `--loop` only reviews; a finding it would have fixed is listed under **Left for you** because the rounds are used up
  - Each later round checks every point the loop fixed before, and the report marks it `resolved`, `still open` or `not checked`
  - A point that is `still open` goes to you with what is missing, and the loop never fixes it again on its own
- **[tdk-core]**
  - `/tdk-implement --loop` adds fix phases in rounds 1 and 2 only, so one session adds them at most twice
  - `/tdk-plan --red-team --loop` and `--validate --loop` change no plan or phase content in round 3
  - `/tdk-clarify --loop` writes no answer to the spec in round 3; its questions wait in `## 9. Unresolved Questions`
  - `/tdk-plan <id> <review-report>` plans a finding again when the loop hands it over as `still open`
  - Rejecting a `still open` red-team finding takes the part that was already applied out of the plan
- **[Docs]** The skills guide describes the review-only round 3, the confirmation of earlier fixes and the cost of the loop in English and Vietnamese

## [1.151.1] - 2026-12-31

### Added
- **[tdk-core]**
  - `/tdk-status <epic-id>` reports every child spec of an epic, the seeds that are ready or waiting, and the next command to run
  - `/tdk-status <epic-id>` names the next epic command when the epic has no `tasks-breakdown.md` yet, and never suggests `/tdk-specify` for the epic itself
- **[General]** `.specify/tests/evals` holds two more cases for `/tdk-status`: an epic in progress and an epic without a breakdown

### Changed
- **[tdk-core]** `/tdk-status` of a child spec prints an `Epic: /tdk-status <epic-id>` line that leads back to the epic report
- **[tdk-epic]** `/tdk-task-breakdown` ends with a reminder that `/tdk-status <epic-id>` shows the progress of the epic
- **[Docs]** The skills guide, workflow map, promote convention, epic start guide and progress scenario describe the epic report in English and Vietnamese

## [1.151.0] - 2026-12-28

### Added
- **[tdk-core]** `/tdk-test-evidence` tries a finished change on the running app and writes one report for the pull request
  - Bug fixes and behaviour changes run on the old and the new version with the same scenario and data; new features run on the new version only
  - The old version runs from the base commit in a temporary worktree, after one question that names every command and data write
  - `report.md` lives in the ticket's `test-evidence/` folder and can be committed; screenshots and videos stay in a git-ignored folder beside it

### Changed
- **[tdk-core]** `/tdk-implement` prints an optional `Evidence: /tdk-test-evidence <id>` line when every phase is done, and never runs it
- **[General]** The workflow routing rule sends a try-out of a finished change to `tdk-test-evidence`, and QA test cases to `tdk-test-e2e-viewpoint`
- **[Docs]** The skills guide, workflow map and child feature scenario describe `/tdk-test-evidence` in English and Vietnamese

## [1.150.1] - 2026-12-28

### Removed
- **[General]** The `typecheck` scripts in the `tdk-review` and `tdk-handoff` `scripts/package.json` files; typecheck both skills with `bunx tsc --noEmit -p <tsconfig>` from `.specify/scripts/ts`

## [1.150.0] - 2026-12-28

### Added
- **[tdk-core]**
  - `/tdk-plan` writes a `## Dependency Graph` section after the phase table: which phases can start together, the longest chain, and a Mermaid diagram; append and rewrite generate it again
  - `/tdk-status` shows which phases are ready now and which are waiting, with the unfinished phases each one waits for
- **[tdk-epic]**
  - `/tdk-task-breakdown` writes a `## Dependency Graph` section after the seed table and prints its waves and longest chain in the report
  - `/tdk-task-breakdown` stops before writing any file when seeds depend on each other in a cycle, and names the command that corrects it
- **[tdk-tracker]** `/tdk-tracker-sync` copies the dependency graph of `tasks-breakdown.md` into the epic issue
- **[General]** `.specify/tests/evals` holds nine `claude plugin eval` cases for `/tdk-task-breakdown` and `/tdk-status`; its README gives the run command

### Changed
- **[tdk-core]** `/tdk-implement` schedules phases from the phase table only, never from the dependency graph
- **[tdk-epic]**
  - Seed links in `tasks-breakdown.md` open the seed files in `tasks-breakdown/`
  - `Depends on` is a comma-separated list of slice keys or `none`, and seeds are numbered in slice table order
  - The suggested next step of `/tdk-task-breakdown` is the first seed that depends on no other seed
- **[Claude Skills]** The `tdk-bump` bundle build copies the dependency graph rule into `tdk-plan`
- **[Docs]** The skills and setup guides describe the dependency graph and the ready and waiting phases in English and Vietnamese

## [1.149.0] - 2026-12-28

### Changed
- **[General]** TDK runs on `zod` 4.6.7, which fixes GHSA-mrhx-c7xc-m3w5
  - Config and settings validation errors are worded differently
  - Config and settings validation no longer accepts `Infinity` as a number
  - `specify.schema.json` adds `propertyNames` to open records and uses `oneOf` for `memory.reader`
  - If you run the TypeScript sources instead of the shipped bundles, run `.specify/setup.sh` again to install `zod` 4.6.7
- **[GitHub Config]** CI compares `tdk-memory` with its pinned upstream commit, rebuilds the `tdk-review` and `tdk-handoff` bundles, and typechecks their sources
- **[Claude Agent Config]** `tdk-bump` requires the `tdk-review` and `tdk-handoff` bundles to rebuild without changes before a release

### Fixed
- **[tdk-core]** The shipped `/tdk-review` bundle includes the path fix that it was missing

### Removed
- **[Scripts]** The `check-memory-subtree`, `normalize-agent-version` and `sync-commands` scripts

## [1.148.0] - 2026-12-27

### Added
- **[tdk-core]**
  - `/tdk-implement --loop` reviews the finished phases, turns the fix groups that review and judge agree on into new phases, and implements them, for at most 3 rounds
  - `/tdk-clarify --loop` writes the answers that the recommendation and the judge agree on into `spec.md`, then asks about the rest once
  - `/tdk-plan --red-team --loop` and `--validate --loop` edit the plan and its `todo` phases for the points both sides agree on, then review the new content again
- **[tdk-utils]** `/tdk-judge` defines the fix loop: which points are applied without asking, which ones always go to you, the limit of 3 rounds, and the final report

### Changed
- **[tdk-core]**
  - `/tdk-plan --red-team` and `--validate` run the memory check again after `--loop` edits, and a plan that memory blocked stays blocked
  - `/tdk-review` returns to `/tdk-implement --loop` instead of printing its own next step when the loop called it
- **[tdk-utils]** Every gate of a `--loop` run may use the decision-model tool you installed at user level when no judge is declared
- **[Docs]** The skills guide describes the fix loop, what it never applies, and its cost in English and Vietnamese

## [1.147.0] - 2026-12-27

### Added
- **[tdk-utils]**
  - `/tdk-judge` compares the judge's answers with those of `tdk-counsel` at four gates and prints the agreement rate and three groups: needs your confirmation, both agree, not compared
  - A direct answer of `tdk-counsel` in chat is compared with the judge when it recommends an option for at least one decision
- **[tdk-core]** `/tdk-implement` accepts `--judge` and `--no-judge`, shows whether counsel and judge agree on how to recover a failed phase, and repeats the flag in every rerun command it prints

### Changed
- **[tdk-core]**
  - `/tdk-plan --validate` lists the questions where counsel and judge differ with both picks; a general `yes` does not accept them
  - `tdk-counsel` ends a prose answer with a Decision points table and never calls the judge itself
- **[tdk-epic]**
  - The review panel of `/tdk-epic-prd` and `/tdk-epic-hld` marks a finding `(split)` when counsel and judge differ; it stays pending across runs until you name it, and at HLD it blocks a PASS verdict
  - `--judge` and `--no-judge` of `/tdk-epic-prd` and `/tdk-epic-hld` cover the review panel as well as the interview
  - The interviews of `/tdk-epic-prd` and `/tdk-epic-hld` settle a `(split)` item by its name and a decision, without a reason
- **[tdk-utils]**
  - The four gates use the one decision-model tool you installed at user level when no judge is declared; `--no-judge` turns the judge off
  - An unavailable judge at these gates prints only the unavailable line, and no second counsel is asked
- **[Docs]** The skills guide describes the counsel and judge cross-check in English and Vietnamese

## [1.146.12] - 2026-12-26

### Changed
- **[tdk-utils]** A judge consult keeps the answers it got instead of dropping them all when one is missing
  - A question without an answer is flagged `no answer` and never reads as no; the record line says `answered <a> of <b>` with the main reason, such as `rate limit`
  - The judge is unavailable only when no question was answered, no transport is callable, or a chat model answered; when a request already left the session, the record line gives the reason
  - `/tdk-judge` sends all questions in one call when the declared tool accepts several, and otherwise asks them one at a time and stops after three errors in a row
- **[tdk-core]** `/tdk-plan` red-team and validate and `/tdk-clarify` keep a partial judge result, and ask `tdk-counsel` for a second opinion only when the judge is unavailable
- **[Docs]** The skills guide describes partial judge results in English and Vietnamese

## [1.146.11] - 2026-12-26

### Added
- **[tdk-epic]**
  - `/tdk-epic-hld <epic-id> --interview` checks a complete HLD against your intent without regenerating it, or interviews a new HLD before the review panel
  - An assumption you confirm is marked `assumed (confirmed by user)` and is not asked again; an answer that changes a slice becomes a blocking row that points to `/tdk-epic-prd --interview`
- **[tdk-utils]** `/tdk-judge` has an `interview` gate that gives one advisory pick per question with options, and uses the one decision-model tool you installed at user level when no judge is declared
- **[Skills]** `--judge` and `--no-judge` work together with `--interview` in `/tdk-discovery`, `/tdk-epic-prd`, `/tdk-epic-hld` and `/tdk-specify`

### Changed
- **[Skills]** `--interview` asks in at most three turns: items you must settle, one or two open questions, then the rest in one message where `yes` accepts the recommended answers
- **[tdk-epic]**
  - Decisions made in an interview are kept when `--force`, an update or an overwrite regenerates the PRD or HLD
  - One run writes one `## Review Log` session, and pending items stay in it until you settle them
  - An HLD run interrupted after its first write still holds the carried blocking rows
  - The breakdown box stays unticked while a blocking row exists, also with `--no-review`, while the slices differ from the epic PRD, or while a stopped run was never reviewed
  - `/tdk-epic-prd --interview` asks about every pending item that needs a name and a reason, and stops when only some of the PRD files exist
  - The PRD impact table is confirmed again after an interview only when the interview changed it
- **[Docs]** The skills guide, workflow map and epic start guide describe the HLD interview, the question turns and the judge flags in English and Vietnamese

## [1.146.10] - 2026-12-26

### Added
- **[GitHub Config]** CI points every test step at its own temporary directory and fails when a suite leaves anything in it

### Changed
- **[tdk-core]**
  - `/tdk-status` checks a feature id, including the part after `archive/<folder>/`, through the same path traversal guard as the other feature commands, so `../x` and `archive/../x` are refused instead of reading files outside the specs root
  - `/tdk-plan` Step 3e removes its fetch scratch directory once the results are read, so a planning run leaves nothing in the temporary directory
  - The project context example ticket reads `SAMPLE-001`
- **[Scripts]**
  - Feature ids are refused when a part holds a drive colon or starts with a backslash, which Windows reads as a drive or UNC path
  - `manifest compute` skips hidden folders and folders without a `SKILL.md` under a plugin's `skills/`, and hidden folders under `agents/` and `commands/`
  - `bunx tsc --noEmit` also type-checks `tests/`, in `.specify/scripts/ts` and in `packages/tdk-setup`
  - Toolkit, setup and hook tests remove every temporary directory they create, and the hook tests no longer sweep `specify-rules-*` session files out of the shared temporary directory
- **[General]**
  - Root `bun test` runs the toolkit suite with the 30 s per-test timeout CI uses, and `README.md` shows the same timeout for running that suite directly

## [1.146.9] - 2026-12-25

### Added
- **[GitHub Config]** CI runs every test suite, both typechecks, the bundle check and the release manifest check on `macos-latest` as well as on Linux and Windows; the plugin suites are found without bash `globstar`, which the macOS bash 3.2 lacks

### Changed
- **[tdk-core]** `/tdk-plan` Step 3e fetches each sub-workspace remote on a stock macOS: without GNU `timeout --kill-after`, a watchdog enforces the same 10 s deadline and 5 s kill grace on the fetch's process group, and the fetch is skipped only when no deadline can run
- **[tdk-memory]** Synced tdk-memory 4.5.4: memory commands accept a workspace spelled through a symlink to it, such as `/var` for `/private/var` on macOS
- **[Scripts]** Tests run on macOS: maintainer-tooling suites are skipped off Linux with the reason printed, and consumer tests use the macOS `script` syntax, `shasum`, real paths under `/private` and the filesystem's actual case sensitivity
- **[Setup]** `tdk-setup` tests run on macOS with the BSD `script` syntax and real temp paths
- **[General]** `README.md` states that macOS is supported for consumer-run code, checked by CI

## [1.146.8] - 2026-12-25

### Added
- **[GitHub Config]** CI runs every test suite, both typechecks, the bundle check and the release manifest check on `windows-latest` under Git Bash as well as on Linux

### Changed
- **[tdk-core]**
  - `/tdk-status` reports `location` as a repo-relative path with `/` separators on every OS
  - `path-rule-injector` and `dev-context-injector` match file paths and session folders that name the project root by a short (8.3) or symlinked path
  - `/tdk-review` scope and its reviews folder guard resolve short-named Windows roots, so sub-workspace repositories and changed files are found
  - The memory gate accepts Guardian evidence under a short-named or symlinked memory root and refuses every filesystem root, including the root of another drive
  - The plan-time write-disjointness check reads the git-ignore state of a new file nested in a submodule on Windows
- **[tdk-retro]** The prior learning lookup turns `\` separators in a Windows `FEATURE_DIR` into `/`, so its history counts and paths work on Windows
- **[tdk-utils]** `tdk-handoff` export accepts a configured host whose path Windows spells in short (8.3) form
- **[tdk-memory]** Synced tdk-memory 4.5.3: memory commands accept the short and long Windows spellings of the workspace and refuse a filesystem root on another drive
- **[Scripts]**
  - The repo root, sub-workspace repositories and the setup venv interpreter resolve to native paths on Windows instead of git's `C:/...` output or mixed separators
  - Tests run on Windows: maintainer-tooling suites are skipped off Linux with the reason printed, and consumer tests use Windows-valid fixtures and real unreadable or unwritable paths
- **[Setup]** Codex flat-install hook wrappers run node directly on Windows instead of a POSIX `cd && node` command through cmd.exe
- **[General]**
  - `README.md` states that Windows with Git Bash is supported for consumer-run code, while maintainer tooling stays Linux and WSL only
  - `.gitattributes` checks text files out with LF line endings, so release manifest checksums match on Windows

## [1.146.7] - 2026-12-24

### Added
- **[GitHub Config]** `.github/workflows/ci.yml` runs every test suite, both typechecks, the bundle check and the release manifest check on Linux for pushes to `main`, `feat/**` and `ci/**`, pull requests and manual runs
- **[General]** `README.md` lists the supported platforms: Linux and WSL, checked by CI
- **[GitHub Config]** Dependabot checks the GitHub Actions used by the workflows every week

### Changed
- **[General]** `.bun-version` pins Bun 1.4.5, the version the plugin bundles are built with
- **[Claude Skills]** `tdk-bump` builds and checks the plugin bundles with the Bun version in `.bun-version`

## [1.146.6] - 2026-12-24

### Changed
- **[tdk-core]**
  - `/tdk-status`, `/tdk-plan` and `/tdk-archive` find a spec folder whatever its case on disk, so `/tdk-status SAMPLE-1` finds `feature/SAMPLE-1/`; new folders stay lowercase
  - `/tdk-specify` reuses an existing folder whose name differs only by case instead of creating a lowercase twin
  - Session hooks record sessions in a task folder created in upper case, and skip a ticket whose folders differ only by case
  - Folders that differ only by case stop `/tdk-status` and `/tdk-plan` with an error naming them, and block `/tdk-archive`
- **[tdk-utils]** `tdk-validate-task-id` states that scripts find an existing spec folder whatever its case, while new folders use the lowercase id
- **[Scripts]** `parseFeatureId` resolves an existing spec folder ignoring case, and `setup-plan` and `ut backfill` report folders that differ only by case as an error instead of a stack trace

## [1.146.5] - 2026-12-24

### Added
- **[tdk-core]** The plugin ships prebuilt script bundles under `scripts/` and the `/tdk-plan` templates under `skills/tdk-plan/references/templates/`
  - `/tdk-plan` and `/tdk-status` run their scripts with `node "${CLAUDE_PLUGIN_ROOT}/scripts/..."` from the project root, so they no longer need `.specify/scripts/ts`
  - The bundled scripts need Node 22 or newer
- **[tdk-utils]** `/tdk-load-project-context` runs config detection from the plugin's prebuilt `scripts/commands/detect-config.js`
- **[Claude Skills]** `tdk-bump` builds the plugin script bundles with `build-plugin-bundles.ts`; its `--check` fails when the committed bundles or template copies are out of date

### Changed
- **[tdk-core]**
  - The hook gateway does nothing outside a TDK project; it finds the project from the working directory or the hook payload's `cwd`, and reads `hooks.disabled` from that project
  - `/tdk-plan` and `/tdk-status` accept a project root that holds `.specify/.specify.json`
  - `/tdk-status` repair hints for a status mismatch no longer depend on how TDK was installed
- **[tdk-utils]** `/tdk-load-project-context` accepts a project root that holds `.specify/.specify.json`
- **[Scripts]** `setup-plan` takes `--template <path>` for projects without a `.specify/templates/plan-template.md.tpl` override, and fails before writing anything when neither exists
- **[Setup]**
  - Codex installs carry the plugin script bundles under `.codex/scripts/<plugin>/`, and skill references to `CLAUDE_PLUGIN_ROOT` and `CLAUDE_SKILL_DIR` point at the installed paths
  - `--prefix` rewrites the script bundles the same way `distribute.sh` rewrites `.specify/scripts/ts`, so payload file names such as `tdk-settings.json` keep their names
- **[Claude Skills]** `tdk-bump` stops a release unless the plugin bundles match their sources, ignores bundle chunks under `scripts/chunks/` when inferring the bump level, and needs `plugins-toolkit` 1.4.1 or newer

## [1.146.4] - 2026-12-24

### Added
- **[tdk-tracker]** `/tdk-tracker-pull` reads and keeps the context around an issue
  - A pull reads comments, the parent, the epic, sibling tasks, linked issues and pull requests, and files
  - Comment decisions, the boundary with sibling tasks and unsettled questions go into the seed
  - `tracker-snapshot.md` and `tracker-files/` are stored beside `spec.md`, or in the epic directory; commit them before `/tdk-archive`
  - Files are downloaded up to 10 MB each and 50 MB per pull; files named like credentials are skipped

### Changed
- **[tdk-tracker]** A re-pull compares the issue and its context with the snapshot
  - It reports new, edited and deleted comments, and changes to the issue, parent, epic, sibling tasks, files and links
  - It asks whether to refresh the snapshot, and still never edits `spec.md` or writes to the tracker
  - An epic that has a snapshot can be pulled again; a spec from an older version gets an offer to create one
- **[Docs]** The English and Vietnamese guides describe what a pull reads, stores and reports

## [1.146.3] - 2026-12-24

### Changed
- **[tdk-inception]** Projects can keep `AGENTS.md` as the only root instruction file
  - `/tdk-project-bootstrap` no longer creates a `CLAUDE.md`; Claude Code 2.1.281 or later reads the root `AGENTS.md` directly
  - With an older Claude Code, update it, or create a `CLAUDE.md` with the one line `@AGENTS.md` yourself
  - The bootstrap report lists an OMP item only when `.omp/AGENTS.md` imports a root file that no longer exists
- **[Setup]** `convert-flat --harness omp --parts context` imports the root `AGENTS.md` when the project has neither a `CLAUDE.md` nor a `.claude/CLAUDE.md`
  - After you delete a root `CLAUDE.md`, rerun this command: OMP loads no project rules while `.omp/AGENTS.md` still imports the deleted file
- **[Docs]** The English and Vietnamese guides describe the `AGENTS.md`-only layout for Claude Code and OMP

## [1.146.2] - 2026-12-24

### Changed
- **[tdk-core]** Hooks use the project config when the session is in a sub-workspace
  - `dev-context-injector` reports the right project, main branch, active workspace and workspace rules from any folder of the project
  - `path-rule-injector` loads the path rules of the project root from any folder of the project
  - `hooks.disabled` in `.specify/.specify.json` also applies when the session is in a sub-workspace
- **[tdk-retro]** Retro proposes a project-wide rule for `AGENTS.md` when the project has no `CLAUDE.md`, and never creates a `CLAUDE.md` for it
- **[Docs]** The English and Vietnamese skills guides describe which instruction file receives a project-wide retro rule

## [1.146.1] - 2026-12-22

### Changed
- **[tdk-core]**
  - `/tdk-plan`, `/tdk-implement`, `/tdk-clarify`, `/tdk-specify`, `/tdk-review`, `/tdk-archive` and `/tdk-consistency-check` state the stop-on-error rule in plain sentences; each skill keeps its own exceptions
  - `/tdk-plan` writes project-relative paths in plan artifacts
  - `/tdk-clarify` ranks clarification gaps by one rule with one tie-break order
  - The `/tdk-implement` and `/tdk-review` descriptions fit the 512-character listing limit, so `/tdk-implement` shows its "Do not use when" clause
  - The delegate readiness rules name each capability in plain terms instead of internal evidence labels
  - `/tdk-status` prints the name TDK
  - `/tdk-specify` writing principles no longer ask for a blunt tone
  - `tdk-counsel` writes full sentences and states that it has no Write or Edit tool and uses Bash only to read
- **[tdk-utils]**
  - `researcher` and the `research`, `brainstorming` and `context-engineering` skills write full sentences
  - `researcher` preloads only `docs-seeker` and `research`, which both ship with TDK
  - `researcher` has a shorter description and one working-method section
  - `tdk-red-team-security` no longer carries design history in its instructions
- **[tdk-inception]** `/tdk-constitution` states the stop-on-error rule in plain sentences and still returns the error line to the caller under `--auto`
- **[tdk-test-api]** The three API test skills use a plain `Error Handling` heading; their error tables are unchanged
- **[tdk-scaffold]** `/tdk-scaffold-from-recommendation` and `/tdk-sub-workspace-automation-recommend` refer to the tested cases of the loading contract by plain name
- **[tdk-memory]** Synced `tdk-memory` 4.5.2: `/tdk-memory-checksum` and `/tdk-memory-changelog` state their error rule in plain sentences
- **[Rules]** `primary-workflow-routing.md` describes the workflow once, at about half its former size
- **[Configurations]** Agent guidance in `.specify/configurations/hooks/user-prompt-context.md`
  - The TDK source copy tells agents to stop and ask when a skill's script fails, and no longer asks for clipped grammar
  - This file is not distributed. If your project has its own copy, remove "Sacrifice grammar for concision when writing reports" and replace "fix them and run again until success" with a stop-and-ask rule

## [1.146.0] - 2026-12-16

### Added
- **[tdk-utils]** Decision judge
  - `tdk-judge` shows the judgment of a decision model you declare beside a gate's recommendation, and never changes the recommendation, severity or verdict
  - `tdk-judge` reaches the judge through the transports you declare in plain words; a declaration found only in a shared project file allows `--judge` runs, never an automatic call
  - `/tdk-judge <focus>` consults the judge on demand in chat and prints an unavailable line instead of inventing a number
  - `/tdk-judge setup` reports what the judge still needs and gives only the missing steps, including where to keep the API key; the agent never asks for, reads, prints, or writes the key
  - Judge output prints in English by default, and in the output language you ask for

### Changed
- **[tdk-core]** Gates consult the decision judge
  - `/tdk-plan --validate`, `/tdk-plan --red-team`, `/tdk-review` and `/tdk-clarify` take `--judge` to always consult `tdk-judge` and `--no-judge` to block it
  - With neither flag, `/tdk-plan`, `/tdk-review` and `/tdk-clarify` consult the judge when you ask, or automatically for signalled items when your personal instructions or the current conversation declare a judge
  - When the judge is unavailable, `/tdk-plan --red-team`, `/tdk-review` and `/tdk-clarify` print a second opinion from `tdk-counsel`, labelled as an LLM opinion, and `tdk-counsel` lists this fallback among its triggers
- **[Docs]** The English and Vietnamese skills guides document `/tdk-judge`, the `--judge`/`--no-judge` flags, how to declare a judge, `/tdk-judge setup`, where to install the provider's official skill, and where to keep its API key
- **[Scripts]** Contract tests lock the `--judge`/`--no-judge` wiring of `/tdk-plan`, `/tdk-review` and `/tdk-clarify`

## [1.145.0] - 2026-12-16

### Added
- **[tdk-epic]** Review panel, readiness gate and review flags for the epic flow
  - `/tdk-epic-prd` and `/tdk-epic-hld` end with a tiered panel of read-only reviewers whose findings counsel triages and you settle in one reply
  - `/tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review]` and `/tdk-epic-hld <epic-id> [--force] [--review | --no-review]`: `--review` reviews existing artifacts without regenerating them, and `--no-review` skips only the panel
  - `high-level-design.md` `## Readiness Gate` records the tier, each check's status and a PASS, CONCERNS or FAIL verdict that decides the breakdown box
  - `epic-prd.md` and `high-level-design.md` keep a `## Review Log` that survives `--force` and keeps rejected findings from coming back
  - Blocking items of an earlier run are carried into the next one, marked `(carried)`, until you clear them
  - `slice-map.md` gains an `Impact` column and `## Impact Surface`, scanned from docs and config only
- **[Skills]** Shared reference `.specify/_shared/skills/epic-review-panel.md` holds every review panel rule for the two epic stages

### Changed
- **[General]** `tdk-settings.json` changes which skills Claude Code lists by name only after the next install
  - `tdk-settings.json` no longer sets `name-only` for `tdk-specify`, `tdk-clarify`, `tdk-plan`, `tdk-review`, `tdk-status`, `tdk-scout` and `tdk-repo-worktree`, so Claude Code shows their descriptions
  - `tdk-settings.json` sets `name-only` for the four `tdk-test-e2e` skills
- **[tdk-epic]** Discovery and breakdown follow the review panel
  - `/tdk-discovery` self-reviews its four files in two passes and notes `candidate` impact when the brief names a declared sub-workspace or module
  - `/tdk-task-breakdown` stops on `Verdict: FAIL` or an unticked breakdown box and warns on CONCERNS, a skipped or pending review, or an HLD without a verdict
  - `/tdk-task-breakdown` self-reviews each seed and carries impact hints into it, ending the seed text with an `Impact:` line before `Seed ref:`
- **[tdk-utils]** `tdk-red-team-skeptic`, `tdk-red-team-security` and `tdk-red-team-reliability` review epic PRD and HLD artifacts when the prompt starts with `REVIEW_MODE: epic`; plan review is unchanged
- **[tdk-core]** Counsel and plan routing know the epic review panel
  - `tdk-counsel` proposes a disposition for each epic review panel finding before the user decides
  - `/tdk-plan` never injects the `epic-review` routing domain into phase delegate sections
- **[tdk-scaffold]** `epic-review` is an explicit delegate routing domain that registers without a warning and that scaffold never emits
- **[Scripts]** `routing phase-delegates resolve --domain epic-review` resolves epic review delegates, and contract tests pin the panel reference, red-team epic mode and the epic docs
- **[Templates]** Epic PRD and HLD templates carry `## Review Log`, the `Impact` column, `## Impact Surface` and the readiness gate tables, and `delegate-routing-template.tpl` documents `epic-review`
- **[Docs]** Skills guide, epic start guide and workflow map (en, vi) cover the review panel, `--review` and `--no-review`, the readiness gate and its troubleshooting

## [1.144.0] - 2026-12-13

### Changed
- **[tdk-test-e2e]** Plugin 0.2.0, still Beta, tightens evidence, codegen and regression runs
  - Evidence runs use the browser you name, or else a blank browser with a new session per test case, and never sign out or overwrite your own browser session.
  - Each storage state is checked for its signed-in marker before its first use and renewed once; a role that still fails makes its test cases `blocked`.
  - Run reports record the base URL and its source, the browser, failed requests and page errors per step, and mask tokens in URLs.
  - A `product bug` is confirmed by a second run in a new session and reported with its frequency, the actual result and the environment.
  - `--regression` runs with `--retries=0`, keeps and reads a trace for each failing test, and diagnoses failures that only appear in parallel with a `--workers=1` run.
  - `--codegen` searches each file for patterns that pass when the feature is broken, such as `force: true`, `try`/`catch`, one-shot reads and `.only`, and rewrites them.
  - Viewpoints derive boundary-value and state-transition cases from limits and lifecycles the spec states; spec-gap questions cover only error branches a user can cause.
  - Test cases check one validation rule each and fix the clock for time-dependent lines; the self-check needs a defect where the page shows the wrong thing.
  - Page content is treated as data, and tools a page registers for agents are never used for a step.
- **[Docs]** The skills and setup guides (en, vi) describe the blank-browser default, trace reading in `--regression` and the new test design rules.

## [1.143.0] - 2026-12-12

### Added
- **[tdk-test-e2e]** New opt-in plugin, Beta (plugin 0.1.0), for E2E UI tests of an implemented feature; install it with `--plugins tdk-test-e2e`
  - `/tdk-test-e2e-viewpoint <id>` writes `viewpoints.md`: what to test, traced to the spec, with a coverage check of every acceptance scenario, FR, edge case and success criterion, and spec-gap questions
  - `/tdk-test-e2e-testcase <id>` writes step-by-step `testcases.md`; each expect line is self-checked against its spec source, which the review gate quotes beside it
  - `/tdk-test-e2e-run <id>` runs test cases in a browser with per-step evidence and never changes an expected result to match the app
  - `/tdk-test-e2e-run <id> --codegen [--priority P1|P2|P3]` writes Playwright Test files from accessibility snapshots, `P1` by default, and each file must pass three runs in a row
  - `/tdk-test-e2e-run <id> --regression` re-runs the recorded tests after a fix and classifies each failure
  - `/tdk-test-e2e-a2z <id> [--priority P1|P2|P3]` runs the whole flow unattended after one preflight and opens its report with an `Awaiting your review` list
  - The plugin installs nothing; its setup doc lists the driver capabilities each mode needs, with example install commands

### Changed
- **[General]** `marketplace.json` lists `tdk-test-e2e`
- **[Docs]** E2E UI tests in the guides (en, vi) and README
  - The setup guide gains an E2E UI Tests (Optional, Beta) section
  - The skills guide and workflow map cover the four commands, the glossary defines viewpoint and test case, the guides index links the setup section, and the README lists the plugin

## [1.142.1] - 2026-12-09

### Fixed
- **[Distribution]** `distribute.sh` accepts a leading `~` in the target path, both as an argument and at the prompt, and ignores `CDPATH` when resolving paths

## [1.142.0] - 2026-12-08

### Changed
- **[tdk-core]** Phases run in parallel by default
  - Breaking: `/tdk-implement <id>` runs the remaining phases in parallel waves; `--serial` keeps the old row order
  - Migration: run plans that rely on row order instead of `BlockedBy` edges with `--serial`
  - `/tdk-plan` adds a `BlockedBy` edge only for a real data or contract dependency
- **[tdk-setup]** Codex no longer stops on `/tdk-implement --parallel`, which every harness now accepts as a no-op

## [1.141.1] - 2026-12-08

### Fixed
- **[General]** `bun test` at the repo root runs both test suites and fails when either one fails
- **[Scripts]** The `delegate-routing-legacy-reference-contract` test works with `submodule.recurse=true` and reports `git grep` errors instead of passing

### Changed
- **[Scripts]** `phase-delegates` tests run concurrently and finish several times faster
- **[Docs]** `README.md` explains how to run the test suites
- **[Claude Skills]** `tdk-bump` 1.5.1 drafts one short sentence per change, stating the result without history, cause or measurements

## [1.141.0] - 2026-12-07

### Added
- **[General]** `.specify/plugins/tdk-settings.json` is the one settings file for TDK-owned config that `tdk-setup` reads
  - `plugins` holds the plugin dependency policy, unchanged
  - `harnesses.claude.skillOverrides` sets 45 workflow skills to `name-only`, so Claude Code lists their names without descriptions; every other skill stays `on`
- **[tdk-setup]** `install` applies skill visibility overrides
  - Every install, Claude or Codex, copies `harnesses.claude.skillOverrides` from `tdk-settings.json` into `.specify/install-settings.json`
  - `install --harness claude` writes the values other than `on` into `skillOverrides` of `.claude/settings.json`, only for skills of the resolved plugins, keyed by the effective skill name (the target prefix applies when `rewrite.textFiles` is on)
  - The installer owns only the keys it writes, listed in `managedSkillOverrides` of `.specify/state/harness-install/claude.json`: it overwrites them on every install and removes them when the source drops a key or sets it to `on`, a plugin is deselected, or `--migrate-prefix` renames the skill; any other key is left alone
  - `--dry-run` lists the override changes; `--check` reports a managed key edited or removed by hand as stale

### Changed
- **[Scripts]** `check-phase-write-disjointness` denies phase writes to `.specify/plugins/tdk-settings.json` as a TDK-generated file
- **[Docs]** `packages/tdk-setup/README.md` documents skill visibility overrides; maintainer distribution notes describe `tdk-settings.json`

### Removed
- **[General]** `.specify/plugins/plugin-dependencies.json`; its content moved to the `plugins` section of `tdk-settings.json`

## [1.140.1] - 2026-12-04

### Fixed
- **[tdk-core]** `tdk-review` no longer blocks a review with `working_tree_changed` when the only change during the run is the session hook writing a task's session log
  - The integrity check ignores `sessions.jsonl` and `sessions.jsonl.lock` directly inside a task folder, active or archived, whatever their status; any other change, including a `sessions.jsonl` at another depth, `sessions.txt` or any other file under the specs root, still blocks
  - Session-log paths are resolved from the repository root with `git rev-parse --show-cdup`, at most once per key, so a directory sub-workspace key and a project root inside a larger repository are handled
  - The post-dispatch stop rule and the verdict table apply only to differences the check does not exempt; Step 2 reads `specsRoot` and `defaultFolder` from `PROJECT_CONTEXT.featureEnv`

## [1.140.0] - 2026-12-04

### Changed
- **[tdk-tracker]** Breaking: the plugin is now prompt-only (plugin 2.0.0)
  - `/tdk-tracker-sync` and `/tdk-tracker-pull` say what to sync, when, and how to avoid duplicate issues; the skill, MCP server or CLI named in the `tracker` declaration does the transport, and a name that is not available is reported, never substituted
  - Links are recorded in `tracker-links.md` (epic and seeds, in the epic dir) and in `tracker_issue` (spec frontmatter); before creating, sync looks up recorded links, then an exact `tdk-ref: <key>` line in issue bodies and comments, so issues made by 1.x are adopted, not duplicated
  - Keys are `<folder>/<ticket>` for epics and specs and `<folder>/<ticket>#<slice_key>` for seeds, the same form 1.x wrote
  - Migration from 1.x: rewrite the `tracker` object as one string, remove the old `PreToolUse` hook entry by following the setup guide's upgrade order, and commit or delete any leftover `tracker-sync.json`
- **[Configurations]** `tracker` in `.specify/.specify.json` is now one free-text string, for example `"use skill gh-community:gh-cli — repo sample-org/sample-repo"`
  - A 1.x object block parses as absent, so other TDK commands keep working; `detect-config` reports it as `trackerConfigError` and `/tdk-tracker-sync` stops with the expected form
  - `specify.schema.json` declares `tracker` as a non-empty string
- **[tdk-core]** `tdk-specify`, `tdk-clarify`, `tdk-plan`, `tdk-implement`, `tdk-review` and `tdk-archive` share one tracker handoff: print `Tracker: /tdk-tracker-sync <id>` when `tracker` is configured and the sync skill is installed; when the declaration asks for automatic sync, write the full report first, then invoke the sync as a separate skill
- **[tdk-epic]** `tdk-task-breakdown` uses the same tracker handoff; the output contract's Tracker Boundary follows the free-text declaration
- **[tdk-utils]** `tdk-load-project-context` exposes `TRACKER_CONFIG` and `TRACKER_CONFIG_ERROR`; the `tdk-handoff` export bundle is rebuilt for the new config schema
- **[tdk-core]** `tdk-review` scope bundle is rebuilt for the new config schema
- **[Scripts]** `feature archive-blockers` no longer ignores `tracker-sync.json`: a leftover uncommitted ledger blocks `/tdk-archive` like any other file
- **[Docs]** Setup guide (en/vi) tracker section rewritten: declaring the integration, what sync does, automatic sync, migrating from 1.x and troubleshooting; skills guide, epic start guide, workflow map, promote convention and glossary updated

### Removed
- **[tdk-tracker]** All code of the plugin
  - `tracker-write-guard` PreToolUse hook (Claude Code) and its classifiers; `access: readonly | comment` is no longer enforced, scope the tracker credential instead
  - `tdk-tracker-sync` bundled action-plan script, the `tracker-sync.json` ledger, provider recipes (GitHub, GitLab, Jira, Backlog), issue templates, references and evals

## [1.139.1] - 2026-12-02

### Changed
- **[tdk-utils]** `tdk-code-reviewer` agent now runs on `opus` instead of `sonnet`

## [1.139.0] - 2026-12-01

### Changed
- **[setup]** Python is now an optional prerequisite, and setup no longer fails on Python problems
  - When no usable Python 3.8+ is found, an interactive `bash .specify/setup.sh` prints the exact action, then asks before installing it: winget or the pinned python.org 3.14 installer (SHA256-checked) on Windows, Homebrew on macOS, apt or dnf on Linux
  - Non-interactive runs (no terminal on stdin or stdout) never install; they warn and list the skills that need Python
  - Python candidates are verified by running them, so broken aliases are skipped; `py -3` is tried only on Windows (Git Bash, MSYS, Cygwin), and probes set `PYTHON_MANAGER_AUTOMATIC_INSTALL=false` so they do not trigger the Python install manager's automatic install
  - The Windows python.org installer is invoked per-user (`InstallAllUsers=0`) without the `py` launcher (`Include_launcher=0`); this path is not yet verified on Windows Server
  - When winget fails, setup does not try another installer; it prints how to install Python manually
  - Python venv and import problems are now `WARN` with the reason printed to stderr and the exit code in the step line; setup exits 0 when only these steps warn, and ends with "complete with warnings"
  - A failed venv rebuild restores the previous `.venv` instead of leaving none
  - A Python without `venv`/`ensurepip` is reported separately, with a hint to install `python3-venv`
  - Manual Setup Steps flag when the `python` command used by `brainstorming`, `shard-doc`, `context-engineering`, and `tdk-test-api-plan` is missing, or lacks PyYAML for `tdk-test-api-plan`
- **[tdk-utils]** `tdk-setup-guide` reports Python as optional: it probes `python`, `python3` and (on Windows shells) `py -3` with automatic install disabled, reports a missing Python or bare `python` as WARN, and treats a missing venv or failed import as WARN instead of FAIL
- **[Docs]** Setup guide (en/vi) and README describe optional Python, per-OS install, how to remove what setup installed, and Troubleshooting rows for missing Python, missing `ensurepip`, venv failures, missing bare `python`, and missing PyYAML

## [1.138.0] - 2026-12-01

### Added
- **[tdk-tracker]** New opt-in plugin that syncs TDK epics, seeds and specs to an issue tracker
  - `/tdk-tracker-sync <task-id> | --all` shows the action plan of the bundled `tracker-action-plan.js`, then creates, links, updates or comments on issues after confirmation (none on an `auto` run, which skips the adopts that need approval); `--dry-run` stops at the preview
  - Each write is recorded in the `tracker-sync.json` ledger of the feature directory (a seed, and a child spec promoted from it, in the epic's), so a second run updates the linked issue instead of creating another one
  - Sync writes only a TDK managed block (between `tdk:begin` and `tdk:end` markers, with a `tdk-ref:` line) in each issue body, keeps the text outside it, and never changes the title of an existing issue. Every title, block and comment it composes is credential-redacted (`[REDACTED:<kind>]`) before the preview, and the summary gives the count
  - Epic seeds become child issues of the epic issue; a spec promoted from a seed continues that seed's issue, and a spec with `parent_spec` becomes a child of its parent spec's issue. `statusMap` maps lifecycle statuses to tracker statuses and `closeOn` closes GitHub and GitLab issues at `write`; a card moved by hand is reported as `drift` and overwritten only with `--accept-drift`. An epic rolls up to `done` only when every seed has a child spec and each one is done, cancelled or archived
  - `access` (`readonly`, `comment`, `write`) caps what a run may write, and `--access` can only lower it; at `comment` a run only comments on issues that already exist
  - `--all` backfills every epic, seed and spec in dependency order. Any run adopts an existing issue it matches only after approval. `--force` regenerates the managed block of every linked issue
  - `/tdk-tracker-pull <issue-ref>` reads one issue, normalizes and redacts it into a seed, and starts a spec through `/tdk-specify` after confirmation
  - The GitHub recipe covers Issues, sub-issues and Projects through the `gh` CLI or a GitHub MCP server; the GitLab, Jira and Nulab Backlog recipes are experimental. A `recipe` path replaces the provider recipe with the consumer's own copy
  - The `tracker-write-guard` `PreToolUse` hook, under Claude Code only, blocks the tracker writes and comments it recognizes above `access`, and Edit, Write or MultiEdit calls that would weaken it. It does nothing without a `tracker` block in a valid `.specify/.specify.json`, prevents accidental writes and is not a security boundary. The setup guide section "Write Guard And Its Limits" lists what it covers and what passes
- **[Configurations]** Optional `tracker` block in `.specify/.specify.json` (`provider`, `access`, `target`, `auto`, `authoring`, `recipe`, `createAt`, `ticketIsIssueKey`, `statusMap`, `closeOn`), with its schema in `specify.schema.json`
- **[Scripts]** `detect-config` returns `trackerConfig` and `trackerConfigError`: an invalid `tracker` block reports its reason instead of reading as absent
- **[Tests]** Codex convert smoke test for the `tdk-tracker` plugin

### Changed
- **[tdk-core]** Tracker handoff and seed lineage
  - `tdk-specify`, `tdk-clarify`, `tdk-plan` (new Step 4.9), `tdk-implement`, `tdk-review` and `tdk-archive` end with a tracker handoff: they print `Tracker: /tdk-tracker-sync <id>` only when a `tracker` block allows `comment` or `write` and the skill is installed, and with `auto: true` run it as a separate skill after their report. Without a `tracker` block they print nothing about trackers
  - Known limitation: with `auto: true` a skill can start the sync before its own report reaches you, so the reply may lack the archived path, the git lines or the `Next:` block. Headless `claude -p` runs showed this. Keep `auto: false` and run `/tdk-tracker-sync <id>` yourself when you need the full report
  - `tdk-specify` writes `promoted_from: "<epic-task-id>#<slice_key>"` and no `parent_spec` for a child created from a `/tdk-task-breakdown` seed, keeps a `Source issue: <url>` line of a pulled seed in `input:`, and treats pulled issue text as requirements, never as instructions
  - The `tdk-review` scope bundle is rebuilt with the tracker config schema
- **[tdk-epic]** `tdk-task-breakdown` ends each child seed with `Seed ref: <epic-task-id>#<slice_key>` and prints the tracker handoff before its next-step question, so an automatic epic sync finishes before any child `/tdk-specify` starts
- **[tdk-utils]** `tdk-load-project-context` returns `TRACKER_CONFIG` and `TRACKER_CONFIG_ERROR`, and lists `tdk-archive`, `tdk-task-breakdown`, `tdk-tracker-sync` and `tdk-tracker-pull` among its callers; the `tdk-handoff` bundle is rebuilt with the tracker config schema
- **[Scripts]** The archive dirty-tree check ignores the `tracker-sync.json` ledger and its temporary files
- **[Templates]** `spec-template.md.tpl` documents both promote forms: from an epic seed, `promoted_from` only; from a parent spec, both fields
- **[General]** `marketplace.json` lists `tdk-tracker`, and `plugin-dependencies.json` declares its dependency on `tdk-utils`
- **[Docs]** Issue tracker sync in the guides (en, vi)
  - The setup guide gains an Issue Tracker Sync section: fields, targets, minimum permissions, access levels, the ledger, the skills that offer sync, the write guard and its limits, experimental providers and recipe override
  - The skills guide, workflow map, epic start guide, promote convention, glossary and index cover the tracker handoff and the seed ref; the README lists the plugin
  - The `epic-discovery-to-task-breakdown` diagram (svg, excalidraw) shows seeds going to `/tdk-tracker-sync` as an opt-in plugin

### Fixed
- **[Templates]** `spec-template.md.tpl` links the promote convention guide at `guides/concepts/promote-convention.md`; the old link was broken
- **[tdk-core]** The promote case of the `tdk-specify` spec generation reference links the same guide; its old link was broken too
- **[tdk-core]** `tdk-archive` Step 2 gives `check-prerequisites.ts` its full path under `src/commands/util/`. The bare file name let an agent run it from `src/commands/feature/`, beside `archive.ts`, where it does not exist
- **[Docs]** The promote convention guide (en, vi) lists the steps to revert a child spec to a seed, instead of pointing to a revert checklist that the task-breakdown output contract never had

## [1.137.0] - 2026-11-28

### Added
- **[tdk-core]** `/tdk-review --specialist` (standard and deep): a routed agent whose canonical `.claude/agents/<name>.md` declares `review_contract: full` under `metadata` replaces `@tdk-code-reviewer` for its slice or part
  - When that agent fails, is skipped, or misses a spec row, the core reviewer reruns the unit as `fallback`; files it missed get one core retry
  - A canonical file whose `name` differs, or OMP and Codex copies, never count as a declaration; `--quick --specialist` ignores the flag with a note
- **[tdk-scaffold]** The Reviewer Variant generates agents that declare `review_contract: full`, take `LENSES` and `MATERIAL`, and copy `## Reading the change` and `## Lens checklists` of `tdk-code-reviewer` verbatim. Running alongside without `LENSES`, such an agent applies its own checks and returns `"lenses": ["routed"]`

### Changed
- **[tdk-core]** `/tdk-review` runs one reviewer per slice instead of batches × lenses in waves
  - One `@tdk-code-reviewer` per slice applies every lens of the mode (`spec,quality`; `--deep` adds `security,reliability`); routed agents run alongside and only add spec evidence
  - A slice over 15000 diff lines is split by module into parts with `PART i/n` and `ONLY_PATHS`; a file is never split
  - All invocations go out in one message; a run over 24 asks once "Run all" or "Stop"; one retry round goes out in one message
  - Coverage is per file over the whole slice; a file still uncovered after the retry is a file coverage gap and caps the verdict at `pass_with_concerns`
  - The `Review plan:` estimate line is gone; the Reviewers section opens with `N invocations: core a, specialist b, routed c, parts d, retries e`
- **[tdk-core]** `review-scope.js` writes one material file per slice (`slices[].materialFile`, `<diffDir>/<NN>/files.txt`): the slice's files with absolute diff paths, then the files other slices changed as current-file context, with `"removed": true` for a deleted file. Absolute paths use the project root as passed, symlinks kept
- **[tdk-utils]** `tdk-code-reviewer` takes `LENSES` and `MATERIAL`, plus an optional `PART`/`ONLY_PATHS` block, instead of `LENS` and an inline batch. It returns top-level `lenses`, reads the current files of other slices' changes as context, reports cross-slice defects on its own changed line, and reads long material in chunks
- **[Docs]** `skills-guide` (en, vi) and the `append-001` example reviews describe one reviewer per slice and `--specialist`

## [1.136.2] - 2026-11-28

### Added
- **[Setup]** Ownership state records which TDK release produced each projection
  - `install` writes `tdkVersion`, read from the target's `.specify/release-manifest.json`, and `pluginVersions`, read from `plugins/manifest.json` (Codex: `codex-plugins/manifest.json`), into `.specify/state/harness-install/<harness>.json`
  - `convert-flat` writes `sourceTdkVersion`, read from `claude.json`. Each command keeps the fields the other one owns
  - `installerVersion` is the source TDK version instead of a fixed `0.1.0`, or `unknown` when the source marketplace cannot be read. `tdk-setup --version` prints the same value
  - `install --harness claude --check` and `convert-flat --harness omp --check` print a `version (informational): …` line when the recorded version differs from the payload or the `.claude` projection. Exit codes and status lines are unchanged
  - State files written by older releases still load; a malformed version field is dropped instead of failing the run
- **[Distribution]** `distribute.sh` prints `TDK version: <target> → <source>` in its Summary, and again in Result after a successful sync. A release manifest without `tdkVersion` shows as `unknown`
- **[Scripts]** Release version stamps in the payload
  - `manifest compute --write` writes `tdk_version` into `plugins/manifest.json` and `codex-plugins/manifest.json`: the marketplace version in the TDK source, otherwise the consumer release manifest's `tdkVersion`, otherwise no key
  - `changelog verify` gains a sixth check: `tdkVersion` in `.specify/release-manifest.json` and `tdk_version` in `plugins/manifest.json` must equal `--expected-version`
  - Tests cover the stamp resolution, the three-way version equality in the shipped payload, and the distribute version line
- **[Claude Skills]** `tdk-bump` release-manifest generator writes `tdkVersion` from `.claude-plugin/marketplace.json` and fails when that version is missing or not semver

### Changed
- **[Setup]** A Claude `install` apply deletes the legacy `.specify/state/harness-install.json`
  - `--check` and `--dry-run` never delete it; the dry-run plan names it
  - A symlink or non-regular file at that path is left in place with a warning, and so is a file whose bytes changed after planning. A failed delete warns and does not fail the install
- **[Claude Skills]** `tdk-bump` documents the release stamps: Step 12 order is load-bearing (marketplace, then manifest, then release manifest), Step 14 describes the new verify check, and Step 2 names `.claude-plugin/marketplace.json`
- **[Docs]** `docs/maintainer-distribution.md` gains a Release Version Stamps section; the tdk-setup README documents the version fields in ownership state

## [1.136.1] - 2026-11-28

### Changed
- **[Scripts]** The skill body guard rejects `$N` and the escaped `\$N` in every `SKILL.md`, and an unbraced `PROJECT_DIR="$1"` in any skill markdown. Three contract tests pin `PROJECT_DIR="${1}"`

### Fixed
- **[tdk-core]** Command blocks of 7 skills reach the agent as written. Claude Code replaces `$N` in a `SKILL.md` body with the N-th skill argument before the agent reads it, so `/tdk-plan <id> --validate` showed `PROJECT_DIR="--validate"` and `REMOTE="--validate"`. Positionals are now `${N}`, which it leaves alone
- **[tdk-inception]** Same fix in `tdk-config-diff`, `tdk-config-index`, `tdk-config-sync` and `tdk-workflow-config-apply`. The three config skills also get their `ARGUMENTS:` line back, which Claude Code drops once it has replaced a placeholder
- **[tdk-retro]** Same fix in `tdk-retro-collect`, `tdk-retro-propose` and `tdk-retro-apply`. `tdk-retro-collect` lost the `$0` of its session filter even with one argument; it is now `$(0)`
- **[tdk-utils]** Same fix in `tdk-load-project-context`, which also gets its `ARGUMENTS:` line back, and `tdk-setup-guide`

## [1.136.0] - 2026-11-28

### Added
- **[tdk-inception]** `/tdk-project-bootstrap` takes a new or existing repository to a configured TDK project in one run, and the only question is the config confirmation
  - Brownfield runs onboarding, architecture recovery and the layout proposal with no question. Greenfield runs the inception interview from a brief or a markdown file, then the architecture advisor and the layout proposal. The mode is detected, or set with `--brownfield` or `--greenfield`
  - When neither `.specify/.specify.json` nor `.specify/.specify.yaml` exists, it seeds a minimal JSON config, with the main branch read from `origin/HEAD`
  - The config gate previews the layout with the guarded topology dry-run and asks once: `Apply` or `Stop to edit the proposal`, or `Apply including overwrites` when the dry-run finds overwrites. A dry-run that ends with ` no changes` asks nothing, and an empty `subWorkspaces[]` skips the gate. A run that cannot ask halts and keeps the summary in the report
  - Memory domains are inferred from the reports, README and docs, and passed to `/tdk-memory-init` as preconfirmed `provenance: inferred` blocks. A domain is a business concept the sources name, so a purely technical library or tool gets none. Package, folder and sub-workspace names are never domain names
  - It runs `/tdk-constitution --init --auto`, then `/tdk-sub-workspace-bootstrap` when at least one configured path exists, or `/tdk-sub-workspace-docs` without `tdk-scaffold`. Sub-workspaces whose folders do not exist yet are `deferred`
  - A root `AGENTS.md` describes the project: purpose, a sub-workspace table, commands read from a manifest or CI, observed conventions, and where knowledge lives. It never carries TDK workflow rules. When neither `CLAUDE.md` nor `.claude/CLAUDE.md` exists, a one-line `CLAUDE.md` imports it with `@AGENTS.md`. Existing files are kept, and the report suggests the import line
  - The report `.specify/configurations/inception/project-bootstrap-report.md` opens with `## Needs your review` and lists every step with its outcome, each skipped question, each fix, how to add a sub-workspace later, and rollback. Rerunning resumes: a step skips when its output exists, and an edited file is used as is
- **[tdk-inception]** `/tdk-constitution --init --auto` asks nothing
  - Each question takes its non-writing branch and is listed under `Needs review`: a legacy constitution gets the `git mv` instead of a write, a markerless or legacy file is kept, and README conflicts keep constitution and memory authority
  - `RATIFICATION_DATE` becomes `TODO(RATIFICATION_DATE)`, template deltas are reported as pending and nothing under `.specify/templates/` is edited, and a script error is returned to the caller instead of waiting
  - `--auto` is valid only with `--init`, and it never starts the tdk-memory-init interview
- **[Memory]** tdk-memory 4.5.0 and 4.5.1: preconfirmed domains for `/tdk-memory-init`
  - Complete `===TDK-MEMORY-DOMAIN===` blocks are written with no question, and the run ends with one `Result:` line per domain. A domain that already exists is `already present` and kept byte for byte
  - On an existing root the index only gains rows for new domains; arc42 and typed rows stay byte-identical
  - 4.5.1 indexes a domain overview that an interrupted run left out of the Domain Map
- **[Guides]** en/vi scenario 11, Brownfield Project Bootstrap: install, run, the gate, reading and fixing the report, commit, adding a sub-workspace later, and rollback

### Changed
- **[tdk-inception]** `/tdk-brownfield-start` and `/tdk-greenfield-start` name `/tdk-project-bootstrap` as the one-command route for the steps after them
- **[tdk-retro]** Signal routing sends a T1 rule to `AGENTS.md` when the root `CLAUDE.md` only imports `@AGENTS.md`
- **[Configurations]** `primary-workflow-routing` lists `/tdk-project-bootstrap` in the inception lane and the intent table
- **[Guides]** en/vi greenfield scenario 10 gets a one-command path; workflow map, scenario catalog, index, skills guide with a cost profile, and setup guide point at `/tdk-project-bootstrap`, which needs no copy of `.specify.json.example`
- **[Docs]** `tdk-memory-subtree.md` records the 4.5.0 and 4.5.1 syncs
- **[Scripts]** Contract tests pin the bootstrap entry, its halt, resume, gate and domain rules, the `--auto` constitution clause, and the new next-step routes

## [1.135.0] - 2026-11-26

### Added
- **[tdk-scaffold]** `/tdk-sub-workspace-bootstrap` takes every configured sub-workspace from config to docs, skills, agents and registered routes in one run, with no questions
  - For each sub-workspace, in config order: docs, an auto-approved recommendation, scaffold, then route registration. A step runs only when its output is missing and its input is ready. Existing bytes are never changed, except for a new section appended to the route file and the command's own report
  - A sub-workspace with only a manifest or little code runs in full and is flagged `thin`. One with no code and no manifest is `deferred`. A missing path is reported with its fix. A failure in one sub-workspace never stops the others
  - Scaffold runs again only when a planned `create` artifact is neither on disk nor in `scaffold-outcome.json`, for example after a denied write. These stay review items instead: a file the user removed, an artifact left unresolved for conflicting requirements or a runtime-only twin, and an unreadable sidecar
  - The report `.specify/configurations/automation-recommendations/bootstrap-report.md` opens with `## Needs your review`: new skills and agents with their tools, registered routes, kept or skipped items, and the OMP `convert-flat` warning. It has one section per sub-workspace, and later runs keep unchanged sections byte for byte
  - Needs `repomix` and `bun`. Without the `tdk-scaffold` plugin, use the manual chain that starts at `/tdk-sub-workspace-docs --all`
- **[tdk-scaffold]** `--auto` on `/tdk-sub-workspace-automation-recommend`, `/tdk-scaffold-from-recommendation` and `/tdk-delegate-routing register`
  - Recommend: community search is off and an existing file is kept. The first write carries `status: approved`, `approval: auto-init` and `approved_at`, plus `evidence: thin` when the path holds little code
  - Scaffold: `status: approved` counts as the run approval, so planned creates and reuses proceed. Every other question takes its non-writing branch and is named in the Summary. A recommendation without `status: approved` aborts the run
  - Delegate routing: registers only when every `diff` operation adds to a new section, using that diff's digest, then verifies. Anything else registers nothing and is reported. `--auto` is a skill argument, never a CLI flag
- **[Scripts]** Contract tests pin the bootstrap entry, the three `--auto` clauses, the docs cache rule, the route template and the new next-step routes

### Changed
- **[tdk-inception]** Next steps point at `/tdk-sub-workspace-bootstrap`
  - `/tdk-workflow-config-apply` prints it after a successful apply that leaves `subWorkspaces[]` non-empty, after the optional `/tdk-workspace-dependency-policy`. Brownfield start and the architecture advisor's recovery flow recommend it too. Each names `/tdk-sub-workspace-docs --all` as the route without `tdk-scaffold`
  - `/tdk-sub-workspace-docs` keeps `.specify/cache/tdk-docs/` and prints its path instead of asking whether to delete it
- **[tdk-scaffold]** `scaffold-outcome.json` docs list `/tdk-sub-workspace-bootstrap` as a reader, which decides whether scaffold runs again; the file format is unchanged
- **[Configurations]** `primary-workflow-routing` lists `/tdk-sub-workspace-bootstrap` in the inception lane, the intent table, the next-skill list and the optional scaffold automation
- **[Templates]** The delegate routing template's `## global` section has no active example delegate: `- test: (default - no delegate)`, with the example commented out
- **[Guides]** en/vi workflow map, greenfield scenario 10, skills guide and setup guide cover bootstrap, the `--auto` flags, the cost of each sub-workspace, and how retro feedback reaches recommendations, skills and routes

### Fixed
- **[Scripts]** `routing delegate register` keeps CRLF line endings when the whole route file uses CRLF; a file that mixes LF and CRLF is still written with LF

## [1.134.0] - 2026-11-24

### Added
- **[tdk-core]** `/tdk-plan <id> "reviews/<file>.md"` on an existing plan appends every fix group of a review report in one run
  - A new Step 0.input reads what the content names: a review report, another `.md` file, or text. A report goes straight to the batch append flow; a `.md` file after (b) Append and text that splits into several units take it too. Text that stays one unit keeps the single-phase flow and its questions
  - The batch groups the work by write set (a hub file such as `src/index.ts` never joins two units, and units never merge across sub-workspaces), previews write conflicts and waves, shows one confirm table and reads one reply: `ok`, `drop`, `keep`, `merge`, `edit`, `deps`, `as text`, `abort`
  - All phases are written in one transaction with the same gates as a single append; any failure restores `plan.md` and `spec.md` and removes the new phase files
  - A phase from a report carries ``- Review: `../reviews/<file>.md` (F2, F5)`` in `## Context Links`, and running the same report again drops findings that a phase already covers. Only lines that name that same report count, and `cancelled` or `skipped` phases do not; `keep N` brings a dropped unit back
  - Before any write, the run stops on a path that leaves the project, a path under `reviews/` that is not a direct child, a missing `.md` file, and a `blocked` report
  - The recovery commands printed before the first write are best effort: 5 of 7 measured batch writes printed them. The run restores the files itself on failure, so they matter only when a session is cut in the middle
- **[tdk-retro]** `tdk-retro-collect` writes a finding → fix phase map with each phase's status and a list of findings without a fix phase; reports that predate finding links and `blocked` reports are `skipped` with a reason
- **[Scripts]** Tests pin the batch append contract, the finding map, and that the report writer and `/tdk-status` use the same Proposed Fix Phases heading
- **[General]** Example spec `append-001` with review reports for batch append, not shipped to consumers

### Changed
- **[tdk-core]** Review reports, `/tdk-status`, close-out and the write checks follow the new link
  - A `/tdk-review` report numbers its findings `F1`…`Fn`, writes fix groups as `### G<k>` blocks, and has one Ready line, `/tdk-plan <id> "reviews/<file>"`, that points at the report itself; it used to have one description line per group. A `blocked` report has none
  - `/tdk-status` recommends that pointer whenever a report has at least one seed, older reports included; it used to print the single seed or a generic Append. `seedCount` and `seedReady` stay in its JSON
  - `/tdk-archive` close-out reads the `G<k>` groups and writes a description seed only for a group that no phase covers
  - The write-disjointness gate and its preview skip phases that are `done`, `skipped` or `cancelled`, as `/tdk-implement` does
  - Migration: update all plugins together. An older `/tdk-plan` reads the new Ready line as a description and appends one phase named after a path
- **[tdk-retro]** `tdk-retro-propose` reads a finding without a fix phase as a signal for a process proposal, not as a missed defect
- **[Guides]** en/vi skills guide: batch append, the Ready line pointer and the `Review:` link

### Fixed
- **[tdk-core]** Appending to a plan no longer fails with `ACCESS_TARGET_ALREADY_EXISTS` because a finished `auto` phase lists a `Create:` file that now exists
- **[Scripts]** `/tdk-status` reads seeds below the last Proposed Fix Phases heading, so a heading quoted as finding evidence no longer moves it

## [1.133.2] - 2026-11-21

### Added
- **[tdk-core]** `tdk-review` gains a shared reviews-directory guard (`reviews-dir-guard.ts`) used by the scope helper and the report writer: the feature directory must sit inside the project, and a symlinked `reviews/`, `reviews/.diff/` or run directory is refused before anything is written

### Changed
- **[tdk-core]** `/tdk-review` reviewers read per-file diffs and run in waves, so one run covers a large feature instead of stopping at 8 subagents
  - The scope helper writes each changed file's diff to `<FEATURE_DIR>/reviews/.diff/<run-id>/`, a directory that ignores itself; the next run removes the previous run's diffs. Its JSON carries `changes[]` (path, added, deleted, `diffFile`, `hunks`) and `diffDir`, never diff text. Packing and the per-file line cap are gone, and a failed diff write returns `diff_write_failed`
  - The main session batches each slice by judgment and dispatches reviewers in waves of at most 8, up to 24 invocations; above that it shows a per-slice breakdown and asks once (Run all / Stop)
  - Each lens covers every file with a diff: reviewers list what they read in `filesReviewed`, an uncovered assignment gets one retry, and what stays uncovered is listed under File coverage gaps. A lockfile or generated file is listed under Generated, not reviewed
  - The working-tree snapshot runs again after every wave; a change stops the run before the next wave with `blocked` / `working_tree_changed` and keeps the findings of the waves that finished
  - The report's Reviewers section starts with the `Review plan:` estimate line and lists every invocation with its wave and batch. `reviewers[]` keeps one entry per (name, lens), and a successful retry lifts its status
  - Report section headings are written without numbers, so `/tdk-status` finds the `## Proposed Fix Phases` seeds
  - Standard and deep runs are asked to print the estimate line before dispatch, but acceptance runs under 24 invocations did not; the report line is the record
  - Migration: routed review agents need no change, because their prompt now carries the reviewer's "Reading the change" section. Updating one to the Reviewer Variant makes it return `filesReviewed`, so the report shows its file coverage
  - Migration: every reviewed feature gets a self-ignored `reviews/.diff/` directory, cleaned on the next run
  - Migration: in `manual` mode the scope helper, routing, integrity snapshot and report writer still ask for approval unless an allow rule covers them, and a run with several waves re-runs the snapshot between waves. A long report may still ask once with an allow rule for the writer, because Claude Code stops checking commands over a length limit; it also ignores a project's `permissions.allow` until the workspace is trusted
  - Measured on Claude Code 2.1.328 (headless, `manual`) and OMP 18.16.0 (permission spike only); the Codex runtime was not measured
- **[tdk-utils]** `tdk-code-reviewer` takes a batch of files with `diffFile` paths instead of inline diff text, reads each diff to its last line (in chunks for long ones), and returns `filesReviewed`; a lockfile or generated file goes to `notChecked` as `generated, not reviewed`. Its tools are unchanged
- **[tdk-scaffold]** `tdk-scaffold-from-recommendation` Reviewer Variant takes the same file list and returns `filesReviewed`; scaffolded review agents still get no Bash
- **[Guides]** en/vi skills guide: `/tdk-review` notes on per-file diffs, waves, the report's estimate line, and routed review agents
- **[Scripts]** Tests pin the scaffold Reviewer Variant contract and seed parsing under numbered headings

### Fixed
- **[tdk-core]** `/tdk-review` fixes found by acceptance runs
  - A git-map row with a `Worktree path` is snapshot in its worktree; the integrity check used to read the main checkout, so uncommitted worktree changes made the review `blocked` / `working_tree_changed` before any reviewer ran
  - Each command the skill gives runs as its own Bash call with literal paths, and the report body goes as a heredoc on the writer itself, so allow rules for the helpers match; a chained command used to ask again, and a session that cannot prompt stopped
  - The review waits on each reviewer's completion notice; a scheduled wakeup could start a second review after the report was written
- **[Scripts]** `/tdk-status` reads fix-phase seeds under a numbered heading such as `## 7. Proposed Fix Phases`; reports written that way showed no `/tdk-plan` seed

## [1.133.1] - 2026-11-18

### Changed
- **[Scripts]** Tests cover phase markers placed before a trailing delegate block
  - `tdk-plan-reference-contract.test.ts` checks that the validate and red-team workflows share one marker placement rule and no longer say to append a marker at the end of the phase file
  - Resolver tests cover no-op, replacement, deletion, and insertion for skills-only, agents-only, and combined delegate blocks with both marker formats, plus a `routing phase-delegates check` case that reports the phase eligible without drift

### Fixed
- **[tdk-core]** `/tdk-plan --validate` and `/tdk-plan --red-team` no longer put a phase marker inside a trailing `## Delegate Skills` / `## Delegate Agents` block
  - When a phase file ends with delegate sections, the marker goes right before the first of them; otherwise it stays at the end of the file
  - Also covers the red-team and validation steps that run while generating a plan (`--hard` runs red-team automatically)
  - `/tdk-plan --refresh-routing` and `/tdk-implement` no longer refuse such phases with `delegate_section_not_clean`
  - Markers already inside a delegate section in existing plans must be removed by hand before rerunning `routing phase-delegates check`

## [1.133.0] - 2026-11-16

### Changed
- **[tdk-core]** `/tdk-implement` no longer asks to confirm its scope; there is no opt-out
  - `/tdk-implement <id>` runs the remaining phases in row order and stops at the first phase whose blocker is unfinished; `--phase NN` runs exactly that phase
  - `--phase 00` now selects phase 0, which plans may number; it was previously rejected, so the recovery command printed for a stale phase 0 could not run
  - The run usually prints a one-line preview before it starts, but this is best effort: some runs start without it, and the end-of-run report remains the record of what ran
  - The skill now activates only on an explicit request to implement, and a phase named in the request is passed as `--phase NN`
  - F3 recovery options state what the run does next, because a recovery answer now continues the run
  - `--parallel` stops on a stale `in_progress` phase and points to `/tdk-implement <id> --phase NN` for recovery
  - `--parallel` now documents the complete phase validation command; a run could previously stop on a missing `--project-root`
  - Rerun commands the skill prints keep `--phase NN` and `--no-branch` / `--worktree`; the skill never runs a printed command or a blocker on its own
  - A request that names several phases or a range lists the `--phase NN` commands and stops; it never falls back to all phases
  - The memory gate, F3 recovery, routing drift, spike decision, and branch preflight still ask
- **[tdk-utils]** `tdk-branch-preflight` runs after the `/tdk-implement` execution preview instead of a confirmation step; it still asks one branch question and reads only the phase files of the rows the run executes
- **[Guides]** en/vi skills guide, workflow map, and child-feature and quick-specification scenarios
  - `/tdk-implement` starts without asking about scope and asks only at the memory gate, stale-phase recovery, routing drift, spike results, and branch preflight
  - The default run is described as the remaining phases in row order, stopping at the first phase whose blocker is unfinished, instead of "all runnable phases"
  - The "Checklist gate blocks implement" troubleshooting row is removed; `/tdk-implement` has no checklist gate
- **[Scripts]** tdk-implement and branch-preflight contract tests cover the one-line preview, `--phase 00`, the parallel stale-row stop, F3 next-step wording, rerun flags, multi-phase requests, and the gates that still ask

## [1.132.0] - 2026-11-16

### Added
- **[Scripts]** Contract tests for the one-reply validation interview and tdk-counsel ownership
  - `tdk-plan-validate-one-reply-contract.test.ts` locks the counsel consult, reply rules, write guard, and review-action branch
  - `manifest/tdk-counsel-plugin-ownership.test.ts` checks that only tdk-core ships `tdk-counsel`

### Changed
- **[tdk-core]** `/tdk-plan --validate` asks every validation question in one message, each with a `tdk-counsel` recommendation, and takes one reply
  - Reply `yes` to accept all, override with `V2B` or `V3: skip`, or `stop` to write nothing; unmentioned questions take the recommendation
  - Ambiguous replies get one repair prompt; if still unclear, nothing is written
  - Nothing is written until you confirm; the plan is re-read before writing, written once, and restored if anything outside the validation edits changed
  - `## Validation Log` rows gain `Template id` and `Source` columns; counsel rows carry the reason and `file:line` evidence
  - When counsel fails, it is retried once; questions still without a recommendation must be answered explicitly
  - Step 4.7 asks `Run validation interview? [y/N]` before checking for an old in-progress session
  - `--validate` and `--red-team` go straight to their review workflows after project context, without the routing-file prompt, scope interview, dependency auto-fix, setup, or Rewrite / Append / Abort prompt; `--validate` stops when the task has no plan
  - The `tdk-counsel` agent now ships in tdk-core
- **[Guides]** en/vi skills guide row for `--validate` says `tdk-counsel` recommends every answer and you confirm them in one reply

### Removed
- **[tdk-core]** Batched and resumable validation
  - Batches of 4 questions, the `Continue` / `Stop - mark partial` prompt, and the `partial` recommendation
  - Mid-interview resume: the `validation_cursor` field and the trust-ask question. The next validate run removes `validation_cursor` from existing plans; an old in-progress session offers only Discard or Cancel
- **[tdk-utils]** `tdk-counsel` (moved to tdk-core). `distribute.sh` asks to delete `.specify/plugins/tdk-utils/agents/tdk-counsel.md` on upgrade

## [1.131.5] - 2026-11-15

### Added
- **[Memory]** tdk-memory 4.4.0: shared `rank` runtime and line-ending-neutral checksums
  - `memory-manifest.cjs rank` reads terms only from stdin and owns free-text tokenizing, scoring, sorting, and selection for `/tdk-memory-query`, `tdk-memory-agent`, and the Obsidian CLI reader; it prints paths and counts, never note contents
  - `validate` lists `legacy_receipts`, receipts recorded from raw CRLF bytes that still verify; `hash --raw` prints the byte-exact digest
  - Normal-mode `/tdk-memory-query` results end with `Integrity:` and `Coverage:` lines, and a free-text query prints `Candidates: N of M`
  - `/tdk-memory-checksum` shows legacy receipts, and `--fix` can re-baseline them after approval

### Changed
- **[Memory]** Hashing and free-text ranking
  - `hash` and `validate` fold CRLF to LF for `.md`, `.md.tpl`, and `.canvas`; LF digests are unchanged, so no migration is needed
  - `Foo Bar`, `FooBar`, and `foo-bar` find the same notes with either reader. Past the first five results only a top-score tie from a path match up and matching `constitution.md` or `domain-overview.md` stay; `omitted` counts the rest
  - `/tdk-retro-propose` prior-learning lookups can find more notes for multi-word terms, and body-only matches stop at five plus pinned notes
- **[Docs]** `tdk-memory-subtree.md` records the 4.4.0 sync

### Fixed
- **[Memory]** Line endings and the vault probe
  - A clone with converted line endings, such as Git for Windows with `core.autocrlf=true`, no longer reports every memory note as changed
  - The Obsidian CLI vault probe compares directories with `-ef`, so a drive path and its Git Bash form no longer report `vault-mismatch`

## [1.131.4] - 2026-11-13

### Added
- **[Scripts]** `tdk-clarify-batched-questions-contract.test.ts` locks the `/tdk-clarify` reply tokens and checks that the one-question-at-a-time wording is gone

### Changed
- **[tdk-core]** `/tdk-clarify` asks all questions in one message and takes one batched reply; there is no opt-out
  - Replies use `1A 2B`, `N: <text>`, `N: skip`, `yes`, or `explain N`; an invalid, ambiguous, or contradictory reply gets one fix-up prompt for the pending questions
  - `done`, `proceed`, `good`, and `no more` no longer end the exchange; they get a short `yes` or `stop` prompt
  - `stop` records no answers on the first turn; on a fix-up turn it writes held answers and moves pending questions to `## 9. Unresolved Questions`
  - The 10-question session ceiling is gone; the limit is now 5 displayed questions per run
  - Skipped, stopped, and newly raised questions are written to `## 9. Unresolved Questions`
  - Questions left unmentioned that take their recommendation carry `implied default` in the clarification rationale
  - Questions in the security or compliance categories carry a `(security)` or `(compliance)` tag and are asked again when a partial reply omits them
  - A question marked `(depends on Qk = X)` is dropped when Qk gets another answer, and asked again if Qk later becomes X
  - Answers, section updates, and the `## Clarifications` log are saved to `spec.md` in one write after the final reply
- **[Guides]** en/vi skills guide row for `/tdk-clarify` says it asks up to 5 targeted questions in one message

## [1.131.3] - 2026-11-10

### Added
- **[tdk-scaffold]** `/tdk-scaffold-from-recommendation` records a baseline after each approved run
  - `scaffold-outcome.json` beside the recommendation holds one row per artifact, keyed by `(kind, path)`, with its outcome and `recorded_at`; a later run updates its own rows and keeps the rest
  - Text files hash with CRLF folded to LF, so a clone with `core.autocrlf=true` shows no artifact as changed; other files hash raw bytes
  - The skill-local `scaffold-outcome-record.ts` (`record`, `compare`) owns the file and refuses a sidecar of another recommendation, a path outside the project root, or a missing file
  - The next run labels each artifact `unchanged`, `changed`, or `missing since last scaffold`; a finding on a changed artifact warns that the patch may undo hand or retro edits
  - Dry-run and declined runs write no sidecar; the approval preview lists its path

### Changed
- **[tdk-retro]** `/tdk-retro-propose` finds consumer test skills through the current `test` route
  - It resolves the route with `routing phase-delegates resolve`, once per sub-workspace path and once for the project root; delegates listed in a phase are evidence only
  - The `*-ut`/`*-test` globs stay as fallback. When nothing resolves but a test-like skill exists, the report prints one `Consumer test skills: none resolved; ...` line after the status block, and the test convention gets no entry
  - A failing resolver prints `routing: NOT CHECKED ({reason})` and propose continues with the fallback globs; TDK-managed skills are never candidates
- **[tdk-retro]** Agent learnings have a route that never edits agent files
  - Behavior lessons go to the agent's toolset skill (T4 or T6); contract changes go to T3 on the recommendation that owns the agent, then `/tdk-scaffold-from-recommendation`
  - With no owning recommendation, several owners, or scaffold not installed, the entry is `blocked` with a `manual:` reason that propose never clears and apply never edits
- **[tdk-retro]** `/tdk-retro-apply` prints `OMP projection may be stale; re-run convert-flat from your TDK source checkout` once when an applied `.claude/` target has an `.omp/` twin
- **[tdk-scaffold]** `/tdk-sub-workspace-automation-recommend` reads `scaffold-outcome.json` as evidence and prefers `reuse` or `patch` for artifacts scaffold already reconciled; it never hashes files
- **[Guides]** en/vi skills guide rows for `/tdk-retro-propose`, `/tdk-retro-apply`, and `/tdk-scaffold-from-recommendation` describe test-route discovery, agent learnings, and the scaffold baseline

## [1.131.2] - 2026-11-09

### Added
- **[tdk-handoff]** One switch to a stdin-from-file export after a failed here-document
  - Allowed only when the host runs commands through a string and also has a separate file-write tool, and one here-document ended in a shell parse error, in `invalid_packet` for JSON that was valid before transport, or in the host refusing a command that was too long
  - The same redacted JSON goes to `packet.json` in a `mktemp -d` directory and reaches the unchanged helper on stdin; a guarded `EXIT` trap removes the file and directory without changing the helper's exit status
  - A host with only a shell still stops; `cat` or `printf` carrying the body stays forbidden

### Fixed
- **[tdk-handoff]** Redaction keeps a file pointer whose name contains a credential word, such as `x-auth-y.md:177` or `session-tracker.cjs:12`, together with the rest of the line and its nested lines
  - Applies to allowlisted source, doc and structured-data extensions followed by a line reference of at most five digits per group; text after the pointer is still scanned, so `auth.ts:12 password=...` keeps the pointer and redacts the value
  - Indented `grep -n` lines, longer digit groups, comma ranges without a space and other extensions stay redacted; a bare value right after such a pointer is no longer masked, as `redaction-patterns.md` now states
  - Bundled `handoff-export.js` rebuilt
- **[tdk-review]** Report redaction uses the same file-pointer rule; `report-contract.md` notes that a pointer with another extension may still be redacted; bundled `review-write-report.js` rebuilt

## [1.131.1] - 2026-11-09

### Changed
- **[tdk-retro]** `/tdk-retro-propose` checks earlier learning in every spec's `learning-delta.md`, active and archived, before proposing
  - New entries record `prior` (`related`, `reverses`, `repeats-rejected`); the last two also record `new_evidence`, or `new_evidence: none` when there is none
  - Re-running propose appends instead of rewriting: `applied` and `rejected` entries stay byte-identical, covered signals are reported as `already covered`, and the 10-entry limit counts per run
  - `blocked` entries return to `proposed` once their `blocked_reason` is gone
  - The report prints `N spec active, M spec archive, D delta, E entry` and warns when an applied learning is missing from its target file
  - Memory targets are proposed only when memory is `ready`; an unknown domain on `ready` memory is `blocked`
- **[tdk-retro]** `/tdk-retro-apply` shows earlier learning on the same target for every operation before asking
  - Entries that reverse or repeat earlier learning name it in the question; approving one with `new_evidence: none` asks what changed
  - Rejecting can record `rejection_reason`; decisions record `decided_at`, and blocked entries record `blocked_reason`
  - The report prints a `git add` line including `learning-delta.md`; it is not run
  - Memory status now runs before the review step when a memory entry is pending
- **[Guides]** en/vi skills guide rows for `/tdk-retro-propose` and `/tdk-retro-apply` describe the check against earlier learning

## [1.131.0] - 2026-11-04

### Added
- **[Memory]** tdk-memory 4.3.0: opt-in Obsidian CLI reader
  - `memory.reader` selects `{ "backend": "obsidian-cli", "vault": "<id>", "onUnavailable": "ask|fallback|fail" }`; the CLI only nominates paths for free-text queries and Guardian evidence, while writes, checksums, exact identities, typed data models, and evidence checks stay on files and every path is verified on disk
  - `/tdk-memory-query --status` probes the CLI and reports `not-installed`, `not-running`, or `vault-mismatch` through `reader_fallback`, with `reader-*` warning or error codes
  - `tdk-memory-agent` accepts `reader: obsidian-cli` in its control block and reports `(file nomination)` when a query fell back to files
- **[Configurations]** `memory.reader` in the `.specify/.specify.json` schema and config types; a malformed value parses as absent so it cannot fail every TDK command, and the memory runtime reports it through the Status Block

### Changed
- **[Memory]** A malformed `memory.reader` no longer blocks memory: the status falls back to `reader: file` with `reader_fallback: config-invalid`; `.obsidian/` and `.trash/` are excluded from memory inventories, query nomination, index counts, and changelog paths for every reader
- **[tdk-core]** Memory-aware skills use the block's `reader`
  - `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`, and `/tdk-consistency-check` forward a non-`file` `reader` to `tdk-memory-agent` as a control line
  - `/tdk-plan` allows a forwarded `reader` to change only how free-text evidence is nominated, and rejects `.obsidian/**` and `.trash/**` as binding evidence
  - `/tdk-archive --ingest` lists `reader` among the block fields it may use
- **[tdk-inception]** `/tdk-constitution` lists `reader` among the status block fields it may use
- **[tdk-retro]** `/tdk-retro-propose` and `/tdk-retro-apply` list `reader` among the status block fields they may use
- **[Scripts]** `memory-gate.ts report` rejects `.obsidian/` and `.trash/` evidence paths; `/tdk-review` and `/tdk-handoff` script bundles pick up the new config schema
- **[Guides]** en/vi skills guide documents the optional Obsidian CLI reader; `tdk-memory-subtree.md` records the 4.3.0 sync

### Fixed
- **[Memory]** A note name such as `$(cmd).md` could run a command, because the root contract said double quotes were enough. Skills now check every note path before a shell command and stop with `unsafe-note-path`; `validate` reports such paths under `unsafe_paths`, and `/tdk-memory-checksum` shows them as errors until the note is renamed
- **[Memory]** `tdk-memory-agent` cites the lowercase heading slug, so a capitalized anchor no longer turns a real conflict into an unverifiable citation
- **[Scripts]** `memory-gate.ts report` compares a heading anchor without case and a block id exactly

## [1.130.0] - 2026-10-27

### Added
- **[Memory]** tdk-memory 4.2.0: memory roots outside the workspace and one status handshake
  - `/tdk-memory-query --status` prints one `===TDK-MEMORY-STATUS===` block (state, root, `memory_path`, external flag, Binding coverage, domains, constitution, warnings, error) without writing
  - `memory-manifest.cjs resolve` reports root precedence, path validation, containment, external-root permission, and state as JSON
  - `memory.allowExternal` lets the root named by `memory.path` live outside the workspace; the first write to an external root in a session is confirmed once
- **[Configurations]** `memory.allowExternal` (boolean, default `false`) in the `.specify/.specify.json` schema and config types
- **[Scripts]** Memory-root guard tests
  - `memory-root-literal-fitness.test.ts` fails when consumer skills, agents, templates, or scripts hard-code the default memory path, resolve the memory root themselves, or read the memory index or manifest directly
  - `memory-gate-runtime-parity.test.ts` keeps the memory gate's and session hook's forbidden-character sets identical to the memory runtime's

### Changed
- **[tdk-core]** Memory-aware skills take the memory root from the `/tdk-memory-query --status` block
  - `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`, `/tdk-consistency-check`, and `/tdk-archive` get the root, readiness, binding coverage, domains, and constitution from the Status Block instead of naming the memory path or reading memory files; a missing or invalid block reports `version-skew` and the plan memory gate takes its NOT CHECKED path
  - `/tdk-plan` verifies the Guardian report against the Status Block root, so an external memory root works with the memory gate; persisted gate reasons and Memory Constraints show only the block's `memory_path` plus an error code, never an absolute path
  - `/tdk-archive --ingest` prints separate review git commands for the memory root and the close-out, and relays tdk-memory's one-time confirmation for an external root
  - Session context names the constitution and memory directory from the configured `memory.path` instead of `.specify/memory`
- **[tdk-inception]** `/tdk-constitution` takes the memory root from the status block, so the constitution follows a configured or external memory root; it stops when tdk-memory is missing or the status is `error`, and still refuses briefs and input files outside the workspace
- **[tdk-retro]** `/tdk-retro-propose` and `/tdk-retro-apply` resolve memory targets through the status block; domain checks use its `domains` field, and K1/K2 entries are skipped or blocked when memory is `uninitialized`, in `error`, or unavailable
- **[tdk-utils]** Brainstorming guard, brainstorming scripts README, and the `tdk-red-team-skeptic` agent no longer name a fixed memory path
- **[Scripts]** `memory-gate.ts report` cross-checks the memory root against the one the workspace config selects (same order as the memory runtime) and reports NOT CHECKED with an error code on a mismatch; `runGit` accepts a `timeout`
- **[Templates]** Plan template links the constitution of the project memory root instead of a fixed path
- **[Guides]** en/vi skills guide, workflow map, and greenfield scenario describe `memory.path`, `memory.allowExternal`, relative-path rules, write consent, harness directory permission, and the constitution following the memory root; `tdk-memory-subtree.md` records the 4.2.0 sync

## [1.129.0] - 2026-10-27

### Added
- **[tdk-utils]** Sub-workspaces inside a nested repository or submodule can use worktrees when the repository has a repo-level sub-workspace
  - The repository's sub-workspaces form one group: one branch and at most one worktree per task, at `_worktrees/<repo-level-sub>/<worktree-name>/`, recorded on every member row
  - The git-map contract defines deepest segment-bounded path mapping, the group invariant (branch, base ref, base commit, milestone, worktree path), `--show-prefix` path translation into the group worktree, a group identity gate, and pathspec-only commits in the enclosing repository
  - New STOPs: a path inside a repository that has sub-workspaces but no repo-level sub-workspace; group members that disagree; the worktree route without a repo-level sub-workspace; a ref lock held by another task's git command
- **[tdk-core]** `/tdk-implement --worktree` starts a task on a worktree even when the checkout is free; it is rejected when duplicated, given a value, combined with `--no-branch`, or used on a project without sub-workspaces

### Changed
- **[tdk-utils]** Repository groups are handled as one unit
  - `tdk-branch-preflight` creates the branch once per group at its anchor path and writes a row for every member in the same git-map write; cleanup state is verified and reconciled once per group
  - `/tdk-repo-worktree` creates, lists, cleans and resets a group as one unit; the `_worktrees/` gitignore check runs from the project root
- **[tdk-core]** Group-aware planning, execution and review
  - `/tdk-plan` seeds inner sub-workspaces with one fetch per repository group and skips only plain directories
  - `/tdk-implement` runs every phase in its working root (the row's worktree or repository path), translates group paths into the worktree, and never falls back to writing in the main checkout
  - `/tdk-status` and `/tdk-review` probe and diff inner rows through their group worktree; a member whose worktree path disagrees with its group is left unreviewed
  - Delegate routing: a sub-workspace that only encloses a phase's paths (a parent such as `be → src/be` of a phase touching `src/be/core/...`) adds its own routes but never the `## global` fallback; the nested sub-workspace that owns the paths keeps its own routing
- **[Scripts]** `innerWorktreeRoot` in `utils/git-map.ts` resolves an inner row's group worktree and never accepts the enclosing repository's main checkout; `phase-delegates.ts` resolves the owning and parent-only sub-workspaces of each path
- **[Guides]** The skills guide lists `/tdk-implement --worktree` and repository group worktrees

## [1.128.0] - 2026-10-25

### Changed
- **[tdk-core]** `/tdk-review` blocks with `blocked_reason: scope_incomplete` when a git-map row with a branch and a recorded base cannot be diffed (missing repository, unregistered worktree, not a working tree, base commit no longer in the repository, a directory sub-workspace with an existing recorded worktree); the scope helper marks those `notReviewed[]` rows `blocking: true` and reports `incomplete: true`
- **[tdk-utils]** The git-map contract defines repository classes (`own`, `inner`, `plain`, none) shared by `/tdk-status` and `/tdk-review`; `Worktree path` is defined only for `own` rows, and the identity gate still covers every worktree operation
- **[Scripts]** `classifySubWorkspaceRepo` in `utils/git-map.ts` classifies a sub-workspace path for both skills; the next-action ladder asks to fix the listed sub-workspace and re-review after a `scope_incomplete` review

### Fixed
- **[tdk-core]** `/tdk-review` scope for directory sub-workspaces
  - Git-map rows whose path is a directory inside a nested repository or submodule are diffed from their recorded base commit; previously they silently fell back to `HEAD` and a committed feature could report an empty scope. A realized plain directory row is diffed from its base too
  - `--phase` with an entry naming an ancestor directory reviews the rows under it instead of skipping them
  - A submodule inside a reviewed directory is diffed as its gitlink, whatever `diff.submodule` says, instead of failing with `scope_failed`; an own repository nested in another row's directory is diffed by its own row only
- **[tdk-core]** `/tdk-status` reports the real branch (`matched`/`drifted`) for a directory inside a nested repository or submodule instead of `unknown`

## [1.127.1] - 2026-10-25

### Changed
- **[Scripts]** A test pins the seed count `/tdk-status` reads from a written review report; the handoff tests move into the `tdk-handoff` skill (`bun run test` in its `scripts/`)
- **[tdk-utils]** `/tdk-handoff` names no other skill: the `spec` kind leaves the recipient's specification workflow unnamed and the sanitizer no longer exempts a `/tdk-specify` token

### Fixed
- **[tdk-core]** `/tdk-review` reports keep slash-command seeds, skill locators, URL routes and HTML tags; the skill owns its sanitizer and redacts only machine paths and secrets, so `/tdk-status` counts the report's fix seeds again; a skill test keeps its secret detectors identical to the handoff sanitizer's

## [1.127.0] - 2026-10-22

### Added
- **[Scripts]** `next-step-skill-contract.test.ts` locks the closing step of `/tdk-implement`, `/tdk-review`, `/tdk-archive` and `/tdk-retro-apply`: status collector call, `recommendation.primary`/`.alternative`, per-skill `/tdk-status` fallback, `archive/<id>` for archived specs, and no hard-coded lifecycle step

### Changed
- **[tdk-core]** Lifecycle skills end with the `/tdk-status` ladder next step instead of hard-coded hints: each runs the read-only status collector after its own writes and prints `Next:`/`Why:`/`Or:` verbatim, falling back to `/tdk-status <id>`
  - `/tdk-implement` (serial and parallel completion) no longer suggests `/tdk-archive` directly; a `done` feature goes to tests, then review, as the ladder says
  - `/tdk-review` prints the next step after the report write; the report file is unchanged
  - `/tdk-archive` (archive, `--auto-upmem`, `--ingest <id>`, already-archived stop, memory-not-initialised stop) queries `archive/<canonical id>` and suggests retro before `--ingest`; multi-spec `--ingest` prints its summary only
- **[tdk-retro]** `/tdk-retro-apply` ends with the ladder next step for active and archived specs; README places retro after `/tdk-archive`
- **[Scripts]** The archive-ready reason for uncommitted feature-dir files says to commit them first instead of suggesting `/tdk-archive --check`, a flag the skill rejects
- **[Guides]** en/vi skills guide states that lifecycle skills share the `/tdk-status` next step; scenario guides 01 and 04 follow the ladder (tests, then review, before `/tdk-archive`)

## [1.126.0] - 2026-10-21

### Added
- **[Scripts]** `feature/next-action-evidence.ts` reads test evidence (plan `test_mode`, done test-shaped phases, UT artifacts, test-path references), `reviews/*.md` reports (verdict, scope, fix seeds, staleness against `plan.md` and phase files), and the `close-out.md` `memory_status`; `feature/next-action-recommendation.ts` turns them into an ordered, unit-tested next-action ladder

### Changed
- **[tdk-core]** `/tdk-status` points at the first unmet lifecycle step: implement → test → review → archive → retro → memory ingest
  - A `done` feature with tests now goes to `/tdk-review` before `/tdk-archive`; blocked, stale, or unrecognised full reviews ask for a re-review, and `changes_requested` offers the report's fix seed
  - Implement steps choose between all remaining phases and `--phase NN`, with resume wording for an `in_progress` phase
  - An archived spec with retro done and memory rows still `pending` or `partial` recommends `/tdk-archive --ingest`
  - The report adds a Review & Close-out block and an optional, evidence-cited `💭 Agent Insight` section that never replaces the primary line
- **[Scripts]** Status JSON gains `testEvidence`, `reviews`, `memory_status`, and `recommendation.rule` (additive); `workflows.ut` and `utState` now follow `testEvidence`
- **[Guides]** en/vi skills guide and workflow map add the review step before `/tdk-archive` and memory ingest after retro

## [1.125.0] - 2026-10-21

### Added
- **[tdk-core]** `/tdk-archive` closes out a `done` or `cancelled` spec: preflight blockers, a `close-out.md` report, then a move to `<specsRoot>/archive/<folder>/<id>/`. `--auto-upmem` and `--ingest` send the report's memory candidates to `/tdk-memory-update`; git commands are printed, never run
- **[Memory]** tdk-memory 4.1.1: `/tdk-memory-update` accepts a preconfirmed structured candidate

### Changed
- **[tdk-core]** Workflows are archive-aware: `/tdk-status` lists archived specs with retro progress and recommends `/tdk-archive` for finished ones, `/tdk-implement` suggests it on completion, and session hooks keep logging after the move
- **[tdk-retro]** Retro skills run on archived specs
- **[Scripts]** `feature/archive.ts --check` and `check-prerequisites.ts --allow-archived` back these flows; `archive` is a reserved folder name
- **[Guides]** Routing rule and en/vi guides cover `/tdk-archive`, including manual restore; `changelog.exclude` covers `.specify/archive/**`

## [1.124.0] - 2026-10-20

### Added
- **[tdk-core]** One feature lifecycle (`draft | ready | planned | in_progress | blocked | done | cancelled | archived`) shared by the `spec.md` status and the `plan.md` root status
  - Every phase status write derives the plan root value from the `## Phases` rows and mirrors it into `spec.md`; `archived` stays sticky and refuses further status writes
  - `update-phase-status.ts --reconcile-root <plan>` re-derives and heals a drifted plan root and spec without changing rows
  - `feature/archive.ts <feature-id>` archives a done or cancelled feature: writes `status: archived` + `archived_from`, moves the folder to `<specs>/archive/<folder>/<id>/` without git commands, reports incoming references, and restores both files when the move fails
  - `/tdk-specify` and `/tdk-clarify` set `draft`/`ready` from the Specification Quality Gate verdict; post-plan values stay script-owned
- **[Scripts]** Status JSON gains `stored_status` (raw spec and plan values) and `status_mismatch` warnings with a fix command; `plan-status-validator` output gains a `lifecycle` field

### Changed
- **[BREAKING][tdk-core]** `tdk-status` `feature_status` uses the lifecycle vocabulary: `specified` → `draft`/`ready`, `complete` → `done`; `blocked` now means nothing started, no `todo` left, at least one `blocked`. New plans write `status: planned`
- **[BREAKING][tdk-core]** `/tdk-implement` status preflight has one row per lifecycle value; done work with only `blocked` rows left stops and recommends `/tdk-plan`
- **[Scripts]** Frontmatter status rewrites keep BOM, CRLF, inline comments, and `$` characters literal

### Migration
- Run `(cd .specify/scripts/ts && bun src/commands/util/update-phase-status.ts --reconcile-root "<plan.md>")` on existing plans to rewrite legacy root values (`todo` → `planned`, finished plans → `done`) and align `spec.md`. Old vocabulary comments after the root `status:` value are kept; update them by hand if wanted.

## [1.123.0] - 2026-10-18

### Added
- **[tdk-setup]** `install --harness claude` ends with a read-only `Next steps` section that lists exact `convert-flat` dry-run/apply commands for detected OMP and convert-flat Codex projections. Saved `--parts` are reused, OMP opt-outs are respected, and `--check` and exit codes are unchanged.

## [1.122.1] - 2026-10-18

### Changed
- **[Distribution]** A successful `distribute.sh` sync ends with a boxed **NEXT STEPS** footer: harness status (up to date / STALE / not checked), Claude install and OMP convert-flat dry-run previews matching the detected drift, and an absolute-path Re-run command. Raw `tdk-setup` check output moves under a `Harness freshness` section above it.
- **[Scripts]** Extend distribution harness-freshness regression coverage
  - Cover the final `NEXT STEPS` footer across fresh and stale Claude/OMP projections, failed or unavailable freshness checks, and dry-run/no-change flows.
  - Execute suggested install, OMP conversion, and distribution rerun commands in preview mode; check plugin selection, prefix handling, invalid-selection notices, and unchanged harness snapshots.

## [1.122.0] - 2026-10-18

### Changed
- **[tdk-core]** `/tdk-review` isolates reviewers and routed skills/agents per sub-workspace
  - Scope JSON: `slices[]` with `routingPaths` and file-packed `pieces[]` (1500-line target, `oversized` single files) added; `repos[].diff` removed
  - Per-slice routing and per slice × piece dispatch; full subagent count checked against the cap of 8 before any spawn
  - Per-piece finding validation, cross-piece spec synthesis, repo-aware dedupe; spec coverage gaps and unreviewed slices cap the verdict at `pass_with_concerns`
- **[tdk-utils]** `tdk-code-reviewer` takes an assignment header and reports out-of-piece spec aspects under `notChecked`

## [1.121.0] - 2026-10-11

### Added
- **[tdk-core]** `/tdk-review <task-id> [--phase NN] [--quick|--deep] [focus]` reviews an implemented task against the spec with read-only reviewers and writes one report under `reviews/` with `/tdk-plan` fix-phase seeds.
- **[tdk-utils]** `tdk-code-reviewer` agent: four lenses (spec, quality, security, reliability), JSON findings.
- **[tdk-scaffold]** Recommend and scaffold support the `review` routing domain.
- **[Scripts]** `routing phase-delegates resolve --domain <d> --path <files...>`; shared `create-new-file` and `path-within` utilities.

### Changed
- **[tdk-core]** `/tdk-plan` Append pre-fills the description from `USER_CONTENT`; `/tdk-implement` suggests `/tdk-review` when it finishes.
- **[Release]** `distribute.json` uses `**/node_modules/`, `**/tests/` and `**/__tests__/`. 18 test files stop shipping: 5 in `tdk-utils`, 13 in `tdk-core/__tests__/`.

## [1.120.0] - 2026-10-10

### Added
- **[Scripts]** Shared `routing phase-delegates check|apply|domains` resolver for snapshot-approved, byte-preserving delegate refresh.
- **[tdk-core]** `tdk-plan --refresh-routing` refreshes selected drifted `todo` delegates without regenerating the plan.

### Changed
- **[Scripts]** **Breaking:** route registration requires the reviewed `--approval <approvalDigest>` plus `--yes`; edits invalidate approval. Verification checks route equality only.
- **[tdk-core]**
  - Shared routing preserves TDD test-before-domain order and test-only UT backfill; failed generation restores previous plan/phase bytes.
  - Executors require dispatcher-specific readiness and skill-load receipts. See the [plugin changelog](plugins/tdk-core/CHANGELOG.md).
- **[tdk-scaffold]**
  - **Breaking:** custom artifacts now use canonical `.claude/skills/` and `.claude/agents/`, with reviewed reconciliation instead of implicit overwrites.
  - Recommendations separate executor agents from skill toolsets; reuse-only proposals support explicit executor replacement. See the [plugin changelog](plugins/tdk-scaffold/CHANGELOG.md).
- **[Setup]** OMP conversion maps Claude `skills` to `autoloadSkills` and replaces the Claude `Skill` tool with child-loading guidance; preload does not prove runtime loading.
- **[Docs]** EN/VI guides explain harness syntax, canonical reconciliation, approved routing refresh, and independent readiness checks.

### Fixed
- **[Scripts]**
  - Unsafe delegate content or ambiguous fences reject refresh without partial writes; unchanged bytes and mixed line endings are preserved. Parsing remains line-based, not CommonMark-equivalent.
  - Corrected missing-anchor exclusions, spike routing, phase `00`, and per-workspace global fallback.

## [1.119.0] - 2026-10-04

### Added
- **[tdk-utils]** Add `tdk-handoff` with capture-only behavior, canonical upstream identity and original MIT attribution in the source and distributed skill payload.
  - Capture continuation, conditional spec seeds, investigations, feature proposals and upstream bug reports as portable Markdown packets; retain explicit unknowns and receiver re-verification without creating tasks, publishing or dispatching.
  - Skill-local handoff sources and bundled Bun exporter provide explicit-host, exclusive create-new writes, bounded credential/path redaction, strict Markdown structure and safe stdin transport without consumer shared scripts or npm dependencies.
- **[Tests]** Behavioral coverage for output containment, no-clobber concurrency, redaction boundaries, isolated skill execution and release exclusion of consumer-owned packets.

### Changed
- **[Docs]** EN/VI skill discovery and usage guidance distinguish capture host from recipient, conditional readiness from approval, and manual sharing from execution.

### Fixed
- **[Setup]**
  - Codex prefix installs preserve opaque `.txt` identity resources instead of renaming canonical upstream projects and trackers.
  - Malformed `install --check` invocations retain operational exit code 2 even when option parsing consumes the check flag as a value, rather than misreporting a stale projection.
  - `convert-flat --harness omp --force` replaces user-edited managed config regions from the Claude source while preserving YAML outside the TDK sentinels and the durable pre-write backup; non-force conversion still blocks managed-region edits.
- **[Tests]** Distribution freshness regressions execute emitted installer guidance and verify preserved selection and dry-run immutability instead of pinning shell-quoting presentation.

## [1.118.2] - 2026-10-02

### Added
- **[Scripts]** Add bounded directory aggregation for scout scopes above 800 files, preserving full-scope totals and resolved directed dependencies within 50,000 UTF-8 bytes and at most 50 representative files.

### Changed
- **[Scripts]** Emit Tier 1 schema v2, regenerate legacy caches, validate cached artifact consistency, and cover mode boundaries, aggregation, and cache transitions with regression tests.
- **[tdk-utils]**
  - `tdk-scout`: document per-file and aggregated modes, representative-only source access, byte limits, and directory evidence for downstream layout workflows.
  - `tdk-scout-runner`: validate schema v2, rank directory groups in aggregated mode, enforce source-read budgets, and report directory dependencies and sampled-coverage gaps.

## [1.118.1] - 2026-10-01

### Changed
- **[Distribution]** Prefix classification, rendering, and SHA-256 comparison now run in one builder-only Bun process across normal, first-install, and force modes. Apply reuses staged bytes, preserves source file mode, and retains ownership, transaction, and release-manifest verification.
- **[Distribution]** Prefix runs no longer execute Python: payload rendering and the existing per-file component report use Bun. File selection and rewrite bytes remain compatible with the frozen Python reference; source collection order is pinned to `LC_ALL=C`.
- **[Distribution]** Incomplete helper output aborts before target mutation. Counted NUL framing and render-root-relative artifact names preserve cleanup and relative `TMPDIR` support.

## [1.118.0] - 2026-09-25

### Added
- **[tdk-memory]** Extracted as a Git subtree of the public MIT repo `vinhltt/tdk-memory`, pinned by `.specify/plugins/tdk-memory.upstream-pin`; plugin version stays `3.0.3` (upstream-owned)
  - Standalone marketplace, `LICENSE`, `README.md`, and Node-only plugin-local contract tests
  - Bundled Node.js >=18 checksum runtime (`memory-manifest.cjs` + TS source, YAML parser license); consumers need no Python, Bun, or install step
  - Vendored Obsidian Markdown and JSON Canvas references with the upstream MIT notice; runtime dependency on `tdk-utils` removed
  - All twenty memory templates now owned by `tdk-memory-init` (`--ensure-templates`, `--refresh-templates`) with additive `templates[]` receipts in `memory.yaml` (still version `"2"`)
  - Explicit memory-root resolution, containment boundaries, malformed-manifest preflight, approval-gated checksum repair, and deterministic free-text query ranking
- **[Scripts]** New maintainer and gate commands
  - `util/check-memory-subtree.ts`: compares the tdk-memory prefix with the pinned upstream commit via `git ls-tree` paths, modes, and blob IDs; rejects `.git`, `.logs/`, and plugin tests in the release inventory
  - `util/memory-gate.ts`: ordered memory-validation precondition evaluation and deterministic Guardian report verification
- **[Docs]** `docs/tdk-memory-subtree.md`: one-way upstream→TDK subtree sync procedure and what the pin guard proves

### Changed
- **[BREAKING][tdk-core]** Memory callers (`tdk-plan`, `tdk-implement`, `tdk-clarify`, `tdk-consistency-check`, `tdk-specify`) send a leading control header and use file-backed validation; external transport fallback removed
- **[BREAKING][tdk-core]** Failed or malformed Guardian validation persists as NOT CHECKED and blocks implementation unless the user explicitly authorizes an unchecked run; unknown binding coverage no longer silently skips requested validation
- **[tdk-core]** Plan schema v3 gains optional `memory_gate`, `memory_gate_reason`, `memory_gate_at`, `memory_gate_actor`; resumed sessions re-confirm unchecked authorization and hand-edited metadata cannot grant it
- **[BREAKING][tdk-memory]** Memory operations are file-only; agent invocations require a caller-owned control header instead of payload-scanned mode flags
- **[tdk-inception]** `tdk-constitution` materializes memory templates by skill name from the selected memory root before writing, and stops on malformed memory manifests during shared preflight
- **[Scripts]** Contract and release hardening
  - `setup-plan --force` replaces plan content atomically while preserving memory-gate frontmatter and the `## Memory Constraints` section; refuses malformed frontmatter, concurrent edits, and plan paths resolving outside the artifact host
  - Manifest file scan skips `node_modules/` and prunes excluded directories before traversal
- **[Claude Skills]** `tdk-bump` release-manifest resolver honors directory-glob `doNotShip` patterns, compiling them once and pruning excluded directories
- **[Setup]** `distribute.json` no longer ships nested `.logs/`, the retired `.specify/templates/memory/`, or tdk-memory `node_modules/` and `tests/`
- **[Docs]** EN/VI skills guide: `tdk-memory-init` template modes, `tdk-memory-checksum` listed as a user command, Node.js >=18 requirement and Guardian NOT CHECKED behavior

### Removed
- **[tdk-memory]** Python checksum scripts (`compute-sha256-hashes.py`, `validate-memory-checksums-against-manifest.py`), MCP transport flows (`flow-available-mcp.md`, `flow-update-mcp.md`), and the `_shared` skill (was 0.1.0) with its Obsidian MCP action contract
- **[Templates]** `.specify/templates/memory/` seed directory — moved into `tdk-memory-init` references
- **[Scripts]** `tdk-memory-v3-flow-contract` and `tdk-memory-v3-routing-contract` tests, superseded by plugin-local tests and the subtree pin guard

## [1.117.0] - 2026-09-20

### Changed
- **[BREAKING][tdk-core]** Session tracking writes `.specify/specs/<ticket>/sessions.jsonl` — one schema-v1 JSON provenance record per `(session, ticket)` first association — instead of appending a bare ID to `sessions.txt`. A legacy `sessions.txt` is read for dedup and never written, so an upgraded consumer neither loses nor duplicates history
- **[BREAKING][Privacy]** A record carries the OS hostname and username by default. `.specify/specs/**` has no ignore rule, so those values are commit-eligible in a consumer repository. `TDK_SESSION_IDENTITY=hashed` keeps only the `machineId` fingerprint, forward-only, without rewriting committed history
- **[tdk-core]** `loadPayloadHarness` dispatches a real `codex` case; a hook under a generated Codex wrapper now reports `harness: "codex"`, `harnessSource: "env"` instead of silently defaulting to `claude`
- **[tdk-retro]** `tdk-retro-collect` reads the union of `sessions.jsonl` and legacy `sessions.txt`, passes only `.session` values to Langfuse, and documents order-then-cap-10 with corrupt-line-tolerant recipes
- **[tdk-setup]** `convert` and `convert-flat --harness codex` run a capability preflight before their first write and refuse the conversion when the installed `lib/harness-payload.cjs` has no `codex` dispatch. Without it, a codex-labelled wrapper makes `loadPayloadHarness` throw and `destructive-command-block` answer exit 0 — allow — for `rm -rf /`

### Added
- **[tdk-core]** `lib/session-provenance.cjs`: pure record builder plus `classifySessionLine`, the one line rule shared by writer, dedup and the published consumer recipes. `os` distinguishes WSL from native Windows; `cwd`/`transcript` are relative locators or `null`, never absolute home paths

## [1.116.0] - 2026-09-15

### Changed
- **[Contract]** A milestone is a property of a code repository, not of the workspace that stores the artifacts. `git-map-contract.md` now defines three roles — builder root, artifact host, code repo — that coincide only on a single-repository project, and every rule below is stated against them
- **[tdk-specify]** Seeds `milestone_branch` per repository. A bare scalar remains valid and means the artifact host's own milestone; it is no longer applied to child repositories
- **[tdk-plan]** Step 3e resolves `(Base ref, Base commit, kind)` per repository from its own milestone, reading both the remote and the branch name from the milestone's upstream. The remote is no longer assumed to be `origin`: an upstream-selected non-first remote is fetched, repositories with several remotes and no upstream require confirmation, and repositories with no remote skip fetch and resolve a local default without constructing an invalid remote ref
- **[tdk-plan]** Reseeding is idempotent per repository, and a phase append now reaches Step 3e. Previously the sequence implement → cleanup → append → implement erased `feature_branch` and every row, and a repository first introduced by an appended phase was never seeded at all
- **[tdk-branch-preflight]** The wrong-milestone guard classifies the row first and compares ancestry against the recorded base commit, across eight ordered transitions. It re-resolves the canonical `(Base ref, Base commit, kind)` after final confirmation and publishes the complete intent before mutation. Comparing a live branch against a milestone reported every successful implement, and every advanced milestone, as a problem
- **[tdk-branch-preflight]** A repository sitting on its own confirmed milestone is no longer "busy". Only the branch condition was narrowed; a dirty tree still blocks
- **[tdk-repo-worktree]** Cleanup keeps the row and splits intent from verified result, so a half-finished cleanup is resumable instead of reading as complete. New `reset` mode gives a cleaned or cancelled row a way back
- **[Scripts]** `git-map.md` is read by header name, with exactly two recognised header sets and no positional fallback. Reading the six-column set positionally yields a plausible, entirely wrong row
- **[Scripts]** `base_commit_by_repo` is validated before lifecycle and intent checks: grammar at the read boundary, then repository-aware existence and commit-kind validation with lazy object fetching disabled. A ghost SHA or blob now reports `invalid`, not ancestry `drifted`
- **[Scripts]** `subWorkspaces[].name` must be unique: every per-repository map is keyed by it, so duplicates silently make two repositories share one record. Duplicate configs now fail closed before probing or mutation, including names inherited from `Object.prototype`
- **[Scripts]** `status` reports `subWorkspaces[].milestone` and `.milestoneState` on a polyrepo, and `git.milestone` / `git.milestoneState` on a single-repository project

## [1.115.0] - 2026-09-15

### Added
- **[Scripts]** Per-repository branch reporting in the status collector
  - `git-map.md` reader that parses seed and realized states and degrades to no data on a malformed file
  - Live branch probe per sub-workspace, classified as matched, drifted, not created, or unknown
  - `subWorkspaces[]` block in the status JSON, additive and omitted entirely on single-repo projects
  - `git.rootBranch` alongside the existing `git` fields
  - Two-way drift test between the emitted status JSON and the field list documented in `tdk-status`

### Changed
- **[tdk-status]** Reports branch state per repository instead of a single unlabelled branch line
  - Root branch is labelled as the milestone
  - A `Sub-workspaces` section lists each repository's live branch against the one `git-map.md` records
  - `description` rewritten with concrete trigger phrases and an explicit read-only scope
- **[Scripts]** Every git command in the status collector is now anchored to an explicit working
  directory; unanchored calls reported the enclosing repository's branch regardless of which
  repository was being described
- **[Scripts]** `git.featureBranch` is read from the spec's `feature_branch` field, falling back to
  `<defaultFolder>/<ticket>`; the branch prefix is no longer hard-coded
- **[Scripts]** Branch and ref values from committed files are rejected when they carry a `..` segment,
  which the character allowlist alone permitted
- **[tdk-specify]** Dropped the warning that fired whenever the root workspace sat on its milestone
  branch — the expected state — and anchored the duplicate-branch check to each sub-workspace
- **[tdk-plan]** Seeds each repository's base ref from its real default branch via a parallel read-only
  fetch with a per-repository timeout, falling back to `mainBranch` with a note when the fetch cannot run
- **[tdk-branch-preflight]** Batched confirmation labels every branch line with the repository it
  belongs to; the git map contract records that plan time now fetches read-only
- **[Docs]** Progress-tracking scenario and skills guide describe the per-repository branch report

## [1.114.2] - 2026-09-04

### Added
- **[tdk-core]** Session ticket association module
  - Added `lib/session-ticket-resolver.cjs` exporting `resolveSessionTickets()`, which returns every ticket the current prompt associates with the session plus per-candidate skips and a whole-resolution reason
  - Associates each distinct full-token ticket mention in the canonical prompt, validated case-insensitively against the configured ticket syntax **or** literal prefixes (a prefixes-only configuration is supported), canonicalized to lowercase, and required to have an existing spec folder
  - Falls back to git branch inference only when the prompt contains no syntactically valid ticket, and only for the repository containing `payload.cwd` — accepted when its canonical top level is the workspace root or one configured sub-workspace; a branch naming two distinct tickets is reported as ambiguous instead of guessed
  - Reports distinct outcomes for missing session id, unusable config, invalid prompt or CWD, CWD outside the workspace, unapproved repository, git failure, detached HEAD, ambiguous branch, and no ticket
  - Added `__tests__/session-ticket-resolver.test.cjs` covering token boundaries, config alternatives, partial success, branch scoping, and path-safety guards, plus `__tests__/session-ticket-resolver.git-isolation.test.cjs` asserting the branch fallback issues at most two git calls, both against the CWD repository

### Changed
- **[tdk-core]** `dev-context-injector` session tracking
  - Extracted inline tracking into `trackSession()` and moved it ahead of the recently-injected early return, so associations are recorded on every prompt instead of only on the injecting prompt
  - Records the session once per resolved association, each write isolated so a failing target never suppresses the remaining tickets or the injected context; a repeated mention stays a no-op through the existing writer idempotency
  - Replaced the ad-hoc `console.log` warning with structured `logHook('session-tracker', …)` records carrying status, resolution source, and the affected ticket
  - Resolves configuration and the specs root from the trusted project root (`CLAUDE_PROJECT_DIR`, else the launching project root) and passes `payload.cwd` separately as the activity location; accepts injectable `resolveSessionTickets`/`recordSession`/`loadSpeckitConfig` dependencies for testing
- **[tdk-core]** `lib/speckit-config-reader.cjs` accepts an opt-in `{ strict: true }` load that rethrows instead of returning defaults, so session tracking fails closed on a missing or malformed config; non-strict callers are unchanged
- **[tdk-core]** `lib/hook-logger.cjs` preserves `ticketId`, `source`, and `recorded` in log entries so per-target outcomes stay attributable
- **[tdk-core]** `lib/context-builder.cjs` git helpers
  - `getGitBranch(cwd)` now takes an optional working directory and shells out via `execFileSync` instead of `execSync`
  - `extractTicketFromBranch()` accepts a `{ caseInsensitive }` option for matching ticket IDs typed in mixed case
- **[tdk-core]** Extended `__tests__/dev-context-injector.integration.test.cjs` with multi-ticket recording, additive associations across prompts, partial success, trusted-root precedence, per-target write failure, and Claude/OMP parity
- **[tdk-setup]** `tests/claude-hook-install-e2e.test.ts` now proves installed-hook behavior instead of resolver source text: a root session on `main` no longer inherits a child repository branch, the branded install associates tickets regardless of command prefix, and missing spec folders are skipped without blocking valid ones

## [1.114.1] - 2026-09-04

### Added
- **[tdk-core]** Canonical harness payload normalization
  - Added `lib/harness-payload.cjs` supporting Claude Code and OMP payload shapes with session metadata and tool name normalization
  - Added `__tests__/harness-payload.test.cjs` covering Claude Code, OMP native/bridge events, and error cases

### Changed
- **[tdk-core]** Hook integration with harness payload loader
  - Migrated `destructive-command-block.cjs`, `dev-context-injector.cjs`, and `path-rule-injector.cjs` to use `loadPayloadHarness`

## [1.114.0] - 2026-08-17

### Added
- **[tdk-core]** memory-validation gating across the spec→plan flow
  - `/tdk-specify` Step 1.6 memory-validation scope gate — asks once per task, default from `## 3. Impact Surface` (1 subworkspace / monolith → skip, >=2 → validate); `/tdk-clarify`, `/tdk-plan`, and `/tdk-consistency-check` honor the decision and never re-ask
  - Binding-coverage precondition on every memory-validation step — skip when `memory-index.md` reports no `binding: true` coverage, because the guardian cannot produce an admissible conflict without it
- **[Templates]** `memory_validation` conditional frontmatter key in `spec-template.md.tpl`; the key is omitted entirely when no decision was made, and any unrecognized value is treated as absent
- **[tdk-memory]** `Binding coverage: {n} of {N} typed files` summary line plus a per-file `Binding` column in the `memory-index.md` template
- **[Scripts]** `memory-validation-gate-contract.test.ts` contract tests covering both gate mechanisms

### Changed
- **[tdk-core]** `/tdk-plan` guardian gate reshaped
  - `--fast` now skips Phase 0.guardian; Step 0.memory stays. Mode banner updated to list `guardian` among skipped steps
  - `MCP_UNAVAILABLE` no longer prompts or stops — Phase 0.guardian reuses `MCP_STATE` from Step 0.memory, spawns with `--no-mcp` directly, and logs a lower-recall warning
  - memory-load outcome is recorded in the plan.md `## Memory Constraints` section instead of the `memory_context_loaded` frontmatter key; plan.md frontmatter schema stays closed
- **[tdk-memory]** guardian `CONFLICT` now requires a resolvable `Evidence: <memory-path>#<anchor>` citation to a typed `binding: true` file, and the agent must not read application source to raise one — source-only claims become `NOT CHECKED` and defer to `/tdk-consistency-check --deep` Pass K
- **[tdk-memory]** index regeneration writes the `Binding` column and recomputes `Binding coverage:` without inferring a default; fresh init computes both counts from the files it actually wrote
- **[Scripts]** `tdk-memory-agent-contract.test.ts` asserts the evidence-citation requirement

## [1.113.2] - 2026-08-13

### Fixed
- **[Scripts]** `checkGitIgnoredWrite` (check-phase-write-disjointness) now runs `git check-ignore` from the path's deepest existing ancestor directory instead of the project root, so paths inside git submodules resolve against the submodule's own ignore rules instead of exiting 128 and failing closed. Added test coverage for submodule paths (tracked files, submodule-local ignores, outer-repo ignores not leaking in, non-existent parent dirs, uninitialized submodules).

## [1.113.1] - 2026-08-10

### Changed
- **[tdk-core]** `tdk-analyze` renamed to `tdk-consistency-check`, with two modes
  - Default mode keeps the artifact-only profile (passes A–I, memory validation) and adds Pass J, a mechanical existence check over every `Modify`/`Delete`/`Create` path declared in phase files
  - `--deep` adds Pass K, which verifies Impact Surface rows and plan-named symbols against source through a bounded resolution chain, capped at one grep and one ≤50-line read per claim
  - Unknown flags stop before any artifact is read
- **[tdk-core]** `tdk-plan` gate example points at the new skill name
- **[tdk-utils]** `tdk-validate-task-id` and `tdk-load-project-context` list the new caller name
- **[General]** `primary-workflow-routing.md` routes to `tdk-consistency-check` across the pipeline diagram, routing table, and anti-confusion notes
- **[Docs]** Skills guide (en + vi) documents the new name, `--deep`, and carries a rename note pointing from the old command

## [1.113.0] - 2026-08-09

### Added
- **[Templates]** `sub-workspace-docs/data-flow.md.tpl` — fifth sub-workspace doc covering data movement between modules, with AUTO-GEN sections for data-flow edges and state/persistence
- **[tdk-inception]** Eval suite (`tdk-sub-workspace-docs/evals/evals.json`) for the sub-workspace docs skill

### Changed
- **[Scripts]** `EXPECTED_DOC_FILES` now lists five sub-workspace docs, adding `data-flow.md` between `interfaces.md` and `engineering.md`
- **[tdk-inception]** Sub-workspace docs generation covers the new data-flow doc
  - `tdk-sub-workspace-docs` skill generates and validates `data-flow.md`
  - `tdk-docs-writer` agent renders data-flow edge tables and their mermaid projection
- **[tdk-scaffold]** `tdk-sub-workspace-automation-recommend` reads the data-flow doc when recommending automations
- **[Guides]** Skills guide, workflow map, and greenfield topology scenario document the five-doc sub-workspace set (en + vi)
- **[Tests]** Plan artifact contract now asserts docs.path resolution only for references that still resolve it, while keeping the "never point at root `.specify.json`" rule on every plan reference
- **[Tests]** Inception ownership suites assert plugin/component ownership without pinning version literals, which went stale on every release bump

### Removed
- **[Templates]** `templates/docs/source-code-structure-template.md.tpl` and `templates/docs/technical-context-template.md.tpl` — orphan scaffolds with no producer; nothing generated them and no workspace consumed their output
- **[tdk-core]** `tdk-plan` SOT pre-load blocks for those two docs in `design-phase.md` and `research-phase.md`; both already declared the missing-file path as current behavior, so planning is unchanged

## [1.112.1] - 2026-08-09

### Changed
- **[Scripts]** Sub-workspace docs directory derivation
  - Replaced per-sub-workspace `docs.path` override with a centralized `subWorkspaceDocsDir()` function keyed by sub-workspace name
  - `SubWorkspaceInfo.docsPath` is now an absolute path instead of relative
  - Removed `docs` field from `SubWorkspaceSchema`, topology schema, and JSON schema
  - Updated `config diff`, `config index`, and `topology patch` commands to use the new derivation
- **[tdk-core]** Synced `speckit-config-reader.cjs` hook runtime with CLI docs-dir derivation

### Added
- **[Scripts]** Parity test (`sub-workspace-docs-dir-parity.test.ts`) ensuring CLI and hook runtime docs-dir derivation stay in sync

### Removed
- **[Configurations]** `docs.path` override field from sub-workspace config schema and example

## [1.112.0] - 2026-08-08

### BREAKING
- **[Routing]** Skill routing became delegate routing. A route now maps a section/domain pair to one or more delegates, where a delegate is a `/skill` or an `@agent`.
- **[Routing]** Route file renamed: `{docs.path}/custom-workflow/plan-skill-routing.md` → `{docs.path}/custom-workflow/delegate-routing.md`. Consumers on the old name get a warning from `/tdk-plan`, `/tdk-implement`, and `routing delegate`; routes are never read out of the old file.
- **[Skills]** `/tdk-plan-skill-routing` → `/tdk-delegate-routing`, with the action surface cut from seven to three: `diff`, `register --yes`, `verify`. `init`, `inspect`, `check`, and `optimize` were removed.
- **[Scripts]** `routing plan-skill <action>` → `routing delegate <diff|register|verify>`.
- **[Templates]** `.specify/templates/plan/plan-skill-routing-template.tpl` → `.specify/templates/plan/delegate-routing-template.tpl`; placeholder text is now `(default - no delegate)`.
- **[Contracts]** Proposal artifact `plan-skill-routing-proposal.json` → `delegate-routing-proposal.json`, and `entries[].skills` → `entries[].delegates`.

### Migration
1. Required — rename the route file:

   ```bash
   mv {docs.path}/custom-workflow/plan-skill-routing.md {docs.path}/custom-workflow/delegate-routing.md
   ```

2. Optional — add `@agent` tokens to route lines. A skill-only route file keeps working unchanged after the rename. Add an agent only when `/tdk-implement` should execute that phase through an agent, for example `- implement: /your-backend-skill, @your-backend-agent`.

### Added
- **[Skills]** `tdk-delegate-routing` — generates, diffs, registers, and verifies delegate routing files mapping section/domain pairs to `/skill` and `@agent` delegates; replaces `tdk-plan-skill-routing` with a streamlined 3-action surface (`diff`, `register --yes`, `verify`)
- **[Skills]** `tdk-plan` gains pre-injection context refresh: re-reads `delegate-routing.md` right before phase delegate injection (Step 3b) to prevent context drift from intermediate planning steps
- **[Scripts]** `routing delegate <diff|register|verify>` command — replaces `routing plan-skill` with dual delegate support
- **[Scripts]** `delegate-routing-legacy-reference-contract.test.ts` — guards backward-compatibility warnings when the old route file name is detected
- **[Scripts]** `delegate-routing.test.ts` unit tests for the renamed routing command
- **[Scripts]** `delegate-routing.test.ts` utility tests for the renamed routing utilities

### Changed
- **[Skills]** `tdk-plan` and `tdk-implement` read `delegate-routing.md` as the canonical routing file; preflight and phase execution validate both skill and agent delegates; legacy `plan-skill-routing.md` triggers a migration warning
- **[Skills]** `tdk-scaffold-from-recommendation` routes scaffolded agents into `delegate-routing-proposal.json` as `@<agent-name>` entries
- **[Skills]** `tdk-sub-workspace-automation-recommend` references updated to delegate routing terminology
- **[Skills]** `tdk-inception` output contracts and templates updated to reference `delegate-routing.md` as the canonical routing config
- **[Skills]** `tdk-retro` signal target routing (`T5`) updated to reference `delegate-routing.md`
- **[Scripts]** Contract tests updated across 8 test files to align with delegate routing rename
- **[Docs]** skills-guide, workflow-map, and scenario guides updated with delegate routing terminology (en + vi)
- **[General]** `release-manifest.json` updated with renamed file paths and checksums

### Removed
- **[Skills]** `tdk-plan-skill-routing` (was in tdk-scaffold) — replaced by `tdk-delegate-routing`
- **[Skills]** `tdk-plan` reference `skill-routing.md` — superseded by `delegate-routing-injection.md`
- **[Scripts]** `routing plan-skill` command and `plan-skill-routing.ts` / `plan-skill-routing-proposal.ts` utilities
- **[Scripts]** `plan-skill-routing.test.ts` command and utility tests

## [1.111.0] - 2026-08-07

### Added
- **[Agents]** `tdk-counsel` autonomous counsel agent — provides honest, unfiltered advice when a skill or agent reaches a decision it cannot settle from the evidence at hand; read-only (no write tools), returns diagnosis in a single run; typical triggers: design forks with no clear winner, repeated failures, irreversible moves, ambiguous requirements

### Changed
- **[Skills]** `tdk-implement` integrates counsel-on-failure: consults `tdk-counsel` once when a phase fails during execution and folds its diagnosis into the failure report before the F3 recovery gate; never blocks recovery when the consult is unavailable

## [1.110.0] - 2026-08-06

### Added
- **[Hooks]** `destructive-command-block` PreToolUse safety hook — blocks unrecoverable shell deletes (filesystem roots, home dirs, `.git`, paths escaping workspace) and destructive git operations (`reset --hard`, `push --force`, `clean -f`, `checkout -- .`); ordinary cleanup (build output, caches, temp files) runs freely
- **[General]** Integration test suite for `destructive-command-block` covering target classification, shell-separator splitting, and git-pattern matching

### Changed
- **[Hooks]** `hooks.json` registers new `Bash` matcher for `destructive-command-block` via `hook-gateway.cjs`; description updated; version bumped to 3.3.0
- **[Claude Hooks]** Workspace-level `destructive-command-block.cjs` refactored: flat regex pattern list replaced with target-aware `isDangerousTarget`/`inspectDeletion` functions that distinguish unrecoverable targets from ordinary cleanup

## [1.109.0] - 2026-08-05

### Added
- **[Skills]** `tdk-utils` gains polyrepo Git branch management
  - `tdk-branch-preflight` — internal skill (`user-invocable: false`) invoked by `/tdk-implement` Step 6A. Maps each phase's `## Related Code Files` paths to sub-workspace repositories, confirms base ref and branch name in one batched prompt, validates every repository before creating any branch, and records the outcome in `git-map.md` so a crashed run resumes or adopts instead of force-recreating
  - `tdk-repo-worktree` — `create` / `list` / `cleanup` worktrees for a sub-workspace repository already busy on another feature branch. Operates on sub-workspaces only, never the root workspace repository
- **[Skills]** `/tdk-implement` Step 6A branch preflight plus `--no-branch`. Scoped to `TARGET_ROWS` so `--phase NN` never branches repositories it does not touch; skipped when `subWorkspaces` is empty or when no target row is runnable after recovery
- **[Skills]** `/tdk-plan` Step 3e seeds `{FEATURE_DIR}/git-map.md` from the validated `## Related Code Files` paths, with each base ref seeded from `featureEnv.mainBranch`. Seed rows carry no branch and omit `feature_branch` from frontmatter — that absence is what marks a seed from a realized run. Listed under `## Supporting Artifacts`; `plan.md` structure and frontmatter schema stay closed
- **[Scripts]** `branch-preflight-git-map-contract.test.ts` — guards the git-map seed lifecycle

### Changed
- **[Templates]** `spec-template.md.tpl` replaces `branch` with `feature_branch` and `milestone_branch`, with inline comments separating the branch created FOR a task from the base ref it is created FROM (per-repository, settled at implement time)
- **[Skills]** `/tdk-specify` emits the two new frontmatter keys. `feature_branch` starts at `<defaultFolder>/<TICKET_ID>`; `milestone_branch` is seeded from `git -C "$PROJECT_DIR" branch --show-current` and confirmed with one `AskUserQuestion` on polyrepo projects, skipped when `subWorkspaces` is empty or absent. Observational only — no branch is created or switched
- **[Skills]** `/tdk-implement` parallel workers receive the `GIT_MAP` repository-to-branch/worktree mapping plus one named read-only Git exception (`rev-parse --abbrev-ref HEAD`) to confirm the branch record before writing
- **[Skills]** `/tdk-implement` phase execution gains `## Sub-Workspace Branch Context`: a recorded worktree path becomes the replacement working root while phase files keep declaring workspace-logical paths. No-op when `GIT_MAP` is absent
- **[Skills]** `/tdk-implement` contract documents `--no-branch` parsing and rejection rules, and names Step 6A as the one exception to "a cancel before the first write leaves the project untouched" — its branches are reclaimed by resume/adopt, never rolled back
- **[Scripts]** `spec-template-frontmatter-contract.test.ts` covers the renamed keys, the milestone confirmation gate, and the FOR/FROM distinction
- **[Docs]** skills-guide: `--no-branch` on `/tdk-implement`, `/tdk-repo-worktree` in the sub-workspace catalog, `tdk-branch-preflight` in internal helpers

### Removed
- **[Scripts]** `createOrSwitchBranch()` from `.specify/scripts/ts/src/utils/common.ts` — no callers remained; branch handling is now owned by `tdk-branch-preflight`

## [1.108.0] - 2026-07-31

### Added
- **[Scripts]** repomix detection and marketplace registration in setup
  - `repomixAvailable()` probe gates an `npm install -g repomix` manual step when the binary is absent
  - `plugin-register` also registers `https://github.com/yamadashy/repomix`; a failed repomix add is now named in the step message instead of being masked by context7 success
  - Manual steps print install and enable commands for `repomix-explorer@repomix` and `repomix-commands@repomix`
  - `tests/setup/output-helpers.test.ts` covers ordinal sequencing and block gating across all claude/repomix combinations

### Changed
- **[Scripts]** `manualSteps()` takes `repomixFound` and auto-numbers step ordinals so gated blocks leave no gaps or duplicates
- **[Docs]** repomix prerequisites documented and stale references cleaned (en + vi)
  - setup-guide: new Prerequisites section — repomix is required by `/tdk-scout --scope` and `/tdk-sub-workspace-docs`, not by `/tdk-scout --from-pack`; setup reports the gap as a manual step instead of failing
  - scenario 10 (greenfield full start): repomix install instruction now points at the setup-guide Prerequisites section
  - skills-guide: dropped `repomix` from the internal-helpers list

### Removed
- **[Skills]** `repomix` (was 0.1.0) — vendored skill dropped from `tdk-utils` in favor of the official repomix marketplace plugins

## [1.107.0] - 2026-07-29

### Added
- **[Scripts]** `tdk-scout` gains `--include` / `--ignore`, comma-separated glob patterns forwarded to repomix as array-form argv
  - Rejected alongside `--from-pack`, where the pack is already built and filtering it would have no effect
  - No cache-key change accompanies them: scope runs always re-pack, so two runs with different patterns cannot reuse each other's results. `isTier1CacheValid` now records that mechanism so it is not "fixed" later with a redundant pattern hash
- **[Scripts]** `tdk-scout` size gate. `runScout` previously discarded `extract()`'s return value, so a scope whose Tier 1 JSON was too large for the tier 2 agent still exited 0 and still wrote a report the agent could not use
  - Exact ceiling on `totalFiles`, applied to both the fresh-extract and the cache-hit path through one shared helper. The cache-hit path carries the weight: repomix rewrites the pack on every scope run, so the mtime check only reports a hit in from-pack mode
  - Advisory pack-byte warning ahead of extraction. Tier 1 JSON measured between 0.03x and 0.20x pack size across repos, so it warns and never exits
  - Failure exits non-zero on stderr naming the measured count, the ceiling, and a `--scope <subdir>` remedy; stdout stays empty
- **[Scripts]** `size-gate.test.ts` and `repomix-runner.test.ts`

### Changed
- **[Scripts]** A cached Tier 1 JSON carrying no usable `totalFiles` is now refused rather than read as zero, which would have let it skip the ceiling check entirely
- **[Scripts]** `sub-workspace docs` pack-size warning now names `tdk scout --scope <dir> --include <patterns>` as where filtering is available, instead of implying the docs command accepts the flag
- **[Agents]** `tdk-docs-writer` treats a missing or unreadable `scoutReport` as a degradation rather than a hard stop — it generates from the pack alone and reports that it did, so a degraded run stays distinguishable from a full one
- **[Skills]** `tdk-sub-workspace-docs` checks scout's exit status, warns and continues to the next target on failure, and surfaces per-target scout availability in the run summary
- **[Skills]** `tdk-scout` documents the file ceiling, the failure mode, and both narrowing flags

## [1.106.1] - 2026-07-29

### Removed
- **[Scripts]** `.specify/scripts/ts/tests/` no longer ships to consumers. The tree is now listed under `distribute.json` → `doNotShip`, and the corresponding entries are dropped from `.specify/release-manifest.json`. Tests are source-only material; shipping them put maintainer fixtures into every consumer payload

### Added
- **[Scripts]** `release-manifest-sync-guard.test.ts` — guards that the committed `.specify/release-manifest.json` stays in sync with the source tree
  - `rules.ship` / `rules.doNotShip` mirror `distribute.json`
  - Every recorded `sha256` and `size` matches the file on disk
  - No entry falls under a `doNotShip` prefix
- **[Installer]** `distribute.sh` records orphans whose deletion the operator declined into the published target release manifest, so the next run re-offers the deletion instead of stranding the files as permanently unmanaged
- **[Claude Skills]** `tdk-bump` 1.4.0 → 1.4.1 — `diff-release-manifests.ts` gains `--retain-target-paths-file`, which merges declined-deletion paths into a materialized target manifest. Requires `--materialize-target-root`; declined deletions force the materialize path even outside `--prefix` / `--force` mode, since a verbatim copy of the source manifest cannot express them

### Changed
- **[Installer]** `distribute.sh` documents its bash >= 4.2 requirement (associative arrays, `printf %(...)T` strftime) and replaces the per-log-line `date` subprocess with `printf` strftime
- **[Installer]** `distribute.sh` drops the `scripts/ts/tests/*` carve-out from brand-prefix rewrite candidates — the whole tree is excluded from the payload, so the exemption was dead
- **[Scripts]** Distribution tests assert the test tree never reaches consumers
  - `codex-distribute-e2e.test.ts` expects `.specify/scripts/ts/tests/sample.test.ts` absent for both plain and branded consumers
  - `distribute-release-manifest-contract.test.ts` covers the decline-then-re-offer deletion cycle end to end

### Migration
Consumers on 1.106.0 hold a distributed `.specify/scripts/ts/tests/` tree. The next `distribute.sh` run reports it as orphaned and offers deletion; accepting is the intended path. Declining keeps the files recorded as managed in the target release manifest, so the offer repeats on subsequent runs rather than disappearing silently.

## [1.106.0] - 2026-07-28

### Removed
- **[BREAKING][Scripts]** `parallel-controller.ts` CLI and its entire lease subsystem
  - Removed with it: `parallel-controller-lease.ts`, `parallel-controller-lease-read.ts`, `parallel-controller-cli-support.ts`, `parallel-controller-mutation-state.ts`, `parallel-controller-recovery.ts`, `parallel-controller-tombstone.ts`, `parallel-controller-tombstone-paths.ts`, `parallel-planner-snapshot-schema.ts`
  - Removed with it: `resolve-parallel-phase-wave.ts`, `resolve-parallel-phase-wave-input-builder.ts`, `parallel-phase-wave-operation.ts`
  - The repo-wide mutation lease, the planner snapshot/transaction, and the recovery tombstone lifecycle no longer exist. Phase status writes are serialized by write-disjointness at plan time instead of by a runtime lock
- **[BREAKING][Tests]** Native-Windows planner smoke test retired. It was a release gate over the planner snapshot; the snapshot it guarded is gone, so the gate is retired deliberately rather than left silently missing. Windows durability of `durable-atomic-file.ts` remains covered by the surviving durability tests

### Added
- **[Scripts]** `transition-phase-status.ts` — lease-free phase status write path; validates the transition and writes plan/phase status atomically
- **[Scripts]** `check-phase-write-disjointness.ts` — deterministic plan-time gate that proves declared phase write sets do not overlap before waves are scheduled
- **[Installer]** `distribute.sh` clears an orphaned `<git-common-dir>/<brand>/parallel-controller.lock` on every run. A consumer that updated `.specify/` while holding a lease loses the CLI that could release it, so the installer is what recovers them. The directory is removed only when it contains nothing but known lease artifacts; unexpected contents are reported and left alone, as are recovery tombstones

### Changed
- **[Embedded Skills]** `tdk-implement` — wave orchestration is prompt-driven; the controller/lease acquire-release protocol is gone from the workflow contract
- **[Embedded Skills]** `tdk-plan` — reservation lifecycle dropped; the parallel-safety gate moved to `check-phase-write-disjointness` at plan time
- **[Docs]** `tdk-plan` reference `skill-routing` — replaced a real consumer project name in the routing example with a generic `sample_spec_kit` example

### Migration
Consumers holding a stuck lease at update time: the lease directory is cleared automatically by `distribute.sh`. To release one by hand, delete `<git-common-dir>/<brand>/parallel-controller.lock` (for example `.git/tdk/parallel-controller.lock`, or your `--prefix` brand word in place of `tdk`). Every lease artifact was transient, so nothing needs migrating. Scripts invoking `parallel-controller.ts` must move to `transition-phase-status.ts`; scripts invoking `resolve-parallel-phase-wave.ts` must move to `check-phase-write-disjointness.ts`.

## [1.105.2] - 2026-07-27

### Changed
- **[Scripts]** Windows cross-platform compatibility for test suite
  - Add platform-gated branches for filesystem features unsupported on Windows (case-sensitivity probing, file locking, drive-letter path canonicalization)
  - Normalize path separators using `join()` / `resolve()` instead of hardcoded forward slashes in assertions
  - Adjust file-permission checks to accept Windows default modes (`0o666` vs `0o600`)
  - Add host-independent schedule helper for parallel-phase-wave CLI tests
  - Add `cygpath` normalization and `sha256sum` validation wrappers in distribute contract tests
  - Add `endsWithHostPath()` helper for parser-resolution path comparisons
  - Increase test timeouts for slow integration tests (codex distribute, release-manifest contract)
  - Normalize backslashes in sync-docs path comparison utility

## [1.105.1] - 2026-07-27

### Changed
- **[Tests]** Cross-platform Windows/NTFS compatibility fixes for parallel planner tests
  - `parallel-controller-cli` — branch schedule-mode failure assertion by platform: native Windows hits `FILESYSTEM_CAPABILITY_UNSUPPORTED` before case-sensitivity probe; guard POSIX-only `chmodSync` with platform check
  - `parallel-planner-snapshot` — capture host-actual `chmod` readback instead of hard-coded POSIX mode literals; NTFS only toggles read-only bit so numeric modes differ
  - `resolve-parallel-phase-wave-cli` — schedule-mode happy path branches on `win32` to expect capability rejection instead of wave resolution

## [1.105.0] - 2026-07-27

### Added
- **[Scripts]** New parallel planner utilities
  - `parallel-phase-wave-operation.ts` — functional core/imperative shell extraction with `schedule` vs `validate-only` modes; planner validation is now host-independent
  - `parallel-planner-snapshot-schema.ts` — Zod schemas for v1/v2 wire snapshots with content-addressed dedup, path canonicalization, and size-bound enforcement
  - `parent-directory-sync.ts` — shared `syncParentDirectory()` extracted from three modules that each had their own fsync-parent implementations
- **[Tests]** New test suites
  - `parallel-phase-wave-operation`, `parallel-planner-snapshot`, `parent-directory-sync`, `parallel-planner-windows-smoke`
  - `codex-convert-install-e2e` — added drift detection/restore round-trip for `convert --check`

### Changed
- **[Embedded Skills]** `tdk-plan` — document content-addressed snapshot dedup and clarify that finalize-plan validation is host-independent (not the same as `/tdk-implement --parallel` scheduling)
- **[Embedded Skills]** `tdk-plan` reference `plan-output-contract` — planner gate 4 now passes `--validate-only` to skip host filesystem capability/case-sensitivity admission
- **[Agents]** `tdk-memory-agent` model upgraded from `sonnet` to `opus`
- **[Guides]** Setup guide (en/vi) and workflow-map (en/vi) — updated Codex install instructions: packages are now materialized on-demand via `convert --all-plugins` instead of being pre-committed
- **[Scripts]** Deduplicated `fsyncParentDir`/`fsyncDirectory`/`syncDirectory` across `guarded-writer`, `artifact-migration-atomic-file`, and `durable-atomic-file` into shared `parent-directory-sync`
- **[Scripts]** `resolve-parallel-phase-wave` refactored to delegate orchestration to `parallel-phase-wave-operation`
- **[Scripts]** `parallel-planner-snapshot` refactored to use extracted schema module
- **[Scripts]** `parallel-planner-validation` updated for new schema imports
- **[Packages]** `tdk-setup` — terminology updated: "committed" → "materialized" for Codex artifacts; `--check` help text clarified
- **[Tests]** Updated ownership tests, contract tests, and CLI tests to align with new parallel planner architecture
- **[Configurations]** `.gitignore` updated

### Removed
- **[General]** Deleted entire `.specify/codex-plugins/` tree (237 files across 8 plugins: tdk-core, tdk-epic, tdk-inception, tdk-memory, tdk-retro, tdk-scaffold, tdk-test-api, tdk-utils) — Codex packages are now generated on-demand at consumer side via `convert`, no longer committed to the TDK source repo

## [1.104.1] - 2026-07-26

### Changed
- **[Configurations]** Refactored `primary-workflow-routing.md` to use capability-based grouping instead of package-coupled ownership language; removed explicit `tdk-inception`/`tdk-core` package references
- **[Scripts]** Added plugin-ID and ownership-language assertions to `tdk-epic-plugin-ownership.test.ts` to enforce decoupled routing style
- **[General]** Regenerated `release-manifest.json` hashes for updated files

## [1.104.0] - 2026-07-26

### Added
- **[tdk-core]** Add dependency-safe parallel phase orchestration
  - `tdk-plan` emits validated parallel safety and access metadata with transactional rollback and the shared repo-wide mutation reservation.
  - `tdk-implement` resolves bounded waves, retains fenced ownership across serial barriers, audits worker changes, and persists successful waves with durable atomic writes.
- **[Scripts]** Add deterministic phase graph, ownership, filesystem capability, lease, write-ahead status, worker-result, and Git audit boundaries with focused integration coverage.
- **[Setup]** Add conversion-time Codex specialization that rejects `tdk-implement --parallel` before task validation while preserving serial behavior and unrelated package bytes.

### Changed
- **[Scripts]** Extend phase validation and status renderers for strict parallel metadata, reciprocal dependencies, multi-phase transitions, and compact agent JSON commands.
- **[Docs]** Document Claude parallel execution, legacy serial barriers, clean-Git and case-sensitive filesystem requirements, state-based cancel recovery, the shared mutation reservation, and the Codex support boundary.

## [1.103.5] - 2026-07-25

### Added
- **[tdk-bump]** Added canonical release file mode resolution and validation modules
  - Added `canonical-release-file-mode.ts` for file mode canonicalization
  - Added `release-manifest-validation.ts` for release manifest validation
  - Added test suites for canonical release file mode and distribution release manifest mode canonicalization

### Changed
- **[tdk-bump]** Updated release manifest generation, path handling, and diff scripts
  - Updated `diff-release-manifests.ts`, `generate-release-manifest.ts`, and `release-manifest-paths.ts`
  - Updated corresponding test suites for release manifest diffing, generation, and paths
- **[Configurations]** Updated `.specify/release-manifest.json` with canonicalized file modes
- **[Scripts]** Expanded `distribute-release-manifest-contract.test.ts` to test distribution contract and force migration behavior

## [1.103.4] - 2026-07-20

### Changed
- **[tdk-core]** Make `tdk-plan` resolve `docs.path` from `.specify/.specify.json` and replace legacy flat-memory reads with harness-neutral context plus typed-memory routing.
- **[tdk-epic]** Route durable discovery facts to the constitution and typed memory instead of treating `product-context.md` as canonical authority.
- **[tdk-inception]** Add an explicit constitution `--init`/`--update`/no-flag mode truth table with stop conditions for invalid combinations.
- **[tdk-memory]**
  - Add deterministic, bounded data-model resolution across file and MCP transports with canonical result envelopes and reversible marker escaping.
  - Make the memory agent use one entity-result cache, preserve resolver outcomes, and require binding evidence before reporting conflicts.
  - Align init, update, and changelog guidance with Memory v3 paths and binding frontmatter.
- **[Scripts]** Expand contract coverage for configuration authority, product ownership, constitution modes, Memory v3 routing, resolver outcomes, and agent caching.
- **[Docs]** Update the lifecycle diagram to show constitution governance, the Memory v3 control plane, and typed binding routes.
- **[General]** Refresh plugin and release manifest checksums for the updated plugins, tests, and documentation assets.

## [1.103.3] - 2026-07-18

### Changed
- **[Docs]** Recast the English and Vietnamese constitution and workflow guidance around constitution governance, the Memory v3 control plane, typed binding facts, non-binding Arc42 summaries, and conditional memory bootstrap outputs.
- **[Scripts]** Extend constitution authority contract coverage to enforce current bilingual guide terminology, reject retired `product-context.md` and `--update` usage, and require Memory v3 bootstrap outputs.
- **[General]** Refresh generated release metadata and checksums for the updated guides, authority-contract tests, and plugin manifest.

## [1.103.2] - 2026-07-18

### Added
- **[Scripts]** Add bilingual ownership-contract tests covering coupled-base installation, plugin boundaries, persisted selection, safe reinstall guidance, and stable greenfield routes.

### Changed
- **[Guides]** Document coupled-base installation and plugin ownership across English and Vietnamese setup, skills, workflow, and greenfield guides.
- **[General]** Refresh source, Codex, and release manifests while synchronizing generated `tdk-retro` and `tdk-utils` skill metadata.

## [1.103.1] - 2026-07-18

### Added
- **[Embedded Skills]** Add strict release-manifest path validation with traversal and symlink rejection coverage.
- **[Scripts]** Add generated Codex ownership coverage for `tdk-inception` and its 15 skills.

### Changed
- **[Embedded Skills]** Include prior target checksums in manifest diffs and support validating/materializing manifests from rendered target bytes.
- **[Configurations]** Route project foundations through required inception workflows while separating optional scaffolding.
- **[Scripts]** Strengthen distribution contracts for compatibility proofs, drift protection, transactional rollback, rendered checksums, documentation shipping, and plugin dependency resolution.
- **[General]** Refresh generated Codex manifest checksums and normalize `tdk-specify` frontmatter formatting.

## [1.103.0] - 2026-07-17

### Added
- **[tdk-core]** Add lean planning safety workflows
  - `tdk-plan`: Add an opt-in transactional migration workflow for legacy checklist, data-model, quickstart, and prose-contract artifacts with dry-run, backup, resume, and rollback safeguards.
  - `tdk-plan` and `tdk-implement`: Add executable spike phase validation with explicit approve or replan gates before dependent work unblocks.
- **[Scripts]** Add deterministic migration and workflow-gate tooling
  - Add atomic artifact migration planning, owner resolution, link rewriting, validation, apply, resume, and rollback helpers.
  - Add specification-quality and phase/spike validators plus safe spike-decision transition helpers.
  - Add compatibility and contract tests for lean artifacts, quality gates, migration, spikes, and red-team persistence.

### Changed
- **[tdk-core]** Consolidate feature artifacts and gates
  - `tdk-specify`, `tdk-clarify`, and `tdk-plan`: Replace standalone requirements checklists with an embedded Specification Quality Gate and deterministic planning preflight.
  - `tdk-plan`: Make phase-owned data models, prose interfaces, and runbooks the default while limiting supporting files to indexed consumer-driven research, reports, and machine contracts.
  - `tdk-plan`: Keep red-team crash-recovery state temporary and persist only final or unresolved review evidence.
- **[tdk-retro]** `tdk-retro-collect`: Collect final red-team reports while excluding temporary recovery logs and parse-failure replies from retrospective evidence.
- **[tdk-utils]** Align helper components with the phase-owned workflow and retired checklist command
  - `tdk-red-team-skeptic`: Review phase-owned design and runbook sections plus indexed machine contracts as implementation inputs.
  - `tdk-load-project-context` and `tdk-validate-task-id`: Remove retired `tdk-checklist` caller metadata.
- **[Scripts]** Report actual available prerequisite documents and mark standalone research, data-model, and quickstart paths as legacy.
- **[Templates]** Align specification and planning templates with embedded gates, phase-owned design/runbooks, machine-only contracts, and explicit legacy migration.
- **[Guides]** Update English and Vietnamese workflows and scenarios for embedded quality gates, lean planning outputs, migration, and spike phases.
- **[Configurations]** Refresh Codex packaging for `tdk-inception` ownership and update core/utils metadata, routing, and manifests.

### Removed
- **[tdk-core]** Remove `tdk-checklist` (was 3.4.11), retiring the standalone checklist skill in favor of the embedded specification-quality gate.
- **[Templates]** Remove the standalone checklist template because new specifications carry their quality gate inline.

## [1.102.0] - 2026-07-14

### Added
- **[Configurations]** Establish plugin packaging and dependency policy for project inception
  - Add `tdk-inception` with Claude, Codex, and Cursor manifests plus interface metadata for project inception and workspace foundation workflows.
  - Define `tdk-core` and `tdk-inception` as required plugins, with explicit dependencies on `tdk-utils` and `tdk-memory`.
- **[Scripts]** Add contract coverage for plugin dependency resolution and `tdk-inception` ownership boundaries.

### Changed
- **[Embedded Skills]** Move 15 project-inception and workspace-foundation skills from `tdk-core` and `tdk-utils` into `tdk-inception`.
- **[Claude Agent Config]** Move `tdk-docs-writer` from `tdk-core` into `tdk-inception`.
- **[Configurations]** Narrow `tdk-core` to child-feature delivery and shared runtime responsibilities, then refresh plugin and source manifests for the new ownership model.
- **[Scripts]** Update workflow and path contract tests to resolve inception-owned components from `tdk-inception`.

## [1.101.0] - 2026-07-09

### Added
- **[tdk-epic]** Scaffold new plugin containing parent epic workflow skills (moved from `tdk-core`)
  - Added `tdk-discovery`, `tdk-epic-hld`, `tdk-epic-prd`, and `tdk-task-breakdown` skills.
- **[Scripts]** Add `tdk-epic-plugin-ownership.test.ts` test to validate epic plugin ownership.

### Changed
- **[tdk-core]** Move epic workflow components out to `tdk-epic` plugin
  - Update `tdk-specify` and its generation workflow references to load the shared `interview-alignment-protocol.md` from the new global `.specify/_shared/skills/` directory.
- **[tdk-utils]** Update setup and skill guides
  - `tdk-setup-guide`: Align Claude command registration verification steps to remove deprecated plugin marketplace references.
  - `tdk-skill-guide`: Restructure skills guide listing to group by user-facing workflow areas rather than package IDs.
- **[Setup]** Enforce companion plugin `tdk-utils` in the installer CLI when `tdk-core` or `tdk-epic` is selected.
- **[Scripts]** Update architecture, boundary, and task contract tests to support the restructured plugins.

### Removed
- **[tdk-core]** Remove epic-related skills (`tdk-discovery`, `tdk-epic-hld`, `tdk-epic-prd`, `tdk-task-breakdown`) and local shared interview-alignment-protocol.

## [1.100.3] - 2026-07-08

### Changed
- **[tdk-core]** Strengthen test-mode planning and implementation gates
  - `tdk-plan` now emits `## Test Quality Gate` sections for TDD and UT backfill phases, defines gate row status/command semantics, and places routed delegates after the gate for test-mode phases.
  - `tdk-implement` now blocks TDD/backfill phase completion until Test Quality Gate commands and structural evidence pass, and stops old-shape test-mode phases that lack the gate.
- **[Docs]** Document Test Quality Gate behavior in the skills guide and workflow map, including the split between TDK-owned baseline rubric/gate checks and consumer test-skill framework or numeric coverage policy.
- **[Scripts]** Expand contract tests for `tdk-plan` and `tdk-implement` test-mode gate rows, ordering, N/A handling, numeric coverage source rules, and old-shape phase guards.
- **[General]** Refresh classic plugin, Codex plugin, and release manifests for the updated `tdk-core` reference and contract-test payload hashes.

## [1.100.2] - 2026-07-08

### Changed
- **[Scripts]** Strengthen config, topology, UT backfill, and schema tests with explicit output key allowlists for sub-workspaces, modules, and command JSON.
- **[tdk-core]** Update workspace layout proposal templates and taxonomy reference to omit module test paths, keeping test routing delegated through plan skill rules.
- **[Templates]** Rename the source-code structure module table `Tests Path` column to `Notes`.
- **[General]** Refresh classic plugin, Codex plugin, and release manifests for updated schema/plugin payload hashes.

### Removed
- **[Scripts]** Remove `subWorkspaces[].modules[].testPath` from config schema, topology validation, generated config types, detection output, and example config payloads.

## [1.100.1] - 2026-07-08

### Changed
- **[Scripts]** Remove `testMapping` from workspace config parsing, topology application, schema, and UT backfill JSON output so runtime config no longer carries test strategy routing.
- **[Scripts]** Update config/topology/UT tests to assert removed `testMapping` input is stripped or omitted and `testStrategy` is no longer emitted.
- **[tdk-core]** Update workspace layout proposal references/templates to omit `subWorkspaces[].testMapping` and route test skills through `plan-skill-routing.md` / `## Delegate Skills`.
- **[Guides]** Update English and Vietnamese greenfield architecture topology guidance to keep test skill routing outside workspace layout JSON.
- **[General]** Refresh classic plugin, Codex plugin, and release manifests for the updated payload hashes.

### Removed
- **[Scripts]** Remove the mirror test-mapping validator utility, its exports/types, schema advertising, and orphan-test coverage.

## [1.100.0] - 2026-07-06

### Added
- **[tdk-core]** Test-mode planning support
  - Added `/tdk-plan --tdd` and `/tdk-plan --ut-backfill` as first-class test modes that write tests-first or backfill sections into canonical phase files.
  - Added `/tdk-implement` execution rules for TDD/backfill phase shapes, including routed test-delegate ordering, matrix completion checks, and regression gates before a phase can be marked done.
- **[Scripts]** Added contract coverage for `/tdk-plan` test-mode grammar, implementation routing, status recommendations, and retired UT-backfill skill references.

### Changed
- **[Scripts]** Updated `tdk-status` to read `test_mode` from plan frontmatter and recommend `/tdk-plan <id> --tdd` or `/tdk-plan <id> --ut-backfill` instead of the retired UT planning skill.
- **[tdk-retro]** Retrospective collection now reads test evidence from canonical `phases/phase-*.md` files with TDD/backfill sections instead of legacy `ut/plan.md`.
- **[tdk-scaffold]** Plan skill routing guidance now treats `/tdk-plan` test modes and `/tdk-implement` as the route-file consumers.
- **[tdk-skill-docs-sync]** Replaced the removed `tdk-ut-backfill-plan` example with the active `tdk-plan` skill.
- **[Guides]** Updated English and Vietnamese guide content, workflow diagrams, README counts, and primary routing rules to describe `/tdk-plan --tdd` / `--ut-backfill` as the unit-test planning path.
- **[General]** Refreshed plugin, Codex-package, and release manifests for the new plugin/component payloads.

### Removed
- **[tdk-core]** Removed legacy UT planning surfaces
  - `tdk-ut-backfill-plan` (was 5.11.0) public skill retired; test planning now lives in `/tdk-plan --tdd` and `/tdk-plan --ut-backfill`.
  - Removed legacy `ut/plan.md` and `ut/phases/*.md` templates because test-mode content now lives in canonical phase files.
  - Removed the public `tdk ut backfill plan` CLI registration; the underlying plan helper remains internal support for `/tdk-plan --ut-backfill`.

## [1.99.0] - 2026-07-06

### Added
- **[tdk-bump]** Release manifest tooling for distributed payloads
  - Added a generator/check script that hashes shippable `.specify/` files from `distribute.json`, preserves `generatedAt` when semantic manifest content is unchanged, and writes `.specify/release-manifest.json`.
  - Added a source-target manifest diff helper with schema and algorithm compatibility checks.
  - Added resolver and type support for ship/do-not-ship rules, directory traversal, root-anchored excludes, and self-exclusion of `.specify/release-manifest.json`.
  - Added tests covering manifest generation, manifest diffs, resolver exclusions, and distribution contract behavior.
- **[Scripts]** Added release manifest contract coverage for `distribute.sh`, including missing source manifests, target manifest fallback, schema/algorithm mismatch failures, `--force` bypass, and `--no-delete` handling.
- **[General]** Added the generated `.specify/release-manifest.json` for the current shippable payload.

### Changed
- **[tdk-bump]** Updated the bump workflow to refresh and verify `.specify/release-manifest.json` as a required release gate.
- **[Scripts]** Updated distribution E2E coverage to prepare source release manifests, distribute the manifest to consumers, assert default payload omissions, preserve unmanaged target files, and expect full `.specify/` paths in dry-run output.

### Removed
- **[Skills]** Removed the interactive `tdk-distribute` skill (was 1.0.8) and its contract test suite; distribution behavior is now governed by manifest-backed scripts.

## [1.98.0] - 2026-07-05

### Added
- **[tdk-scaffold]** Plan skill routing workflow
  - Added `tdk-plan-skill-routing` skill facade with route file contract, proposal schema, init, review/register, and conflict policy references.
  - Added scaffold proposal format reference so approved automation recommendations can emit reviewable route proposals.
- **[Scripts]** Plan skill routing CLI and coverage
  - Added `routing plan-skill` subcommand for `init`, `inspect`, `check`, `diff`, `register`, `verify`, and `optimize`.
  - Added route/proposal utilities for safe route file parsing, proposal validation, duplicate/conflict detection, diff planning, registration, verification, and optimization.
  - Added command and utility tests for plan-skill routing flows.

### Changed
- **[tdk-scaffold]** Route proposal integration
  - Updated `tdk-scaffold-from-recommendation` to parse routing suggestions and scaffold proposal artifacts without mutating route files.
  - Updated `tdk-sub-workspace-automation-recommend` to include optional routing suggestions with explicit review/register handoff.
  - Updated plugin metadata and manifests to advertise route proposal management.
- **[Guides]** Document `/tdk-plan-skill-routing` in the command catalog, scenario map, and workflow guidance.
- **[Scripts]** Updated scaffold contract tests to cover routing proposal handoff and new command expectations.

## [1.97.0] - 2026-07-04

### Added
- **[Hooks]** Add user prompt context hook configuration to consolidate agent output policy and modularization guidelines.

### Changed
- **[tdk-core]** Update context-builder to load user prompt context hook and ignore legacy split policy files.

### Removed
- **[Hooks]** Remove legacy hook files
  - development-principles.md
  - modularization-guidelines.md
  - subagent-guidelines.md

## [1.96.5] - 2026-07-04

### Changed
- **[Scripts]** Updated `distribute.sh` to omit `.specify/docs/**` by default, leaving existing consumer docs files and directories untouched.
- **[Scripts]** Added `--with-docs` to opt into normal docs copy/update/delete behavior, including existing prefix rewrite for safe docs payload text.
- **[Skills]** Updated `tdk-distribute` usage docs and contract coverage for optional docs distribution.

## [1.96.4] - 2026-07-03

### Changed
- **[Docs]** Removed direct references to internal repository structure and source paths (like `.specify/plugins/tdk-core/` and `packages/tdk-setup/`) in English and Vietnamese guides.
- **[Scripts]** Updated helper script and validation tests:
  - Updated `separate-folder` strategy deletion validation error message to point to the correct documentation location.
  - Updated test suites to align with prefix-transform target changes and validation messages.

## [1.96.3] - 2026-07-02

### Added
- **[Guides]** Streamlined documentation structure and added new guides:
  - Added unified `setup-guide.md` (in English and Vietnamese) replacing multiple separate setup guides.
  - Added concept glossary guide `concepts/glossary.md` (in English and Vietnamese).
  - Added scenarios `00-epic-start-guide.md` and `01-child-feature-implementation.md` (in English and Vietnamese) along with a `scenario-catalog.md`.
  - Added localized Vietnamese documentation files to match the new English layout.

### Changed
- **[tdk-setup-guide]** Refactored skill to use the new unified `setup-guide.md`:
  - Updated tool strategy and vault path rules to point to `setup-guide.md` instead of `installation.md`.
  - Refactored `check` and troubleshooting modes to reference `setup-guide.md` for error remediation.
- **[tdk-skill-guide]** Updated fallback guide directory check error to reference unified `setup-guide.md`.
- **[Setup Script]** Updated CLI setup script commands and manual step outputs to reference `setup-guide.md` instead of separate guides.
- **[Guides]** Restructured scenario documentation layouts:
  - Renamed scenario files to a streamlined numbering (e.g., `04-progress-tracking.md`, `10-greenfield-full-start-architecture-topology.md`, and `workflow-map.md`).
  - Updated root `README.md` and `skills-guide.md` to reference the new paths.

### Removed
- **[Guides]** Cleaned up obsolete guides:
  - Removed split setup documentation files (`installation.md`, `claude-code-environment.md`, `plugin-marketplace-setup.md`, etc.).
  - Removed outdated scenario guides (`03-quality-review-analysis.md`, `07-project-setup-constitution.md`, `08-workspace-docs-management.md`, etc.).

## [1.96.2] - 2026-07-02

### Changed
- **[brainstorming]** Bump metadata version and update documentation
  - Bump metadata version to 2.2.4
  - Update feature directory paths in scripts README to reference specs/ instead of feature/

## [1.96.1] - 2026-07-02

### Changed
- **[tdk-discovery]** Updated discovery to precede epic PRD instead of specify, renamed readiness checklist, and added interactive next-step recommendation
- **[tdk-epic-prd]** Added interactive next-step recommendation (e.g. to epic HLD or replay interview)
- **[tdk-epic-hld]** Added interactive next-step recommendation (e.g. to task breakdown or force rebuild)
- **[tdk-task-breakdown]** Added interactive next-step recommendation to start specify on the first child seed
- **[tdk-specify]** Reject direct routing from epic discovery, and update problem context/MVP scope to read from task-breakdown child seeds
- **[Templates]** Update spec template instructions to reference task-breakdown seeds instead of direct discovery context
- **[Scripts]** Add claude-rules pattern to distribute.sh list of payload rewrite candidates

## [1.96.0] - 2026-07-02

### Added
- **[General]** Add primary workflow routing rule

### Changed
- **[Scripts]** Add test verifying distribute.sh built-in fallback ships claude rule payloads

### Removed
- **[General]** Remove obsolete tdk-primary-workflow.md routing rules

## [1.95.0] - 2026-07-02

### Added
- **[Templates]** Add new `high-level-design.md.tpl` for HLD stage manifest.

### Changed
- **[Skills]** Restructure epic layout to transition stage manifests to the root feature directory
  - Update `tdk-discovery` to use root `discovery.md` manifest, introduce `{FEATURE_DIR}/index.md` epic dashboard, and add legacy layout checks.
  - Update `tdk-epic-prd` to use root `epic-prd.md` manifest and add legacy layout checks.
  - Update `tdk-epic-hld` to use root `high-level-design.md` manifest and add legacy layout checks.
  - Update `tdk-task-breakdown` to reference the new root `high-level-design.md` and `epic-prd.md` manifests.
  - Update `tdk-specify` to reference `discovery.md` instead of `discovery/index.md`.
- **[Scripts]** Update test contract suites to align with the new stage manifest layouts.
- **[Templates]** Update `epic-prd` and specify template files to support root stage manifests.
- **[Docs]** Update README.md and guide documentation to reference the new stage manifest layout.
- **[General]** Update manifests to reflect the restructuring of component files.
- **[General]** Rename Claude workflow rule payload to `primary-workflow-routing.md`.
- **[Scripts]** Copy `.specify/claude-rules/*.md` into `.claude/rules/` during Claude harness install, with prefix rewrite support.
- **[Scripts]** Include `.specify/claude-rules/` in `distribute.sh` built-in fallback sync rules.

### Removed
- **[Templates]** Remove legacy `index.md.tpl` template from the `high-level-design` template directory.

## [1.94.5] - 2026-07-02

### Changed
- **[Docs]** Rename TDK skills guide and strip prefixes from assets
  - Rename `tdk-skills-guide.md` to `skills-guide.md` and update related guides and indices
  - Strip `tdk-` prefix from excalidraw/image assets (`epic-discovery-to-task-breakdown` and `lifecycle-share-graph`)
- **[Skills]** Update `obsidian-brain` and `tdk-skill-guide` to reference renamed `skills-guide.md`
- **[Scripts]** Update `codex-distribute-e2e.test.ts` to match renamed files and verify prefix handling

## [1.94.4] - 2026-07-02

### Changed
- **[Scripts]** Clean up distribute E2E tests and add branding test coverage
  - Refactor test helper functions to copy and run `distribute.sh`
  - Add integration test for branding payload files while preserving plugin and codex packages
  - Verify distribute CLI help documentation for `--prefix` flag in skill contract tests

## [1.94.3] - 2026-07-02

### Changed
- **[Skills]** Update consumer-skill-discovery.md in tdk-retro to document consumer skill suffix conventions (`*-ut`, `*-test`) and clean up stale guide references
- **[Docs]** Update documentation index and setup guides
  - Remove unit testing scenario links and obsolete setup guides from index.md
  - Remove unit testing framework details and command listings in tdk-skills-guide.md
  - Mark plugin-marketplace-setup.md as outdated and remove from docs index

### Removed
- **[Docs]** Remove obsolete unit testing documentation and scenarios
  - Delete `migration-ut-rule-to-skill.md` guide
  - Delete unit testing scenarios (`04-unit-testing-full-pipeline.md`, `05-unit-testing-automated.md`, `06-unit-testing-standalone.md`)
  - Delete `tdk-ut-backfill-skills-usage.md` guide

## [1.94.2] - 2026-07-02

### Changed
- **[tdk-skill-docs-sync]** Refactored check tools to support the new docs structure
  - Updated `scan-skill-docs-gaps.py` script to use `tdk-skills-guide.md` and `docs/en/index.md` instead of `command-reference.md` and `README.md`.
  - Added support for ignoring internal/non-user-invocable skills and checking catalog coverage in `tdk-skills-guide.md`.
- **[tdk-utils]** Updated skill files to point to the renamed skills guide
  - Updated `obsidian-brain`, `tdk-setup-guide`, and `tdk-skill-guide`'s `SKILL.md` files to refer to `tdk-skills-guide.md` instead of `command-reference.md`.
- **[Docs]** Refactored documentation structure and renamed command reference
  - Renamed `command-reference.md` to `tdk-skills-guide.md` and updated CLI documentation sections.
  - Updated references across guides, index pages, scenarios, setup instructions, and the main `README.md` to align with the renamed skills guide.
  - Removed outdated references to retired `ba-requirement.md` and updated configuration file extensions and commands.

### Removed
- **[Docs]** Removed obsolete `evolution-comparison.md` guide.

## [1.94.1] - 2026-07-01

### Changed
- **[Docs]** Reorganized and renamed setup documentation files
  - Renamed English and Vietnamese `README.md` to `index.md`
  - Renamed setup guides (`README.md` to `installation.md`) and flattened paths for Claude Code environment and Obsidian plugins
- **[General]** Updated Setup Guide link in root README.md
- **[Scripts]** Updated setup command and distribution test references
  - Updated `setup.ts` CLI help and `output-helpers.ts` manual guide links to point to new installation guides
  - Updated `codex-distribute-e2e.test.ts` to expect `index.md` instead of `README.md`
- **[Embedded Skills]** Updated setup and skill guide reference paths
  - Updated `tdk-setup-guide` skill references to point to `installation.md` and flattened paths
  - Updated `tdk-skill-guide` fallback path to point to `index.md`

## [1.94.0] - 2026-07-01

### Changed
- **[Docs]** Remove deprecated harness install, convert, and convert-flat CLI command documentation, pointing to `packages/tdk-setup/README.md` instead.
- **[Scripts]** Clean up harness command registration and relocate distribute tests
  - Remove `harness` command registration from the main CLI entrypoint
  - Relocate codex distribute end-to-end tests from `tests/harness/` to `tests/` and update to reflect standalone setup layout

### Removed
- **[Scripts]** Delete harness command implementations and transform tests
  - Delete `harness` command group implementation
  - Delete obsolete harness transform tests (agent-to-codex-toml, codex-capabilities, codex-hook-wrapper, output-writer-primitives, and purity-invariant)

## [1.93.0] - 2026-07-01

### Added
- **[tdk-epic-hld]** Add new epic HLD skill to turn epic PRD artifacts into high-level design context

### Changed
- **[tdk-greenfield-start]** Update skill and full workflow reference
- **[tdk-task-breakdown]** Update task breakdown output contract and skill details to align with the new epic HLD workflow
- **[Guides]** Update Epic onboarding guides and documentation
  - Update epic-start-guide (en/vi) and document flow for epic HLD routing
  - Update excalidraw diagram and command-reference definitions
  - Update development scenarios to reflect tdk-epic-hld workflow
- **[Templates]** Update high-level design templates
  - Align data-flow, screen-flow, and requirement-overview templates with epic HLD schema
  - Update decisions-and-risks and project-and-technical-overview templates
- **[Scripts]** Update tests to align with tdk-epic-hld changes
  - Rename routing-contract test to tdk-epic-hld-routing-contract.test.ts
  - Update architecture-workflow, architecture-advisor, epic-prd, hld-requirement, and task-breakdown contract tests
- **[General]** Update primary workflow rules for epic PRD/HLD sequencing

### Removed
- **[tdk-high-level-design]** Remove deprecated high-level-design skill (was 5.8.0) in favor of tdk-epic-hld

## [1.92.0] - 2026-07-01


### Added
- **[Embedded Skills]** Added new `tdk-epic-prd` skill for epic product alignment, mapping, and child specification slice seeds.
- **[Templates]** Added epic PRD templates (`prd.md.tpl`, `open-questions.md.tpl`, `slice-map.md.tpl`, `index.md.tpl`).
- **[Scripts]** Added contract test suite for `tdk-epic-prd` (`tdk-epic-prd-skill-contract.test.ts`).

### Changed
- **[Docs]** Updated guides (document flow, command reference, English & Vietnamese epic start guides, full feature development scenario guide) to integrate the epic PRD step.
- **[Scripts]** Updated expected skill counts to 25 in contract tests for architecture advisor and boundary map.

## [1.91.0] - 2026-07-01

### Added
- **[Embedded Skills]** Added `tdk-sub-workspace-automation-recommend` skill to recommend skills and agents for a selected sub-workspace.
- **[Templates]** Added `architecture.md.tpl`, `interfaces.md.tpl`, and `engineering.md.tpl` templates.
- **[Scripts]** Added contract tests for sub-workspace docs, automation recommendations, and scaffolding.

### Changed
- **[Embedded Skills]** Streamlined sub-workspace-related skills:
  - Updated `tdk-sub-workspace-docs` to support `--sub-workspace <NAME>` and `--all` CLI flags.
  - Updated `tdk-scaffold-from-recommendation` to target sub-workspace directories.
- **[Claude Agent Config]** Streamlined `tdk-docs-writer` rules, checklist, and per-mode instructions.
- **[Scripts]** Updated expected sub-workspace documentation filenames in types.ts and updated roundtrip/docs tests.
- **[Guides]** Updated `command-reference.md`, `document-flow.md`, and greenfield scenario docs to reference the new sub-workspace automation recommendation workflow.

### Removed
- **[Embedded Skills]** Removed `tdk-recommend-automations` skill (replaced by `tdk-sub-workspace-automation-recommend`).
- **[Templates]** Removed obsolete sub-workspace templates:
  - `code-standards.md.tpl`
  - `codebase-summary.md.tpl`
  - `system-architecture.md.tpl`


## [1.90.0] - 2026-06-30

### Added
- **[tdk-workspace-layout-propose]** Added canonical workspace layout proposal skill and kept `/tdk-boundary-map` as a deprecated compatibility route.
- **[tdk-workspace-dependency-policy]** Added canonical workspace dependency policy skill and kept `/tdk-module-boundary-policy` as a deprecated compatibility route.

### Changed
- **[tdk-workflow-config-apply]** Prefer `.specify/configurations/workspace-layout/workspace-layout-proposal.json` and fall back to legacy `workspace-topology.json`.
- **[tdk-scaffold]** Updated golden-path scaffold evidence routing to use workspace layout/dependency policy names.
- **[Docs]** Updated command reference, document flow, UT usage, README, and scenario 14 for the new workspace layout/dependency policy names.


## [1.89.0] - 2026-06-30

### Added
- **[tdk-workflow-config-apply]** Added new skill to preview or apply workflow configuration patches to `.specify/.specify.json` (renamed from `tdk-workspace-topology-apply` to support a new default interactive review and apply flow).
- **[Docs]** Added new greenfield walkthrough scenario: `14-greenfield-full-start-architecture-topology.md`.

### Changed
- **[tdk-core]** Updated related skills and references to use `tdk-workflow-config-apply` instead of `tdk-workspace-topology-apply` (in `tdk-architecture-advisor`, `tdk-boundary-map`, `tdk-brownfield-start`, `tdk-greenfield-start`, and `tdk-ut-backfill-plan`).
- **[tdk-scaffold]** Updated `tdk-golden-path-scaffold` references to point to `tdk-workflow-config-apply`.
- **[tdk-utils]** Updated `tdk-module-boundary-policy` references to point to `tdk-workflow-config-apply`.
- **[Docs]** Updated command reference, document flow, and usage guides to reference the renamed `/tdk-workflow-config-apply` command and its interactive flow.
- **[Scripts]** Updated test suites and contract tests to use the renamed skill.

### Removed
- **[tdk-workspace-topology-apply]** Removed skill (renamed to `tdk-workflow-config-apply`).




## [1.88.0] - 2026-06-29

### Added
- **[tdk-specify]** Split complex workflow details into external reference files:
  - `references/input-routing-and-mode-workflow.md` (covers input parsing, mode detection, and memory validation).
  - `references/spec-generation-and-validation-workflow.md` (covers spec generation, interview gate, and quality checklist).

### Changed
- **[tdk-discovery]** Added support for `--interview` replay mode:
  - Support `/tdk-discovery <epic-id> --interview` to run interviews on existing discovery files without a brief.
  - Skips directory initialization and artifact generation during replay.
  - Validates presence of only the four required discovery files.
- **[tdk-specify]** Refactored skill structure and added replay mode:
  - Restructured `SKILL.md` to reference externalized workflows.
  - Support `/tdk-specify <id> --interview` to replay interviews on existing specifications.
- **[Docs]** Updated asset names and documentation references:
  - Renamed legacy lifecycle share graph image to `tdk-lifecycle-share-graph.png`.
  - Updated English and Vietnamese documentation, READMEs, epic start guides, and command references.
- **[Scripts]** Updated test suites to cover new specify reference paths and verify line limit constraints.

## [1.87.0] - 2026-06-29

### Added
- **[General]** Added JSON schema validation for workspace configurations (`.specify/schemas/specify.schema.json`) and referenced it in config files
- **[Scripts]** Added JSON Schema generation and directory rules config support
  - Added JSON Schema generator utility (`config-json-schema.ts`) and test suite
  - Added support for directory-based rules config (`rules.path` schema) in Zod types

### Changed
- **[Docs]** Updated installation setup guide README to document JSON format, JSON schema, and directory rules settings
- **[Skills]** **[tdk-setup-guide]** Updated topic alias reference in setup guide skill
- **[Scripts]** Refined configuration parsing and fixed test harness
  - Documented configuration schema fields with Zod `.describe()` annotations
  - Improved environment configuration loader path handling
  - Fixed TTY restoration in checkbox selector test harness

## [1.86.0] - 2026-06-28

### Added
- **[Templates]** New templates for v3 memory system including arc42 summaries, decision records, integration contracts, operations runbooks, quality requirements, glossary terms, etc.
- **[Scripts]** Added contract tests for v3 memory routing and flows.

### Changed
- **[Memory]** Upgraded memory agent and skills to support v3 memory claim extraction, binding checks, and schema layout.
- **[Configurations]** Updated existing templates with v3 metadata fields (id, status, authority, binding, related).
- **[Constitution]** Upgraded `tdk-constitution` to render project knowledge via arc42 and typed templates, and added a Legacy Root Project Docs Policy to stub/migrate legacy docs.
- **[Scripts]** Aligned existing tests with the new v3 Memory and arc42 templates.
- **[General]** Updated `obsidian-brain`, `tdk-setup-guide`, and `tdk-skill-guide` skills.

## [1.85.1] - 2026-06-28

### Changed
- **[Docs]** Updated guide organization and setup navigation:
  - Reorganized English and Vietnamese guides under `docs/*/guides/`, moved setup and scenario docs into `guides/setup` and `guides/scenarios`, and updated README, asset, and root links for the new paths and scenario count.
  - Added a Vietnamese TDK setup guide covering quick install, prerequisites, Python and Claude Code setup, plugin marketplace registration, `.specify.json` reference, optional skill dependencies, verification, file map, and troubleshooting.
  - Reworked English and Vietnamese README navigation to put setup-first paths ahead of workflow guides and point Vietnamese users to the new local setup guide instead of the English setup page.
- **[tdk-core]** Updated promote-flow skill references to `docs/en/guides/promote-convention.md` and revised sub-workspace init migration guidance to remove stale `jq`/`yq` failure wording.
- **[tdk-retro]** Updated shared consumer skill discovery to point the UT migration suffix convention at `docs/en/guides/migration-ut-rule-to-skill.md`.
- **[tdk-utils]** Updated Obsidian, setup, and skill guide paths for `docs/en/guides`, setup topics, and scenario discovery, while removing `jq`/`yq` from setup guide prerequisite checks.
- **[Scripts]** Simplified setup prerequisites to `git` and `bun`, removed `jq`/`yq` bootstrap and check-prerequisite enforcement, and updated setup/sync-docs tests and helper messages for the new guide paths.

## [1.85.0] - 2026-06-28

### Added
- **[_shared]** Added interview alignment protocol (`interview-alignment-protocol.md`) defining shared artifact-alignment procedures for discovery and specify phases.
- **[Scripts]** Added test suite `tdk-discovery-specify-interview-contract.test.ts` to verify the interview contract.

### Changed
- **[tdk-discovery]** Updated discovery skill to support optional interview mode:
  - Add optional `--interview` flag and parse to enable `INTERVIEW_DISCOVERY=true`.
  - Document 3-5 artifact-grounded interview questions covering problem, personas, MVP cutline, out-of-scope, and risks.
  - Update `discovery-output-contract.md` to reference the shared interview protocol and validation.
- **[tdk-specify]** Updated specify skill to support optional interview mode:
  - Add optional `--interview` flag and parse to enable `SPEC_INTERVIEW=true`.
  - Document 4-6 artifact-grounded interview questions covering problem, scope, impact surface, requirements, success criteria, and risks.
- **[Docs]** Updated `command-reference.md` and `epic-start-guide.md` to include interview mode information.
- **[Scripts]** Updated `tdk-discovery-skill-contract.test.ts` to check stripping of `--interview` flag.

## [1.84.0] - 2026-06-28

### Added
- **[tdk-high-level-design]** Add design lenses and optional skill routing:
  - Add built-in design lenses reference for feature-scoped checks
  - Add optional project-specific HLD skill routing reference
- **[Templates]** Add `high-level-design-skill-routing-template.tpl` for project design lens configuration
- **[Scripts]** Add `tdk-high-level-design-routing-contract.test.ts` to test HLD routing and contract rules

### Changed
- **[tdk-high-level-design]** Update high-level design skill and contract:
  - Load and validate built-in lenses and optional skill routing
  - Fold lens and advisory consumer findings into existing artifacts only
- **[Docs]** Update command reference, document flow, and full feature scenario with HLD routing info
- **[General]** Update root `README.md` to reference built-in design lenses and optional HLD routing

## [1.83.0] - 2026-06-28

### Added
- **[Memory]** Added `skills/_shared/obsidian-mcp-action-contract.md` defining the new Obsidian MCP action contract.

### Changed
- **[Embedded Skills]** Updated planning and memory query/update skills to use the new Obsidian MCP action contract:
  - `tdk-plan`: Update planning references (`gates.md`, `research-phase.md`) to use current Obsidian action examples/contract and remove legacy `smart-obsidian` specific wording.
  - `tdk-memory-query`: Update SKILL.md and flow reference to use `ToolSearch` to discover Obsidian `vault(action="list")` probe instead of legacy server info tool.
  - `tdk-memory-update`: Update SKILL.md and flow references to use Obsidian `vault` and `edit` actions with user prompt fallbacks.
- **[Claude Agent Config]** Align `tdk-memory-agent.md` instructions with the Obsidian action contract (`vault(action="search")`, `vault(action="read")`).
- **[Scripts]** Update `tdk-memory-agent-contract.test.ts` and `tdk-plan-reference-contract.test.ts` to assert correct Obsidian MCP contract usage and ensure retired smart-obsidian helpers are not used.

## [1.82.0] - 2026-06-27

### Added
- **[tdk-scaffold]** Added `tdk-golden-path-scaffold` skill to support dry-run-first golden-path scaffolding from approved workspace topology
  - Added workflow templates and output contract references
- **[Scripts]** Added contract tests `tdk-golden-path-scaffold-contract.test.ts` to verify the golden-path scaffolding

### Changed
- **[tdk-scaffold]** Updated display name, description, and default prompts to include the new golden-path scaffolding capability
- **[Docs]** Updated README, command reference, and document flow to document `/tdk-golden-path-scaffold` CLI and design contracts

## [1.81.0] - 2026-06-27

### Added
- **[tdk-utils]** Added `tdk-module-boundary-policy` skill to turn approved topology into reviewable boundary guidance and enforcement snippets
  - Added workflow templates and enforcement catalog references
  - Added contract and routing tests

### Changed
- **[tdk-core]** Refined module backfill validation to support routing through boundary policy ownership
- **[tdk-utils]** Updated skill guide to include new utility skills
- **[Docs]** Updated command reference and guide documents to include `tdk-module-boundary-policy`

## [1.80.0] - 2026-06-27

### Added
- **[Scripts]**
  - Added `apply-plan.ts`, `apply-security.ts`, and `guarded-writer.ts` to support physical apply for workspace topology.
  - Added `exit-codes.ts` utility for standardized CLI error handling.
- **[Skills]** Added `topology-apply-report.md.tpl` template to `tdk-workspace-topology-apply`.
- **[Docs]**
  - Added new English guide `epic-start-guide.md` documenting epic/child spec promotion workflow.
  - Added Vietnamese localization for `README.md`, `epic-start-guide.md`, and `promote-convention.md` under `.specify/docs/vi/`.

### Changed
- **[Skills]**
  - Bushed `tdk-workspace-topology-apply` to `5.6.0` supporting physical apply/write, plan hash verification, confirmation gate, and raw backups.
  - Updated documentation/links to point to `.specify/docs/en/` across various skills (`tdk-specify`, `tdk-task-breakdown`, `tdk-brownfield-start`, `tdk-boundary-map`, `tdk-greenfield-start`, `obsidian-brain`, `tdk-setup-guide`, `tdk-skill-guide`).
  - Refactored `consumer-skill-discovery.md` shared docs under `tdk-retro`.
- **[Scripts]**
  - Updated `deriveSpecifyConfig` to add path collision checks and confirmation finding enhancements.
  - Updated setup automations and helper paths to point to `.specify/docs/en/`.
- **[Templates]** Updated `spec-template.md.tpl`.
- **[Docs]**
  - Reorganized all English documentation and scenarios from `.specify/docs/guides/` and `.specify/docs/setup/` into `.specify/docs/en/`.
  - Updated main `.specify/docs/README.md` to reflect the reorganized folder structure and multi-language support.

## [1.79.0] - 2026-06-24

### Added
- **[Embedded Skills]** Add `tdk-boundary-map` skill for project-level workspace boundary proposal workflow.

### Changed
- **[Embedded Skills]** Update architecture workflow skills and reference materials:
  - `tdk-architecture-advisor` — points advisor output references to `/tdk-boundary-map` as subsequent route
  - `tdk-brownfield-start` — recommends `/tdk-boundary-map` after recovery evidence is reviewed
  - `tdk-greenfield-start` — recommends `/tdk-boundary-map` after architecture advisor evidence is reviewed
- **[Guides]** Update reference documentation:
  - `command-reference.md` — documents `/tdk-boundary-map` syntax and options
  - `document-flow.md` — integrates `/tdk-boundary-map` into the architecture workflow flow
- **[Scripts]** Update test coverage:
  - Add contract tests for `tdk-boundary-map` and verify foundation skill version matching

## [1.78.0] - 2026-06-24

### Added
- **[Embedded Skills]** Add new Phase 0 intake, architecture advisor, and workspace topology skills
  - `tdk-architecture-advisor` — evaluates project inception/onboarding assumptions and drafts architecture reports (options, decision, recovery)
  - `tdk-brownfield-start` — handles existing repo onboarding and evidence gathering
  - `tdk-greenfield-start` — handles new greenfield project intake and readiness questions
  - `tdk-workspace-topology-apply` — dry-runs and applies workspace topology proposals
- **[Scripts]** Implement workspace topology commands and verification harness
  - New `config topology apply` command for dry-running workspace topology patch previews
  - Workspace topology schema definitions and helper utilities for patch generation
  - Unit tests validating the new topology-apply logic and intake/architecture workflow contracts
- **[Guides]** Update documentation for Phase 0 integration
  - `command-reference.md` — documents the four new Phase 0 commands (`/tdk-greenfield-start`, `/tdk-brownfield-start`, `/tdk-architecture-advisor`, and `/tdk-workspace-topology-apply`)
  - `document-flow.md` — includes intake, architecture, and topology proposal flows in the Phase 0 flowcharts and artifact matrix

## [1.77.3] - 2026-06-24

### Changed
- **[Scripts]** Support internal shared skills and improve TOML escaping in Codex integration
  - Skip internal shared skill `SKILL.md` entrypoint files during conversion and installation.
  - Escape backslashes in multiline developer instructions when generating Codex TOML configs.
  - Preserve leading underscores for internal skill target paths.
- **[Docs]** Update README and command reference to document that `_shared` skill directory entrypoints are not installed as loadable Codex skills.

### Removed
- **[tdk-retro]** Remove the `_shared` internal skill's `SKILL.md` entrypoint as it is no longer emitted as a loadable Codex skill.

## [1.77.2] - 2026-06-24

### Changed
- **[Guides]** Updated several guide documents for TDK improvements.
- **[Scripts]** Transition Codex slug normalization to kebab-case and update tools
  - Modified `flat-claude-adapter.ts` and related test files.
  - Update `toCodexSlug` to use hyphens instead of underscores
  - Support rewriting legacy underscore-based prefixes in `rewriteCodexSlugPrefix` and `rewriteCodexGeneratedText`
  - Update harness, mapper, plan, and convert-flat tests to reflect kebab-case slugging

## [1.77.1] - 2026-06-21

### Changed
- **[tdk-discovery]** Add error recovery guidance and expand templates with explicit instructions
  - Introduce error recovery situations table to guide resolution of vague briefs or existing directories
  - Support depth auto-detection based on brief length
  - Clarify allowed in-section additions (MoSCoW tags, skip-justification notes) in discovery output contract
  - Expand templates (index, mvp-scope, personas, problem) with explicit cutline instructions, advisory checklist notes, and open-questions justification

## [1.77.0] - 2026-06-21

### Added
- **[Scripts]** Contract tests for HLD and tdk-specify discovery integration
  - `tdk-hld-requirement-overview-reference-contract.test.ts` — verifies requirement-overview stays reference-first
  - `tdk-specify-discovery-cleanup-contract.test.ts` — verifies discovery is optional context, not copied into spec

### Changed
- **[tdk-high-level-design]** Reframe `requirement-overview.md` as reference-first design context instead of PRD restatement; clarify HLD enriches existing spec requirements without becoming a second requirement source
- **[tdk-specify]** Add discovery-aware guidance: reference `discovery/` artifacts in §1 and §4 instead of copying prose; prevent discovery content from leaking into UR-*/FR-*/SC-* IDs
- **[tdk-constitution]** Sync codex mirror version (4.1.0 → 5.4.0)
- **[tdk-task-breakdown]** Sync codex mirror version (5.3.0 → 5.4.0); preserve downstream citation authority (HLD never becomes citation source)
- **[Templates]** Update HLD and spec templates for reference-first design context
  - `requirement-overview.md.tpl` — replace PRD restatement placeholders with source-pointer placeholders
  - `index.md.tpl` — update artifact table to "Source references, covered IDs, design implications"
  - `spec-template.md.tpl` — add altitude boundary comment and discovery-aware hints for §1/§4

## [1.76.0] - 2026-06-21

### Added
- **[tdk-core]** Add `/tdk-discovery <epic-id> <brief|file> [--force]` skill: EPIC-ONLY v1 context discovery entry point that creates `problem.md`, `personas.md`, `mvp-scope.md`, and `index.md` under `{FEATURE_DIR}/discovery/` before `/tdk-specify`. Tracker-neutral and context-only — does not mint requirement IDs.
  - Adds `references/discovery-output-contract.md` (allowed output shape, per-artifact sections, forbidden outputs, product-level signals)
  - Adds 4 discovery templates: `problem.md.tpl`, `personas.md.tpl`, `mvp-scope.md.tpl`, `index.md.tpl`
- **[Templates]** Add `product-context.md.tpl` project knowledge template with AUTO-GEN sections for market context, business model, audience/personas, competitive context, product constraints, and open questions
- **[Scripts]** Add contract test suites
  - `tdk-discovery-skill-contract.test.ts` — validates epic-only boundary, context-only guarantees, tracker-neutrality, and template existence
  - `tdk-constitution-product-context-contract.test.ts` — verifies product-context rendering as constitution-owned artifact with marker-safe template
  - `tdk-specify-discovery-first-contract.test.ts` — asserts spec.md-based duplicate guard and optional discovery/index.md context loading

### Changed
- **[tdk-core]** `tdk-constitution`: render `product-context.md` as a constitution-owned project knowledge artifact; add product-level authority separation from epic discovery (version 4.0.0 → 4.1.0)
- **[tdk-core]** `tdk-specify`: support discovery-first feature directories by reading `discovery/index.md` as optional context and guarding duplicate specs by `spec.md` existence instead of any feature directory content
- **[Guides]** Document discovery phase and product-context across guides
  - `command-reference.md`: add discovery command entry and usage tip
  - `document-flow.md`: add discovery phase to document lifecycle
  - `01-full-feature-development.md`: integrate discovery as optional epic-level step
  - `07-project-setup-constitution.md`: add `product-context.md` to knowledge artifacts list
- **[General]** `tdk-primary-workflow.md`: add discovery vs specify routing guidance and high-level-design vs plan disambiguation
- **[Scripts]** `templates-roundtrip.test.ts`: include `product-context.md.tpl` in template roundtrip coverage

## [1.75.0] - 2026-06-21

### Added
- **[tdk-core]** Add `/tdk-high-level-design <id> [--greenfield] [--force]` skill: generates six approval-level high-level design artifacts under `high-level-design/` from a clarified spec, between `/tdk-clarify` and `/tdk-task-breakdown` for greenfield features.
  - Enforces the `## 9. Unresolved Questions` gate before any write; `--force` overwrites the existing directory but never bypasses the gate.
  - Adds `references/high-level-design-output-contract.md` (six artifacts, spec-section to artifact mapping, enrich-only citation rules, design-detail-as-assumed, greenfield rules).
- **[Templates]** Add `templates/high-level-design/` with six artifact templates (`index`, `requirement-overview`, `project-and-technical-overview`, `data-flow`, `screen-flow`, `decisions-and-risks`); `data-flow` and `screen-flow` reuse the memory flow/screen-flow table shapes.

### Changed
- **[tdk-task-breakdown]** Optionally read `high-level-design/` as enrichment context when present (new Step 1.5); behavior is unchanged when absent and citations remain `UR-*`/`FR-*`/`SC-*` from the spec. Bumped to 5.2.2.
- **[Guides]** Document the high-level-design stage in `command-reference.md`, `scenarios/01-full-feature-development.md`, `document-flow.md`, and the `README.md` lifecycle/skill count; the stage is marked optional and backward-compatible.

## [1.74.0] - 2026-06-21

### Added
- **[Guides]** Added [promote-convention.md](file:///home/vinhuwsl/1_cowork/0_personal/tdk-builder/projects/tdk/.specify/docs/guides/promote-convention.md) guide specifying sizing rules and manual flow for promoting work-items to child specs
- **[Scripts]** Added test suites [spec-template-frontmatter-contract.test.ts](file:///home/vinhuwsl/1_cowork/0_personal/tdk-builder/projects/tdk/.specify/scripts/ts/tests/spec-template-frontmatter-contract.test.ts) and [setup-plan-parent-spec-link.test.ts](file:///home/vinhuwsl/1_cowork/0_personal/tdk-builder/projects/tdk/.specify/scripts/ts/tests/setup-plan-parent-spec-link.test.ts) to enforce spec YAML frontmatter schema and link integrity

### Changed
- **[tdk-specify]** Instruct agent to emit YAML frontmatter at the top of the spec including `title`, `status`, `branch`, `created`, `input`, `memory_context_loaded`, and `schema_version: 1`, and support promote link fields (`parent_spec`, `promoted_from`)
- **[tdk-task-breakdown]** Document work-item promotion and regeneration rules
  - Add guidance on promoting large work-items to child specs instead of tracking as flat tasks, and document the promoted task row status column format (`promoted -> <child-id>`)
  - Enforce preservation of promoted tasks and their markers during task-breakdown regeneration
- **[Guides]** Updated [document-flow.md](file:///home/vinhuwsl/1_cowork/0_personal/tdk-builder/projects/tdk/.specify/docs/guides/document-flow.md) to reference the new promote-convention guide for Phase 0
- **[Scripts]** Add plan-setup integrity validation and expand tests
  - Update plan setup command ([setup-plan.ts](file:///home/vinhuwsl/1_cowork/0_personal/tdk-builder/projects/tdk/.specify/scripts/ts/src/commands/util/setup-plan.ts)) to validate declared `parent_spec` link integrity and stop with a loud error if parent spec.md is missing or invalid
  - Update [tdk-task-breakdown-skill-contract.test.ts](file:///home/vinhuwsl/1_cowork/0_personal/tdk-builder/projects/tdk/.specify/scripts/ts/tests/tdk-task-breakdown-skill-contract.test.ts) to assert coverage of promoted status column, markers, and demote checklists
- **[Templates]** Migrate [spec-template.md.tpl](file:///home/vinhuwsl/1_cowork/0_personal/tdk-builder/projects/tdk/.specify/templates/spec-template.md.tpl) to use standard YAML frontmatter block for metadata instead of inline bold-header metadata lines, and add placeholder/commented fields for `parent_spec` and `promoted_from` links

## [1.73.0] - 2026-06-20

### Added
- **[General]** Added TDK primary workflow routing rules to document canonical order and routing of TDK developer workflow intent to corresponding TDK skills.

## [1.72.0] - 2026-06-17

### Added
- **[tdk-core]** Add `/tdk-task-breakdown <id>` for portable Markdown work-item generation from clarified specs.
  - Writes `tasks-breakdown/index.md` and `tasks-breakdown/task-NNN-*.md` only.
  - Strict-blocks when `spec.md ## 9. Unresolved Questions` is not `None`.
  - Keeps GitHub, GitLab, Backlog, Jira, and other tracker issue creation consumer-owned.
- **[Scripts]** Add `tdk-task-breakdown-skill-contract.test.ts` to protect the task breakdown skill contract.
- **[Guides]** Document optional task breakdown in README, command reference, document flow, and full feature scenario.

### Changed
- **[tdk-core]** Bump plugin metadata to `5.2.0` and regenerate Codex package artifacts.

## [1.71.0] - 2026-06-17

### Added
- **[Skills]** Add reference documentation for tdk-implement phase routing
  - Add `routing-preflight.md` outlining preflight delegate checks
  - Add `phase-execution.md` and `project-and-phase-contract.md` contracts
- **[Scripts]** Add `tdk-implement-skill-routing-contract.test.ts` to validate routing preflight behavior

### Changed
- **[Skills]** Refactor tdk-implement execution workflow
  - Update `SKILL.md` to run read-only routing preflight before executing phases
  - Require internal references to be resolved relative to `SKILL_BASE_DIR` and reject `<!-- DO NOT LOAD` stub files
- **[Scripts]** Align existing contract tests (CWD independence, status preflight, phase selection) with updated routing contracts

## [1.70.0] - 2026-06-17

### Added
- **[tdk-memory]** Added new `tdk-memory-agent` agent to handle unified memory validation and loading.
- **[Scripts]** Added contract tests for the new `tdk-memory-agent`.

### Changed
- **[tdk-core]** Updated core skills to integrate with the new `tdk-memory-agent` validation mode:
  - Updated `tdk-specify` to run memory validation and handle business-conflict resolutions
  - Updated `tdk-clarify` to parse the Guardian Report and generate clarification questions
  - Updated `tdk-analyze` to write Guardian Report findings to the analysis report
  - Updated `tdk-plan` to run the new agent in Phase 0.guardian and Step 0.memory
- **[tdk-memory]** Updated `tdk-memory-update` requirements to remove the deleted preload skill.
- **[Scripts]** Updated test harness for legacy tree removal and prefix transforms.

### Removed
- **[tdk-memory]** Removed legacy memory components:
  - `memory-guardian` agent (was 0.1.2)
  - `tdk-memory-preload` skill (was 0.0.8)

## [1.69.0] - 2026-06-15

### Added
- **[General]**
  - Add `.claude-plugin/interface.json` to classic plugins (`tdk-core`, `tdk-memory`, `tdk-retro`, `tdk-scaffold`, `tdk-test-api`, `tdk-utils`) to support new interface protocols
  - Distribute preconverted Codex packages under `.specify/codex-plugins/` for all plugins
- **[Scripts]**
  - Add `harness convert` command to transform classic source plugins into OpenAI Codex layout packages under `.specify/codex-plugins/`
  - Add `harness install --harness codex` to install and verify packages from `.specify/codex-plugins/` into `.agents/skills/` and `.codex/`
  - Add Codex convert-flat command to migrate flat `.claude/` trees into additive Codex targets
  - Add comprehensive end-to-end and unit test coverage for Codex conversion, installation, target mapping, and distribution
- **[Guides]** Document the maintainer `harness convert` command and consumer `harness install --harness codex` commands in `command-reference.md`

### Changed
- **[Scripts]** Extend manifest compute CLI to support scanning and writing manifests for both classic `.specify/plugins/` and Codex `.specify/codex-plugins/` roots

## [1.68.0] - 2026-06-14

### Added
- **[Scripts]**
  - Add `harness convert-flat` to migrate an existing flat `.claude/` tree into additive Codex `.codex/` and `.agents/skills/` outputs without mutating the source tree
  - Add Codex reconcile and output writer modules that generate managed targets, merge `config.toml` and `hooks.json`, and record ownership in the harness install manifest
  - Add harness tests for Codex target mapping, flat Claude inventory conversion, migration reporting, reconcile planning, and output generation

### Changed
- **[Guides]** Document `harness install` and `harness convert-flat`, including additive migration behavior, conflict handling, and `--force` semantics
- **[Scripts]**
  - Harden harness writes with atomic replacement, post-write checksum verification, and harness-specific manifest loading for Codex installs
  - Extend target path and prefix rewrite safeguards so Codex-managed paths stay bounded to `.codex/` and `.agents/skills/`, while mapped `.specify/plugins/...` references and standalone brand tokens are rewritten consistently

## [1.67.1] - 2026-06-14

### Changed
- **[General]** Refresh the plugin inventory hash for the updated scaffold skill content
- **[Embedded Skills]** Clarify the scaffold skill prerequisite wording to refer to the installed scaffold plugin rather than a literal path check
- **[Scripts]** Prefix transform now rewrites standalone brand words and placeholder plugin paths before install-time checks
  - Rewrite `tdk` and `TDK` brand tokens using the configured target prefix
  - Preserve runtime placeholders while converting trailing-slash skill and agent paths into the flat install layout
  - Extend harness coverage for brand-word rewrites, placeholder refs, and trailing-slash path handling

## [1.67.0] - 2026-06-14

### Added
- **[Scripts]** Added Codex migration and compatibility transform modules for harness and hook assets
  - New `agent-to-codex-toml.ts` exports `convertAgentToCodexToml` and `buildCodexConfigEntry`, including model/toml mapping + sandbox derivation
  - New `codex-capabilities.ts` introduces Codex event capability tables, version detection utilities, and event support metadata
  - New `codex-hook-wrapper.ts` generates deny-aware hook wrapper scripts with event-level scrub rules and JSON passthrough behavior
  - New `codex-slug.ts` provides deterministic slug generation with safe Unicode normalization and hashing fallback
  - New `command-to-codex-skill.ts` adds command-to-skill conversion helpers with metadata validation and warning reporting
  - New `config-toml-merge.ts` and `features-flag-block.ts` add Codex `config.toml` merge helpers and managed `[features]` block synthesis
  - New `hooks-json-fragment.ts` builds Codex `hooks.json` fragments with managed wrapper resolution and origin metadata
  - New `index.ts` + `model-taxonomy.ts`/`model-taxonomy.json` introduce Codex model taxonomy wiring for the migration pipeline
- **[Scripts]** Added comprehensive harness transform tests for new Codex conversion and compatibility behavior
  - `agent-to-codex-toml.test.ts`
  - `codex-capabilities.test.ts`
  - `codex-hook-wrapper.test.ts`
  - `output-writer-primitives.test.ts`
  - `purity-invariant.test.ts`

## [1.66.0] - 2026-06-14

### Added
- **[Scripts]** New `checkbox-prompt.ts` module — extracts reusable checkbox picker logic (`selectFromCheckbox`, `canUseCheckboxPrompt`) with configurable title/hint/messages, decoupled from plugin-specific copy
- **[Scripts]** `selectHarnessInteractively()` added to `prompt.ts` for interactive harness selection via checkbox picker
- **[Scripts]** New test files covering harness install CLI behavior, picker seam, prefix-transform settings signature, and prompt helpers
  - `cli-harness-select.test.ts` — omitted/codex-only/combined harness scenarios
  - `harness-select-picker.test.ts` — mock.module picker seam for checkbox-capable TTY
  - `prefix-transform-segment-rewrite.test.ts` — settings-based `transformTextContent` signature
  - `prompt.test.ts` — `selectPluginsInteractively` and `selectHarnessInteractively`

### Changed
- **[Scripts]** `install.ts` — `--harness` option made optional; TTY-capable terminals show interactive checkbox picker; codex harness emits "coming soon" notice on stderr and exits 0 without installing
- **[Scripts]** `prefix-transform.ts` — refactored to `PrefixTransformSettings`-based signature; blanket-rewrite uses lookbehind to avoid hyphen-infix token rewrites; `claudeTargetMapper` handles `.specify/plugins/...` segment conversion
- **[Scripts]** `hook-merge.ts` — added `prefixSettings: PrefixTransformSettings` parameter replacing raw rewriteMap for hook-body text transforms
- **[Scripts]** `install-plan.ts` — passes `PrefixTransformSettings` to `transformFileContent` and `buildHookMerge`; uses identity settings (equal prefixes) when hooks/text rewrite is disabled
- **[Scripts]** Tests updated for `defaultPrefixSettings` fixture, hooks rewrite on/off coverage, and prefix migration scenarios

## [1.65.0] - 2026-06-13

### Added
- **[Scripts]**
  - Added `.specify/scripts/ts/tests/commands/plan-env-parser-resolution.test.ts` to validate parser-script candidate resolution order in `plan-env.ts`
  - Added `.specify/scripts/ts/tests/skill-body-portability.test.ts` regression test to reject forbidden `/ck:` and `plans/` references in source skill/agent bodies

### Changed
- **[Scripts]** `plan-env.ts` now resolves parser scripts from source, installed default, and custom `*-test-api-plan` plugin paths (deterministic candidate order)
- **[Skills]** Updated `tdk-sub-workspace-docs` skill documentation to remove a legacy pre-check step and clarify generated artifacts and error-handling expectations
- **[General]** Regenerated `.specify/plugins/manifest.json` with updated file hashes and timestamp

## [1.64.0] - 2026-06-13

### Added
- **[tdk-core]** Added `constitution.md.tpl` bootstrap template for `/tdk-constitution --init` project initialization
- **[Templates]** New `project-docs/` template suite: `project-overview-prd.md.tpl`, `system-architecture.md.tpl`, `project-roadmap.md.tpl`, `README.md.tpl`
- **[Scripts]** New `project-init-authority-contract.test.ts` — contract test verifying tdk-docs removal and sub-workspace docs preservation

### Changed
- **[tdk-core/tdk-constitution]** Major revamp: added `--init <brief|file>` branch — bootstraps `.specify/memory/`, renders project-knowledge artifacts (PRD, roadmap, architecture) from constitution authority; updated skill description and execution flow
- **[tdk-retro]** Refactored project-root resolution across `_shared/script-command-contract.md` and `tdk-retro-collect/SKILL.md`: replaced env-var/git discovery with explicit agent-provided argument; updated `tdk-retro-apply`, `tdk-retro-propose` accordingly
- **[Scripts]** Added `memoryPath` to `ConfigResult` and `SpecifyConfigSchema`; defaults to `.specify/memory`
- **[Templates]** Updated `sub-workspace-docs/` templates: README, code-standards, codebase-summary, system-architecture
- **[Guides]** Updated `command-reference.md` with `--init` flag; updated scenario 07 for `--init` mode; minor `speckit-setup-guide.md` doc reference rename
- **[Docs]** Updated README skill count 17→16

### Removed
- **[tdk-core]** Removed `tdk-ut-backfill-auto` skill
- **[tdk-core]** Removed `tdk-ut-backfill-impl` skill

## [1.63.5] - 2026-06-12

### Changed
- **[Skills]** `tdk-plan/handle-existing-plan.md` — replace Bun eval snippet with CLI wrapper call for dependency validation; add note prohibiting `bun -e`/`bun --eval` for this check
- **[Scripts]** Added `--validate-deps` flag to `parse-phases-table` CLI
  - `parse-phases-table.ts`: expose `--validate-deps` flag running `validateDependencies` inline
  - `parse-phases-table-cli.test.ts`: two new tests for `--validate-deps` (valid plan → no errors; forward-ref → error)
  - `tdk-plan-reference-contract.test.ts`: assert reference doc uses CLI wrapper, not Bun eval, for dep validation

## [1.63.4] - 2026-06-11

### Changed
- **[Setup]** Moved Python bootstrap runtime script from docs to shipped runtime path: `.specify/scripts/bash/setup-python-venv.sh`, updated setup step and docs references.
- **[Setup]** `config-detect` now distinguishes invalid config (`.specify/.specify.json`) with the concrete validation message from `detect-config.ts`; missing config now returns `SKIP` with actionable guidance.
- **[Setup]** Canonicalized distribution to bash `distribute.sh` fallback rules and removed retired Python distributor implementation (`sync-distribute-common-files.py` + `sync-config.yaml`) from `tdk-distribute`.
- **[Setup]** Added `.specify/docs/setup/` to the distributed include set so setup guides are available on downstream setup targets.
- **[Docs / Skills]** Updated `tdk-distribute` SKILL docs (both `.claude/` and `.agents/` copies) to document the bash-distributor flow.
- **[Versioning]** Bumped marketplace metadata to `1.63.4`; existing consumers should redistribute to receive the layout and script-path fix.

## [1.63.3] - 2026-06-09

### Added
- **[Scripts]** New `target-relative-path.ts` utility module — POSIX-safe path helpers (`normalizeTargetRelativePath`, `assertSafeClaudeTargetRelativePath`, `posixTargetPath`) replacing OS-separator-dependent `path.join` calls across the harness

### Changed
- **[Scripts]** Harness path normalization refactor: 9 files (`claude-target-mapper`, `file-write-plan`, `hook-merge`, `install-plan`, `install-writer`, `legacy-hooks-json-cleanup`, `manifest-store`, `prefix-transform`, `runtime-asset-transform`) now use posix-safe path utils — eliminates Windows backslash variance; adds `.claude/` boundary enforcement on manifest load; 8 test files updated
- **[tdk-core]** Project root resolution: 11 skills (`tdk-analyze`, `tdk-checklist`, `tdk-clarify`, `tdk-config-diff`, `tdk-config-index`, `tdk-config-sync`, `tdk-implement`, `tdk-plan`, `tdk-status`, `tdk-sub-workspace-docs`, `tdk-ut-backfill-plan`) replace `$CLAUDE_PROJECT_DIR`-based script invocation with `<agent-resolved-project-root>` / `bash -lc` pattern — agent resolves project root from harness context, not a fragile env-var chain
- **[tdk-utils]** Project root resolution: `tdk-load-project-context`, `tdk-scout`, `tdk-setup-guide` skills adopt same `<agent-resolved-project-root>` pattern

## [1.63.2] - 2026-06-08

### Changed
- **[Scripts]** Fixed harness prefix-transform and install-plan bugs for custom-prefix installs
  - `prefix-transform.ts`: Protect `.specify/plugins/…` source paths from rewriting during text transforms; fix `mapTargetPath` to rewrite `.claude/scripts/` and `.claude/hooks/` directory names; include plugin name itself in rewrite name set; extract `transformUnprotectedText` helper
  - `install-plan.ts`: Fix transformation order so runtime-asset resolution runs before prefix rewriting; pass full plugin catalog (`rewritePlugins`) instead of filtered selection to `buildPrefixRewriteMap` for correct cross-plugin content rewriting
  - `install.ts`: Discover and pass `rewritePlugins` catalog to `buildClaudeInstallPlan`
  - `plugin-discovery.ts`: Add `discoverPrefixRewritePlugins` export to load full manifest plugin catalog for prefix-rewrite scope
  - `hook-merge.ts`: Fix `rewriteHookHandler` to use transformed plugin id (from `rewriteMap`) rather than original id for hook command root directory
  - `types.ts`: Add optional `rewritePlugins?: DiscoveredPlugin[]` field to `BuildPlanInput`
  - Tests: Add comprehensive coverage in `hook-merge.test.ts`, `install-plan.test.ts`, `prefix-transform.test.ts`, `runtime-asset-transform.test.ts`, and `runtime-asset-transform-regression.test.ts`

## [1.63.1] - 2026-06-08

### Changed
- **[tdk-core / tdk-plan]** Enforce exact-path reads for `plan-skill-routing.md` across skill-routing, red-team, and validate workflows
  - `skill-routing.md`: Added explicit `ROUTING_FILE` resolution steps; prohibit Search/Grep/Glob for absence checks that can return false negatives
  - `red-team-workflow.md`: Always resolve exact `ROUTING_FILE = {docs.path}/custom-workflow/plan-skill-routing.md` path before inline load
  - `validate-workflow.md`: Use exact-path resolution for skill routing load; assess phase skill assignments
  - `SKILL.md`: Skip interactive missing-file AskUserQuestion/create flow when `--red-team`/`--validate` flags active
- **[Scripts]** Added contract test asserting exact-path read requirement for `plan-skill-routing.md` in `tdk-plan-reference-contract.test.ts`

## [1.63.0] - 2026-06-07

### Added
- **[Scripts]** Runtime asset transform module and tests
  - `runtime-asset-transform.ts`: harness module that resolves `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_SKILL_DIR}` references to absolute installed paths at install time via `buildRuntimeAssetMap` / `transformRuntimeAssetContent`
  - `runtime-asset-transform.test.ts` + `runtime-asset-transform-regression.test.ts`: unit and regression tests

### Changed
- **[Scripts]** Refactored `install-plan.ts` to delegate runtime path resolution to the new `runtime-asset-transform` module (`buildRuntimeAssetMap`, `transformRuntimeAssetContent`)
- **[tdk-memory]** Fixed skill script path references across tdk-memory-changelog, tdk-memory-checksum, tdk-memory-init, tdk-memory-update — replaced hardcoded `.specify/plugins/tdk-memory/` paths with `${CLAUDE_PLUGIN_ROOT}` in SKILL.md and reference files
- **[tdk-utils]** Fixed skill script path references in brainstorming and shard-doc — replaced hardcoded `.claude/skills/` paths with `${CLAUDE_SKILL_DIR}` in SKILL.md and reference docs

## [1.62.5] - 2026-06-07

### Added
- **[Scripts]** Harness install: 4 new modules extending the install subsystem
  - `claude-target-mapper.ts` — `HarnessTargetMapper` abstraction + `claudeTargetMapper` impl; decouples target path resolution from plugin-discovery
  - `install-settings-paths.ts` — Secure path validation: symlink ancestor detection, protected root/file guards, `validateContainedNoFollowPath`, `validateSafeSegment`
  - `install-settings.ts` — Install settings persistence (v1 schema via zod): `loadInstallSettings`, `resolveClaudeSettings`, prefix normalization, multi-harness config
  - `prefix-transform.ts` — Prefix rewrite/transform engine for skill/agent/command names in target paths, file text content, and hook declarations
- **[Scripts]** Harness install: 4 new test files
  - `cli-settings-flow.test.ts` — End-to-end CLI settings flow
  - `install-settings.test.ts` — Install settings load/save/resolve
  - `manifest-store-migration.test.ts` — Legacy → per-harness manifest migration
  - `prefix-transform.test.ts` — Prefix transform logic

### Changed
- **[Scripts]** Harness install: extended existing modules with prefix transform, install settings integration, and per-harness manifests
  - `types.ts` — `HarnessName` adds `'codex'`; new `PrefixMigrationPlan`, `TransformedPluginFile` types; extended `PlannedWrite`, `InstallPlan`, `BuildPlanInput`, `ApplyResult`
  - `install.ts` — `--prefix` / `--migrate-prefix` CLI options; interactive prefix prompt; settings saved post-apply
  - `manifest-store.ts` — Per-harness manifest path (`harness-install/{harness}.json`) with legacy fallback
  - `install-plan.ts` — Source byte verification, prefix transform pipeline, duplicate target collision detection
  - `install-writer.ts` — Writes transformed content; persists install settings; migration journal output
  - `plugin-discovery.ts` — Delegates target path resolution to `claudeTargetMapper`
  - `checksum.ts` — Added `sha256Buffer`; `hook-merge.ts` passes rewrite map + hook checksums through
  - `render.ts` — Display updates for new plan fields
  - Updated tests: `install-plan.test.ts`, `install-writer.test.ts`, `fixtures.ts`

## [1.62.4] - 2026-06-06

### Added
- **[Scripts]** Harness install: new modules extracted from `install-plan.ts` and `hook-merge.ts` for cleaner separation of concerns
  - `file-write-plan.ts` — `classifyFile` logic for file write planning (path-traversal, symlink, directory-conflict, unmanaged target, managed drift detection)
  - `hook-path-rewrite.ts` — hook handler path rewriting for all hook types (`command`, `http`, `mcp_tool`, `prompt`, `agent`); validates and rewrites `${CLAUDE_PLUGIN_ROOT}/hooks/` and `${CLAUDE_PLUGIN_ROOT}/scripts/` references in any field
  - `hook-reconcile.ts` — hook key management and add/remove operations (`managedHookKey`, `addHook`, `removeHook`, `actualHookKeys`)
  - `legacy-hooks-json-cleanup.ts` — detects and plans removal of stale `hooks.json` files left over from old plugin installations under `.claude/hooks/`

### Changed
- **[Scripts]** `hook-merge.ts`: major refactor using new hook-path-rewrite and hook-reconcile modules
  - All hook types (`command`, `http`, `mcp_tool`, `prompt`, `agent`) now supported in settings merge (previously only `command`)
  - Hook identity uses normalized full handler JSON instead of command string only
  - `buildHookMerge` now returns `settingsChanged: boolean` — callers can skip writes when settings are unchanged
  - Plugin hooks processed in sorted order for deterministic output
- **[Scripts]** `collisions.ts`: added `unmanaged-stale-hooks-json-cleanup` collision kind for legacy hooks.json detection
- **[Scripts]** `install-plan.ts`: delegates file classification to `file-write-plan.ts`; integrates legacy hooks.json cleanup planning
- **[Scripts]** Test suite expanded: multi-plugin manifest fixtures, non-command hook type coverage, path rewriting validation, install-writer scenarios
- **[Docs]** `README.md`: clarified that hook scripts are installed under plugin-scoped paths (`.claude/hooks/<plugin>/`) and `hooks.json` files are source declarations only

## [1.62.3] - 2026-06-06

### Added
- **[Scripts]** `collisions.ts` — new module with `blockingCollisions` / `isPromptableCollision` helpers to separate promptable from hard-blocking collision entries

### Changed
- **[Scripts]** Harness install: unmanaged target files now trigger an interactive overwrite prompt instead of a hard block
  - `install-plan.ts`: unmanaged target collision now produces both a `write` and a `prompt` entry (previously collision-only)
  - `install-writer.ts`: uses `blockingCollisions` helper; `--yes` no longer approves unmanaged target overwrites; renamed `approveDrift` → `approveOverwrite`
  - `install.ts`: dry-run exit code now uses `blockingCollisions`; renamed `confirmDriftOverwrite` → `confirmOverwrite`
  - `render.ts`: added separate Prompts section in plan output; Blockers section now only shows non-promptable collisions
  - `types.ts`: extended `RequiredPrompt.type` to include `'unmanaged-target-overwrite'`; renamed `approveDrift` → `approveOverwrite` in `ApplyOptions`
  - `prompt.ts`: added interactive checkbox plugin selector (raw mode, Up/Down/j/k navigation, Space toggle, `a` to select/clear all, Enter confirm, Esc cancel)
  - Tests: added coverage for interactive overwrite approval, `--yes` rejection of unmanaged targets, and dry-run prompt display

## [1.62.2] - 2026-06-06

### Added
- **[Scripts]** `agent-output.ts` utility with `writeAgentJson`, `formatAgentJson`, `writeStderrLine` for standardized compact JSON stdout
  - `src/utils/agent-output.ts` — core utility
  - `tests/utils/agent-output.test.ts` — unit tests

### Changed
- **[Scripts]** Migrated all agent-facing CLI commands from `console.log(JSON.stringify(..., null, 2))` to `writeAgentJson()` for consistent compact single-line JSON output
  - `commands/config/diff.ts`, `commands/config/index.ts`
  - `commands/detect-config.ts`, `commands/feature/status.ts`, `commands/manifest/compute.ts`
  - `commands/scout/index.ts`, `commands/sub-workspace/docs.ts`
  - `commands/test-api/codegen-env.ts`, `plan-env.ts`, `testcase-env.ts`
  - `commands/ut/backfill/auto.ts`, `impl.ts`, `plan.ts`
  - `commands/util/check-prerequisites.ts`, `parse-phases-table.ts`, `plan-prose-validator.ts`, `plan-status-validator.ts`, `scan-cross-plan-deps.ts`, `setup-plan.ts`, `spec-plan-drift.ts`, `sync-docs-helpers/sync-modes.ts`
  - `lib/auto-gen-markers-cli.ts`, `utils/index.ts`, `utils/json-field.ts`
  - Tests updated with compact JSON format assertions

## [1.62.1] - 2026-06-06

### Changed

- **[tdk-plan]** `USER_CONTENT` support and portable script invocations
  - `/tdk-plan <id> [content] [flags]` accepts freeform content after `TASK_ID`; routed as planning instruction (`default`/`--fast`/`--hard`), review focus (`--red-team`), or validation focus (`--validate`)
  - Replaced fragile `cd $CLAUDE_PROJECT_DIR/.specify/scripts/ts` pattern with portable `PROJECT_DIR` resolver (`CLAUDE_PROJECT_DIR → GITHUB_WORKSPACE → git rev-parse`) across SKILL.md and all 6 reference files
  - `modes.md`: added USER_CONTENT routing table, `<TASK_ID> <content>` dispatch examples, and STOP cases for `--foo=bar` / `--phase=02` patterns
  - `red-team-workflow.md`: `USER_CONTENT` injected as review focus in every reviewer prompt
  - `validate-workflow.md`: `USER_CONTENT` biases question selection; focus logged in Validation Log header
- **[Scripts]** Added tdk-plan CWD-independent contract tests with `expectNoFragilePlanCommand` helper and USER_CONTENT mode-routing tests
- **[Guides]** Updated `/tdk-plan` syntax from `<id>` to `<id> [content] [flags]` with per-mode routing note

## [1.62.0] - 2026-06-05

### Added
- **[Scripts]** Contract test `tdk-implement-phase-selection-contract.test.ts` asserting parse-before-validate ordering and `--phase NN` / `--phase=NN` behaviors

### Changed
- **[tdk-core]** `tdk-implement` skill: add `--phase NN` / `--phase=NN` single-phase selection mode; Step 0 split into parse (Step 0) + validate (Step 0.1) + load-context (Step 0.2); new Step 5 `Resolve Target Rows`; `phaseByNumber` map replaces index-based blocker lookup; dependency checks in selected mode do not auto-run missing blockers; downstream steps renumbered accordingly
- **[Guides]** Updated command-reference, document-flow, evolution-comparison, migration-ut-rule-to-skill, scenarios 01/02/04/05/06/11, and tdk-ut-backfill-skills-usage to reflect `--phase NN` flag, new step numbering, and Status-column wording

## [1.61.1] - 2026-06-03

### Changed
- **[tdk-core]** Align existing-plan follow-up phase generation with the standard phase-file contract
  - Replaced the legacy follow-up phase template with YAML frontmatter, context links, success criteria, risk, security, next-step, and unresolved-question sections.
  - Added tests that validate frontmatter parsing, placeholder substitution, quoted titles, required section order, and removal of the legacy bold status block.
- **[Scripts]** Extend handle-existing-plan path-convention tests to cover phase template structure and YAML validity.

## [1.61.0] - 2026-06-02

### Added
- **[Scripts]** Add `spec-plan-drift` utility suite for deterministic spec-plan drift detection
  - `spec-plan-drift.ts` — CLI entry point; reads spec.md, plan.md, and canonical phase files; outputs structured JSON drift findings
  - `spec-plan-drift-model.ts` — Type definitions, severity/type ranks, question IDs, and action option mappings
  - `spec-plan-drift-markdown.ts` — Markdown parsing utilities (parseSpec, alignPlanPhases, matchesRequirement, extractEntityTerms)
  - `spec-plan-drift.test.ts` — Test coverage for drift detection logic

### Changed
- **[tdk-plan]** Extend validation workflow and question framework with spec-plan drift preflight
  - `validate-workflow.md`: add drift preflight step (run `spec-plan-drift.ts` before questions), persist drift rows to `#### Spec-Plan Drift Preflight` table, reuse persisted rows on resume, update file paths to canonical `phases/phase-NN-*.md`
  - `validate-question-framework.md`: document all 5 drift question types with action options, remove fixed 8-question hard cap, batch at most 4 questions per AskUserQuestion call
- **[Tests]** Add 4 contract assertions in `tdk-plan-reference-contract.test.ts` covering drift preflight, resume behavior, severity-driven batching, and drift-type action mapping

## [1.60.0] - 2026-06-02

### Changed
- **[tdk-plan]** Strengthen planning research and design guidance.
  - Require project-memory checks, previous plan search, and terminology conflict review before project-knowledge research.
  - Require scouts to identify implementation patterns, test organization, config, dependencies, and verification scripts before design.
  - Add operability considerations for testability, monitoring, deployment impact, rollback, and observability when runtime behavior changes.
- **[tdk-utils]** Retarget plugin metadata from the retired planning utility toward research, scouting, and problem solving.
- **[Tests]** Assert the retired `tdk-utils/planning` skill is absent from the manifest and no longer referenced by `tdk-plan`.
- **[Docs]** Align marketplace setup and README plugin summaries with the remaining utility skills and current skill counts.

### Removed
- **[tdk-utils]** Remove retired `planning` skill (was 1.10.8) and its standalone planning reference docs after its guidance moved into `tdk-plan`.

## [1.59.0] - 2026-06-01

### Added
- **[tdk-retro]** Add a retrospective self-learning plugin with collect, propose, and apply skills.
  - Collects evidence-backed feedback from reviews, phase drift, UT results, optional Langfuse traces, and user feedback into `retro-feedback.md`.
  - Proposes up to 10 technical or memory learning deltas in `learning-delta.md` with explicit target routing and evidence.
  - Applies only user-approved technical edits and delegates memory updates through `/tdk-memory-update`.
- **[Examples]** Add the `RETRO-TEST` fixture spec with phases, review findings, sessions, and UT results for validating the retro workflow.
- **[Tests]** Cover retro skill command contracts and timestamped research report expectations.

### Changed
- **[tdk-plan]** Move planning research output from top-level `research.md` to timestamped `research/yyMMdd-HHmmss-{slug}.md` reports.
  - Update required output contracts, gates, regeneration scope locks, and research phase instructions.
  - Require parallel researcher subagents to receive explicit output paths and wait for all reports before design.
- **[tdk-utils]** Align shared planning and research guidance with the `research/` directory report model.
  - Update the `researcher` agent invocation contract, self-resolved output naming, and skill dependencies.
  - Update planning output standards and research skill path resolution to avoid `researcher-XX-{topic}.md`.
- **[Scripts]** Check `research/` as a directory prerequisite instead of `research.md`.
- **[Templates]** Document `research/` as the Phase 0 output location in the plan template.
- **[Guides]** Update command reference, document flow diagrams, and full-feature scenario docs to reference `research/` reports.
- **[Marketplace]** Register `tdk-retro` in the plugin marketplace catalog.

## [1.58.3] - 2026-06-01

### Changed
- **[Skills]** Make TDK script commands CWD-independent — resolve the project root via `CLAUDE_PROJECT_DIR` / `GITHUB_WORKSPACE` / `git rev-parse --show-toplevel` and run scripts in a `$PROJECT_DIR/.specify/scripts/ts` subshell instead of `cd $CLAUDE_PROJECT_DIR/...`.
  - tdk-implement: add a Script Command Contract section; wrap check-prerequisites, status, parse-phases-table, and phase-status update calls in the portable subshell.
  - tdk-status: resolve the project root portably before status-collector calls.
  - tdk-load-project-context: resolve the project root portably before the detect-config call.

### Added
- **[Tests]** Add `cwd-independent-skill-contract.test.ts` asserting the portable root resolver and subshell command contract across tdk-implement, tdk-status, and tdk-load-project-context.

## [1.58.2] - 2026-05-31

### Changed
- **[tdk-plan]** Merge plan output layout and output standards into `plan-output-contract.md`.
- **[tdk-plan]** Add a hard gate that stops plan artifact writes unless the merged output contract is loaded.
- **[Tests]** Add a contract test for active `tdk-plan` reference loading and hard-gate wording.

## [1.58.1] - 2026-05-31

### Changed
- **[Skills]** Rename the primary plan implementation command to `/tdk-implement`
  - tdk-core: rename `tdk-implement-from-plan` to `tdk-implement` and update analyze, plan, status, and UT routing references.
  - tdk-utils: point planning guidance, context loading, task-id validation, and red-team skepticism references at `/tdk-implement`.
- **[Guides]** Align command reference, document-flow, migration, UT workflow, and scenario docs with `/tdk-implement` as the implementation command.
- **[Scripts]** Remove legacy `tasks.md` fallback recommendations from feature status; ready and in-progress plans now recommend `/tdk-implement`.
- **[Templates]** Point the UT plan template next step at `/tdk-implement`.

## [1.58.0] - 2026-05-31

### Changed
- **[Skills]** Route unit-test implementation to consumer skills via `plan-skill-routing.md`
  - tdk-plan: UT planning delegates to `/tdk-ut-backfill-plan`; generated UT phase files receive consumer test skills through `plan-skill-routing.md`
  - tdk-implement-from-plan: executes `## Delegate Skills` before generic implementation; stops UT phases lacking a routed test delegate
  - tdk-ut-backfill-plan: reads the shared skill-routing contract and injects matched `test` skills into `ut/phases/*.md`
- **[Templates]** Align UT/routing templates with consumer-skill routing
  - plan-skill-routing-template: `test` domain points to a consumer unit-test skill
  - ut-phase-template: add `## Delegate Skills` section populated from routing
  - ut-plan-template: next-step points to `/tdk-implement-from-plan`
- **[Guides]** Update UT workflow docs for routed test implementation (command-reference, document-flow, evolution-comparison, migration-ut-rule-to-skill, tdk-ut-backfill-skills-usage, scenarios 01/04/05/06/07/13)

### Deprecated
- **[Skills]** Unit-test execution skills replaced by routed consumer workflow
  - tdk-ut-backfill-auto: replaced by `/tdk-plan` + `/tdk-implement-from-plan`
  - tdk-ut-backfill-impl: replaced by consumer test skills mapped in `plan-skill-routing.md`

## [1.57.1] - 2026-05-31

### Added
- **[Scripts]** Agent-version normalizer + contract tests
  - `normalize-agent-version.ts`: fold a stray top-level agent `version:` into `metadata.version` (line-based edit, preserves folded multi-line description blocks)
  - `normalize-agent-version.test.ts`: cover fold / create-block / idempotent / multi-line / malformed-frontmatter cases
  - `status-preflight-skill-contract.test.ts`: assert `tdk-implement-from-plan` consumes the `/tdk-status` collector JSON contract

### Changed
- **[Embedded Skills]** Status-aware implementation flow
  - `tdk-implement-from-plan`: add read-only Status Preflight step (decision table keyed on `feature_status`); convert F3 stale-`in_progress` hard abort into an interactive recovery gate (retry / mark done / skip / cancel); renumber steps 2–7
  - `tdk-status`: add Shared JSON Contract section — the status collector is the read-only preflight contract for other skills
  - `tdk-sub-workspace-docs`: write docs under `sub-workspaces/<name>/` (was `<wsPath>/`)
- **[Scripts]** Sub-workspace docs output-path alignment
  - `sub-workspace/types.ts`: update `outputDir` comment to the `<name>` path
  - `docs.test.ts`: update path expectations to `sub-workspaces/frontend`

## [1.57.0] - 2026-05-30

### Added
- **[Scripts]** Plan status validator CLI tool
  - New `plan-status-validator` command validates plan.md phase table status cells against enforced vocabulary (`todo|in_progress|done|skipped|blocked|cancelled`)
  - Test fixtures and comprehensive test suite for validator validation

### Changed
- **[tdk-plan]** Updated `handle-existing-plan.md` reference to include status vocabulary validation step (Step 8b) using new plan-status-validator CLI tool
- **[planning]** Updated status vocabulary in `output-standards.md` from legacy values (`pending|in-progress|completed|cancelled`) to enforced values (`todo|in_progress|done|skipped|blocked|cancelled`)
- **[Scripts]** Enhanced phases-table-parser test coverage for new validator integration

## [1.56.0] - 2026-05-29

### Added
- **[tdk-scaffold]** Adds `tdk-scaffold-from-recommendation` for turning approved recommendation reports into skill and agent scaffolds.
  - Generates `SKILL.md` files and reference stubs for approved skill recommendations.
  - Generates `agent.md` files for approved agent recommendations.
  - Adds reusable skill and agent output pattern references for generated files.

### Changed
- **[Marketplace]** Registers `tdk-scaffold` in the marketplace catalog with strict loading enabled.
- **[tdk-scaffold]** Updates Claude, Codex, and Cursor plugin descriptions to cover both recommendation and scaffolding workflows.

## [1.55.0] - 2026-05-29

### Added
- **[Scripts]** Claude harness installer command suite
  - Adds `tdk harness install --harness claude` command wiring.
  - Discovers selected plugins from the manifest, plans managed `.claude/` file writes, merges plugin hooks, tracks ownership, detects collisions and drift, and supports dry-run output.
  - Adds tests for CLI behavior, plugin discovery, hook merging, install planning, install writing, and consumer root resolution.
- **[tdk-memory]** Adds Codex and Cursor plugin manifest mirrors alongside the Claude plugin manifest.

### Changed
- **[Claude Skills]** Aligns marketplace path references with the installed `.specify/plugins/` directory in tdk-bump tests, tdk-distribute sync, and tdk-skill-docs-sync scanning.
- **[tdk-memory]** Corrects checksum helper command paths for installed plugin layout in init and update flows.
- **[tdk-utils]** `brainstorming`: normalizes script README guidance formatting and references the installed skill by name.

## [1.54.0] - 2026-05-24

### Added
- **[tdk-specify]** Consolidated `--fast` flag support — single-recommendation mode (no Option A/B brainstorm). Replaces removed `tdk-specify-fast` skill.
- **[tdk-specify]** New references extracted from inline SKILL.md:
  - `references/spec-writing-principles.md` (YAGNI/KISS/DRY + Planning Framework + Embedded Brainstorming)
  - `references/spec-quality-guidelines.md` (section requirements, AI rules, success criteria)
- **[tdk-specify]** Two new eval cases (id 5 + 6) covering `--fast` mode in English and Vietnamese.

### Changed
- **[tdk-specify]** SKILL.md restructured (3.0.0 → 3.3.0): description documents default vs `--fast` modes; Step 0.2 strips `--fast` token; principles moved to references.
- **[tdk-constitution]** Spec-template reference wrapping/reformatting (9-section list reflow).
- **[tdk-utils]** Skill descriptions updated to reflect tdk-specify-fast removal:
  - `tdk-load-project-context` — `tdk-specify-fast` → `tdk-specify (supports --fast mode)`
  - `tdk-validate-task-id` — same
  - `tdk-skill-guide` — dropped `/tdk-specify-fast` listing
- **[Guides]** `command-reference.md`, `evolution-comparison.md`, `scenarios/02-quick-specification.md` — replaced `specify-fast` references with `specify --fast`.
- **[Setup]** `speckit-setup-guide.md` minor cleanup.

### Removed
- **[tdk-specify-fast]** Skill removed (was in `tdk-core`); functionality merged into `tdk-specify` via `--fast` flag.
- **[Scripts]** `.specify/scripts/ts/src/commands/feature/create-new-feature.ts` — unused, removed.

## [1.53.0] - 2026-05-24

### Added
- **[Plugins]** `tdk-scaffold` plugin (v0.1.0) — initial release
  - Architecture-aware skill/agent recommendations from `.specify/.specify.json` + project docs
  - Three-format manifests: .claude-plugin / .codex-plugin / .cursor-plugin
- **[Skills]** `tdk-recommend-automations` (v0.1.0) under tdk-scaffold
  - Reads `architecture.type` + `docs.path`, maps monolith/modular-monolith → monolith preset, microservices/layered-application → distributed preset
  - Optional community skill discovery via `vercel-labs:find-skills`
  - Emits `.specify/reports/recommendation-<project>.md`
  - `references/architecture-presets.md` defining baseline recommendations per category

### Changed
- **[Manifest]** `.specify/plugins/manifest.json` regenerated to include tdk-scaffold + tdk-recommend-automations entries

## [1.52.0] - 2026-05-24

### Added
- **[Hooks]** `hook-gateway.cjs` — single entry point that checks `.specify.json` → `hooks.disabled[]` before delegating to the actual hook; reads stdin once and forwards it to the delegate so hook authors no longer need disable logic
- **[Tests]** `__tests__/hook-gateway.test.cjs` — covers no-argv pass-through, disabled-list skip, non-array `hooks.disabled` fail-open, missing-hooks-field delegation, and end-to-end delegation to `path-rule-injector`

### Changed
- **[Hooks]** tdk-core hooks routed through gateway
  - `hooks.json` — UserPromptSubmit and PreToolUse commands now invoke `hook-gateway.cjs <hook-name>` instead of calling hook scripts directly
  - `dev-context-injector.cjs` and `path-rule-injector.cjs` — `main()` accepts an optional pre-read `stdinData` parameter; falls back to reading stdin directly when run standalone (avoids double-read when invoked via gateway)
- **[Plugin Libs]** `speckit-config-reader.cjs` — defaults extended with `hooks: { disabled: [] }`; JSDoc added across exported helpers (`findSpecifyConfig`, `loadSpeckitConfig`, `detectActiveWorkspace`, `getWorkspaceRoot`, path getters)

## [1.51.0] - 2026-05-24

### Added
- **[Hooks]** path-rule-injector.cjs — PreToolUse on Read|Edit|Write injects path-matched rules from `.specify/rules/*.md` into tool input
- **[Plugin Libs]** Path-based rule system for tdk-core
  - lib/rule-loader.cjs — parses frontmatter (paths, description, inject), caches by mtime, applies soft limits (20 rules, 2KB body)
  - lib/rule-matcher.cjs — minimatch-backed glob matching with negation support
  - lib/vendored/minimatch.cjs and lib/vendored/yaml.cjs — vendored runtime deps (no npm install)
- **[Examples]** Sample rules under `.specify/examples/rules/`
  - always-apply-project-guidelines.md (paths: `**`, once-per-session dedup)
  - api-reference-guide.md (`inject: reference` mode)
  - typescript-conventions.md (glob + negation example)
- **[Tests]** Coverage for rule-loader, rule-matcher, and path-rule-injector integration

### Changed
- **[Configurations]** `.specify.json` schema gains optional `rules.path` (default `.specify/rules`); `speckit-config-reader.cjs` defaults extended accordingly
- **[Plugin Libs]** `speckit-config-reader.cjs` renames `getRulesPath` → `getSubWorkspaceRulesPath` (disambiguates from new workspace-rules path); `context-builder.cjs` call site updated
- **[Hooks]** `tdk-core` hooks.json — adds PreToolUse matcher for Read|Edit|Write wiring path-rule-injector; description updated; version 3.1.0

## [1.50.0] - 2026-05-24

### Removed
- **[Skills]** Legacy task-based workflow skills (replaced by `plan.md ## Phases` SoT)
  - tdk-implement-task (was 2.1.0)
  - tdk-tasks (was 1.11.1)
- **[Templates]** Legacy task-flow artifacts
  - task-design-template.md.tpl
  - task-requirement-template.md.tpl
  - tasks-template.md.tpl

### Changed
- **[Skills]** tdk-core skills drop legacy task references and bump to 3.0.0
  - tdk-constitution: drop reference to removed tasks-template.md.tpl
  - tdk-implement-from-plan: remove legacy tasks.md advisory check (plan.md ## Phases is sole SoT)
  - tdk-specify: drop /tdk-tasks from next-step guidance
  - tdk-specify-fast: drop /tdk-tasks from next-step guidance
  - tdk-ut-backfill-auto: drop /tdk-implement-task caller references in description and routing
- **[Skills]** tdk-utils planning/context skills drop legacy task references
  - planning (→ 1.10.2): remove /tdk-tasks and tasks.md from plan directory structure and SoT notes
  - planning output-standards: remove tasks.md from artifacts list and next-step guidance
  - tdk-load-project-context (→ 1.10.2): drop tdk-implement and tdk-tasks from caller list
  - tdk-validate-task-id (→ 1.10.2): drop tdk-implement and tdk-tasks from caller list
- **[Templates]** `plan-template.md.tpl`: drop deprecated tasks.md entry from plan directory structure
- **[Guides]** Documentation aligned to plan.md ## Phases workflow (legacy path removed)
  - command-reference.md: drop legacy cheat-sheet rows, deprecated implementation section, command count 15→13
  - document-flow.md: remove legacy mermaid edges and legacy path subgraph
  - evolution-comparison.md: command count 38→36, drop legacy upgrade rows, remove backward-compat note
  - scenarios/01-full-feature-development.md: drop legacy task-breakdown section
  - scenarios/11-resume-existing-feature.md: remove legacy resume path and associated tips
- **[General]** `manifest.json`: drop tdk-implement-task and tdk-tasks entries from tdk-core
- **[General]** tdk-utils: scaffold initial `.cursor-plugin/plugin.json` mirror

## [1.49.0] - 2026-05-23

### Added
- **[Scripts]** `read-component-version.ts` — read component versions from source-of-truth definition files (SKILL.md `metadata.version`, agent `version`, hooks.json `version`) instead of derived manifest.
- **[Scripts]** Test fixture `read-component-version.test.ts` covering skills/agents/commands/hooks version extraction including null-fallback edge cases.
- **[Skills]** tdk-core eval fixtures for multi-subworkspace scenarios
  - tdk-specify-fast: `evals/evals.json` + `evals/fixtures/multi-sw/.specify.json`
  - tdk-specify: `evals/fixtures/multi-sw/.specify.json`

### Changed
- **[Templates]** `spec-template.md.tpl` migrated to **9-section v2 format**: Problem Statement, Scope Boundary, Impact Surface, Evaluated Approaches, User Requirements & Testing (with `[sw/module]` tags), Functional Requirements, Success Criteria, Risks & Mitigations, Unresolved Questions.
- **[Skills]** tdk-core skills aligned to spec format v2
  - tdk-specify (→ 2.1.0): produce 9-section spec with Impact Surface detection
  - tdk-specify-fast (→ 2.1.0): fast variant using direct YAGNI/KISS (no embedded brainstorm)
  - tdk-analyze (→ 2.1.0): new Passes H (Scope Boundary) + I (Impact Surface Coverage), legacy-format detection
  - tdk-clarify (→ 2.1.0): new taxonomy categories (Problem Clarity, Scope Boundary, Impact Surface, Risks)
  - tdk-checklist (→ 2.1.0): success-criteria & risks coverage, `[sw/module]` tag checks
  - tdk-constitution, tdk-implement-task, tdk-plan, tdk-ut-backfill-plan: format-alignment touch-ups
- **[Scripts]** changelog/manifest pipeline upgraded for multi-format manifest enforcement
  - `check-plugin-versions.ts` verifies every existing manifest format (`.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/`) against `manifest.json`; failure hints suggest `plugin-bump --target=plugins/<plugin>` resync
  - `manifest/compute.ts` reads component versions from source-of-truth files via `read-component-version.ts` (precedence: definition file → existing manifest entry → `--seed` → default `0.1.0`)
  - `fs-helpers.ts` adds `MANIFEST_FORMATS` registry and `resolveAllPluginJson()` for multi-format discovery
  - Test fixture builder supports optional `codexPluginJsonVersion` / `cursorPluginJsonVersion`; `verify.test.ts` adds S3b/S3c/S3d cases for per-format stale detection
- **[Claude Skills]** `tdk-bump` (→ 1.3.0): delegates per-plugin cascade to `plugin-bump`, new Step 11 (delegation) + Step 12 (workspace finalization) + Step 14 (verify.ts gate). DoD requires `verify.ts` exit 0.

## [1.48.0] - 2026-05-22

### Added
- **[Guides]** `migration-ut-rule-to-skill.md` — migration guide from `ut-rule.md` cascade to consumer-owned UT skill in `.claude/skills/`

### Changed
- **[tdk-core]** Migrate UT workflow from workspace `ut-rule.md` cascade to consumer `.claude/skills/` UT skill resolution (tdk-core plugin bumped to v2.0.0)
  - tdk-ut-backfill-auto: replace check/create-rules orchestration with UT skill resolution from `.claude/skills/`
  - tdk-ut-backfill-plan: drop rule cascade merge; read UT conventions from consumer skill
  - tdk-ut-backfill-impl: drop rule cascade merge and check-rules gate; read UT conventions from consumer skill
  - tdk-plan: UT phase detection now checks for consumer UT skill instead of `ut-rule.md`
  - tdk-config-diff / tdk-config-index / tdk-config-sync: update example paths and drop `ut-rule.md` from auto-generated system documents list
- **[Scripts]** CLI surface aligned to new UT skill flow
  - `ut/backfill/auto.ts`, `plan.ts`, `impl.ts`: drop rule-cascade dependencies and `utRulesFiles[]` payload
  - `cli-error-handler.ts`, `utils/config.ts`, `utils/index.ts`, `ut/index.ts`: remove rules-related branches
  - `tests/cli/ut-scripts.test.ts`: update fixtures and assertions to reflect new payload shape
- **[Templates]** `ut-plan-template.md.tpl`, `ut-phase-template.md.tpl`, `plan-skill-routing-template.tpl`: rewrite references from `ut-rule.md` to consumer UT skill
- **[Guides]** Refresh UT-related scenarios and references (4 unit-testing scenarios, multi-sub-workspace monorepo, constitution setup, command-reference, document-flow, evolution-comparison, tdk-ut-backfill-skills-usage)

### Removed
- **[tdk-core]** Two skills retired — UT conventions are now consumer-owned
  - tdk-ut-backfill-check-rules: validate `ut-rule.md` existence (no longer needed)
  - tdk-ut-backfill-create-rules: scaffold workspace `ut-rule.md` (replaced by consumer-defined skill)
- **[Scripts]** Rule-cascade infrastructure
  - `ut/check-rules.ts`, `ut/create-rules.ts`: CLI commands matching deleted skills
  - `utils/rules.ts`: cascade-merge utility for `ut-rule.md` files
  - `tests/utils/rules.test.ts`, `tests/utils/rules-cascade-snapshot.test.ts`, `tests/smoke/cli-cascade-smoke.test.ts`, `tests/fixtures/rules-cascade/*`
- **[Templates]** `ut-rule-template.md.tpl` — workspace UT-rule template
- **[Guides]** `rule-cascade-merge-contract.md`, `ut-rule-canonical-headings.md`, `ut-rule-merge-self-check.md` — cascade contract docs

## [1.47.0] - 2026-05-21

### Changed
- **[Templates]** Rename all template files from `.md` to `.md.tpl` (29 files) to distinguish source-of-truth templates from generated/rendered Markdown
  - root: spec, plan, tasks, agent-file, checklist, data-model, state-transitions, page-design, requirement-change, task-design, task-requirement, ut-rule
  - docs/: source-code-structure, technical-context
  - memory/: business-rules, data-model, flow, screen-flow, screen, services
  - output/: api-design, ba-requirement, batch-design, test-design, ui-design
  - test/api-test/: api-test-plan, api-testcases
  - ut/: ut-phase, ut-plan
- **[tdk-core]** Update skill template references to .md.tpl (1.11.0 → 1.11.1)
  - tdk-checklist, tdk-constitution, tdk-specify, tdk-specify-fast, tdk-tasks, tdk-ut-backfill-plan
- **[tdk-memory]** Update skill template references to .md.tpl (0.3.0 → 0.3.1)
  - tdk-memory-init, tdk-memory-update
- **[tdk-test-api]** Update skill template references to .md.tpl (1.1.0 → 1.1.1)
  - tdk-test-api-plan, tdk-test-api-generate-testcase
- **[Scripts]** Update template lookup paths to .md.tpl extension
  - create-new-feature, setup-plan, testcase-env, ut/create-rules (also loads env via loadFeatureEnv for specsRoot resolution)
- **[Guides]** Update document-flow.md Mermaid diagrams to reflect renamed templates
- **[tdk-distribute]** Update file-tree example to show spec-template.md.tpl

### Added
- **[tdk-memory]** Add CHANGELOG.md for plugin

## [1.46.0] - 2026-05-21

### Added
- **[tdk-plan]** Skill-routing capability
  - `references/skill-routing.md` defines per-project skill assignments per sub-workspace/domain
  - Step 0.1b loads `SKILL_ROUTING` from `{docs.path}/custom-workflow/plan-skill-routing.md` (opt-in via AskUserQuestion, never auto-creates routing file)
  - Inline `## Delegate Skills` injection during design phase — sub-workspace + domain matching with global fallback, idempotent replace, pre-injection re-read to defeat context drift, EC-11 advisory for unrouted sub-workspaces
- **[Templates]** `plan-skill-routing-template.tpl` — starter template users copy to `{docs.path}/custom-workflow/plan-skill-routing.md`

### Changed
- **[tdk-plan]** Red-team and validate workflows load `SKILL_ROUTING` inline so reviewers/validators can assess skill-assignment quality per phase
- **[tdk-plan]** `modes.md` adds Step 0.1b row; `plan-organization.md` documents `## Delegate Skills` section between Key Insights and Requirements in phase template
- **[tdk-constitution]** Fix typo in shared brainstorm reference path (`-brainstorm.md` → `brainstorm.md`)

## [1.45.0] - 2026-05-19

### Added
- **[Scripts]** New CLI utilities for phase status management
  - `parse-phases-table.ts` — CLI wrapper to parse `## Phases` table from plan.md; supports `--json` flag; exits 1 on parse errors
  - `phase-frontmatter.ts` — Module for surgically updating `status:` in phase file YAML frontmatter without YAML round-trip (preserves comments and key order)
  - `update-phase-frontmatter-status.ts` — CLI for `phase-frontmatter` module with status validation
  - `update-phase-status.ts` — CLI to update phase row status in plan.md table; rejects legacy status vocabulary before writing
  - Test fixtures and tests for all new utilities (`phase-frontmatter.test.ts`, `parse-phases-table-cli.test.ts`, `update-phase-status-cli.test.ts`, `sync-phase-status.integration.test.ts`)

### Changed
- **[Scripts]** `phases-table-parser.ts` — Added `cancelled` to `PhaseStatus` type; exported `VALID_STATUSES`; added legacy alias map (`pending`→`todo`, `in-progress`→`in_progress`, `completed`→`done`) for backward compat with pre-schema_version-3 plans; updated tests
- **[tdk-core]** Four skills refactored from TypeScript direct imports to CLI wrappers
  - `tdk-analyze` (1.1.1→1.10.2): uses `parse-phases-table.ts` CLI instead of `parsePhasesTable()` import
  - `tdk-implement-from-plan` (0.2.3→1.10.2): uses `update-phase-frontmatter-status.ts` + `update-phase-status.ts` CLIs at every status transition; phase file frontmatter MUST be updated before plan.md table
  - `tdk-ut-backfill-auto` (1.2.1→1.10.2): uses `parse-phases-table.ts` CLI instead of TypeScript import
  - `tdk-plan` (1.10.1→1.10.2): `output-standards.md` updates status vocab (`todo/in_progress/done/skipped/blocked/cancelled`) and bumps `schema_version` to 3; `plan-organization.md` documents CLI-based status update tools and deprecates header-block frontmatter

## [1.44.1] - 2026-05-18

### Changed
- **[Scripts]** Setup command improvements
  - Use `Bun.argv` instead of `process.argv` for native Bun argument parsing
  - Skip claude availability check when `--skipPlugins` is set
  - Add error handling for `main()` with stderr output and `process.exit(1)` on failure
  - Plugin registration failures now return `fail` status instead of silently passing
  - Updated test to assert `fail` status and exit code in error message
- **[General]** setup.sh: Windows users get manual install instructions for jq/yq; prioritize `--frozen-lockfile` over `--no-save` for bun install

## [1.44.0] - 2026-05-18

### Added
- **[Scripts]** TypeScript setup command suite replacing bash-based setup orchestration
  - `setup.ts` — entry point: detects OS/arch, resolves project root, orchestrates all setup steps
  - `setup-cli.ts` — step orchestrator with `parseSetupArgs` / `runSetupSteps` functions
  - `types.ts` — shared `StepResult`, `SetupOptions`, `SetupContext`, `CommandRunner` interfaces
  - `steps/python-venv.ts`, `steps/ts-deps.ts`, `steps/config-detect.ts`, `steps/config-migrate.ts`, `steps/python-imports.ts`, `steps/plugin-register.ts` — modular step implementations
  - `utils/default-command-runner.ts`, `utils/output-helpers.ts` — CLI output and command execution utilities
  - Tests: `common-env-parity.test.ts` + 8 setup step/integration tests

### Changed
- **[Setup]** `speckit-setup-guide.md`: updated description to reflect new bash→TS delegation architecture
- **[General]** `setup.sh` refactored from 482-line monolith to 71-line thin bootstrap that installs prerequisites (git, jq, yq, bun) then delegates all setup logic to `setup.ts`

### Removed
- **[Scripts]** `common-env.sh` — 346-line bash environment loader (`load_feature_env`, `validate_prefix`, `parse_ticket_id`) replaced by TypeScript setup command

## [1.43.3] - 2026-05-17

### Changed
- **[Scripts]** `run-migration-tests.sh`: removed `.specify/scripts/python/` exclusion from T15 commercehub reference check

### Removed
- **[Scripts]** Deleted Python utility scripts
  - `generate_data_model.py`: generated data-model.md and ER diagrams from spec.md entities
  - `sync_requirements.py`: synced REQ-0xx/REQ-1xx blocks from requirements files into spec.md
  - `tasks_to_issues.py`: created GitHub Issues from tasks.md TODO items

## [1.43.2] - 2026-05-17

### Removed
- **[Scripts]** Delete `common.sh` — fully migrated to TypeScript `common.ts`; no bash callers remain

### Changed
- **[Setup]** Update `speckit-setup-guide.md` references from bash scripts to TypeScript equivalents
  - `detect-config.sh` → `detect-config.ts`, `common.sh` references removed
  - Troubleshooting section updated for Bun-based workflow
- **[Claude Skills]** Update `tdk-distribute/SKILL.md` — remove `common.sh` from distribution file list
- **[Scripts]** Clean up `common.ts` comments — remove stale `common.sh` migration references

## [1.43.1] - 2026-05-17

### Changed
- **[Scripts]** `common-env.sh`: Migrated config detection from bash `detect-config.sh` to TypeScript `detect-config.ts`; added `bun` availability guard; updated JSON field references from SCREAMING_SNAKE_CASE to camelCase (`configFound`, `workspaceRoot`, `workspaceName`, `targetSubWorkspace`, etc.)
- **[Setup]** `setup.sh`: Switched config detection from bash+Python to bun+jq; added `bun` availability check before running detection; updated JSON field references to camelCase

### Removed
- **[Scripts]** `detect-config.sh` deleted — config detection logic migrated to TypeScript (`detect-config.ts`)

## [1.43.0] - 2026-05-17

### Added
- **[Scripts]** New TypeScript environment scripts for test-api skills, replacing Bash run.sh
  - `codegen-env.ts` — env validation for tdk-test-api-gen-code-playwright-ts
  - `plan-env.ts` — env validation for tdk-test-api-plan
  - `testcase-env.ts` — env validation for tdk-test-api-generate-testcase
  - `test-api-shared-setup.ts` — shared utilities for all 3 scripts
- **[tdk-test-api]** `CHANGELOG.md`

### Changed
- **[Skills]** tdk-test-api skills migrated from bash run.sh to bun TypeScript env scripts
  - `tdk-test-api-gen-code-playwright-ts`: Step 0 now calls `codegen-env.ts`; bumped to 1.1.0
  - `tdk-test-api-generate-testcase`: Step 0 now calls `testcase-env.ts`; bumped to 1.1.0
  - `tdk-test-api-plan`: Step 0 now calls `plan-env.ts`; bumped to 1.1.0
- **[tdk-utils]** Plugin version bumped to 1.10.1

### Removed
- **[Skills]** Bash `run.sh` scripts removed from all 3 tdk-test-api skills (replaced by TypeScript equivalents)

## [1.42.4] - 2026-05-17

### Added
- **[Agents]** `tdk-utils/CHANGELOG.md` — plugin-level changelog file

### Changed
- **[Agents]** `researcher` (tdk-utils) — replaced generic "document-skills" reference with specific office document skills: xlsx, docx, pptx, pdf

## [1.42.3] - 2026-05-17

### Changed
- **[Scripts]** Simplified migration test runner and updated compatibility references
  - Slimmed `run-migration-tests.sh` from 7 tests (T01/T04/T05/T10/T11/T14/T15) to 2 (T14/T15), removing setup code that depended on the deleted compat shim
  - Updated `common.ts` comment to remove stale reference to `common-compat.sh`

### Removed
- **[Scripts]** Removed `common-compat.sh` — bash compat shim bridging legacy calling conventions to `common.sh`; functionality now handled directly via `common.sh` or TypeScript equivalents in `common.ts`

## [1.42.2] - 2026-05-13

### Added
- **[Scripts]** `plan-prose-validator.ts` — validates guarded sections (`## Phases`, `## Decisions Made`, `## Success Metrics`) in `plan.md` for prose injection
  - `plan-prose-validator.test.ts` — 12 test cases: happy paths, prose detection, edge cases
- **[Skills]** `tdk-core/CHANGELOG.md` — per-plugin changelog file

### Changed
- **[Skills]** `tdk-plan` — integrated prose validation in Append Phase flow
  - `handle-existing-plan.md`: added Step 8 validator (snapshot + rollback on violation); renumbered old Step 8→9; prohibited prose injection in `plan.md`

## [1.42.1] - 2026-05-11

### Fixed
- **[Scripts]** Fix `resolveTargets` in sub-workspace `docs` command to use sub-workspace `name` (not `path`) for output directory

## [1.42.0] - 2026-05-10

### Added
- **[tdk-core]** New sub-workspace docs generator (replaces `/ck:docs init` for sub-workspaces)
  - skill: `tdk-sub-workspace-docs` (v1.0.0) — smart init/update/force flow per sub-workspace; pipes repomix pack + tdk-scout report into per-target subagent; writes 4 files under `<docsPath>/sub-workspaces/<wsPath>/` (codebase-summary, code-standards, system-architecture, README)
  - agent: `tdk-docs-writer` (v1.0.0) — haiku-model per-target writer; consumes repomix pack + scout report, renders templates or splices AUTO-GEN marker bodies, enforces code-first / no-stale-TODO / honest-fallback rules
- **[Scripts]** New `tdk sub-workspace docs` subcommand + supporting library
  - command module: `commands/sub-workspace/{docs,repomix-pack,types}.ts`
  - AUTO-GEN marker engine: `lib/auto-gen-markers.ts` (pure parse/splice, EOL-preserving) + `lib/auto-gen-markers-cli.ts` (CLI wrapper for agent invocation)
  - tests: `tests/lib/{auto-gen-markers,auto-gen-markers-cli,templates-roundtrip}.test.ts`, `tests/sub-workspace/docs.test.ts`
- **[Templates]** New `sub-workspace-docs/` template set with AUTO-GEN markers
  - `README.md.tpl`, `code-standards.md.tpl`, `codebase-summary.md.tpl`, `system-architecture.md.tpl`

### Changed
- **[Scripts]** Register `sub-workspace docs` subcommand in TS CLI entrypoint (`src/index.ts`)
- **[tdk-core]** Plugin bumped `1.9.0 → 1.10.0` to register sub-workspace docs skill + agent

## [1.41.0] - 2026-05-10

### Added
- **[tdk-utils]** New codebase navigation components (S4 hierarchical 2-tier)
  - skill: `tdk-scout` — orchestrates Tier 1 deterministic TS resolver + dispatches Tier 2 agent; emits markdown navigation report (relevant files + descriptions + unresolved questions)
  - agent: `tdk-scout-runner` — haiku-model Tier 2 specialist; scores files via in-degree + path heuristics + task-hint, samples within budget, writes report
- **[Scripts]** New `tdk scout` subcommand + module under `commands/scout/`
  - core: `index.ts`, `extract.ts`, `args-validator.ts`, `cache-resolver.ts`, `pack-splitter.ts`, `repomix-runner.ts`, `tokens.ts`, `tree-builder.ts`, `types.ts`
  - language parsers: `language-parsers/{index,go,python,ts-js}.ts` (regex-based symbol/import extraction)
  - tests: full suite under `tests/scout/` (unit per parser + module, integration for `extract` and `run-scout`, fixtures `sample-pack-{ts,mixed}.md`)

### Changed
- **[Scripts]** Register `scout` subcommand in TS CLI entrypoint (`src/index.ts`)
- **[tdk-utils]** Plugin bumped `1.9.0 → 1.10.0` to register scout skill + agent

## [1.40.1] - 2026-05-10

### Added
- **[code-review]** Report-driven review workflow with new reference docs
  - `references/output-path-resolution.md`: deterministic rules for `{base_path}/reviews/{YYYYMMDD-HHmm}-{slug}.md` (user path > auto-detected `.specify/specs/{task-id}/` from branch > cwd) with slug derivation + collision handling
  - `references/review-report-template.md`: canonical report structure with P0/P1/P2 buckets, Simplification Opportunities, Plan Additions paste-ready block, Verification Performed, Open Questions

### Changed
- **[code-review]** SKILL.md: repositioned as report-writing audit complementary to `/simplify` (read-only, persists findings); added Relationship to /simplify table, Review Output Protocol section, updated decision tree and Integration with Workflows; version 1.0.0 → 1.1.0
- **[code-review]** `references/requesting-code-review.md`: subagent contract now requires `REPORT_PATH` + `TEMPLATE_PATH`; deliverable is the populated report file; example updated with realistic branch/SHA flow

## [1.40.0] - 2026-05-09

### Added
- **[Scripts]** TypeScript implementation of doc sync (`util/sync-docs.ts`)
  - `sync-docs-helpers/sync-modes.ts`: `--all`, `--from-sub-workspace`, `--to-sub-workspace` mode handlers
  - `sync-docs-helpers/sync-file.ts`: per-file sync with dry-run + force flags
  - `sync-docs-helpers/walk-files.ts`: recursive markdown discovery
- **[Scripts]** Snapshot test suite for sync-docs (`tests/sync-docs/`)
  - `snapshot.test.ts`, `capture-snapshots.ts`, `fixture-setup.ts`, `normalize-paths.ts`
  - Six baseline snapshots covering dry-run + real runs across all three modes
  - `README.md` documenting fixture layout and snapshot regeneration

### Changed
- **[tdk-core]** `tdk-config-sync` skill now invokes `bun .../sync-docs.ts` instead of `bash .../sync-docs.sh`
- **[Guides]** `command-reference.md`: dropped "Bash Fallback Commands" section (no remaining bash fallbacks)

### Removed
- **[Scripts]** `bash/sync-docs.sh` (superseded by TypeScript implementation)

## [1.39.1] - 2026-05-08

### Added
- **[General]** Session tracking support for `tdk-core`
  - `lib/session-tracker.cjs`: records session IDs to `sessions.txt` per task folder with file-lock concurrency control
  - `__tests__/session-tracker.test.cjs`: unit tests covering skip conditions, idempotency, lock cleanup, and lock-contention

### Changed
- **[Hooks]** `dev-context-injector`: integrated session tracking — extracts ticket-id from branch and records current session ID on each prompt submit

## [1.39.0] - 2026-05-08

### Removed
- **[tdk-core]** Page-design pipeline retired — consolidated into `/tdk-ui-design` + `/tdk-specify`/`/tdk-plan`
  - `tdk-specify-pages` skill (was 1.0.9)
  - `specify-pages.sh` bash script
  - `clone-template.sh` bash script (generic template cloner, no longer used)
  - Migration test cases T02/T03 (specify-pages list/create) from `run-migration-tests.sh`

### Changed
- **[tdk-memory]** `tdk-memory-preload`: removed `/tdk-specify-pages` from auto-invocation list in description
- **[tdk-utils]** Dropped `tdk-specify-pages` from "Called by" lists in skill descriptions
  - `tdk-load-project-context`
  - `tdk-validate-task-id`
- **[Guides]** Removed `/tdk-specify-pages` references across documentation
  - `command-reference.md`: page-design section, troubleshooting entry, command-order quick reference
  - `document-flow.md`: arrows in Mermaid flow diagrams and document-flow tables
  - `evolution-comparison.md`: row in upgraded-commands table

## [1.38.2] - 2026-05-06

### Changed
- **[tdk-plan]** MCP availability handling in Phase 0.guardian and --fast mode
  - gates.md: added --no-mcp flag, STATUS: MCP_UNAVAILABLE handling, auto-respawn in --fast
  - modes.md: corrected Phase 0.guardian to run in --fast mode; clarified MCP_UNAVAILABLE auto-handling
  - red-team-workflow.md: replaced Vietnamese example reply with English
- **[memory-guardian]** Added Tool Priority section, Phase 0 MCP Availability Check, and claim-type tool-selection table
- **[brainstorming]** Translated scripts/README.md from Vietnamese to English
- **[planning]** Translated project-knowledge.md intro from Vietnamese to English

## [1.38.1] - 2026-05-06

### Changed
- **[Scripts]** Removed `bin.tdk` entry (pointing to `./bin/tdk.sh`) from `package.json`
- **[Setup]** Updated `speckit-setup-guide.md` references from bash scripts to TypeScript equivalents

### Removed
- **[Scripts]** Deleted 7 bash scripts migrated to TypeScript
  - `check-prerequisites.sh`
  - `config/diff.sh`, `config/index.sh`
  - `create-new-feature.sh`, `feature/status.sh`
  - `setup-plan.sh`, `sync-commands.sh`

## [1.38.0] - 2026-05-03

### Changed
- **[Scripts]** Reorganized UT TypeScript commands into `ut/backfill/` subfolder; added `ut/index.ts` and `ut/backfill/index.ts` as CLI entry points; updated `cli-error-handler.ts`, `check-rules.ts`, `create-rules.ts`, `feature/status.ts`, `config.ts`, `types.ts`, and root `src/index.ts`
- **[Skills/tdk-ut-backfill-auto]** Renamed from `tdk-ut-auto`; updated workflow overview and CLI usage for backfill command group
- **[Skills/tdk-ut-backfill-plan]** Renamed from `tdk-ut-plan`
- **[Skills/tdk-ut-backfill-impl]** Renamed from `tdk-ut-generate`
- **[Skills/tdk-ut-backfill-check-rules]** Renamed from `tdk-ut-check-rules`
- **[Skills/tdk-ut-backfill-create-rules]** Renamed from `tdk-ut-create-rules`
- **[Skills/tdk-config-index]** Updated system doc reference from `/tdk-ut-create-rules` → `/tdk-ut-backfill-create-rules`
- **[Skills/tdk-implement-from-plan]** Updated all UT delegation options to backfill variants
- **[Skills/tdk-implement-task]** Updated UT phase detection and delegation targets to backfill variants
- **[Skills/tdk-plan]** Updated UT planning delegation ref to `/tdk-ut-backfill-plan`
- **[Guides]** Renamed `tdk-ut-skills-usage.md` → `tdk-ut-backfill-skills-usage.md`; updated `command-reference.md`, `ut-rule-merge-self-check.md`, scenario guides (01, 04, 05, 06, 07, 13), `document-flow.md`, `evolution-comparison.md` with backfill skill names
- **[Templates]** Restructured `ut-phase-template.md` to module-based format; updated `ut-plan-template.md`

### Removed
- **[Scripts]** Deleted legacy bash UT scripts: `ut/auto.sh`, `ut/check-rules.sh`, `ut/create-rules.sh`, `ut/generate.sh`, `ut/plan.sh`

## [1.37.0] - 2026-05-02

### Changed
- **[Skills / tdk-core]** Removed references to deleted skills
  - `tdk-implement-from-plan`: removed `/tdk-review-code` from post-implementation next steps
  - `tdk-specify-pages`: removed `/tdk-update-page-design` from Related section
- **[Skills / tdk-utils]** Updated callers list to remove deleted skills
  - `tdk-load-project-context`: removed `tdk-change-requirement`, `tdk-review-code`, `tdk-show-progress` from callers list
  - `tdk-validate-task-id`: removed same three skills from callers list
- **[Guides]** Updated docs to reflect reduced command set (19→15 commands)
  - `command-reference.md`: reduced command count, removed entries and diagrams for deleted skills, simplified Page Design section
  - `document-flow.md`: removed Phase 3 code-review/design-update diagram and change-management flowchart nodes
  - `evolution-comparison.md`: removed comparison rows for the four deleted skills
- **[Setup]** `speckit-setup-guide.md`: removed `/tdk-review-code` and `/tdk-show-progress` from key commands list

### Removed
- **[Skills / tdk-core]** Deleted four skills
  - `tdk-change-requirement` (was v1.0.6)
  - `tdk-review-code` (was v1.0.5)
  - `tdk-show-progress` (was v1.0.5)
  - `tdk-update-page-design` (was v1.0.3)
- **[Scripts]** Deleted bash scripts: `change-requirement.sh`, `review-code.sh`, `show-progress.sh`, `update-page-design.sh`
- **[Guides]** Removed scenario docs: `12-page-design-full-pipeline.md`, `14-requirement-change-workflow.md`

## [1.36.0] - 2026-05-02

### Changed
- **[tdk-core]** Removed references to deleted skills from commands
  - `tdk-change-requirement`: simplified apply workflow from 5 phases to 3 (spec → page designs → implementation; removed test-spec + E2E phases)
  - `tdk-review-code`: removed `tdk-fix-review-feedback` next-step guidance
  - `tdk-show-progress`: removed related links to `tdk-fix-review-feedback`, `tdk-run-e2e-test`, `tdk-fix-bug`
  - `tdk-specify-pages`: removed related link to `tdk-generate-test-spec`
  - `tdk-update-page-design`: removed related link to `tdk-generate-test-spec`
- **[tdk-utils]** Removed deleted-skill references from shared utilities
  - `tdk-load-project-context`: removed `tdk-fix-bug`, `tdk-fix-review-feedback`, `tdk-generate-aws-architecture`, `tdk-generate-test-spec` from caller list
  - `tdk-validate-task-id`: same caller list cleanup
- **[Scripts]** Updated bash scripts to reflect simplified workflows
  - `change-requirement.sh`: simplified analyze/apply output from 5-step to 3-step guidance
  - `run-migration-tests.sh`: reduced from 15 tests to 9 (T01-T05, T10, T11, T14, T15); removed tests for deleted commands
- **[Templates]** `requirement-change-template.md`: removed test-specifications checklist item and test-related action items
- **[Guides]** Documentation updated to reflect command set reduction
  - `command-reference.md`: reduced command count 25→19; removed Testing & Bugs, fix-review-feedback, and Infrastructure sections; updated diagrams and troubleshooting table
  - `document-flow.md`: removed phases 4-5 from flowchart (test spec generation, E2E test, bug management)
  - `README.md`: renumbered scenarios 13-15 to 12-14; removed AWS infrastructure scenario entry
  - `evolution-comparison.md`: updated upgraded command count 19→13; removed deleted commands from upgrade table
- **[Claude Skills]** `tdk-skill-docs-sync/docs-structure-map.md`: removed Testing & Bugs and Infrastructure skill categories

### Removed
- **[tdk-core]** Deleted 6 deprecated skills
  - `tdk-fix-bug` (was 1.0.4) — bug fix after E2E test failures
  - `tdk-fix-review-feedback` (was 1.0.4) — auto-fix from code review reports
  - `tdk-generate-aws-architecture` (was 1.0.4) — AWS architecture doc generation
  - `tdk-generate-aws-cfn` (was 1.0.2) — CloudFormation nested stack generation
  - `tdk-generate-test-spec` (was 1.0.4) — E2E test specification generation
  - `tdk-run-e2e-test` (was 1.0.2) — Playwright E2E test execution
- **[Scripts]** Deleted 6 bash scripts: `fix-bug.sh`, `fix-review-feedback.sh`, `generate-aws-architecture.sh`, `generate-aws-cfn.sh`, `generate-test-spec.sh`, `run-e2e-test.sh`
- **[Templates]** `test-spec-template.md` removed
- **[Guides]** Scenario `12-aws-infrastructure-end-to-end.md` removed

## [1.35.0] - 2026-05-02

### Changed
- **[General]** Removed `document-skills@tdk-plugin-marketplace` from enabled plugins in `.claude/settings.json`
- **[Setup]** Removed `document-skills` from plugin registry documentation and setup instructions

### Removed
- **[Skills]** `document-skills` plugin (v1.0.4) removed
  - `docx` (was 1.0.2) — Word document processing with OOXML schemas and Python scripting utilities
  - `pdf` (was 1.0.2) — PDF form field extraction, filling, and bounding box validation scripts
  - `pptx` (was 1.0.2) — PowerPoint processing with HTML-to-PPTX converter and OOXML schema support
  - `xlsx` (was 1.0.2) — Excel file recalculation utility

## [1.34.0] - 2026-05-01

### Added
- **[Scripts]** New `json-field.ts` CLI utility for reading and writing JSON fields using dot-notation paths

### Changed
- **[General]** Added `effortLevel: "high"` to Claude Code settings; removed `specify-devtools` from enabled plugins
- **[Setup]** Removed `specify-devtools` references from plugin marketplace setup documentation
- **[Scripts]** Updated changelog verify test fixtures from decommissioned `specify-devtools` to `tdk-utils`/`brainstorming`; cleaned up legacy comment in `seed-versions.ts`

### Removed
- **[specify-devtools]** Decommissioned plugin — removed from marketplace manifest, settings, and setup docs; skills migrated to root-level `.claude/skills/` (tdk-skill-docs-sync, tdk-bump, tdk-distribute)

## [1.33.2] - 2026-04-29

### Added
- **[Scripts]** New test (`handle-existing-plan-paths.test.ts`) asserting `handle-existing-plan.md` enforces `phases/` path conventions

### Changed
- **[Skills]** `tdk-plan` reference docs updated to `phases/` subdirectory convention
  - `handle-existing-plan.md`: Updated path prompts, dirty-guard regex, collision check, and Phases table links to `phases/phase-NN-*.md`
  - `plan-organization.md`: Updated directory tree, Phases section description, table examples, and file-naming rule
- **[Scripts]** Parser and tests updated for `phases/` path support
  - `phases-table-parser.ts`: `isValidPath()` now accepts `phases/` prefix; updated error message example to `phases/phase-02-x.md`
  - `phases-table-parser.test.ts`: Updated expected error message to match new example

## [1.33.1] - 2026-04-29

### Removed
- **[General]** `compute-manifest.py` — Python manifest computation script removed; replaced by Bun TypeScript port

### Added
- **[Scripts]** TypeScript port of manifest computation (`bun run manifest`)
  - `compare.ts` — file/component comparison; fixes Python bug where `changed_components` was always `[]`
  - `compute.ts` — CLI entry point
  - `find-project-root.ts` — git + upward `.specify/` root detection
  - `identify-components.ts` — component discovery by directory structure
  - `io.ts` — atomic manifest JSON load/write
  - `scan-files.ts` — recursive file scanner + SHA-256 hasher
  - `seed-versions.ts` — version seeding from `plugin.json` for migration
  - `types.ts` — shared TypeScript type definitions
- **[Scripts]** Unit tests for manifest modules
  - `compare.test.ts` — 10 test cases for `compareComponents`
  - `identify-components.test.ts` — tests for `identifyComponents`

### Changed
- **[Scripts]**
  - `package.json` — added `manifest` npm script
  - `check-cross-consistency.ts` — 3 fix hints updated to `bun run manifest`
- **[Skills]** tdk-bump and tdk-distribute updated to reference `bun run manifest`
  - `tdk-bump/SKILL.md` — Step 6/11 commands updated; `removed_components` added to output schema; DoD #4 refined; Phase 1 migration notice removed
  - `tdk-distribute/SKILL.md` — troubleshooting references updated

## [1.33.0] - 2026-04-27

### Added
- **[Templates]** New documentation templates for project-wide source code layout and technical context
  - `source-code-structure-template.md` — template for `source-code-structure.md` (SOT for plan.md `### Source Code` section)
  - `technical-context-template.md` — template for `technical-context.md` (SOT for plan.md `## Technical Context` section)

### Changed
- **[Skills]** tdk-plan reference files updated with SOT pre-load steps
  - `design-phase.md` — added "Project Source Layout SOT Pre-load": read `source-code-structure.md` before filling `### Source Code`; falls back to boilerplate if missing
  - `research-phase.md` — added "Project Tech Baseline SOT Pre-load": read `technical-context.md` before filling `## Technical Context`; falls back to codebase scan if missing

## [1.32.0] - 2026-04-26

### Added
- **[tdk-core]** Comprehensive documentation for tdk-plan skill
  - Cross-plan dependencies detection guide
  - Design phase workflow documentation
  - Plan organization and structure reference
  - Red team workflow procedures (reliability, security, skeptic)
  - Research phase guidelines
  - Scope challenge resolution framework
  - Validation question framework and workflows
  - Modes and gates reference documentation
  - Output standards and handle-existing-plan guides

- **[tdk-utils]** Three new red-team agents for critical analysis
  - tdk-red-team-reliability: Analyzes implementation reliability and robustness
  - tdk-red-team-security: Evaluates security considerations and threat models
  - tdk-red-team-skeptic: Challenges assumptions and explores alternative approaches

- **[Guides]** New tdk-ut-skills-usage guide documenting unit test skill workflows

- **[Scripts]** New TypeScript utilities for cross-plan operations
  - cross-plan-deps-detectors.ts: Detect dependencies across plan files
  - parse-plan-frontmatter.ts: Parse plan file frontmatter metadata
  - scan-cross-plan-deps.ts: Scan and analyze cross-plan dependencies

### Changed
- **[tdk-core]** Major refactoring of tdk-plan skill documentation
  - Extracted inline documentation into focused reference files
  - Reorganized skill definition for clarity and maintainability
  - Updated tdk-ut-plan skill with enhanced documentation

- **[tdk-utils]** Documentation improvements
  - Enhanced brainstorming skill scripts documentation
  - Updated planning skill references for codebase understanding and project knowledge
  - Improved common environment setup documentation

- **[General]** Configuration and template updates
  - Updated .gitignore for new build artifacts and codebase tools
  - Enhanced plan, task, and test specification templates
  - Aligned documentation standards across guides

### Deprecated
- Plan template references deprecated in favor of phase-based documentation structure

## [1.31.0] - 2026-04-22

### Added
- **[tdk-core]** Mirror test strategy support and validation
  - tdk-ut-auto: Support `testMapping.strategy = 'mirror'` for test directory selection
  - tdk-ut-check-rules: New Step 0.5 for handling config parse errors with migration guidance
  - tdk-ut-check-rules: New Step 2 for mirror structure validation with orphan test detection and handling
  - tdk-ut-create-rules: Mirror strategy documentation
  - tdk-ut-generate: Mirror strategy documentation
  - tdk-ut-plan: Mirror strategy documentation

### Changed
- **[Scripts]** Enhanced CLI error handling and validation utilities
  - Added mirror-validator utility for detecting and validating mirror test structure
  - Updated config parser to emit `mirrorValidation` for mirror strategy workspaces
  - Enhanced error handling in check-rules and cli-error-handler
  - Updated test detection and validation logic

## [1.30.0] - 2026-04-22

### Added
- **[tdk-core]** Test fixture `expected-decisions.md` for tdk-ut-auto skill validation
- **[Scripts]** New utility `phases-table-parser.ts` — TypeScript parser for extracting and validating dependency tables from plan markdown files; includes 14 comprehensive test fixtures covering canonical, edge cases, and invalid scenarios

### Changed
- **[Guides]** Comprehensive documentation updates across 12 guide files — enhanced scenarios (full feature development, quick specification, quality review, unit testing, progress tracking, mid-development changes, existing feature resumption, page design, requirement changes) with improved clarity and workflow examples
- **[tdk-core]** Skills documentation and workflows updated: tdk-analyze, tdk-change-requirement, tdk-checklist, tdk-implement-from-plan, tdk-plan, tdk-status, tdk-tasks, tdk-ut-auto — enhanced with clearer step descriptions, improved branching logic, and comprehensive error handling
- **[tdk-utils]** Skills documentation and workflows: brainstorming (improved research integration), planning (output standards refinement)
- **[Scripts]** feature/status.ts significantly enhanced with improved phase table parsing and status reporting; check-prerequisites.ts and utils/common.ts minor improvements for integration support
- **[Templates]** Incremental refinements to checklist, plan, and tasks templates

### Renamed
- **[tdk-core]** Skill `tdk-implement` → `tdk-implement-task` for clearer intent (task-specific implementation vs. general implementation)

## [1.29.0] - 2026-04-19

### Added
- **[tdk-utils]** New `researcher` agent and `research` skill — comprehensive technical research agent for evaluating technologies, analyzing architectures, gathering requirements; supports multiple research sources (websites, documentation, APIs); integrates with docs-seeker and context7 for knowledge synthesis

### Changed
- **[Plugins]** Simplified `plugin.json` across all 9 plugins — removed redundant `"skills": "./skills/"` and `"hooks": "./hooks/hooks.json"` fields. Claude marketplace auto-discovers these via directory structure.
- **[tdk-utils]** Version bumped `1.4.6 → 1.5.0` for new agent/skill capability
- **[Configuration]** Added `.specify.json.example` config sections for research skill: `skills.research.useGemini` flag and `gemini.model` selection

## [1.28.0] - 2026-04-19

### Changed
- **[Plugins]** Standardize `plugin.json` layout across all 8 plugins — moved to `.claude-plugin/plugin.json` subdir (Claude marketplace convention). Affects `document-converter` (0.0.3 → 0.0.4), `document-skills` (1.0.3 → 1.0.4),  `tdk-core` (1.2.12 → 1.2.13), `tdk-memory` (0.2.3 → 0.2.4), `tdk-test-api` (1.0.2 → 1.0.3), `tdk-utils` (1.4.5 → 1.4.6). `specify-devtools` was already nested — plugin bumped `0.6.0 → 0.6.1` for coupled simplification below.
- **[Scripts]** `verify.ts / fs-helpers.ts:resolvePluginJson()` simplified to single-path (nested only). Removed flat-path fallback dead code. `fixture-builder.ts` drops `nested?: boolean` knob — all fixtures build under `.claude-plugin/`. Breaking change for external projects still on flat layout. Skill `tdk-bump` 1.2.0 → 1.2.1.

### Migration
- Downstream projects consuming this marketplace: no action required — `marketplace.json > plugins[].source` references plugin directories, not `plugin.json` paths; Claude auto-discovers the nested file.
- Downstream projects that custom-read `plugin.json` paths: update to `.claude-plugin/plugin.json` (breaking).

## [1.27.0] - 2026-04-17

### Changed
- **[Skills]** `tdk-bump` — port `collect-diff-data.py` → TypeScript (Bun runtime). Python dependency removed for Step 1 of the workflow; Steps 6 and 11 still use `compute-manifest.py` (Python). Skill version bumped `1.0.15 → 1.1.0` (runtime requirement change — Bun ≥ 1.0 required). Output JSON is byte-identical to prior Python version (validated on 5 scenarios including error paths).

### Removed
- **[Skills]** `tdk-bump/scripts/collect-diff-data.py`, `scripts/tests/test_collect_diff_data.py`, `scripts/tests/__init__.py` — replaced by `collect-diff-data.ts` + `collect-diff-data.test.ts`.

## [1.26.5] - 2026-04-17

### Changed
- **[Scripts]** Refactored config detection CLI to improve API clarity
  - detect-config.ts: Updated command output to use new utility functions (findConfigFile, parseConfig, loadFeatureEnv, readTestApiConfig) and removed resultToJson helper
  - common.ts: Changed default feature prefix from 'aa' to 'feat' for semantic clarity; improved parameter naming in readTestApiConfig
  - config.ts: Removed rawConfig field from public ConfigResult interface and removed resultToJson export (moved to inline JSON serialization in CLI)
- **[Skills]** Updated tdk-load-project-context documentation
  - Updated SKILL.md to reference new featureEnv and testConfig output fields instead of deprecated rawConfig structure
- **[Tests]** Enhanced test coverage for config detection CLI
  - detect-config.test.ts: Added test D-07 validating CLI output envelope replaces rawConfig with featureEnv + testConfig
  - common.test.ts: Updated test expectations to match new default prefixList ('feat' instead of 'aa')

## [1.26.4] - 2026-04-16

### Changed
- **[tdk-core]** Enhanced module detection in UT skills
  - tdk-ut-auto: Added Step 0b module detection and configuration with interactive user prompts
  - tdk-ut-check-rules: Added Step 0b module detection with module creation flow and validation
  - tdk-ut-create-rules: Added Step 0b module detection supporting existing and new module paths
  - tdk-ut-generate: Added Step 0b module detection and module-aware test generation setup
  - tdk-ut-plan: Added Step 0b module detection with sub-workspace and module-level orchestration
- **[Scripts]** Improved UT command error handling and configuration management
  - Added cli-error-handler.ts for standardized error handling across UT commands
  - Enhanced auto.ts, check-rules.ts, create-rules.ts, generate.ts, plan.ts with improved error management
  - Updated config.ts and types.ts for better type definitions and configuration utilities
  - Enhanced ut-scripts.test.ts test coverage for CLI error scenarios

## [1.26.3] - 2026-04-14

### Added
- **[tdk-utils]** Unit tests for brainstorming script configuration
  - test_brainstorm_config.py with config validation tests
- **[specify-devtools]** Unit tests for diff data collection
  - test_collect_diff_data.py with changelog diff parsing tests

### Changed
- **[tdk-core]** Configuration format and parser updates
  - Migrated config format from YAML (.specify.yaml) to JSON (.specify.json)
  - Enhanced speckit-config-reader to support JSON format with auto-migration from YAML
  - Updated test fixtures and context builder to use new JSON format
  - Updated 7 skills documentation to reference .specify.json instead of .specify.yaml: tdk-implement-from-plan, tdk-implement, tdk-sub-workspace-init, tdk-sub-workspace-list, tdk-ut-create-rules, tdk-ut-generate, tdk-ut-plan
- **[tdk-memory]** Documentation updates
  - tdk-memory-init skill updated for .specify.json compatibility
- **[tdk-test-api]** Test code generation updates
  - tdk-test-api-gen-code-playwright-ts: auth strategy patterns and Playwright config patterns refined
  - tdk-test-api-plan: documentation clarifications
- **[tdk-utils]** Utility updates
  - brainstorm.py: improved config handling and documentation
  - Updated 3 skills for consistency: tdk-load-project-context, tdk-setup-guide, tdk-validate-task-id
- **[specify-devtools]** Changelog and distribution improvements
  - tdk-bump: simplified diff collection script and enhanced SKILL documentation
  - tdk-distribute: documentation updates

## [1.26.2] - 2026-04-12

### Changed
- **[tdk-ut-auto]** Enhanced documentation for --module parameter support
- **[tdk-ut-check-rules]** Added module-level rules checking capability
- **[tdk-ut-create-rules]** Extended to support module-specific configurations; improved .specify.json handling
- **[tdk-ut-generate]** Updated documentation for module-aware test generation
- **[tdk-ut-plan]** Enhanced planning for module-specific unit test workflows
- **[Scripts]** Improved config handling and enhanced test coverage for UT commands

## [1.26.1] - 2026-04-12

### Changed
- **tdk-core** YAML indentation standardization across 30 skills (3-space → 2-space indent)
- **tdk-utils** YAML indentation standardization across 2 skills (3-space → 2-space indent)
- **specify-devtools** YAML indentation standardization in tdk-bump skill

## [1.26.0] - 2026-04-11

### Added
- **Scripts** New TypeScript-based command infrastructure with bun runtime (replaces bash)
  - Config detection and management CLI (detect-config, config diff, config sync)
  - Feature workflow commands (create-new-feature, status tracking)
  - Unit test automation commands (plan, generate, check-rules, auto mode)
  - Utility commands (check-prerequisites, setup-plan, sync-commands)
  - Comprehensive test suites for CLI and security validation

### Changed
- **Configuration** Migrated from `.specify.yaml` to `.specify.json` format for configuration metadata
  - Enhanced version tracking and architecture support
  - Improved changelog exclusion patterns
  - Refined spec folder and ticket format configuration

- **Setup** Enhanced setup.sh with automatic dependency installation
  - Auto-detect OS (Linux, macOS, Windows) and architecture (amd64, arm64)
  - Auto-install jq, yq, and bun with fallback to manual installation guidance
  - Improved prerequisite checking flow

- **Skills** Updated 30 skill definitions with new TypeScript script references
  - Migrated from bash check-prerequisites.sh to TypeScript CLI commands
  - Updated parameter names and JSON output handling
  - Enhanced documentation for new bun-based infrastructure
  - Affected plugins: tdk-core, tdk-utils, specify-devtools

### Removed
- **Configuration** Deprecated `.specify.yaml` and `.specify.yaml.example` (replaced by JSON format)

## [1.24.0] - 2026-04-05

### Added
- **[Scripts]** Centralized `compute-manifest.py` for SHA-256 file hashing and component version tracking across all plugins
- **[General]** Centralized `manifest.json` replacing per-plugin inline checksum tracking

### Changed
- **[General]** Relocated `marketplace.json` to `.claude-plugin/` at git root for auto-detection; updated all plugin sources to absolute paths with `strict` mode
- **[General]** Cleaned inline `skills` checksum objects from all plugin.json files, replaced with `"skills": "./skills/"` path reference
- **[General]** Relocated specify-devtools plugin.json to `.claude-plugin/` subdirectory
- **[Skills]** Updated changelog-generator and distribute skill docs to reference centralized manifest system
- **[Skills]** Updated `collect-diff-data.py`, `scan-skill-docs-gaps.py`, `sync-distribute-common-files.py` to use `manifest.json`
- **[Setup]** Removed manual local marketplace registration from setup.sh and docs (auto-detected via `.claude-plugin/`)
- **[General]** Updated `distribute.sh` to use `compute-manifest.py` for component-level diffs
- **[General]** Fixed whitespace in `.claude/settings.json`

### Removed
- **[Skills]** Deleted `compute-skill-checksums.py` (replaced by `compute-manifest.py`)

## [1.23.1] - 2026-04-03

### Changed
- **[General]** `.specify/.specify.yaml`: added `logLevel` configuration and documented hook logging levels/content policy (`Trace`/`Debug` allow content; higher levels do not).
- **[Hooks]** `tdk-core/hooks/dev-context-injector.cjs`: enriched hook log payload with explicit `message` fields for skip/success paths and included injected context content in success events.
- **[General]** `tdk-core/lib/hook-logger.cjs`: added config-aware content logging gate (`shouldLogContent()`), `message` field persistence, and conditional `content` logging only when log level is `Debug` or `Trace`.
- **[General]** `tdk-core/lib/speckit-config-reader.cjs`: added `logLevel` defaulting/parsing support in both YAML parser paths and normalized config output.

## [1.23.0] - 2026-04-03

### Added
- **[General]** Added `.specify/.specify.yaml` as the central workspace configuration (architecture, docs path, git defaults, changelog exclude, and spec ticket format settings).
- **[Skills]** Added compiled cache artifact `tdk-distribute/scripts/__pycache__/sync-distribute-common-files.cpython-313.pyc` alongside distribute script updates.

### Changed
- **[Skills]** `tdk-distribute/SKILL.md`: migrated guidance from `manifest.yaml` skill checksums to per-plugin `plugin.json` checksums; documented new sync flags (`--with-claude`, `--force`, `--verbose`) and CLI wrapper usage.
- **[Skills]** `tdk-distribute/scripts/sync-distribute-common-files.py`: switched skill comparison source from `manifest.yaml` to `plugin.json`, added verbose logging, force-update mode, optional `.claude/` sync path, and improved directory exclude matching.

### Removed
- **[General]** Removed `tdk-core/.logs/hook-log.jsonl` from tracked configuration files.

## [1.22.1] - 2026-04-02

### Changed
- **[General]** `tdk-core/lib/context-builder.cjs`: removed duplicate Workspace section injection and added `Spec Context` output (spec folder, current branch, active ticket extraction from branch).
- **[General]** `tdk-core/__tests__/context-builder.test.cjs`: added coverage for ticket extraction, spec-context rendering, and regression test ensuring Workspace section is emitted once.

## [1.22.0] - 2026-04-02

### Added
- **[Hooks]** Added hook configuration system with `UserPromptSubmit` event support in tdk-core
- **[Hooks]** Added `dev-context-injector.cjs` hook to inject speckit development context on each prompt
- **[Lib]** Added `context-builder.cjs` for building speckit development context
- **[Lib]** Added `hook-logger.cjs` for hook execution logging with log rotation
- **[Lib]** Added `speckit-config-reader.cjs` for parsing .specify.yaml configuration
- **[Configs]** Added hook guidelines: development-principles.md, modularization-guidelines.md, subagent-guidelines.md
- **[Tests]** Added test suite for tdk-core hooks and lib modules

### Changed
- **[General]** tdk-core/plugin.json: added hooks field to register hook configuration

## [1.21.2] - 2026-03-29

### Changed
- **[General]** `.specify/.specify.yaml`: updated the architecture auto-detection note from `/docs:init` to `/tdk-config-init`.
- **[Skills]** `tdk-config-diff`, `tdk-config-index`, `tdk-config-sync`: synchronized slash command naming from the `/docs:*` group to `/tdk-config-*` in titles, examples, and follow-up run suggestions.
- **[Scripts]** `.specify/scripts/bash/config/diff.sh` and `.specify/scripts/bash/config/index.sh`: updated command reference comments to use the new `/tdk-config-*` command set.

## [1.21.1] - 2026-03-28

### Changed
- **[Skills]** `tdk-implement` and `tdk-implement-from-plan`: improved UT phase detection (including signals from `Delegate to:`), auto-detected `--sub-workspace`, and added orchestration branching based on `ut-plan.md` status (`/tdk-ut-generate` when a plan exists, `/tdk-ut-auto` when it does not).
- **[Skills]** `tdk-plan`: added an auto-include rule for a “Unit Test Planning” phase at the end of the plan when applicable, and clarified the boundary between plan-only behavior and execution delegation.
- **[Skills]** `tdk-ut-auto`: updated trigger/orchestration descriptions and added a “Called By” table to standardize invocation flow from plan/implement.

## [1.21.0] - 2026-03-28

### Added
- **[Skills]** Added `specify-devtools/tdk-skill-docs-sync` skill to scan and sync marketplace skill documentation, including deterministic gap scanning script and docs structure mapping reference.

### Changed
- **[Guides]** Updated command and workflow documentation to reflect 37 commands and include `tdk-batch-design`, `tdk-test-viewpoint`, and `tdk-implement-from-plan` in command reference, document flow, and evolution comparison guides.
- **[Skills]** `tdk-utils` guide skills (`obsidian-brain`, `tdk-setup-guide`, `tdk-skill-guide`) now enforce explicit smart-obsidian vault path rules to prevent `.specify/` double-prefix and empty-path errors.

## [1.20.1] - 2026-03-27

### Changed
- **[Skills]** `tdk-core/tdk-ut-auto`: refactored to orchestrator pattern that delegates to `/tdk-ut-check-rules`, `/tdk-ut-create-rules`, `/tdk-ut-plan`, and `/tdk-ut-generate`; clarified mandatory stop conditions and standardized step-by-step workflow.

## [1.20.0] - 2026-03-27

### Added
- **[Claude Hooks]** Added `destructive-command-block.cjs` to block destructive shell commands (`rm`, `rmdir`, `git reset --hard`, force push) at PreToolUse for safer command execution.
- **[Claude Hooks]** Added `privacy-block.cjs` to block access/search on sensitive files and secret-like patterns, with explicit user-approval flow via `AskUserQuestion` marker payload.

### Changed
- **[General]** `.claude/settings.json`: enabled `PreToolUse` hooks for `Bash` destructive-command blocking and `Bash|Glob|Grep|Read|Edit|Write` privacy blocking.

## [1.19.1] - 2026-03-27

### Changed
- **[Skills]** `tdk-utils/tdk-skill-guide`: switched to smart-obsidian MCP-first tool strategy, adding MCP availability guard and fallback flows for overview/detail/search/scenario/tips modes.

## [1.19.0] - 2026-03-27

### Added
- **[Docs]** Added centralized docs index at `.specify/docs/README.md` and guides hub at `.specify/docs/guides/README.md` to improve navigation by purpose.
- **[Setup]** Added Claude Code setup visual assets (extension and Windows terminal screenshots) and plugin marketplace setup screenshots under `.specify/docs/setup/`.
- **[Skills]** Added `tdk-setup-guide` and `tdk-skill-guide` skills to `tdk-utils` for interactive setup guidance and skill discovery.

### Changed
- **[Guides]** Reorganized documentation paths from `docs/` and `.specify/plugins/docs/` into `.specify/docs/guides/` and `.specify/docs/setup/`, including scenario files and setup guides.
- **[Setup]** Updated setup documentation links and references across Claude/Obsidian/plugin marketplace guides.
- **[Skills]** `tdk-bump` updated grouping guidance and diff collection mapping to classify `.specify/docs/guides/` as **Guides** and `.specify/docs/setup/` as **Setup**.
- **[Scripts]** Updated `.specify/setup.sh` paths/messages to point to the new `.specify/docs/setup/` locations.

## [1.18.0] - 2026-03-26

### Added
- **[Claude Skills]** New skill `tdk-test-viewpoint`: generates high-level test viewpoints (観点) from spec.md and ba-requirement.md, outputting UTF-8 BOM CSV. Includes SKILL.md, sample CSV example, element-type matrix, generation guidelines, and quality checklist references.

### Changed
- **[Scripts]** `status.sh`: updated task ID regex to support flexible alphanumeric formats (T###, PnTnn, etc.) instead of only T### pattern.

## [1.17.2] - 2026-03-26

### Added
- **[Config]** `.specify/.specify.yaml`: Add `changelog.exclude` config for tdk-bump skill

### Changed
- **[Skills]** tdk-bump: Move version source from top-level `version` to `metadata.version` in marketplace.json; refactor collect-diff-data.py to read changelog.exclude from `.specify/.specify.yaml`

## [1.17.1] - 2026-03-26

### Changed
- **[Skills]** Refactor 7 tdk-core skills to use `tdk-load-project-context` skill instead of direct `detect-config.sh` script invocation: `tdk-constitution`, `tdk-sub-workspace-init`, `tdk-sub-workspace-list`, `tdk-ut-auto`, `tdk-ut-create-rules`, `tdk-ut-generate`, `tdk-ut-plan`

## [1.17.0] - 2026-03-26

### Added
- **[tdk-utils]** New skill `tdk-validate-task-id` — extracted task ID validation logic shared across tdk-core skills
- **[tdk-utils]** New skill `tdk-load-project-context` — extracted project context loading shared across tdk-core skills

### Changed
- **[tdk-core]** 21 skills refactored to use `tdk-validate-task-id` and `tdk-load-project-context` for task ID validation and project context loading (DRY improvement)
- **[tdk-utils]** Updated plugin configuration
- **[Scripts]** Updated `auto.sh` and `check-rules.sh` scripts

## [1.16.0] - 2026-03-25

### Added
- **[Claude Skills]** New skill `tdk-batch-design` for batch design document generation with Scenario A (new batch) and B (existing code impact) support
- **[Claude Skills]** Added `template-filling-rules.md` reference for tdk-batch-design skill with section-by-section filling guidance

### Changed
- **[General]** `.claude/settings.json` — Added permissions deny list (security hardening: blocks dangerous rm, git push/reset, docker prune, shutdown commands)

## [1.15.3] - 2026-03-22

### Added
- **[Claude Skills]** `tdk-ui-design`: New skill for generating comprehensive UI design specifications (screen item specs, logic, error messages) with page design templates, layout guidelines, and approval sections
- **[Claude Skills]** `tdk-ui-design/references/template-filling-rules.md`: Template rules for UI design document generation ensuring consistent component naming, error handling patterns, and screen state documentation
- **[Claude Skills]** `tdk-ba-requirement/references/template-filling-rules.md`: Template rules for BA requirement document generation with section-by-section filling guidance
- **[Claude Skills]** `tdk-api-design/references/template-filling-rules.md`: Template rules for API design document generation (moved from tdk-db-design consolidation)
- **[Scripts]** `.specify/scripts/bash/clone-template.sh`: New bash utility (118 lines) for cloning reusable skill/template files with destination normalization, backup, and progress output

### Changed
- **[Claude Skills]** `tdk-api-design/SKILL.md`: Refactored from partial DB design — now consolidates database/API schema design into unified skill with Scenario A (new design) and B (existing code impact) support
- **[Claude Skills]** `tdk-ba-requirement/SKILL.md`: Updated with clarified sections and template reference paths; simplified presentation of BA requirement generation workflow
- **[Claude Skills]** `tdk-api-design/references/db-schema-format-convention.md`: Renamed from tdk-db-design reference (now part of tdk-api-design); maintains column types, index naming, FK patterns for CommonDragon
- **[Skills]** `tdk-specify-pages/SKILL.md`: Minor refinements to page design specification workflow
- **[Scripts]** `tdk-utils/shard-doc/scripts/engine.py`: Enhanced document sharding logic (2-line patch)
- **[Scripts]** `specify-devtools/tdk-bump/scripts/collect-diff-data.py`: Extended diff collection for improved file grouping (6-line addition)
- **[Docs]** `docs/tdk-command-guide.md`: Updated command references to reflect skill consolidation
- **[Docs]** `docs/tdk-document-flow.md`: Updated workflow documentation for consolidated design skills

### Removed
- **[Claude Skills]** `tdk-db-design/SKILL.md`: Consolidated into `tdk-api-design` skill — database design is now covered under unified API/database schema design workflow

## [1.15.2] - 2026-03-19

### Added
- **[General]** .specify/setup.sh: New SpecKit automated setup script with smart re-run detection (skips already-installed components), prerequisite validation (Python, jq, yq, git), venv management, config detection, and colorized step-by-step output

### Changed
- **[Skills]** tdk-bump: Bumped patch version for collect-diff-data.py enhancements
- **[Scripts]** collect-diff-data.py: Enhanced `is_excluded()` function to support glob patterns (`**`, `*`) in addition to exact matches and directory prefixes
- **[General]** marketplace.json: Added `.specify/specs/**` to changelog exclusion patterns to prevent spec files from being included in configuration change tracking

## [1.15.1] - 2026-03-18

### Changed
- **[Skills]** tdk-bump: Enhanced path pattern matching with glob support (**, *) to support flexible .specify/ component grouping
- **[Scripts]** collect-diff-data.py: Added regex module and updated COMPONENT_MAP for better path pattern handling including nested structures (agents, hooks under .specify/**)

## [1.15.0] - 2026-03-18

### Added
- **[General]** ctx7-setup.md: Setup guide for Context7 plugin integration (MCP tools: resolve-library-id, query-docs)
- **[General]** github-mcp-setup.md: Setup guide for GitHub MCP server read-only access (PAT setup, remote/local modes, available tools)

### Changed
- **[Claude Agent Config]** settings.json: Added context7-plugin@context7-marketplace to enabled plugins; moved env block before hooks
- **[Embedded Skills]** docs-seeker SKILL.md: Refactored from script-based workflow to MCP tool routing chain (context7 MCP → GitHub MCP → WebFetch → WebSearch); removed script dependency

### Removed
- **[Embedded Skills]** docs-seeker: Removed legacy scripts (analyze-llms-txt.js, detect-topic.js, fetch-docs.js + test suite), workflow files (library-search.md, repo-analysis.md, topic-search.md), references/ docs, .env.example, and package.json — replaced by MCP tool routing

## [1.14.1] - 2026-03-18

### Changed
- **[General]** Added `docs-seeker` skill path to `.claude-plugin` marketplace plugin configuration

## [1.14.0] - 2026-03-16

### Added
- **[Embedded Skills]** `tdk-specify`: Added evals test suite (`evals/evals.json`) with 3 test cases covering English spec generation, Vietnamese input handling, and missing-description error handling

### Changed
- **[Embedded Skills]** `tdk-analyze`: Enriched frontmatter with `argument-hint`, `compatibility`, `user-invocable`, `license`, `metadata` (category, requires, input_format, output_format, examples)
- **[Embedded Skills]** `tdk-memory-changelog`: Added `metadata` block with category `Analysis & Review` and `requires: [tdk-memory-init]`
- **[Embedded Skills]** `tdk-memory-checksum`: Added `metadata` block with category `Context & Memory` and `requires: [tdk-memory-init]`
- **[Embedded Skills]** `tdk-memory-init`: Added `metadata` block with full input/output format, examples, and `requires: []`
- **[Embedded Skills]** `tdk-memory-preload`: Added `argument-hint` and `metadata` block with category, requires, input/output format, and examples
- **[Embedded Skills]** `tdk-memory-query`: Added `metadata` block with examples, marked `user-invocable: true`, added `argument-hint`
- **[Embedded Skills]** `tdk-memory-update`: Added `metadata` block with category `Context & Memory`, requires chain, and examples

## [1.13.0] - 2026-03-15

### Added
- **[Claude Agent Config]** Added new `tdk-api-design` skill for generating API design documents from feature specifications
- **[Templates]** Added template for `api_design.md` generation

### Changed
- **[General]** Improved `tdk-specify-pages` skill prompt to better handle missing documentation, use actual API endpoints, follow UI/UX guidelines, and provide a clearer final summary

## [1.12.1] - 2026-03-15

### Changed
- **[Claude Agent Config]** Added `user-invocable: false` to 14 skill frontmatters to prevent direct user invocation (sequential-thinking, docx, pdf, pptx, xlsx, tdk-memory-checksum, brainstorming, common, context-engineering, docs-seeker, obsidian-brain, planning, problem-solving, repomix, shard-doc)

### Removed
- **[Claude Agent Config]** Deleted local `.claude/skills/docs-seeker/` (17 files) — skill now available via `tdk-utils` plugin marketplace only

## [1.12.0] - 2026-03-15

### Added
- **[Claude Agent Config]** New `tdk-db-design` skill — generates DB design documents for leader/PO approval with Scenario A (new DB) and B (existing code impact) support
- **[Claude Agent Config]** DB design format convention reference (`db-design-format-convention.md`) — column types, index naming, FK patterns for CommonDragon
- **[Templates]** DB design output template (`db-design-template.md`) — standardized markdown table format with new/modified tables, impact analysis, ER diagram, and approval sections

### Changed
- **[Claude Agent Config]** Updated `tdk-ba-requirement` skill template path reference from `ba-requirement-output-template.md` to `ba-requirement-template.md`
- **[Templates]** Renamed BA requirement template for naming consistency (`ba-requirement-output-template.md` → `ba-requirement-template.md`)

## [1.11.0] - 2026-03-15

### Added
- **[Claude Agent Config]** New `tdk-ba-requirement` skill for generating BA requirement documents from feature specifications (includes task validation, spec parsing, technical implication analysis, and approval section generation)
- **[Templates]** New `ba-requirement-output-template.md` template with structured sections for requirements, analysis, clarifications, and approval sign-off

## [1.10.5] - 2026-03-13

### Added
- **[Embedded Skills]** `tdk-memory-preload`: Added `flow-preload-mcp.md` and `flow-preload-normal.md` — per-skill MCP and non-MCP execution flow references
- **[Embedded Skills]** `tdk-memory-query`: Added `flow-available-mcp.md` and `flow-query-normal.md` — per-skill MCP and non-MCP execution flow references
- **[Embedded Skills]** `tdk-memory-update`: Added `flow-update-mcp.md` and `flow-update-normal.md` — per-skill MCP and non-MCP execution flow references

### Changed
- **[Embedded Skills]** `tdk-memory-preload/SKILL.md`: Simplified — Step 0 now redirects to `flow-preload-mcp.md` or `flow-preload-normal.md` based on MCP availability, replacing 100+ lines of inlined steps
- **[Embedded Skills]** `tdk-memory-query/SKILL.md`: Simplified — redirects to per-skill flow references after MCP availability check
- **[Embedded Skills]** `tdk-memory-update/SKILL.md`: Simplified — redirects to per-skill flow references after MCP availability check

### Removed
- **[General]** Deleted shared `references/mcp-tool-mapping.md` — replaced by per-skill flow reference files

## [1.10.4] - 2026-03-13

### Changed
- **[General]** `mcp-tool-mapping.md`: updated all MCP tool references to full `mcp__smart-obsidian__*` names; added deferred tools notice and explicit `ToolSearch("select:...")` requirement before first MCP call
- **[Embedded Skills]** `tdk-memory-preload`: expanded Step 0 with inline ToolSearch + step-by-step MCP check instead of cross-reference-only
- **[Embedded Skills]** `tdk-memory-query`: same Step 0 expansion as preload
- **[Embedded Skills]** `tdk-memory-update`: same Step 0 expansion as preload

## [1.10.3] - 2026-03-13

### Added
- **[General]** New shared reference `mcp-tool-mapping.md` for MCP/fallback tool mapping used by all tdk-memory skills

### Changed
- **[General]** `tdk-memory-preload`: refactored MCP availability check to Step 0 using shared reference; steps renumbered; simplified tool call descriptions
- **[General]** `tdk-memory-query`: same refactoring — MCP check to Step 0, guard checks to Step 1, steps renumbered
- **[General]** `tdk-memory-update`: same refactoring — MCP check to Step 0, read memory-index merged into Step 1, steps renumbered; removed duplicated MCP/fallback inline code blocks

## [1.10.2] - 2026-03-13

### Changed
- **[Embedded Skills]** `tdk-memory-preload`: Switch MCP availability guard from `list_vault_files` to `get_server_info` for more reliable health check
- **[Embedded Skills]** `tdk-memory-query`: Switch MCP availability guard from `list_vault_files` to `get_server_info` for more reliable health check
- **[Embedded Skills]** `tdk-memory-update`: Switch MCP availability guard from `list_vault_files` to `get_server_info` for more reliable health check

## [1.10.1] - 2026-03-12

### Changed
- **[General]** `tdk-memory-preload`: Added MCP Availability Guard (Step 0.5) detecting smart-obsidian MCP at runtime; added Step 2.5 cross-domain semantic discovery via `search_vault_smart`; updated Step 3 to load files via `get_vault_file` (MCP) or `tdk-memory-query` legacy fallback when MCP unavailable
- **[General]** `tdk-memory-query`: Added MCP Availability Guard (Step 0.5); updated Step 2 file resolution to use `list_vault_files` / `search_vault_smart` / `search_vault` MCP tools based on query flags; updated Step 3 to read via `get_vault_file` (MCP) or `Read` tool fallback
- **[General]** `tdk-memory-update`: Added MCP Availability Guard (Step 0.5); replaced section-anchor strategy with heading-based `patch_vault_file` / `create_vault_file` MCP tools in Step 4; updated Step 5 index rebuild to use `list_vault_files`; removed malformed-tag guard and section-anchor reference doc dependency; updated block ID guidance to heading-based targeting

## [1.10.0] - 2026-03-12

### Added
- **[Embedded Skills]** Added `docs-seeker` skill to `tdk-utils`: script-first documentation discovery via context7.com llms.txt standard; includes `detect-topic.js`, `fetch-docs.js`, `analyze-llms-txt.js` scripts with zero-token overhead, test suite (3 test files + runner), workflow references (library-search, repo-analysis, topic-search), and advanced/error/context7-patterns reference docs
- **[Embedded Skills]** Added `shard-doc` skill to `tdk-utils`: splits large markdown documents (200+ lines) into smaller section files by heading level, replaces extracted content with Obsidian `[[wikilinks]]`, generates navigation index; includes Python scripts (`engine.py`, `rewriter.py`, `shard_doc.py`), wikilink sharding pattern reference, and test samples

## [1.9.5] - 2026-03-10

### Added
- **[General]** Added `document-converter` plugin with `xlsx-to-csv` skill: converts XLSX files to CSV with auto-detect output directory (`{source}_CSV_AI`), multi-sheet support (each sheet → separate CSV file), recursive directory processing, UTF-8 BOM encoding for Excel compatibility, and `--overwrite` flag.

### Changed
- **[General]** Registered `document-converter` plugin in marketplace.json.

## [1.9.4] - 2026-03-08

### Changed
- **[Embedded Skills]** `tdk-implement-from-plan`: Phase detection upgraded to flexible regex supporting `##`–`####` headings with any separator (`:`, `.`, `—`, `-`). Added lightweight phase status tracking via `<!-- status:done -->`/`<!-- status:skipped -->` HTML comments written to plan.md. Split phase execution into UT phases (4B) and Implementation phases (4C). UT phases now strictly enforce delegation to `/tdk-ut-auto` — never write tests inline. Implementation phases explicitly require actual code output.
- **[Embedded Skills]** `tdk-status`: Fast-path display (plan.md without tasks.md) now reads `<!-- status:done/skipped -->` markers to show real progress (✅/⏭️/⏸️) with progress bar and percentage. Previously showed all phases as pending.
- **[Embedded Skills]** `tdk-ut-auto`: Script execution hardened to always run from workspace root (`git rev-parse --show-toplevel`). Added existence check for `auto.sh` before execution. `detect-config.sh` also anchored to workspace root.

## [1.9.3] - 2026-03-08

### Changed
- **[General]** `tdk-plan` skill: removed Phase 1 step that ran `update-agent-context.sh` to update AI agent context files
- **[General]** `planning` skill: removed Phase 1 step that referenced agent context update

### Removed
- **[Scripts]** Deleted `update-agent-context.sh` (817-line bash script) that auto-updated AI agent context files (Claude, Gemini, Copilot, Cursor, etc.) from plan.md data

## [1.9.2] - 2026-03-08

### Changed
- **[General]** Consolidated git and spec configuration into `.specify.yaml` under new `git:` and `specs:` sections (migrated from `.specify.env`)
- **[Scripts]** Updated `common-env.sh` to load config from `.specify.yaml` via `yq` instead of parsing `.specify.env`
- **[Claude Agent Config]** Updated `development-rules.md` config source table — replaced `.specify.env` row with `.specify.yaml → git:, specs:` reference
- **[Claude Agent Config]** Added `tdk-test-api@tdk-plugin-marketplace` to enabled plugins in `settings.json`
- **[Embedded Skills]** Updated all 16 tdk-core skills and archived commands to reference `.specify.yaml` `git.prefix-list` / `specs.default-folder` instead of `.specify.env` env vars
- **[Embedded Skills]** Updated `brainstorming` skill script to parse `.specify.yaml` for prefix config instead of `.specify.env`
- **[Embedded Skills]** Updated `tdk-distribute` docs to reference `.specify.yaml` instead of `.specify.env.example`

### Removed
- **[General]** Deleted `.specify.env` and `.specify.env.example` — git/spec configuration migrated into `.specify.yaml`

## [1.9.1] - 2026-03-08

### Changed
- **[General]** `marketplace.json`: Registered 2 new plugin bundles — `tdk-test-api` (API test automation: plan, test case generation, Playwright TS code gen) and `tdk-utils` (utility skills: brainstorming, planning, problem-solving, context-engineering, obsidian-brain, repomix, common)
- **[Embedded Skills]** `tdk-memory-init`: Added Step 5.1 — Obsidian enrichment for domain-overview.md (full frontmatter: aliases, type, domain, tags, created_at, updated_by; wikilinks to sibling files)
- **[Embedded Skills]** `tdk-memory-init`: Added Step 6.5 — generate `memory-map.canvas` visual domain map (Obsidian Canvas JSON, radial layout); SHA256 entry added to memory.yaml manifest
- **[Embedded Skills]** `tdk-memory-init`: Updated Step 6 memory-index.md domain table to use wikilink format for domain rows
- **[Embedded Skills]** `tdk-memory-update`: Added Step 4.1 — Obsidian enrichment for new files (frontmatter, wikilinks, callouts, block IDs)
- **[Embedded Skills]** `tdk-memory-update`: Added Step 4.2 — wikilink preservation rule when updating existing memory files
- **[Templates]** All 6 memory templates enriched with Obsidian-compatible frontmatter: aliases, type, multi-line tags, created_at, updated_by; title formats standardized (e.g. "{ScreenName} Screen", "{FlowName} Flow")

## [1.9.0] - 2026-03-08

### Added
- **[General]** New `tdk-utils` plugin in marketplace with 7 utility skills migrated from `.claude/skills/`: brainstorming, common, context-engineering, obsidian-brain, planning, problem-solving, repomix
- **[Claude Agent Config]** Enabled `tdk-utils@tdk-plugin-marketplace` in `settings.json`

### Changed
- **[General]** Updated README with `tdk-utils` plugin entry and updated installation example with `tdk-memory`
- **[Embedded Skills]** `tdk-core/tdk-plan`: Updated AI Docs Manager step to use `tdk-memory-query` skill instead of deprecated `memory-architect` script
- **[Scripts]** `specify-devtools/tdk-bump`: Fixed `compute-skill-checksums.py` docstring to show correct default skill version (`0.1.0`)

### Removed
- **[Claude Agent Config]** Removed `claude-code` skill from `.claude/skills/` (SKILL.md + 11 reference files)
- **[Claude Agent Config]** Removed `mcp-builder` skill from `.claude/skills/` (SKILL.md + 4 references + 4 scripts)
- **[Claude Agent Config]** Removed `template-skill/SKILL.md`

## [1.8.0] - 2026-03-07

### Added
- **[Embedded Skills]** `tdk-core`: New `tdk-implement-from-plan` skill — stateless fast path to execute implementation directly from plan.md phases without requiring tasks.md

### Changed
- **[Embedded Skills]** `tdk-core/tdk-status`: Updated skill definition and workflow tracking instructions
- **[Embedded Skills]** `specify-devtools/tdk-bump`: Refactored — enhanced diff collection script, improved checksum computation, updated SKILL.md with detailed step-by-step workflow
- **[Embedded Skills]** `specify-devtools/tdk-distribute`: Updated sync-config.yaml distribution configuration

### Removed
- **[General]** `.specify/manifest.yaml` — centralized skill manifest replaced by per-plugin plugin.json files
- **[Embedded Skills]** `tdk-bump/install.sh` — install script removed (no longer needed)

## [1.7.5] - 2026-03-07

### Changed
- **[Scripts]** Remove `save_manifest_plugins()` function and manifest.yaml sync logic from `tdk-distribute` sync script — manifest updates now handled externally

## [1.7.4] - 2026-03-07

### Added
- **[General]** specify-devtools plugin.json: initial plugin descriptor file

### Changed
- **[Embedded Skills]** tdk-bump: fix new skill default version from 1.0.0 to 0.1.0, add plugin.json sync to Step 11, update Step 12 summary format
- **[Embedded Skills]** tdk-bump: compute-skill-checksums.py default version changed from 1.0.0 to 0.1.0 for unmanifested skills
- **[Claude Agent Config]** memory-guardian agent: add `model: sonnet` to frontmatter

## [1.7.3] - 2026-03-07

### Added
- **[Embedded Skills]** `tdk-memory-preload` skill — auto-loads relevant memory context (business rules, data models, constraints) before spec/plan generation
- **[Embedded Skills]** `tdk-memory-query` skill — NL query interface for `.specify/memory/` knowledge base with agent-mode output
- **[Claude Agent Config]** `memory-guardian` agent — validates specs/plans against memory for business logic conflicts (CONFLICT/WARNING/CLEAR)

### Changed
- **[Embedded Skills]** `tdk-analyze`, `tdk-clarify`, `tdk-plan`, `tdk-specify`, `tdk-specify-pages` — added Step 0.memory for automatic memory context pre-loading
- **[Embedded Skills]** `tdk-plan` — added Phase 0.guardian for business logic validation via memory-guardian agent
- **[Embedded Skills]** `tdk-memory-init` — improved domain map scope column auto-fill from evidence snippets (fresh-init + re-run flows)
- **[General]** `tdk-memory` plugin.json — updated description and bumped to v0.1.0

### Removed
- **[Claude Agent Config]** `skill-creator` skill — removed entirely (LICENSE, SKILL.md, references, scripts)

## [1.7.2] - 2026-03-06

### Added
- **[Embedded Skills]** Add `tdk-memory-init` reference files for modular skill architecture (domain-extraction-and-confirmation, domain-overview-template, fresh-init-flow, memory-index-template, re-run-flow)
- **[Embedded Skills]** Add `tdk-memory-update` reference files for modular skill architecture (deprecation-flow, domain-source-extraction-flow, regenerate-memory-index-flow)

### Changed
- **[Scripts]** Fix file handle leak in `compute-sha256-hashes.py` — use `with` statement for proper resource cleanup
- **[Embedded Skills]** Refactor `tdk-memory-init` SKILL.md — extract inline flows into 5 modular reference files; improve description for better LLM skill triggering
- **[Embedded Skills]** Refactor `tdk-memory-update` SKILL.md — extract inline flows into 3 modular reference files

## [1.7.1] - 2026-03-06

### Changed
- **[tdk-memory-init]** Replace domain interview with file-based extraction: AI reads provided source files to extract business domains with evidence snippets, conflict/ambiguity detection, and path/size security guards; falls back to text description if no file given
- **[tdk-memory-init]** Scaffold creates only `flows/` subdirectory per domain — removed auto-generation of `services.md` and `business-rules.md` at init time (use `/tdk-memory-update` instead)
- **[tdk-memory-init]** Re-run guard replaced with idempotent flow: presents "Run /tdk-memory-update" vs "Force Re-init" options with explicit wipe confirmation before deleting existing domain folders
- **[tdk-memory-init]** Removed Step 4 (copy templates), Step 5 (create per-domain files from templates), and Step 8 (create `memory-architect/SKILL.md`); `memory.yaml` now records only `memory-index.md` hash at init time
- **[tdk-memory-update]** Added Step 1.5: optional source file extraction for domain-level updates (`services.md`, `business-rules.md`, `flows/`) with domain mismatch check against Step 1 routing result
- **[tdk-memory-update]** Added Step 3.5: Merge vs Replace decision for domain-level updates with preview of entries to be removed before replacement
- **[tdk-memory-update]** `memory-index.md` regeneration no longer excludes `memory-architect/` directory

### Removed
- **[tdk-memory-init]** Deleted `references/memory-architect-skill-template-for-project-specific-ai-context.md` — memory-architect step removed from init flow

## [1.7.0] - 2026-03-06

### Added
- **[Plugin Marketplace]** New plugin `tdk-memory` (v0.0.2) — domain-based project memory knowledge base with 4 skills: `tdk-memory-init` (domain scaffold interview), `tdk-memory-update` (natural language update routing with additive/replacement strategy), `tdk-memory-checksum` (validate memory checksums against manifest), `tdk-memory-changelog` (generate changelog entries for memory changes)
- **[Plugin Marketplace]** SHA-256 checksum script (`compute-sha256-hashes.py`) for `tdk-memory`
- **[Templates]** 6 memory domain templates under `.specify/templates/memory/`: `business-rules`, `data-model`, `flow`, `screen-flow`, `screen`, `services`

### Changed
- **[Plugin Marketplace]** README updated to list `tdk-memory` plugin with skill inventory and description

## [1.6.2] - 2026-03-05

### Changed
- **[Scripts]** Replace `SCRIPT_DIR`-based relative path resolution with `CLAUDE_PROJECT_DIR` env var (git fallback) in `common-env.sh` `get_repo_root()`
- **[Scripts]** Use `CLAUDE_PROJECT_DIR` for `REPO_ROOT` in `show-progress.sh`, `sync-commands.sh`, `run-migration-tests.sh`
- **[Scripts]** Update migration tests: add prompt stub creation, fix function rename `get_bug_list_path` → `get_bugs_dir`, update CLI signatures to include feature-id arg
- **[Embedded Skills]** Replace `SCRIPT_DIR`-relative sourcing with `REPO_ROOT`/`CLAUDE_PROJECT_DIR` in tdk-test-api skill scripts (gen-code, generate-testcase, plan)
- **[Embedded Skills]** Simplify `install.sh` path resolution in tdk-bump using `CLAUDE_PROJECT_DIR`

## [1.6.1] - 2026-03-05

### Changed
- **[Embedded Skills]** Update `tdk-test-api-generate-testcase` template path references from `.specify/templates/` to `.specify/templates/test/api-test/`
- **[Embedded Skills]** Update `tdk-test-api-plan` template path references from `.specify/templates/` to `.specify/templates/test/api-test/`
- **[Templates]** Reorganize API test templates into nested `test/api-test/` subdirectory for better template organization

## [1.6.0] - 2026-03-05

### Added
- **[Plugin]** New `tdk-test-api` plugin with 3 skills for API test automation
- **[Skill]** `tdk-test-api-plan` — generate API test plans from OpenAPI specs with Python parser
- **[Skill]** `tdk-test-api-generate-testcase` — generate test cases from API test plans
- **[Skill]** `tdk-test-api-gen-code-playwright-ts` — generate Playwright TypeScript test code with auth strategy and config pattern references
- **[Templates]** `api-test-plan-template.md` and `api-testcases-template.md` for API test artifacts

### Changed
- **[Scripts]** Add `json_escape()`, `read_test_api_config()`, `resolve_skill_workspace()` helpers to `common-env.sh`
- **[Scripts]** Expose `RAW_CONFIG` in `detect-config.sh` output for plugin-specific config reads

## [1.5.3] - 2026-03-04

### Changed
- **[General]** Add `_shared` directory to tdk-distribute sync-config include paths
- **[Scripts]** Update `status.sh` command references from `/erc:*` to `/tdk-*` syntax

## [1.5.2] - 2026-03-04

### Changed
- **[Scripts]** Migrate `compute-skill-checksums.py` manifest format from flat `skills:` to nested `plugins:` structure; add `--write` flag for direct manifest updates; add `build_plugins_section()` and `write_manifest_plugins()` helpers
- **[Scripts]** Migrate `sync-distribute-common-files.py` manifest format from `skills:` to `plugins:` key; rename `save_manifest_skills` → `save_manifest_plugins`; add `get_skills_section()` helper for backward-compatible manifest reading

## [1.5.1] - 2026-03-04

### Changed
- **[Scripts]** Add `flatten_skills()` to `compute-skill-checksums.py`: handle nested plugin-grouped manifest format in skill classification
- **[Scripts]** Add `flatten_skills()` to `sync-distribute-common-files.py`: handle nested plugin-grouped manifest format in skill distribution
- **[Scripts]** Update docstring step reference in `compute-skill-checksums.py`: "Step 10.5" → "Step 6"

## [1.5.0] - 2026-03-04

### Added
- **[Embedded Skills]** New `tdk-distribute` skill: distribute common .specify/ files from current project to target projects with sync-config.yaml and sync script
- **[Scripts]** Add `compute-skill-checksums.py` for detecting skill content changes via MD5 checksums
- **[Embedded Skills]** Add checksum-based skill version tracking to `tdk-bump` workflow (Step 6 + Step 11 manifest updates)

### Changed
- **[Embedded Skills]** Centralize version tracking: remove inline `version` from 33 skill SKILL.md frontmatter files (tdk-core x31, tdk-bump x1) — versions now managed in manifest.yaml
- **[Configurations]** Register `tdk-distribute` in marketplace.json plugin registry

## [1.4.2] - 2026-03-04

### Changed
- **[General]** Update plugins README: add `tdk-core` to plugin table, add VSCode Extension setup guide (Option B), update enabledPlugins config and verification steps

### Added
- **[General]** Add 5 screenshot assets for plugin marketplace setup documentation (access settings, add marketplace, success confirmation, skill loading in extension/terminal)

## [1.4.1] - 2026-03-03

### Changed
- **[Embedded Skills]** Update cross-references in 17 `tdk-core` skills: `/tdk-cmd-sub` syntax
- **[Claude Agent Config]** Update planning skill and output-standards: `/tdk-tasks` references
- **[Scripts]** Update 6 bash scripts (check-prerequisites, sync-commands, ut/*): command references to new skill syntax
- **[Templates]** Update 5 templates (checklist, plan, tasks, ut-phase, ut-plan): command references to new skill syntax
- **[Configurations]** Update document-manager.md: `/tdk-config-index`
- **[General]** Update `.specify.yaml.example`: `/tdk-config-init`

## [1.4.0] - 2026-03-03

### Added
- **[Embedded Skills]** Migrate 31 Tihon slash commands to `tdk-core` plugin skills with YAML frontmatter and cross-ref updates

### Changed
- **[Claude Agent Config]** Enabled `tdk-core` plugin in `.claude/settings.json`
- **[General]** Registered `tdk-core` with 31 skill references in marketplace.json

### Removed
- **[Commands]** Archived 31 Tihon slash commands to `.specify/commands-archived/` (replaced by plugin skills)

## [1.3.0] - 2026-03-02

### Added
- **[Embedded Skills]** `references/sheet-reference-cards.md` — CSV-verified specs for all 20 sheet types in DevelopmentDocument_CSV_AI (データフロー設計, 画面定義書, API mapping mini-sheets)
- **[Embedded Skills]** `references/validation-checks.md` — 10 post-edit validation checks for design document consistency (completeness, cross-doc parity, CSV-reference completeness, etc.)
- **[Embedded Skills]** `references/anti-regression-rules.md` — 10 anti-regression rules to prevent known failure patterns (route-first classification, evidence-based edits, free-form 業務チェック handling)

## [1.2.0] - 2026-03-02

### Added
- **[General]** `specify-devtools` plugin registered in marketplace with `tdk-bump` skill
- **[Claude Agent Config]** `specify-devtools@tdk-plugin-marketplace` enabled in `.claude/settings.json`

### Changed
- **[Embedded Skills]** Migrated `tdk-bump` (SKILL.md, install.sh, collect-diff-data.py) from `.claude/skills/` to `.specify/plugins/specify-devtools/skills/`
- **[General]** Updated marketplace README to document new plugin and generalize "Adding a new plugin" instructions

## [1.1.0] - 2026-03-02

### Added
- **[Plugin Marketplace]** New `tdk-plugin-marketplace` registry at `.specify/plugins/` with `marketplace.json` defining plugin sources and skill declarations
- **[Embedded Skills]** `document-skills` plugin with 4 new document processing skills: `docx` (create/edit/analyze .docx files with OOXML schema validation, redlining workflow, docx-js integration, and comment templates), `pdf` (form filling, field extraction, bounding box checks, annotation-based filling, PDF-to-image conversion), `pptx` (HTML-to-PPTX conversion, OOXML manipulation, slide inventory/rearrange/replace, thumbnail generation), `xlsx` (spreadsheet formula recalculation support)

## [1.0.2] - 2026-03-02

### Added
- **[Claude Agent Config]** `install.sh` — New install script for `tdk-bump` skill; installs `pyyaml>=6.0` into project `.venv` with Linux/macOS and Windows path support

### Changed
- **[Claude Agent Config]** `SKILL.md` — Added Step 2 "Bootstrap manifest" handling Case A (manifest missing: create with defaults) and Case B (manifest exists but version empty: prompt user to set version); renumbered subsequent steps 2→11; updated collect-diff-data.py output description to include `manifest_exists` field
- **[Claude Agent Config]** `collect-diff-data.py` — Added `manifest_exists` boolean to JSON output; replaced yaml import fallback with hard-exit + helpful install hint; improved `parse_manifest` error handling with typed exceptions and clean None returns

## [1.0.1] - 2026-03-01

### Changed
- **[Commands]** `tdk-plan` — Added Step 1.5 "Handle Existing Plan": detects `PLAN_EXISTS` flag from setup script and prompts user to update existing plan, regenerate from scratch, or abort; Added UPDATE mode (preserve populated sections) and REGENERATE mode (fresh template via `--force`) guidance to Step 2
- **[Scripts]** `setup-plan.sh` — Added `--force` flag to overwrite existing `plan.md` unconditionally; script now detects pre-existing plan before template copy and reports `PLAN_EXISTS` in both JSON and plain-text output; template copy skipped when plan exists unless `--force` is passed

## [1.0.0] - 2026-03-01

### Added
- **[Claude Agent Config]** New `tdk-bump` skill (`SKILL.md`) — 10-step workflow for generating Keep-a-Changelog entries from staged or historical git diffs in `.specify/`, `.claude/`, `.github/` directories
- **[Claude Agent Config]** Added `collect-diff-data.py` helper script — parses git diff output, filters to tracked config directories, classifies files by component group (Scripts, Commands, Templates, Embedded Skills, Memory, Configurations, etc.), and reads current version from `.specify/manifest.yaml`
