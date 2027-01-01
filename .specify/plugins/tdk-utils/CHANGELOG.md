# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [5.4.4] - 2027-01-01

### Changed
- Round 3 of `--loop` only reviews; a finding it would have fixed is listed under **Left for you** because the rounds are used up
- Each later round checks every point the loop fixed before, and the report marks it `resolved`, `still open` or `not checked`
- A point that is `still open` goes to you with what is missing, and the loop never fixes it again on its own

## [5.4.3] - 2026-12-28

### Changed
- `tdk-validate-task-id` and `tdk-load-project-context` list `tdk-test-evidence` as a caller

## [5.4.2] - 2026-12-28

### Changed
- `tdk-handoff/scripts/package.json` no longer has a `typecheck` script; typecheck it with `bunx tsc --noEmit -p <tsconfig>` from `.specify/scripts/ts`

## [5.4.1] - 2026-12-28

### Changed
- `detect-config` and tdk-handoff run on `zod` 4.6.7
- `detect-config` words config errors differently and no longer accepts `Infinity` as a number

## [5.4.0] - 2026-12-27

### Added
- `/tdk-judge` defines the fix loop: which points are applied without asking, which ones always go to you, the limit of 3 rounds, and the final report

### Changed
- Every gate of a `--loop` run may use the decision-model tool you installed at user level when no judge is declared

## [5.3.0] - 2026-12-27

### Added
- `/tdk-judge` compares the judge's answers with those of `tdk-counsel` at four gates and prints the agreement rate and three groups: needs your confirmation, both agree, not compared
- A direct answer of `tdk-counsel` in chat is compared with the judge when it recommends an option for at least one decision

### Changed
- The four gates use the one decision-model tool you installed at user level when no judge is declared; `--no-judge` turns the judge off
- An unavailable judge at these gates prints only the unavailable line, and no second counsel is asked

## [5.2.4] - 2026-12-26

### Changed
- `/tdk-judge` shows the answers that came back when only some questions were answered: a missing one is flagged `no answer`, and the record line says `answered <a> of <b>` with the main reason
- The judge is unavailable only when no question was answered, no transport is callable, or a chat model answered; when a request already left the session, the record line gives the reason
- `/tdk-judge` sends all questions in one call when the declared tool accepts several, and otherwise asks them one at a time and stops after three errors in a row

## [5.2.3] - 2026-12-26

### Changed
- `/tdk-judge` has an `interview` gate with one advisory pick per question, which uses the one decision-model tool installed at user level when no judge is declared

## [5.2.2] - 2026-12-25

### Changed
- `tdk-handoff` export accepts a configured host whose path Windows spells in short (8.3) form

## [5.2.1] - 2026-12-24

### Changed
- `tdk-validate-task-id` states that scripts find an existing spec folder whatever its case, while new folders use the lowercase id

## [5.2.0] - 2026-12-24

### Added
- `/tdk-load-project-context` runs config detection from the plugin's prebuilt `scripts/commands/detect-config.js`

### Changed
- `/tdk-load-project-context` accepts a project root that holds `.specify/.specify.json`

## [5.1.1] - 2026-12-22

### Changed
- `researcher` and the `research`, `brainstorming` and `context-engineering` skills write full sentences
- `researcher` preloads only `docs-seeker` and `research`, which both ship with TDK
- `researcher` has a shorter description and one working-method section
- `tdk-red-team-security` no longer carries design history in its instructions

## [5.1.0] - 2026-12-16

### Added
- `tdk-judge` shows the judgment of a decision model you declare beside a gate's recommendation, and never changes the recommendation, severity or verdict
- `tdk-judge` reaches the judge through the transports you declare in plain words; a declaration found only in a shared project file allows `--judge` runs, never an automatic call
- `/tdk-judge <focus>` consults the judge on demand in chat and prints an unavailable line instead of inventing a number
- `/tdk-judge setup` reports what the judge still needs and gives only the missing steps, including where to keep the API key; the agent never asks for, reads, prints, or writes the key
- Judge output prints in English by default, and in the output language you ask for

## [5.0.9] - 2026-12-16

### Changed
- tdk-red-team-skeptic, tdk-red-team-security and tdk-red-team-reliability review epic PRD and HLD artifacts when the prompt starts with REVIEW_MODE: epic; plan review is unchanged

## [5.0.8] - 2026-12-04

### Changed
- tdk-load-project-context: exposes TRACKER_CONFIG (the free-text tracker declaration) and TRACKER_CONFIG_ERROR (a 1.x object block)
- tdk-handoff: handoff-export.js bundle rebuilt for the free-text tracker config schema

## [5.0.7] - 2026-12-02

### Changed
- tdk-code-reviewer: runs on `opus` instead of `sonnet`

## [5.0.6] - 2026-12-01

### Changed
- tdk-setup-guide: report Python as optional; probe `python`, `python3` and (on Windows shells) `py -3` with automatic install disabled, report a missing Python or bare `python` as WARN, and treat a missing venv or failed import as WARN instead of FAIL

## [5.0.5] - 2026-12-01

### Changed
- tdk-load-project-context: returns TRACKER_CONFIG and TRACKER_CONFIG_ERROR, and lists tdk-archive, tdk-task-breakdown, tdk-tracker-sync and tdk-tracker-pull among its callers
- tdk-handoff: handoff-export.js bundle rebuilt with the tracker config schema

## [5.0.4] - 2026-11-28

### Changed
- tdk-code-reviewer: takes LENSES and MATERIAL (with an optional PART/ONLY_PATHS block) instead of LENS and an inline batch, returns top-level lenses, and reads the current files of other slices' changes as context

## [5.0.3] - 2026-11-28

### Changed
- Command blocks of `tdk-load-project-context` and `tdk-setup-guide` write positionals as `${N}`, so a skill argument no longer replaces them; `tdk-load-project-context` gets its `ARGUMENTS:` line back

## [5.0.2] - 2026-11-21

### Changed
- tdk-code-reviewer: take a batch of files with diffFile paths instead of inline diff text, read each diff to its last line (in chunks when long), and return filesReviewed; a lockfile or generated file goes to notChecked as generated, not reviewed. Tools are unchanged

## [5.0.1] - 2026-11-16

### Changed
- `tdk-branch-preflight` runs after the `/tdk-implement` execution preview instead of a confirmation step; it still asks one branch question and reads only the phase files of the rows the run executes

## [5.0.0] - 2026-11-16

### Removed
- tdk-counsel agent (moved to tdk-core). distribute.sh asks to delete .specify/plugins/tdk-utils/agents/tdk-counsel.md on upgrade

## [4.6.0] - 2026-11-09

### Added
- tdk-handoff: one switch to a stdin-from-file export after a failed here-document, for hosts that also have a separate file-write tool

### Changed
- tdk-handoff: redaction keeps file pointers whose names contain a credential word, with the rest of the line and nested lines; bundled export script rebuilt

## [4.5.6] - 2026-11-04

### Changed
- tdk-handoff: script bundle picks up the memory.reader config schema

## [4.5.5] - 2026-10-27

### Changed
- Brainstorming output-path guard, brainstorming scripts README, and `tdk-red-team-skeptic` refer to the project memory root instead of a fixed memory path
- Bundled `tdk-handoff` export script rebuilt with the `memory.allowExternal` config schema

## [4.5.4] - 2026-10-27

### Added
- Sub-workspaces inside a nested repository or submodule can use worktrees when the repository has a repo-level sub-workspace: one branch and at most one worktree per repository group and task

### Changed
- git-map contract: deepest segment-bounded mapping, repository group invariant, --show-prefix translation, group identity gate, pathspec-only commits in the enclosing repository
- tdk-branch-preflight creates the branch once per group and records every member in one write; accepts WORKTREE_MODE
- tdk-repo-worktree creates, lists, cleans and resets a repository group as one unit; the _worktrees/ gitignore check runs from the project root

## [4.5.3] - 2026-10-25

### Changed
- tdk-branch-preflight: git-map contract defines repository classes (own, inner, plain, none) shared by /tdk-status and /tdk-review; `Worktree path` is defined only for own rows and the identity gate still covers every worktree operation

## [4.5.2] - 2026-10-25

### Changed
- tdk-handoff: names no other skill; the `spec` kind leaves the recipient's specification workflow unnamed, capture never invokes another skill, and the sanitizer no longer exempts a `/tdk-specify` token, so a slash command is redacted like any other absolute path

## [4.5.1] - 2026-10-18

### Changed
- tdk-code-reviewer: reviews only the files of its assignment header (slice, repo, sub-workspace, piece); the `spec` lens records per-piece status and lists out-of-piece aspects under `notChecked`

## [4.5.0] - 2026-10-11

### Added
- tdk-code-reviewer: read-only reviewer agent for `/tdk-review` (four lenses, JSON findings)

### Changed
- tdk-counsel: routes review of implemented code to `/tdk-review`
- tdk-handoff: `handoff-export.js` rebuilt on the shared create-new utility; behavior unchanged
- tdk-validate-task-id, tdk-load-project-context: add `tdk-review` to callers

## [4.4.0] - 2026-10-04

### Added
- tdk-handoff: capture five portable handoff kinds with explicit host ownership, bounded redaction and manual receiver re-verification; never publish, dispatch or create tasks. Ships as a self-contained skill: bundled Bun exporter, no consumer shared scripts or npm dependencies; default and branded installs carry the branding-safe upstream identity resource and the pinned adapted-source MIT notice.

## [4.3.1] - 2026-10-02

### Changed
- `tdk-scout`: document complete per-file results for scopes up to 800 files and bounded directory aggregation for larger scopes, replacing count-only rejection. Directory summaries retain full-scope metrics and resolved dependencies; `files[]` contains at most 50 representative files.
- `tdk-scout-runner`: validate Tier 1 schema v2, rank and navigate directory summaries before reading representative files, and report dependency evidence and sampled-coverage gaps. Keep `sample_budget` as a file-read limit, not a directory-coverage limit.
- Tier 1 caches: invalidate legacy schema versions before reuse so cached results match the runner's current input contract.

## [4.3.0] - 2026-09-15

### Added
- tdk-repo-worktree `reset` mode: the way out of a cleaned row, and the way to cancel an unfinished cleanup

### Changed
- git-map contract defines three roles (builder root, artifact host, code repo), six row states, base resolution by tier, object-name validation, atomic publication and a repository identity gate; an unresolved commit is omitted rather than serialized as an invalid `-`
- tdk-branch-preflight compares ancestry against the recorded base commit across eight ordered transitions, instead of a live branch against a scalar milestone, and publishes the final `(Base ref, Base commit, kind)` intent before the first git mutation
- tdk-branch-preflight no longer treats a repository on its own confirmed milestone as busy; the dirty-tree condition is unchanged
- tdk-repo-worktree cleanup keeps the row and separates cleanup intent from verified result, so a half-finished cleanup is resumable

## [4.2.2] - 2026-08-25

### Changed
- tdk-branch-preflight batched confirmation labels every branch line with the repository it belongs to, distinguishing the root workspace milestone from each sub-workspace
- git map contract records that plan time now fetches read-only to seed base refs, degrading to mainBranch when unavailable

## [4.2.1] - 2026-08-10

### Changed
- `tdk-validate-task-id` and `tdk-load-project-context` list `tdk-consistency-check` as caller instead of `tdk-analyze`

## [4.2.0] - 2026-08-07

### Added
- tdk-counsel autonomous counsel agent — provides honest, unfiltered advice when a skill or agent reaches a decision it cannot settle from the evidence at hand; read-only (no write tools), returns diagnosis in a single run

## [4.1.0] - 2026-08-05

### Added
- `tdk-branch-preflight` — internal skill (`user-invocable: false`) invoked by `/tdk-implement` Step 6A. Maps each phase's `## Related Code Files` paths to sub-workspace repositories, confirms base ref and branch name in one batched prompt, validates every repository before creating any branch, and records the outcome in `git-map.md` so a crashed run resumes or adopts instead of force-recreating
- `tdk-repo-worktree` — `create` / `list` / `cleanup` worktrees for a sub-workspace repository already busy on another feature branch. Operates on sub-workspaces only, never the root workspace repository

## [4.0.0] - 2026-07-31

### Removed
- `repomix` skill (was 0.1.0) — vendored skill dropped in favor of the official repomix marketplace plugins (`repomix-explorer@repomix`, `repomix-commands@repomix`)

## [3.0.3] - 2026-07-29

### Changed
- tdk-scout documents the file ceiling, the oversize failure mode, and the --include/--ignore narrowing flags

## [3.0.2] - 2026-07-28

### Changed
- brainstorming test — replaced real consumer prefix with generic SAMPLE in test fixtures

## [3.0.1] - 2026-07-17

### Changed
- tdk-red-team-skeptic: review phase-owned design and runbook sections plus indexed machine contracts as implementation inputs
- tdk-load-project-context and tdk-validate-task-id: remove retired tdk-checklist caller metadata

## [3.0.0] - 2026-07-14

### Changed
- Synchronize Claude, Codex, and Cursor manifests after extracting workspace governance skills.

### Removed
- tdk-module-boundary-policy and tdk-workspace-dependency-policy: move workspace governance skills to tdk-inception

## [2.2.6] - 2026-07-09

### Changed
- Update tdk-setup-guide command verification and tdk-skill-guide skills listing layout

## [2.2.5] - 2026-07-02

### Changed
- **[tdk-setup-guide]** Refactored skill to use the new unified setup-guide.md
- **[tdk-skill-guide]** Updated fallback guide directory check error to reference unified setup-guide.md

## [2.2.4] - 2026-07-02

### Changed
- Bump metadata version to 2.2.4
- Update feature directory paths in scripts README to reference specs/ instead of feature/

## [2.2.3] - 2026-07-02

### Changed
- Update obsidian-brain and tdk-skill-guide to reference renamed skills-guide.md

## [2.2.2] - 2026-07-02

### Changed
- Updated skill files (obsidian-brain, tdk-setup-guide, tdk-skill-guide) to refer to the renamed tdk-skills-guide.md instead of command-reference.md

## [2.2.1] - 2026-07-01

### Changed
- Updated tdk-setup-guide skill references to point to installation.md and flattened paths
- Updated tdk-skill-guide fallback path to point to index.md

## [2.2.0] - 2026-06-30

### Added
- tdk-workspace-dependency-policy: add canonical workspace dependency policy workflow with standard/audit/suggest modes and review-only enforcement snippets

### Changed
- tdk-module-boundary-policy: convert to a deprecated compatibility route for the new workspace dependency policy skill
- tdk-workspace-dependency-policy references and templates: prefer workspace layout proposal artifacts while preserving legacy topology inputs

## [2.1.3] - 2026-06-30

### Changed
- Updated tdk-module-boundary-policy references to point to tdk-workflow-config-apply

## [2.1.2] - 2026-06-29

### Changed
- Updated topic alias reference in setup guide skill

## [2.1.1] - 2026-06-28

### Changed
- obsidian-brain: update smart-obsidian examples to docs/en/guides/command-reference.md
- tdk-setup-guide: update setup doc paths to docs/en/guides/setup and remove jq/yq prerequisite checks from guide output
- tdk-skill-guide: update command, scenario, and setup discovery paths to docs/en/guides

## [2.1.0] - 2026-06-27

### Added
- Added tdk-module-boundary-policy skill to turn approved topology into reviewable boundary guidance and enforcement snippets

### Changed
- Updated skill guide to include new utility skills

## [2.1.0] - 2026-06-27

### Added
- Added `tdk-module-boundary-policy` for optional topology-backed module boundary policy reports and non-applied enforcement snippets.

## [2.0.2] - 2026-06-27

### Changed
- Updated documentation/links to point to .specify/docs/en/ across skills (obsidian-brain, tdk-setup-guide, tdk-skill-guide).

## [2.0.0] - 2026-06-15

### Added
- Add .claude-plugin/interface.json interface definition

### Removed
- Move .codex-plugin/plugin.json to codex-plugins registry

## [1.11.4] - 2026-06-09

### Changed
- Project root resolution: tdk-load-project-context, tdk-scout, tdk-setup-guide skills adopt agent-resolved-project-root / bash -lc pattern

## [1.11.3] - 2026-06-07

### Changed
- brainstorming: replaced hardcoded .claude/skills/ script paths with ${CLAUDE_SKILL_DIR} in SKILL.md and scripts/README.md
- shard-doc: replaced hardcoded .claude/skills/ script paths with ${CLAUDE_SKILL_DIR} in SKILL.md

## [1.11.2] - 2026-06-07

### Changed
- brainstorming: replaced hardcoded .claude/skills/ script paths with ${CLAUDE_SKILL_DIR} in SKILL.md and scripts/README.md
- shard-doc: replaced hardcoded .claude/skills/ script paths with ${CLAUDE_SKILL_DIR} in SKILL.md

## [1.11.0] - 2026-06-02

### Changed
- Retarget plugin metadata toward research, scouting, and problem solving

### Removed
- planning: remove retired planning skill and standalone reference docs

## [1.10.8] - 2026-06-01

### Changed
- researcher: accept explicit output_path and self-resolve timestamped research report paths under research/
- planning and research: align planning output standards and research guidance with research/ report directories

## [1.10.7] - 2026-06-01

### Changed
- tdk-load-project-context: make script commands CWD-independent — resolve project root via CLAUDE_PROJECT_DIR / GITHUB_WORKSPACE / git rev-parse and run detect-config in a $PROJECT_DIR/.specify/scripts/ts subshell.

## [1.10.6] - 2026-05-31

### Changed
- planning: update implementation handoff guidance to /tdk-implement
- tdk-red-team-skeptic: check integration gaps against /tdk-implement artifacts
- tdk-load-project-context and tdk-validate-task-id: recognize tdk-implement as a host skill

## [1.10.5] - 2026-05-30

### Changed
- Updated status vocabulary in output-standards.md to enforce new status values (todo|in_progress|done|skipped|blocked|cancelled)

## [1.10.4] - 2026-05-29

### Changed
- brainstorming: normalize script README guidance and reference the installed skill by name

## [1.10.3] - 2026-05-24

### Changed
- tdk-load-project-context: description updated, tdk-specify-fast -> tdk-specify (supports --fast mode)
- tdk-validate-task-id: description updated, tdk-specify-fast -> tdk-specify (supports --fast mode)
- tdk-skill-guide: dropped /tdk-specify-fast from listed commands

## [1.10.2] - 2026-05-24

### Changed
- planning: drop deprecated /tdk-tasks references and tasks.md from plan directory structure
- planning output-standards: remove tasks.md from artifacts list and next-step guidance
- tdk-load-project-context: drop tdk-implement and tdk-tasks from caller list
- tdk-validate-task-id: drop tdk-implement and tdk-tasks from caller list

## [1.10.1] - 2026-05-17

### Changed
- Updated researcher agent
