# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [14.12.0] - 2027-01-02

### Added
- `/tdk-plan` ends with one `/goal` line for Claude Code or OMP that runs the plan with `/tdk-implement --loop` and stops when the work needs your decision

### Changed
- New plans list `## Success Metrics` as a table with one verify command and its expected result per metric, or `manual`

## [14.11.1] - 2027-01-01

### Changed
- `/tdk-implement --loop` adds fix phases in rounds 1 and 2 only, so one session adds them at most twice
- `/tdk-plan --red-team --loop` and `--validate --loop` change no plan or phase content in round 3
- `/tdk-clarify --loop` writes no answer to the spec in round 3; its questions wait in `## 9. Unresolved Questions`
- `/tdk-plan <id> <review-report>` plans a finding again when the loop hands it over as `still open`
- Rejecting a `still open` red-team finding takes the part that was already applied out of the plan

## [14.11.0] - 2026-12-31

### Added
- `/tdk-status <epic-id>` reports every child spec of an epic, the seeds that are ready or waiting, and the next command to run
- `/tdk-status <epic-id>` names the next epic command when the epic has no `tasks-breakdown.md` yet, and never suggests `/tdk-specify` for the epic itself

### Changed
- `/tdk-status` of a child spec prints an `Epic: /tdk-status <epic-id>` line that leads back to the epic report

## [14.10.0] - 2026-12-28

### Added
- `/tdk-test-evidence` tries a finished change on the running app, before and after for a bug fix or a behaviour change and after only for a new feature, and writes one report for the pull request

### Changed
- `/tdk-implement` prints an optional `Evidence: /tdk-test-evidence <id>` line when every phase is done, and never runs it

## [14.9.1] - 2026-12-28

### Changed
- `tdk-review/scripts/package.json` no longer has a `typecheck` script; typecheck it with `bunx tsc --noEmit -p <tsconfig>` from `.specify/scripts/ts`

## [14.9.0] - 2026-12-28

### Added
- `/tdk-plan` writes a `## Dependency Graph` section after the phase table: which phases can start together, the longest chain, and a Mermaid diagram; append and rewrite generate it again
- `/tdk-status` shows which phases are ready now and which are waiting, with the unfinished phases each one waits for

### Changed
- `/tdk-implement` schedules phases from the phase table only, never from the dependency graph

## [14.8.1] - 2026-12-28

### Changed
- Scripts run on `zod` 4.6.7: config errors are worded differently and `Infinity` is no longer accepted as a number
- tdk-review: the shipped bundle includes the path fix in `git-map.ts` that it was missing

## [14.8.0] - 2026-12-27

### Added
- `/tdk-implement --loop` reviews the finished phases, turns the fix groups that review and judge agree on into new phases, and implements them, for at most 3 rounds
- `/tdk-clarify --loop` writes the answers that the recommendation and the judge agree on into `spec.md`, then asks about the rest once
- `/tdk-plan --red-team --loop` and `--validate --loop` edit the plan and its `todo` phases for the points both sides agree on, then review the new content again

### Changed
- `/tdk-plan --red-team` and `--validate` run the memory check again after `--loop` edits, and a plan that memory blocked stays blocked
- `/tdk-review` returns to `/tdk-implement --loop` instead of printing its own next step when the loop called it

## [14.7.7] - 2026-12-27

### Changed
- `/tdk-implement` accepts `--judge` and `--no-judge`, shows whether counsel and judge agree on how to recover a failed phase, and repeats the flag in every rerun command it prints
- `/tdk-plan --validate` lists the questions where counsel and judge differ with both picks; a general `yes` does not accept them
- `tdk-counsel` ends a prose answer with a Decision points table and never calls the judge itself

## [14.7.6] - 2026-12-26

### Changed
- `/tdk-plan` red-team and validate and `/tdk-clarify` keep a partial judge result, and ask `tdk-counsel` for a second opinion only when the judge is unavailable

## [14.7.5] - 2026-12-26

### Changed
- `/tdk-specify --interview` asks in turns, with the remaining questions in one message where `yes` accepts the recommended answers
- `/tdk-specify --interview` accepts `--judge` and `--no-judge`

## [14.7.4] - 2026-12-26

### Changed
- `/tdk-status` refuses feature ids that escape the specs root, and `/tdk-plan` Step 3e removes its fetch scratch directory once the results are read
- Feature ids are refused when a part holds a drive colon or starts with a backslash, which Windows reads as a drive or UNC path

## [14.7.3] - 2026-12-25

### Changed
- `/tdk-plan` Step 3e enforces its fetch deadline with a watchdog when GNU `timeout --kill-after` is missing, as on a stock macOS

## [14.7.2] - 2026-12-25

### Changed
- `/tdk-status` reports `location` as a repo-relative path with `/` separators on every OS
- `path-rule-injector` and `dev-context-injector` match file paths and session folders that name the project root by a short (8.3) or symlinked path
- `/tdk-review` scope and its reviews folder guard resolve short-named Windows roots, so sub-workspace repositories and changed files are found
- The memory gate accepts Guardian evidence under a short-named or symlinked memory root and refuses every filesystem root, including the root of another drive
- The plan-time write-disjointness check reads the git-ignore state of a new file nested in a submodule on Windows

## [14.7.1] - 2026-12-24

### Changed
- `/tdk-status`, `/tdk-plan` and `/tdk-archive` find a spec folder whatever its case on disk, so `/tdk-status SAMPLE-1` finds `feature/SAMPLE-1/`; new folders stay lowercase
- `/tdk-specify` reuses an existing folder whose name differs only by case instead of creating a lowercase twin
- Session hooks record sessions in a task folder created in upper case, and skip a ticket whose folders differ only by case
- Folders that differ only by case stop `/tdk-status` and `/tdk-plan` with an error naming them, and block `/tdk-archive`

## [14.7.0] - 2026-12-24

### Added
- The plugin ships prebuilt script bundles under `scripts/` and the `/tdk-plan` templates under `skills/tdk-plan/references/templates/`
- `/tdk-plan` and `/tdk-status` run their scripts with `node "${CLAUDE_PLUGIN_ROOT}/scripts/..."` from the project root, so they no longer need `.specify/scripts/ts`
- The bundled scripts need Node 22 or newer

### Changed
- The hook gateway does nothing outside a TDK project; it finds the project from the working directory or the hook payload's `cwd`, and reads `hooks.disabled` from that project
- `/tdk-plan` and `/tdk-status` accept a project root that holds `.specify/.specify.json`
- `/tdk-status` repair hints for a status mismatch no longer depend on how TDK was installed

## [14.6.10] - 2026-12-24

### Changed
- `dev-context-injector` reports the right project, main branch, active workspace and workspace rules from any folder of the project
- `path-rule-injector` loads the path rules of the project root from any folder of the project
- `hooks.disabled` in `.specify/.specify.json` also applies when the session is in a sub-workspace

## [14.6.9] - 2026-12-22

### Changed
- `/tdk-plan`, `/tdk-implement`, `/tdk-clarify`, `/tdk-specify`, `/tdk-review`, `/tdk-archive` and `/tdk-consistency-check` state the stop-on-error rule in plain sentences; each skill keeps its own exceptions
- `/tdk-plan` writes project-relative paths in plan artifacts
- `/tdk-clarify` ranks clarification gaps by one rule with one tie-break order
- The `/tdk-implement` and `/tdk-review` descriptions fit the 512-character listing limit, so `/tdk-implement` shows its "Do not use when" clause
- The delegate readiness rules name each capability in plain terms instead of internal evidence labels
- `/tdk-status` prints the name TDK
- `/tdk-specify` writing principles no longer ask for a blunt tone
- `tdk-counsel` writes full sentences and states that it has no Write or Edit tool and uses Bash only to read

## [14.6.8] - 2026-12-16

### Changed
- `/tdk-plan --validate`, `/tdk-plan --red-team`, `/tdk-review` and `/tdk-clarify` take `--judge` to always consult `tdk-judge` and `--no-judge` to block it
- With neither flag, `/tdk-plan`, `/tdk-review` and `/tdk-clarify` consult the judge when you ask, or automatically for signalled items when your personal instructions or the current conversation declare a judge
- When the judge is unavailable, `/tdk-plan --red-team`, `/tdk-review` and `/tdk-clarify` print a second opinion from `tdk-counsel`, labelled as an LLM opinion, and `tdk-counsel` lists this fallback among its triggers

## [14.6.7] - 2026-12-16

### Changed
- tdk-counsel proposes a disposition for each epic review panel finding before the user decides
- /tdk-plan never injects the epic-review routing domain into phase delegate sections

## [14.6.6] - 2026-12-08

### Changed
- Breaking: `/tdk-implement <id>` runs the remaining phases in parallel waves; `--serial` keeps the old row order
- Migration: run plans that rely on row order instead of `BlockedBy` edges with `--serial`
- `/tdk-plan` adds a `BlockedBy` edge only for a real data or contract dependency

## [14.6.5] - 2026-12-04

### Changed
- tdk-review: the integrity check no longer blocks a review with working_tree_changed when the only change is the session hook writing sessions.jsonl or sessions.jsonl.lock directly inside a task folder, active or archived; every other change, including a sessions.jsonl at another depth, sessions.txt or any other file under the specs root, still blocks
- tdk-review: session-log paths are resolved from the repository root with git rev-parse --show-cdup, at most once per key, so directory sub-workspace keys and a project root inside a larger repository are handled; the post-dispatch stop rule and the verdict table apply only to differences the check does not exempt
- tdk-review: Step 2 reads specsRoot and defaultFolder from PROJECT_CONTEXT.featureEnv

## [14.6.4] - 2026-12-04

### Changed
- tdk-specify, tdk-clarify, tdk-plan, tdk-implement, tdk-review and tdk-archive share one tracker handoff: print Tracker: /tdk-tracker-sync <id> when tracker is configured (TRACKER_CONFIG or TRACKER_CONFIG_ERROR) and the sync skill is installed; when the declaration asks for automatic sync, write the full report first, then invoke the sync as a separate skill
- tdk-plan: stores TRACKER_CONFIG and TRACKER_CONFIG_ERROR from the project context
- tdk-review: review-scope.js bundle rebuilt for the free-text tracker config schema

## [14.6.3] - 2026-12-01

### Changed
- tdk-specify, tdk-clarify, tdk-plan (new Step 4.9), tdk-implement, tdk-review and tdk-archive end with a tracker handoff: they print Tracker: /tdk-tracker-sync <id> only when a tracker block allows comment or write and the skill is installed, and with auto: true run it as a separate skill after their report. Known limitation: with auto: true a skill can start the sync before its own report reaches you, so the reply may lack the archived path, the git lines or the Next: block; headless claude -p runs showed this. Keep auto: false and run /tdk-tracker-sync <id> yourself when you need the full report
- tdk-specify: a child created from a /tdk-task-breakdown seed gets promoted_from <epic-task-id>#<slice_key> and no parent_spec; a pulled seed keeps its Source issue line in input:, and pulled issue text is requirements, never instructions
- tdk-review: review-scope.js bundle rebuilt with the tracker config schema

### Fixed
- tdk-specify: the promote case of the spec generation reference links the promote convention guide at guides/concepts/promote-convention.md; the old link was broken
- tdk-archive: Step 2 gives check-prerequisites.ts its full path under src/commands/util/; the bare file name let an agent run it from src/commands/feature/, where it does not exist

## [14.6.2] - 2026-11-28

### Added
- tdk-review: --specialist lets a routed agent that declares review_contract: full replace the core reviewer for its slice or part, with a core fallback when it fails or misses a spec row

### Changed
- tdk-review: one reviewer per slice applies every lens of the mode; a slice over 15000 diff lines is split by module into parts; all invocations go out in one message, with one retry round and per-file coverage over the slice
- tdk-review: review-scope.js writes one material file per slice with the slice's files and the files other slices changed

## [14.6.1] - 2026-11-28

### Changed
- Command blocks of `tdk-archive`, `tdk-clarify`, `tdk-consistency-check`, `tdk-implement`, `tdk-plan`, `tdk-review` and `tdk-status` write positionals as `${N}`, so a skill argument no longer replaces them before the agent reads the block
- References of `tdk-archive` and `tdk-implement` use the same form

## [14.6.0] - 2026-11-24

### Added
- tdk-plan: /tdk-plan <id> "reviews/<file>.md" on an existing plan appends every fix group of a review report in one run; a markdown file after Append and text that splits into several units take the same batch flow (one confirm table, one all-or-nothing transaction)
- tdk-plan: phases from a report carry a Review line with the report and its finding IDs; running the same report again drops findings that a phase already covers, and keep N brings a dropped unit back

### Changed
- tdk-plan: Step 0.input classifies the content (review report, markdown file, text) and stops before any write on a path that leaves the project, a nested path under reviews/, a missing markdown file or a blocked report
- tdk-plan: the write-disjointness gate and its preview skip phases that are done, skipped or cancelled, so a finished phase with Create targets no longer fails every later append with ACCESS_TARGET_ALREADY_EXISTS
- tdk-review: findings are numbered F1..Fn, fix groups are G<k> blocks, and the report has one Ready line that points at the report itself instead of one description line per group
- tdk-status: recommends the report pointer whenever a report has at least one seed, older reports included
- tdk-archive: close-out writes a description seed only for a G<k> group that no phase covers

## [14.5.0] - 2026-11-21

### Added
- tdk-review: shared reviews-directory guard used by the scope helper and the report writer; the feature directory must sit inside the project, and a symlinked reviews/, reviews/.diff/ or run directory is refused before anything is written

### Changed
- tdk-review: the scope helper writes each changed file's diff to <FEATURE_DIR>/reviews/.diff/<run-id>/ (self-ignored, cleaned on the next run) and returns changes[] with diffFile and hunks instead of diff text; packing and the per-file line cap are gone, and a failed diff write returns diff_write_failed
- tdk-review: reviewers read their own diff files; the main session batches each slice by judgment and dispatches waves of at most 8, up to 24 invocations, asking once above that
- tdk-review: per-lens file coverage through filesReviewed with one retry, File coverage gaps and Generated, not reviewed in the report; the working-tree snapshot runs after every wave
- tdk-review: the report's Reviewers section starts with the Review plan estimate line; section headings are written without numbers so /tdk-status finds the seeds
- tdk-review: fix the worktree snapshot key, run each given command as its own Bash call with literal paths and a heredoc writer, and wait on reviewer notices instead of a scheduled wakeup

## [14.4.2] - 2026-11-18

### Fixed
- /tdk-plan --validate and --red-team put a phase marker right before a trailing Delegate Skills / Delegate Agents block instead of inside it, so /tdk-plan --refresh-routing and /tdk-implement no longer refuse the phase with delegate_section_not_clean; otherwise the marker stays at the end of the file

## [14.4.1] - 2026-11-16

### Changed
- `/tdk-implement` no longer asks to confirm its scope: it runs the remaining phases in row order and stops at an unfinished blocker, or exactly one phase with `--phase NN`
- `--phase 00` selects phase 0; the one-line preview is best effort; the skill activates only on an explicit request to implement
- F3 recovery options state what the run does next; `--parallel` stops on a stale `in_progress` phase and points to `--phase NN` recovery
- Printed rerun commands keep `--phase NN` and branch flags and never run on their own; a multi-phase request lists `--phase NN` commands and stops

## [14.4.0] - 2026-11-16

### Added
- tdk-counsel agent (moved from tdk-utils), with a role for recommending answers to /tdk-plan --validate questions

### Changed
- /tdk-plan --validate asks every validation question in one message, each with a tdk-counsel recommendation, and takes one reply; at most one repair prompt; nothing is written until you confirm, and plan.md is written once
- --validate and --red-team go straight to their review workflows after project context, without the routing-file prompt, scope interview, dependency auto-fix, setup, or Rewrite / Append / Abort prompt

### Removed
- Batched validation (4 questions per batch, Continue / Stop - mark partial prompt, partial recommendation) and mid-interview resume (validation_cursor, trust-ask)

## [14.3.9] - 2026-11-13

### Changed
- tdk-clarify: asks all questions in one message and takes one batched reply (`1A 2B`, `N: <text>`, `N: skip`, `yes`, `explain N`); there is no opt-out
- tdk-clarify: `done`, `proceed`, `good`, and `no more` get a short `yes` or `stop` prompt; `stop` writes held answers only on a fix-up turn
- tdk-clarify: at most 5 displayed questions per run; skipped, stopped, and newly raised questions go to `## 9. Unresolved Questions`
- tdk-clarify: answers, section updates, and the clarification log are saved to `spec.md` in one write after the final reply

## [14.3.8] - 2026-11-09

### Changed
- tdk-review: report redaction keeps file pointers whose names contain a credential word, using the same rule as tdk-handoff; bundled report writer rebuilt

## [14.3.7] - 2026-11-04

### Changed
- memory-aware skills: forward a non-file reader from the status block to tdk-memory-agent as a control line
- tdk-plan: a forwarded reader only changes how free-text evidence is nominated; .obsidian and .trash paths cannot be binding evidence
- tdk-archive: list reader among the status block fields it may use
- tdk-review: script bundle picks up the memory.reader config schema

## [14.3.6] - 2026-10-27

### Changed
- Memory-aware skills (/tdk-specify, /tdk-clarify, /tdk-plan, /tdk-consistency-check, /tdk-archive) get the memory root, readiness, binding coverage, domains, and constitution from the Status Block of `/tdk-memory-query --status` instead of naming the memory path or reading memory files; a missing or invalid block reports `version-skew` and the plan memory gate takes its NOT CHECKED path
- /tdk-plan verifies the Guardian report against the Status Block root from the project root that ran `--status`, so a memory root outside the workspace works with the memory gate
- Persisted memory gate reasons and Memory Constraints name the memory location only as the block's `memory_path` plus an error code, never an absolute path
- /tdk-archive ingest prints separate review git commands for the memory root and the close-out, and relays tdk-memory's one-time confirmation for a root outside the workspace
- Session context names the constitution and memory directory from the configured `memory.path` instead of `.specify/memory`
- Bundled `tdk-review` scope helper rebuilt with the `memory.allowExternal` config schema and the `runGit` timeout option

## [14.3.5] - 2026-10-27

### Added
- /tdk-implement --worktree starts a task on a worktree even when the checkout is free

### Changed
- /tdk-plan seeds inner sub-workspaces with one fetch per repository group and skips only plain directories
- /tdk-implement runs each phase in its working root and translates group paths into the worktree; never falls back to the main checkout
- /tdk-status and /tdk-review probe and diff inner rows through their group worktree
- Delegate routing: a parent-only sub-workspace adds its own routes but never the ## global fallback

## [14.3.4] - 2026-10-25

### Changed
- tdk-review: blocks with `blocked_reason: scope_incomplete` when a git-map row with a branch and a recorded base cannot be diffed; such `notReviewed[]` rows carry `blocking: true` and the scope reports `incomplete: true`

### Fixed
- tdk-review: rows whose path is a directory inside a nested repository or submodule, and realized plain directory rows, are diffed from their recorded base instead of silently falling back to HEAD; `--phase` with an ancestor directory entry reviews the rows under it; a submodule inside a reviewed directory is diffed as its gitlink instead of failing with scope_failed
- tdk-status: a directory inside a nested repository or submodule reports that repository's branch (matched/drifted) instead of unknown

## [14.3.3] - 2026-10-25

### Fixed
- tdk-review: reports keep slash-command seeds, skill locators, URL routes and HTML tags; the skill now owns its sanitizer (`review-redaction.ts`) instead of importing the handoff one, and it redacts only secrets and machine paths, so /tdk-status counts the fix seeds again; `tests/review-redaction-parity.test.ts` keeps its secret detectors identical to the handoff sanitizer's

## [14.3.2] - 2026-10-22

### Changed
- tdk-implement, tdk-review, tdk-archive: end with the /tdk-status ladder next step (collector after own writes, recommendation.primary/alternative verbatim, /tdk-status fallback) instead of hard-coded hints
- tdk-archive: archived specs queried as archive/<canonical id>; suggests retro before --ingest; multi-spec --ingest prints summary only

## [14.3.1] - 2026-10-21

### Changed
- /tdk-status recommends the first unmet lifecycle step from evidence: tests, a current full review, archive, retro, then memory ingest
- /tdk-status report adds a Review & Close-out block and an optional evidence-cited Agent Insight section

## [14.3.0] - 2026-10-21

### Added
- tdk-archive: new skill that closes out a done or cancelled spec (preflight, close-out.md, archive move, optional memory ingest via --auto-upmem / --ingest); prints git commands instead of running them

### Changed
- tdk-status, tdk-implement, tdk-specify: archive-aware (archived list with retro status, /tdk-archive suggestions, reserved archive folder)
- Session hooks: keep logging sessions.jsonl after a spec is archived

## [14.2.1] - 2026-10-20

### Added
- One feature lifecycle shared by spec.md and the plan.md root status, derived from phase rows on every status write and mirrored into spec.md; archived is sticky
- update-phase-status.ts --reconcile-root re-derives and heals a drifted plan root and spec
- feature/archive.ts archives a done or cancelled feature into <specs>/archive/<folder>/<id>/ with restore on failure
- /tdk-specify and /tdk-clarify set draft/ready from the Specification Quality Gate verdict

### Changed
- BREAKING: tdk-status feature_status uses the lifecycle vocabulary (specified → draft/ready, complete → done; blocked = nothing started, no todo, at least one blocked); new plans write status: planned
- BREAKING: /tdk-implement status preflight has one row per lifecycle value; done work with only blocked rows left stops and recommends /tdk-plan

## [14.2.0] - 2026-10-18

### Changed
- tdk-review: reviewers and routed delegates are isolated per sub-workspace. The scope JSON adds `slices[]` (one per repository × owning sub-workspace, with `routingPaths` and file-packed `pieces[]` at a 1500-line target, `oversized` when one file is larger) and drops `repos[].diff`. Routing resolves per slice, every lens and routed agent is dispatched per slice × piece, and the 8-subagent cap is checked on the full count before any spawn. Every piece diff, oversized ones included, is passed verbatim
- tdk-review: findings are validated against their own piece, spec status is decided from evidence merged across pieces, dedupe keys on `repoPath`, and spec coverage gaps or unreviewed slices cap the verdict at `pass_with_concerns`. The report lists per-invocation coverage; the frontmatter schema is unchanged

## [14.1.0] - 2026-10-11

### Added
- tdk-review: reviews an implemented task against the spec with read-only reviewers (`--quick`, `--deep`) and writes one report under `reviews/` with `/tdk-plan` seeds

### Changed
- tdk-plan: Append pre-fills the description from `USER_CONTENT`; `review` is documented as an explicit routing domain that is never injected into phases
- tdk-implement: completion summaries suggest `/tdk-review`

## [14.0.2] - 2026-10-10

### BREAKING
- Delegate registration now requires the reviewed `--approval <approvalDigest>` plus `--yes`; proposal or route edits invalidate approval.

### Added
- `/tdk-plan <id> --refresh-routing` refreshes approved, drifted `todo` delegates only; active phases block refresh.
- Plan-time readiness reports `NOT RUNNABLE` with remediation instead of silently repairing delegates.

### Changed
- Shared routing resolution preserves test-before-domain order for TDD and test-only routing for UT backfill.
- Executor readiness is dispatcher-specific and requires skill-load receipts; static failures keep `todo`, while dispatched load failures require recovery. See the [loading contract](skills/tdk-implement/references/phase-execution.md#delegate-skill-loading-requirement).
- Failed generation restores previous plan/phase bytes, including append dependencies.

### Fixed
- Delegate refresh preserves unchanged bytes and mixed line endings; unsafe section content or ambiguous fences reject the selected write set. Parsing remains line-based, not CommonMark-equivalent; see [rewrite rules and limitations](skills/tdk-plan/references/delegate-routing-injection.md#idempotency).
- Missing anchors exclude only phases needing insertion; spikes use `Key Insights`, support phase `00`, and inject delegates before finalizing blocked dependents.
- Duplicate workspace sections retain first-match routing and per-workspace global fallback.

## [14.0.1] - 2026-09-25

### Changed
- **BREAKING** Memory callers use a leading control header and file-backed validation; removed external transport fallback.
- **BREAKING** Failed or malformed Guardian validation is NOT CHECKED and blocks implementation unless the user explicitly authorizes an unchecked run. Unknown binding coverage no longer silently skips requested validation.
- Added a deterministic Guardian report verifier, ordered precondition evaluation, and persisted implementation-gate checks. Reports must have consistent counts and resolvable active binding citations.
- Extended plan schema v3 compatibly with optional memory-gate state/reason/time/actor fields. Resumed sessions re-confirm unchecked authorization; hand-edited metadata cannot grant it.

## [14.0.0] - 2026-09-20

### Changed
- **BREAKING** Session tracking writes `.specify/specs/<ticket>/sessions.jsonl` instead of `sessions.txt`. One JSON record per `(session, ticket)` **first association**, schema `v: 1`: `session`, `harness`, `harnessSource`, `firstSeen`, `machineId`, `host`, `user`, `os`, `osRelease`, `repo`, `branch`, `cwd`, `transcript`, `source`. A bare session ID is no longer written anywhere
- **BREAKING** Records include the OS hostname and username by default. `.specify/specs/**` carries no ignore rule, so these values are commit-eligible in a consumer repository. `TDK_SESSION_IDENTITY=hashed` drops `host` and `user` and keeps only `machineId` — forward-only, it does not rewrite history already committed
- A legacy `sessions.txt` is read for dedup and never written, created or deleted. A session already recorded there suppresses the new append, so an upgraded consumer does not double-record
- `loadPayloadHarness` gained a real `codex` dispatch; `SUPPORTED_HARNESSES` is now `claude, omp, codex` and the unsupported-harness error lists all three. A hook running under a generated Codex wrapper reports `harness: "codex"` instead of defaulting to `claude`

### Added
- `lib/session-provenance.cjs`: pure record builder with injected `now`/`os`/`crypto`/`getGitBranch`, plus `classifySessionLine` — the single line rule shared by the writer, the dedup pass and the documented consumer recipes
- `machineId` = first 12 hex of `sha256(hostname \0 username \0 platform)`. It is a host/user/platform fingerprint: stable only while all three inputs are unchanged, not rename-surviving, not unique across identical inputs, not anonymity
- `os` distinguishes WSL from native Windows (`linux-x64+wsl` vs `win32-x64`)

### Fixed
- `cwd` and `transcript` are emitted only as locators relative to the workspace root or `$HOME`, and are `null` otherwise — including a Windows drive/UNC mismatch and an encoded-home transcript directory name (the harness flattens the home path into the file name), which would otherwise republish the home path
- No git process is spawned when `payload.cwd` is outside the trusted workspace root, preserving the resolver's attribution boundary. The branch probe runs at most once per hook invocation and never inside the write lock, so the 100 ms lock budget cannot span a 3 s git call
- A corrupt, truncated, `null`, array or unknown-`v` line is skipped for dedup instead of being fatal, and a file whose last line lost its newline gets a boundary newline before the append so the two records cannot fuse
- A lock timeout returns `{ skipped: 'lock-timeout' }` and appends nothing; there is no unlocked-append fallback

## [13.3.0] - 2026-09-15

### Changed
- tdk-specify seeds `milestone_branch` per repository; a scalar stays valid as the artifact host's own milestone and is no longer applied to children
- tdk-plan Step 3e resolves (Base ref, Base commit, kind) per repository from its own milestone, taking both remote and branch name from the milestone's upstream; `origin` is no longer assumed, an upstream-selected non-first remote is fetched, several remotes without an upstream require confirmation, and a repository with no remote skips fetch and resolves its local default instead of constructing `refs/remotes//...`
- tdk-plan reseed is idempotent per repository, and Append now chains Step 3e so a repository introduced by an appended phase is seeded
- tdk-status documents the closed status shape: `subWorkspaces[].milestone`/`.milestoneState` on a polyrepo, `git.milestone`/`git.milestoneState` on a single-repository project; the unrelated root branch is labelled as the artifact host
- tdk-implement injects each repository's own milestone and base commit, not the artifact host's branch

## [13.2.2] - 2026-09-15

### Fixed
- tdk-plan Step 3e no longer retries an unbounded fetch. `RUN_FETCH` used `[ -n "$TIMEOUT_BIN" ] && "$TIMEOUT_BIN" 10 "$@" || "$@"`, so a fetch that timed out or failed made the `||` branch run the same fetch again with no deadline at all — the exact hang the step claims to prevent
- `--kill-after` is now required and probed once: plain `timeout` only sends SIGTERM, and a transport that blocks it survives. A `timeout` without `--kill-after` is treated as no timeout, taking the same skip-the-network branch as a missing binary
- Restored the fourth outcome row and gave "no enforceable deadline" (`rc` 99) a note distinct from a genuine fetch failure. Sentinel 99 rather than 127, because `timeout` already exits 127 for an exec failure while being perfectly available

## [13.2.1] - 2026-09-15

### Changed
- tdk-status reports branch state per repository: the root branch labelled as the milestone, plus a Sub-workspaces section comparing each repository's live branch against git-map.md
- tdk-status description rewritten with concrete trigger phrases and an explicit read-only scope
- tdk-specify no longer warns when the root workspace sits on its milestone branch, and anchors the duplicate-branch check to each sub-workspace
- tdk-plan seeds each repository's base ref from its real default branch via a parallel read-only fetch with a per-repository timeout, falling back to mainBranch with a note

## [13.2.0] - 2026-09-04

### Added
- Session ticket association module `lib/session-ticket-resolver.cjs` — `resolveSessionTickets()` returns every ticket the current prompt associates with the session, per-candidate skips, and a whole-resolution reason; mentions must fully match the configured ticket syntax **or** a literal prefix (prefixes-only supported), canonicalize to lowercase, and have an existing spec folder
- CWD-scoped branch fallback — runs only when the prompt has no syntactically valid ticket, reads the branch of the repository containing `payload.cwd` when its canonical top level is the workspace root or one configured sub-workspace, and reports a branch naming two distinct tickets as ambiguous instead of guessing
- Unit tests `__tests__/session-ticket-resolver.test.cjs` (token boundaries, config alternatives, partial success, branch scoping, path-safety) and `__tests__/session-ticket-resolver.git-isolation.test.cjs` (branch fallback issues at most two git calls, both against the CWD repository)

### Changed
- `hooks/dev-context-injector.cjs` — records the session once per resolved association with each write isolated, so a failing target never suppresses the remaining tickets or the injected context; tracking still runs ahead of the recently-injected early return; configuration and the specs root resolve from the trusted project root (`CLAUDE_PROJECT_DIR`, else the launching project root) while `payload.cwd` stays the activity location
- `lib/speckit-config-reader.cjs` — opt-in `{ strict: true }` load rethrows instead of returning defaults so tracking fails closed on a missing or malformed config; non-strict callers unchanged
- `lib/hook-logger.cjs` — preserves `ticketId`, `source`, and `recorded` so per-target outcomes stay attributable
- `lib/context-builder.cjs` — `getGitBranch(cwd)` accepts an optional working directory and uses `execFileSync`; `extractTicketFromBranch()` accepts a `{ caseInsensitive }` option
- `__tests__/dev-context-injector.integration.test.cjs` — multi-ticket recording, additive associations across prompts, partial success, trusted-root precedence, per-target write failure, and Claude/OMP parity

## [13.1.0] - 2026-09-04

### Added
- Canonical harness payload normalization: added lib/harness-payload.cjs supporting Claude Code and OMP payload shapes with session metadata and tool name normalization
- Unit tests for harness payload normalization (__tests__/harness-payload.test.cjs) covering Claude Code, OMP native/bridge events, and error cases

### Changed
- Migrated destructive-command-block.cjs, dev-context-injector.cjs, and path-rule-injector.cjs hooks to use loadPayloadHarness

## [13.0.1] - 2026-08-17

### Added
- memory-validation gating across the spec→plan flow: /tdk-specify Step 1.6 scope gate asks once per task (default from `## 3. Impact Surface`: 1 subworkspace / monolith → skip, >=2 → validate), and /tdk-clarify, /tdk-plan, /tdk-consistency-check honor the decision without re-asking
- binding-coverage precondition on every memory-validation step — skip when `memory-index.md` reports no `binding: true` coverage, since the guardian cannot produce an admissible conflict without it

### Changed
- `--fast` now skips Phase 0.guardian while keeping Step 0.memory; mode banner lists `guardian` among skipped steps
- Phase 0.guardian `MCP_UNAVAILABLE` no longer prompts or stops — it reuses `MCP_STATE` from Step 0.memory, spawns with `--no-mcp` directly, and logs a lower-recall warning
- memory-load outcome is recorded in the plan.md `## Memory Constraints` section instead of the `memory_context_loaded` frontmatter key; plan.md frontmatter schema stays closed

## [13.0.0] - 2026-08-10

### Changed
- Renamed `tdk-analyze` to `tdk-consistency-check`; the old command no longer resolves
- Added Pass J, a mechanical existence check over `Modify`/`Delete`/`Create` paths declared in phase files, running in both modes
- Added `--deep` mode with Pass K, bounded verification of Impact Surface rows and plan-named symbols against source
- Unknown flags now stop before any artifact is read
- `tdk-plan` gate example points at the new skill name

## [12.0.2] - 2026-08-09

### Changed
- TODO: describe

### Removed
- tdk-plan: SOT pre-load blocks for source-code-structure.md and technical-context.md in design-phase.md and research-phase.md; both already declared the missing-file path as current behavior, so planning output is unchanged

## [12.0.1] - 2026-08-09

### Changed
- Synced speckit-config-reader.cjs hook runtime with CLI sub-workspace docs-dir derivation (keyed by name, not path)
- Updated speckit-config-reader test to cover new derivation logic

## [12.0.0] - 2026-08-08

### Added
- tdk-plan gains pre-injection context refresh for delegate-routing.md
- delegate-routing-injection.md reference for tdk-plan

### Changed
- tdk-plan and tdk-implement read delegate-routing.md as canonical routing file
- tdk-plan design-phase, modes, plan-output-contract, red-team-workflow, validate-workflow, handle-existing-plan references updated
- tdk-implement routing-preflight, phase-execution, parallel-phase-orchestration references updated

### Removed
- tdk-plan reference skill-routing.md superseded by delegate-routing-injection.md

### BREAKING
- `/tdk-plan` and `/tdk-implement` read `{docs.path}/custom-workflow/delegate-routing.md`. The old `plan-skill-routing.md` is never read for routes — it is only detected, and triggers `Legacy routing file detected; rename to delegate-routing.md and migrate @agent syntax`.
- Phase bodies gained `## Delegate Agents` beside `## Delegate Skills`. `/tdk-plan` injects both when a route holds `@agent` delegates; `/tdk-implement` preflights both. A phase whose route is skill-only produces exactly the body it produced before — no empty `## Delegate Agents` heading.

### Migration
1. Required — rename the route file:

   ```bash
   mv {docs.path}/custom-workflow/plan-skill-routing.md {docs.path}/custom-workflow/delegate-routing.md
   ```

2. Optional — add `@agent` tokens to route lines. A skill-only route file keeps working unchanged after the rename. Add an agent only when `/tdk-implement` should execute that phase through an agent, for example `- implement: /your-backend-skill, @your-backend-agent`.

## [11.2.1] - 2026-08-07

### Changed
- tdk-implement integrates counsel-on-failure: consults tdk-counsel once when a phase fails during execution and folds its diagnosis into the failure report before the F3 recovery gate; never blocks recovery when the consult is unavailable

## [11.2.0] - 2026-08-06

### Added
- destructive-command-block PreToolUse safety hook — blocks unrecoverable shell deletes and destructive git operations; ordinary cleanup runs freely
- Integration test suite for destructive-command-block covering target classification, shell-separator splitting, and git-pattern matching

### Changed
- hooks.json registers new Bash matcher for destructive-command-block via hook-gateway.cjs; description updated; version bumped to 3.3.0

## [11.1.3] - 2026-08-05

### Added
- `/tdk-implement` Step 6A branch preflight plus `--no-branch`. Scoped to `TARGET_ROWS` so `--phase NN` never branches repositories it does not touch; skipped when `subWorkspaces` is empty or when no target row is runnable after recovery
- `/tdk-plan` Step 3e seeds `{FEATURE_DIR}/git-map.md` from the validated `## Related Code Files` paths, with each base ref seeded from `featureEnv.mainBranch`. Seed rows omit `feature_branch` from frontmatter, which is what marks a seed from a realized run. Listed under `## Supporting Artifacts`

### Changed
- `/tdk-specify` emits `feature_branch` and `milestone_branch` in place of `branch`. `milestone_branch` is seeded from `git -C "$PROJECT_DIR" branch --show-current` and confirmed with one `AskUserQuestion` on polyrepo projects, skipped when `subWorkspaces` is empty or absent. Observational only — no branch is created or switched
- `/tdk-implement` parallel workers receive the `GIT_MAP` repository-to-branch/worktree mapping plus one named read-only Git exception (`rev-parse --abbrev-ref HEAD`) to confirm the branch record before writing
- `/tdk-implement` phase execution gains `## Sub-Workspace Branch Context`: a recorded worktree path becomes the replacement working root while phase files keep declaring workspace-logical paths. No-op when `GIT_MAP` is absent
- `/tdk-implement` contract documents `--no-branch` parsing and rejection rules, and names Step 6A as the one exception to "a cancel before the first write leaves the project untouched"

## [11.1.2] - 2026-07-28

### Changed
- tdk-implement — wave orchestration rewritten to prompt-driven write-disjointness gating; removed controller/lease acquire-release protocol from workflow contract
- tdk-plan — mutation reservation lifecycle dropped; parallel-safety gate moved to check-phase-write-disjointness at plan time
- tdk-plan reference skill-routing — replaced real consumer project name with generic example
- tdk-implement reference parallel-phase-orchestration — rewritten from controller-based lease flow to agent-driven wave selection with disjointness gate
- tdk-implement reference phase-execution — removed lease/snapshot references
- tdk-implement reference project-and-phase-contract — replaced Serial Mutation Reservation with Mutation Preconditions (no repo-wide mutex)
- tdk-plan reference plan-output-contract — removed transaction snapshot, reservation, planner snapshot, and recover/finalize commands
- tdk-plan reference handle-existing-plan — removed reservation/snapshot lifecycle references
- speckit-config-reader test — trivial fixture update

## [11.1.1] - 2026-07-27

### Changed
- tdk-plan — document content-addressed snapshot dedup and host-independent finalize-plan validation
- tdk-plan reference plan-output-contract — planner gate 4 now passes --validate-only

## [11.1.0] - 2026-07-26

### Added
- tdk-implement: add the Claude-only `--parallel` orchestration contract and generated Codex unsupported-mode guard

### Changed
- tdk-plan: emit validated parallel safety/access metadata with durable snapshot rollback and the shared mutation reservation
- tdk-implement: add dependency-safe bounded waves, fenced ownership, finalized two-stage audits, serial barriers, durable atomic status persistence, and crash-idempotent state-based recovery

## [11.0.1] - 2026-07-20

### Changed
- tdk-plan: resolve docs.path from .specify/.specify.json and replace legacy flat-memory reads with harness-neutral context plus typed-memory routing

## [11.0.0] - 2026-07-17

### Added
- tdk-plan: add an opt-in transactional migration workflow for legacy checklist, data-model, quickstart, and prose-contract artifacts with dry-run, backup, resume, and rollback safeguards
- tdk-plan and tdk-implement: add executable spike phase validation with explicit approve or replan gates before dependent work unblocks

### Changed
- tdk-specify, tdk-clarify, and tdk-plan: replace standalone requirements checklists with an embedded Specification Quality Gate and deterministic planning preflight
- tdk-plan: make phase-owned data models, prose interfaces, and runbooks the default while limiting supporting files to indexed consumer-driven research, reports, and machine contracts
- tdk-plan: keep red-team crash-recovery state temporary and persist only final or unresolved review evidence

### Removed
- tdk-checklist: retire the standalone checklist skill in favor of the embedded specification quality gate

## [10.0.0] - 2026-07-14

### Changed
- Clarify tdk-core as the child-feature delivery and shared runtime plugin after extracting inception workflows

### Removed
- Project inception suite: move 13 project-inception and workspace-foundation skills plus tdk-docs-writer to tdk-inception

## [9.0.0] - 2026-07-09

### Changed
- Update tdk-specify reference paths to load interview-alignment-protocol.md globally

### Removed
- Move epic-related skills (tdk-discovery, tdk-epic-hld, tdk-epic-prd, tdk-task-breakdown) and interview-alignment-protocol out to tdk-epic

## [7.0.4] - 2026-07-08

### Changed
- tdk-plan: add Test Quality Gate sections for TDD/UT backfill phase output, gate status and command semantics, and test-mode delegate placement after the gate
- tdk-implement: enforce Test Quality Gate validation before TDD/backfill phases can be marked done and stop old-shape phases missing the gate

## [7.0.3] - 2026-07-08

### Changed
- tdk-workspace-layout-propose: remove module test paths from workspace layout proposals and keep test routing delegated through plan skill rules

## [7.0.1] - 2026-07-08

### Changed
- tdk-workspace-layout-propose: remove testMapping from workspace layout proposal templates and references and route test skills through plan-skill-routing.md / Delegate Skills

## [7.0.0] - 2026-07-06

### Added
- tdk-plan: add --tdd and --ut-backfill test modes that generate tests-first or backfill sections in canonical phase files and write test_mode/test_target metadata.
- tdk-implement: add TDD/backfill execution gates that run routed test delegates before implementation and require regression or matrix completion before marking phases done.

### Changed
- tdk-status: detect plan test_mode frontmatter and recommend /tdk-plan <id> --tdd or /tdk-plan <id> --ut-backfill.
- UT backfill CLI: keep the legacy plan helper internal and remove it from the public tdk ut backfill command group.

### Removed
- tdk-ut-backfill-plan: retire the public UT planning skill; planning now lives in /tdk-plan --tdd and /tdk-plan --ut-backfill.
- UT templates: remove legacy ut/plan.md and ut/phases templates because canonical phase files now carry test-mode sections.

## [6.1.0] - 2026-07-06

### Added
- **[tdk-plan]** `--tdd` and `--ut-backfill` test-mode flags fold tests-first and unit-test backfill planning directly into generated phases (`test_mode` in the plan output contract); `--fast` is incompatible with either flag, `--hard` and default compose with both.
- **[tdk-implement]** TDD phase execution semantics: run the routed test delegate first, then implementation, then regression gate; test delegate success alone no longer marks a TDD phase done.

### Removed
- **[tdk-ut-backfill-plan]** Public skill retired. Unit-test planning now lives in `/tdk-plan <id> --tdd` / `/tdk-plan <id> --ut-backfill`; the public `tdk ut backfill plan` CLI route was also removed (the underlying script remains as internal support, invoked directly).

### Changed
- **[tdk-status]** Recommendations point to `/tdk-plan <id> --tdd` and `/tdk-plan <id> --ut-backfill` instead of the retired `/tdk-ut-backfill-plan` skill.

## [6.0.3] - 2026-07-04

### Changed
- Update context-builder to load user prompt context hook and ignore legacy split policy files.

## [6.0.2] - 2026-07-02

### Changed
- **[tdk-discovery]** Updated discovery to precede epic PRD instead of specify, renamed readiness checklist, and added interactive next-step recommendation
- **[tdk-epic-prd]** Added interactive next-step recommendation (e.g. to epic HLD or replay interview)
- **[tdk-epic-hld]** Added interactive next-step recommendation (e.g. to task breakdown or force rebuild)
- **[tdk-task-breakdown]** Added interactive next-step recommendation to start specify on the first child seed
- **[tdk-specify]** Reject direct routing from epic discovery, and update problem context/MVP scope to read from task-breakdown child seeds

## [6.0.1] - 2026-07-02

### Changed
- Update tdk-discovery to use root discovery.md manifest, introduce {FEATURE_DIR}/index.md epic dashboard, and add legacy layout checks
- Update tdk-epic-prd to use root epic-prd.md manifest and add legacy layout checks
- Update tdk-epic-hld to use root high-level-design.md manifest and add legacy layout checks
- Update tdk-task-breakdown to reference the new root high-level-design.md and epic-prd.md manifests
- Update tdk-specify to reference discovery.md instead of discovery/index.md

## [6.0.0] - 2026-07-01

### Added
- Add new epic HLD skill to turn epic PRD artifacts into high-level design context

### Changed
- Update greenfield-start skill and full workflow reference
- Update task breakdown output contract and skill details to align with the new epic HLD workflow

### Removed
- Remove deprecated high-level-design skill in favor of tdk-epic-hld

## [5.13.0] - 2026-07-01

### Added
- Added new `tdk-epic-prd` skill for epic product alignment, mapping, and child specification slice seeds.

### Changed
- Updated guides and skill-count contract tests to integrate the epic PRD step.

## [5.12.0] - 2026-07-01

### Added
- Add /tdk-epic-prd for tracker-neutral epic PRD artifacts after discovery, including product alignment, slice map, blocking questions, templates, docs, and contract coverage.

## [5.11.1] - 2026-07-01

### Changed
- Streamlined tdk-sub-workspace-docs skill implementation to support --sub-workspace <NAME> and --all CLI flags.
- Streamlined tdk-docs-writer rules, checklist, and per-mode instructions.

## [5.11.0] - 2026-06-30

### Added
- tdk-workspace-layout-propose: add canonical workspace layout proposal workflow with markdown/JSON proposal outputs and standard/from-existing/unknown modes

### Changed
- tdk-boundary-map: convert to a deprecated compatibility route for the new workspace layout proposal skill
- tdk-workflow-config-apply: prefer workspace layout proposal JSON while preserving legacy workspace-topology fallback and apply eligibility checks
- tdk-architecture-advisor, greenfield/brownfield start, and UT backfill: route architecture evidence and ownership guidance through workspace layout terminology

## [5.10.1] - 2026-06-30

### Added
- Added new skill tdk-workflow-config-apply (renamed from tdk-workspace-topology-apply to support interactive review and apply flow)

### Changed
- Updated related skills and references to use tdk-workflow-config-apply instead of tdk-workspace-topology-apply (in tdk-architecture-advisor, tdk-boundary-map, tdk-brownfield-start, tdk-greenfield-start, and tdk-ut-backfill-plan)

### Removed
- Removed skill tdk-workspace-topology-apply (renamed to tdk-workflow-config-apply)

## [5.10.0] - 2026-06-29

### Added
- Split complex workflow details into external reference files: references/input-routing-and-mode-workflow.md, references/spec-generation-and-validation-workflow.md

### Changed
- [tdk-discovery] Added support for --interview replay mode
- [tdk-specify] Refactored skill structure and added replay mode

## [5.9.2] - 2026-06-28

### Changed
- Constitution: Upgraded tdk-constitution to render project knowledge via arc42 and typed templates, and added a Legacy Root Project Docs Policy to stub/migrate legacy docs.

## [5.9.1] - 2026-06-28

### Changed
- tdk-specify: point promote-flow guidance at docs/en/guides/promote-convention.md
- tdk-task-breakdown: point promote-flow guidance and output contract links at docs/en/guides/promote-convention.md
- tdk-sub-workspace-init: replace stale jq/yq migration failure wording with manual migration guidance

## [5.9.0] - 2026-06-28

### Added
- Added interview alignment protocol (interview-alignment-protocol.md) defining shared artifact-alignment procedures for discovery and specify phases.

### Changed
- Updated discovery skill to support optional interview mode (--interview flag), parse/strip flags to enable INTERVIEW_DISCOVERY=true, document 3-5 interview questions, and update discovery-output-contract.md.
- Updated specify skill to support optional interview mode (--interview flag), parse/strip flags to enable SPEC_INTERVIEW=true, and document 4-6 interview questions.

## [5.8.0] - 2026-06-28

### Added
- Add built-in design lenses reference for feature-scoped checks
- Add optional project-specific HLD skill routing reference

### Changed
- Load and validate built-in lenses and optional skill routing
- Fold lens and advisory consumer findings into existing artifacts only

## [5.7.2] - 2026-06-28

### Changed
- Update planning references (gates.md, research-phase.md) to use current Obsidian action examples/contract and remove legacy smart-obsidian specific wording.

## [5.7.1] - 2026-06-27

### Changed
- Refined module backfill validation to support routing through boundary policy ownership

## [5.7.0] - 2026-06-27

### Added
- Added topology-apply-report.md.tpl template to tdk-workspace-topology-apply.

### Changed
- Bushed tdk-workspace-topology-apply to 5.6.0 supporting physical apply/write, plan hash verification, confirmation gate, and raw backups.
- Updated documentation/links to point to .specify/docs/en/ across various skills (tdk-specify, tdk-task-breakdown, tdk-brownfield-start, tdk-boundary-map, tdk-greenfield-start).

## [5.6.0] - 2026-06-24

### Added
- Add tdk-boundary-map skill for project-level workspace boundary proposal workflow.

### Changed
- Update architecture workflow skills and reference materials (tdk-architecture-advisor, tdk-brownfield-start, tdk-greenfield-start) to incorporate tdk-boundary-map routing.

## [5.5.0] - 2026-06-24

### Added
- Add new Phase 0 intake, architecture advisor, and workspace topology skills (tdk-architecture-advisor, tdk-brownfield-start, tdk-greenfield-start, tdk-workspace-topology-apply)

## [5.4.2] - 2026-06-21

### Changed
- [tdk-discovery] Add error recovery situations table to guide resolution of vague briefs or existing directories
- [tdk-discovery] Support depth auto-detection based on brief length
- [tdk-discovery] Clarify allowed in-section additions (MoSCoW tags, skip-justification notes) in discovery output contract
- [tdk-discovery] Expand templates (index, mvp-scope, personas, problem) with explicit cutline instructions, advisory checklist notes, and open-questions justification

## [5.4.1] - 2026-06-21

### Changed
- Reframe requirement-overview.md as reference-first design context instead of PRD restatement; clarify HLD enriches existing spec requirements without becoming a second requirement source
- Add discovery-aware guidance: reference discovery/ artifacts in §1 and §4 instead of copying prose; prevent discovery content from leaking into UR-*/FR-*/SC-* IDs
- Sync codex mirror version for tdk-constitution (4.1.0 → 5.4.0)
- Sync codex mirror version for tdk-task-breakdown (5.3.0 → 5.4.0); preserve downstream citation authority

## [5.4.0] - 2026-06-21

### Added
- Add /tdk-discovery epic-only v1 context discovery skill with SKILL.md, references/discovery-output-contract.md, and 4 templates (problem, personas, mvp-scope, index)

### Changed
- tdk-constitution: render product-context.md as constitution-owned project knowledge artifact; add product-level authority separation from epic discovery
- tdk-specify: support discovery-first feature directories by reading discovery/index.md as optional context and guarding duplicate specs by spec.md existence

## [5.3.0] - 2026-06-21

### Added
- Add /tdk-high-level-design <id> [--greenfield] [--force] skill: generates six approval-level high-level design artifacts under high-level-design/ from a clarified spec, between /tdk-clarify and /tdk-task-breakdown for greenfield features.

### Changed
- Optionally read high-level-design/ as enrichment context when present in tdk-task-breakdown.

## [5.2.1] - 2026-06-21

### Changed
- Instruct agent to emit YAML frontmatter at the top of the spec including title, status, branch, created, input, memory_context_loaded, and schema_version: 1, and support promote link fields (parent_spec, promoted_from)
- Document work-item promotion and regeneration rules: add guidance on promoting large work-items to child specs and document promoted task status format, and enforce preservation of promoted tasks during regeneration

## [5.2.0] - 2026-06-17

### Added
- Add `/tdk-task-breakdown <id>` skill for portable Markdown work-item artifacts from clarified specs.
- Add `task-breakdown-output-contract.md` with manifest/task schemas, filename rules, granularity rules, and source requirement citation rules.
- Add contract coverage for unresolved-question gating, tracker-neutral boundaries, output paths, and `UR-*` / `FR-*` / `SC-*` citations.

## [5.1.0] - 2026-06-17

### Added
- Add reference documentation for tdk-implement phase routing (routing-preflight.md, phase-execution.md, project-and-phase-contract.md)

### Changed
- Update SKILL.md to run read-only routing preflight before executing phases
- Require internal references to be resolved relative to SKILL_BASE_DIR and reject <!-- DO NOT LOAD --> stub files

## [5.0.1] - 2026-06-17

### Changed
- Updated core skills to integrate with the new tdk-memory-agent validation mode
- Updated tdk-specify to run memory validation and handle business-conflict resolutions
- Updated tdk-clarify to parse the Guardian Report and generate clarification questions
- Updated tdk-analyze to write Guardian Report findings to the analysis report
- Updated tdk-plan to run the new agent in Phase 0.guardian and Step 0.memory

## [5.0.0] - 2026-06-15

### Added
- Add .claude-plugin/interface.json interface definition

### Removed
- Move .codex-plugin/plugin.json to codex-plugins registry

## [4.0.1] - 2026-06-13

### Changed
- Updated tdk-sub-workspace-docs SKILL.md to clarify generated doc set behavior and simplify execution flow.

## [4.0.0] - 2026-06-13

### Added
- Added constitution.md.tpl bootstrap template for --init project initialization

### Changed
- tdk-constitution: major revamp with --init <brief|file> branch — bootstraps memory, renders project-knowledge artifacts

### Removed
- tdk-ut-backfill-auto skill
- tdk-ut-backfill-impl skill

## [3.4.12] - 2026-06-12

### Changed
- tdk-plan/handle-existing-plan.md — replace Bun eval snippet with CLI wrapper call for dependency validation; add note prohibiting bun -e/bun --eval for this check

## [3.4.11] - 2026-06-09

### Changed
- Project root resolution: 11 skills (tdk-analyze, tdk-checklist, tdk-clarify, tdk-config-diff, tdk-config-index, tdk-config-sync, tdk-implement, tdk-plan, tdk-status, tdk-sub-workspace-docs, tdk-ut-backfill-plan) replace $CLAUDE_PROJECT_DIR-based script invocation with agent-resolved-project-root / bash -lc pattern

## [3.4.10] - 2026-06-08

### Changed
- tdk-plan: Enforce exact-path reads for plan-skill-routing.md; prohibit Search/Grep/Glob for absence checks
- tdk-plan: Skip interactive missing-file flow when --red-team/--validate flags active

## [3.4.9] - 2026-06-06

### Changed
- tdk-plan: USER_CONTENT support - accepts freeform content after TASK_ID, routed as planning instruction (default/fast/hard), review focus (--red-team), or validation focus (--validate)
- tdk-plan: replaced fragile cd $CLAUDE_PROJECT_DIR pattern with portable PROJECT_DIR resolver across SKILL.md and all 6 reference files
- tdk-plan modes.md: added USER_CONTENT routing table, <TASK_ID> <content> dispatch examples, STOP cases for unknown flags with = patterns

## [3.4.8] - 2026-06-05

### Added
- Contract test tdk-implement-phase-selection-contract.test.ts asserting parse-before-validate ordering and --phase NN behaviors

### Changed
- tdk-implement skill: add --phase NN / --phase=NN single-phase selection mode; Step 0 split into parse + validate + load-context; new Resolve Target Rows step; phaseByNumber map replaces index-based blocker lookup

## [3.4.7] - 2026-06-03

### Changed
- Align existing-plan follow-up phase generation with the standard phase-file contract: replace the legacy follow-up phase template with YAML frontmatter and required phase sections.

## [3.4.6] - 2026-06-02

### Added
- Add spec-plan-drift.ts CLI entry point for structured drift finding output
- Add spec-plan-drift-model.ts with type definitions, severity/type ranks, question IDs, and action option mappings
- Add spec-plan-drift-markdown.ts with markdown parsing utilities for spec and phase file analysis
- Add spec-plan-drift.test.ts with test coverage for drift detection logic

### Changed
- validate-workflow.md: add drift preflight step, persist drift rows, reuse persisted rows on resume, update file paths to canonical phases/phase-NN-*.md
- validate-question-framework.md: document all 5 drift question types with action options, remove fixed 8-question hard cap, batch at most 4 questions per AskUserQuestion call
- tdk-plan-reference-contract.test.ts: add 4 contract assertions covering drift preflight, resume behavior, severity-driven batching, and drift-type action mapping

## [3.4.5] - 2026-06-02

### Changed
- tdk-plan: strengthen research and design guidance with project-memory checks, pattern scouting, and operability notes

## [3.4.4] - 2026-06-01

### Changed
- tdk-plan: update the planning flow to write timestamped research reports under research/ instead of a top-level research.md, including output contracts, gates, regeneration scope, and researcher orchestration

## [3.4.3] - 2026-06-01

### Changed
- Make script commands CWD-independent — resolve project root via CLAUDE_PROJECT_DIR / GITHUB_WORKSPACE / git rev-parse and run scripts in a $PROJECT_DIR/.specify/scripts/ts subshell.
- tdk-implement: add Script Command Contract section; wrap check-prerequisites, status, parse-phases-table, and phase-status update calls in the portable subshell.
- tdk-status: resolve project root portably before status-collector calls.

## [3.4.2] - 2026-05-31

### Changed
- tdk-plan: merge plan output layout and output standards into `plan-output-contract.md`
- tdk-plan: hard-gate plan artifact writes until the merged output contract is loaded

## [3.4.1] - 2026-05-31

### Changed
- tdk-implement: rename primary plan implementation skill from tdk-implement-from-plan and update routed workflow references
- tdk-status: remove legacy tasks.md fallback recommendations and point ready/in-progress plans at /tdk-implement
- tdk-plan and UT shims: update implementation next-step guidance to /tdk-implement

## [3.4.0] - 2026-05-31

### Changed
- tdk-plan: UT planning now delegates to `/tdk-ut-backfill-plan`; generated UT phase files receive consumer test skills through `plan-skill-routing.md`
- tdk-implement-from-plan: executes explicit `## Delegate Skills` before generic implementation and stops UT phases that lack a routed test delegate
- tdk-ut-backfill-plan: reads the shared skill-routing contract and injects matched `test` skills into `ut/phases/*.md`

### Deprecated
- tdk-ut-backfill-auto: replaced by `/tdk-plan` + `/tdk-implement-from-plan` routed workflow
- tdk-ut-backfill-impl: replaced by consumer test skills mapped in `plan-skill-routing.md`

## [3.3.2] - 2026-05-31

### Changed
- tdk-implement-from-plan: add read-only Status Preflight (decision table by feature_status); convert F3 stale in_progress abort into interactive recovery gate (retry/mark done/skip/cancel); renumber steps
- tdk-status: add Shared JSON Contract section — status collector is the read-only preflight contract for other skills
- tdk-sub-workspace-docs: write docs under sub-workspaces/<name>/ (was <wsPath>/)

## [3.3.1] - 2026-05-30

### Changed
- Updated handle-existing-plan.md reference to include status vocabulary validation step (Step 8b) using new plan-status-validator CLI tool

## [3.3.0] - 2026-05-24

### Added
- tdk-specify: --fast flag for single-recommendation mode (replaces removed tdk-specify-fast skill)
- tdk-specify: new references/spec-writing-principles.md and references/spec-quality-guidelines.md extracted from inline SKILL.md
- tdk-specify: two new eval cases (id 5 + 6) covering --fast mode in English and Vietnamese

### Changed
- tdk-specify: SKILL.md restructured (3.0.0 -> 3.3.0); description documents default vs --fast modes; principles moved to references
- tdk-constitution: spec-template reference wrapping/reformatting (9-section list reflow)

### Removed
- tdk-specify-fast: skill removed; functionality merged into tdk-specify via --fast flag

## [3.2.0] - 2026-05-24

### Added
- hook-gateway.cjs — single entry point that checks .specify.json hooks.disabled[] before delegating to the actual hook
- __tests__/hook-gateway.test.cjs — covers disabled-list skip, fail-open on non-array, and delegation behavior

### Changed
- hooks.json — UserPromptSubmit and PreToolUse commands route through hook-gateway.cjs
- dev-context-injector.cjs and path-rule-injector.cjs — main() accepts pre-read stdinData from gateway, falls back to direct stdin read when standalone
- speckit-config-reader.cjs — defaults extended with hooks.disabled=[]; JSDoc added across exported helpers

## [3.1.0] - 2026-05-24

### Added
- Hook path-rule-injector.cjs — PreToolUse on Read|Edit|Write injects path-matched rules from .specify/rules/*.md
- Lib modules rule-loader.cjs, rule-matcher.cjs and vendored minimatch/yaml for hook-time rule resolution
- Sample rules under .specify/rules/: always-apply-project-guidelines, api-reference-guide, typescript-conventions
- Tests for rule-loader, rule-matcher, and path-rule-injector integration

### Changed
- hooks.json — new PreToolUse matcher and description update for path-rule-injector
- speckit-config-reader.cjs — getRulesPath renamed to getSubWorkspaceRulesPath; defaults extended with rules.path
- context-builder.cjs — call site updated to getSubWorkspaceRulesPath

## [3.0.0] - 2026-05-24

### Changed
- tdk-constitution: drop reference to removed tasks-template.md.tpl
- tdk-implement-from-plan: remove legacy tasks.md advisory check
- tdk-specify: drop /tdk-tasks from next-step guidance
- tdk-specify-fast: drop /tdk-tasks from next-step guidance
- tdk-ut-backfill-auto: drop /tdk-implement-task caller references

### Removed
- tdk-implement-task: remove deprecated skill (replaced by tdk-implement-from-plan with plan.md ## Phases as SoT)
- tdk-tasks: remove deprecated skill (replaced by /tdk-plan ## Phases table)

## [2.1.0] - 2026-05-23

### Added
- **[Skills]** tdk-specify-fast evals: evals.json + multi-sw/.specify.json fixture
- **[Skills]** tdk-specify evals: multi-sw/.specify.json fixture

### Changed
- **[Skills]** tdk-specify (→ 2.1.0): 9-section spec format with Impact Surface detection
- **[Skills]** tdk-specify-fast (→ 2.1.0): direct YAGNI/KISS variant, no embedded brainstorm
- **[Skills]** tdk-analyze (→ 2.1.0): Passes H (Scope Boundary) + I (Impact Surface), legacy-format detection
- **[Skills]** tdk-clarify (→ 2.1.0): new taxonomy (Problem Clarity, Scope Boundary, Impact Surface, Risks)
- **[Skills]** tdk-checklist (→ 2.1.0): success-criteria & risks coverage, [sw/module] tag checks
- **[Skills]** tdk-constitution, tdk-implement-task, tdk-plan, tdk-ut-backfill-plan: format-alignment touch-ups

## [2.0.0] - 2026-05-22

### Changed
- tdk-ut-backfill-auto: replace check/create-rules orchestration with consumer UT skill resolution from .claude/skills/
- tdk-ut-backfill-plan: drop rule cascade merge; read UT conventions from consumer skill instead of ut-rule.md
- tdk-ut-backfill-impl: drop rule cascade merge and check-rules gate; read UT conventions from consumer skill
- tdk-config-diff: update example paths away from ut-rule.md to generic naming rule
- tdk-config-index: drop ut-rule.md from auto-generated system documents list
- tdk-config-sync: update example paths away from ut-rule.md to generic naming rule
- tdk-plan: UT phase detection now checks for consumer UT skill in .claude/skills/ instead of ut-rule.md

### Removed
- tdk-ut-backfill-check-rules: remove skill (UT conventions now sourced from consumer .claude/skills/)
- tdk-ut-backfill-create-rules: remove skill (consumer owns UT skill creation)

## [1.11.1] - 2026-05-21

### Changed
- tdk-checklist: update template reference to checklist-template.md.tpl after template rename
- tdk-constitution: update template references (plan/spec/tasks) to .md.tpl after template rename
- tdk-specify: update spec-template reference to spec-template.md.tpl after template rename
- tdk-specify-fast: update spec-template reference to spec-template.md.tpl after template rename
- tdk-tasks: update tasks-template reference to tasks-template.md.tpl after template rename
- tdk-ut-backfill-plan: update ut-plan-template and ut-phase-template references to .md.tpl after template rename

## [1.11.0] - 2026-05-21

### Added
- tdk-plan v1.11.0: skill-routing reference + Step 0.1b that loads SKILL_ROUTING from {docs.path}/custom-workflow/plan-skill-routing.md; opt-in via AskUserQuestion, never auto-create
- tdk-plan v1.11.0: inline '## Delegate Skills' injection during design phase — sub-workspace + domain matching with global fallback, idempotent replace, pre-injection re-read to defeat context drift, EC-11 advisory for unrouted sub-workspaces

### Changed
- tdk-plan v1.11.0: red-team and validate workflows load SKILL_ROUTING inline so reviewers/validators can assess skill-assignment quality per phase; modes.md adds Step 0.1b row; plan-organization.md documents '## Delegate Skills' section between Key Insights and Requirements in phase template
- tdk-constitution: fix typo in shared brainstorm reference path (-brainstorm.md → brainstorm.md)

## [1.10.2] - 2026-05-19

### Changed
- tdk-analyze: replace direct `parsePhasesTable` import with CLI wrapper (`parse-phases-table.ts --json`)
- tdk-implement-from-plan: migrate from TS module imports to CLI wrappers for parse-phases-table, update-phase-frontmatter-status, update-phase-status; enforce phase-file-first update order on every status transition
- tdk-plan: unify status vocab to `todo | in_progress | done | skipped | blocked | cancelled`, bump schema_version to 3; deprecate header-block in phase files in favor of YAML frontmatter; document CLI update flow for plan.md table
- tdk-ut-backfill-auto: replace `parsePhasesTable` import with `parse-phases-table.ts --json` CLI call in caller integration docs

## [1.10.1] - 2026-05-13

### Changed
- tdk-plan: update handle-existing-plan.md reference with improved prose validation guidance
