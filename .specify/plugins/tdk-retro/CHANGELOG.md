# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [1.6.0] - 2026-12-26

### Added
- The plugin bundles the prerequisite, status, phase table and phase-delegate scripts its skills call

### Changed
- Skills load scripts, templates and shared docs from this plugin, so a repo needs only `.specify/.specify.json`

## [1.5.4] - 2026-12-25

### Changed
- The prior learning lookup turns `\` separators in a Windows `FEATURE_DIR` into `/`, so its history counts and paths work on Windows

## [1.5.3] - 2026-12-24

### Changed
- Retro proposes a project-wide rule for `AGENTS.md` when the project has no `CLAUDE.md`, and never creates a `CLAUDE.md` for it

## [1.5.2] - 2026-11-28

### Changed
- Command blocks of `tdk-retro-collect`, `tdk-retro-propose` and `tdk-retro-apply` write positionals as `${N}`, so a skill argument no longer replaces them; the session filter of `tdk-retro-collect` uses `$(0)`, since a single argument already replaced its `$0`
- Shared notes and a `tdk-retro-collect` reference use the same form

## [1.5.1] - 2026-11-28

### Changed
- Signal routing sends a T1 rule to AGENTS.md when the root CLAUDE.md only imports @AGENTS.md

## [1.5.0] - 2026-11-24

### Added
- tdk-retro-collect: finding to fix phase map with phase status, and a list of findings without a fix phase; reports that predate finding links and blocked reports are skipped with a reason

### Changed
- tdk-retro-propose: a finding without a fix phase is a signal for a process proposal, not a missed defect

## [1.4.0] - 2026-11-10

### Added
- Contract tests that pin test-route discovery and agent-learning routing

### Changed
- tdk-retro-propose: finds consumer test skills through the current test route (routing phase-delegates resolve, once per path); *-ut/*-test globs stay as fallback, a test-like skill outside the route prints one warning line after the status block, and a resolver failure prints routing: NOT CHECKED
- Agent learnings go to the agent's toolset skill (T4/T6) or to T3 on the recommendation that owns the agent; with no owner, several owners, or scaffold not installed the entry is blocked with a manual: reason that propose never clears and apply never edits
- tdk-retro-apply: prints an OMP projection hint once when an applied .claude/ target has an .omp/ twin

## [1.3.0] - 2026-11-09

### Added
- Shared prior-learning lookup that searches every spec's learning-delta.md, active and archived, by target, domain, keyword, and entry id

### Changed
- /tdk-retro-propose checks earlier learning before proposing: new entries record prior (related, reverses, repeats-rejected) and new_evidence, re-runs append instead of rewriting, and the report prints the history counts
- /tdk-retro-apply shows earlier learning on the same target for every operation, names a reversed or repeated entry in the question, and records decided_at, rejection_reason, and blocked_reason
- learning-delta schema adds prior, new_evidence, decided_at, rejection_reason, and blocked_reason; entries are append-only

## [1.2.3] - 2026-11-04

### Changed
- tdk-retro-propose, tdk-retro-apply: list reader among the status block fields they may use

## [1.2.2] - 2026-10-27

### Changed
- tdk-retro-propose and tdk-retro-apply read the memory root through the `/tdk-memory-query --status` block instead of fixed memory paths; domain checks use the block `domains` field, and K1/K2 entries are skipped or blocked when memory is `uninitialized`, in `error`, or unavailable

## [1.2.1] - 2026-10-22

### Changed
- tdk-retro-apply: ends with the /tdk-status ladder next step for active and archived specs (STATUS_ID rule, /tdk-status fallback)
- README: retro runs after /tdk-archive

## [1.2.0] - 2026-10-21

### Changed
- tdk-retro-collect, tdk-retro-propose, tdk-retro-apply: run on archived specs with the canonical task id; collect never overwrites existing feedback

## [1.1.0] - 2026-09-20

### Changed
- tdk-retro-collect reads the **union** of `{FEATURE_DIR}/sessions.jsonl` and legacy `{FEATURE_DIR}/sessions.txt`, never either/or: a session recorded before the JSONL cutover exists only in the legacy file, which is read and never written
- Dedup is by session ID with JSONL metadata winning; ordering is JSONL records in file order (append order = first-association order), then legacy IDs in file order, and only then the existing cap of 10
- Only the extracted `.session` value is passed to `langfuse … --session-id`, never a raw JSONL line
- Skip-reason literals are union-aware: `no session file (sessions.jsonl or sessions.txt) for {FEATURE_DIR}` and `session file present but no usable session id` replace `sessions.txt missing` / `sessions.txt empty`

### Added
- Reverse-trace `jq` recipes in `references/langfuse-trace-analysis.md`, all guarded with `fromjson? // empty` so one corrupt byte cannot abort a retro run, and with `// "-"` placeholders because `host`/`user` are absent under `TDK_SESSION_IDENTITY=hashed`

## [1.0.6] - 2026-08-08

### Changed
- signal-target-routing.md (T5) updated to reference delegate-routing.md

## [1.0.5] - 2026-07-17

### Changed
- tdk-retro-collect: collect final red-team reports while excluding temporary recovery logs and parse-failure replies from retrospective evidence

## [1.0.4] - 2026-07-06

### Changed
- tdk-retro-collect: read test-mode phase evidence from canonical phase files instead of legacy ut/plan.md.
- retro feedback schema: record test execution evidence from phases/phase-*.md outputs.

## [1.0.3] - 2026-07-02

### Changed
- Update consumer-skill-discovery.md to document consumer skill suffix conventions (*-ut, *-test) and clean up stale guide references

## [1.0.2] - 2026-06-28

### Changed
- _shared: point consumer skill discovery suffix convention at docs/en/guides/migration-ut-rule-to-skill.md

## [1.0.1] - 2026-06-27

### Changed
- Refactored consumer-skill-discovery.md shared docs.

## [1.0.0] - 2026-06-15

### Added
- Add .claude-plugin/interface.json interface definition

### Removed
- Move .codex-plugin/plugin.json to codex-plugins registry

## [0.1.1] - 2026-06-13

### Changed
- Refactored project-root resolution in _shared/script-command-contract.md: replaced env-var/git discovery with explicit agent-provided argument
- tdk-retro-collect: updated bash snippets for agent-arg project root
- tdk-retro-apply, tdk-retro-propose: updated per contract change

## [0.1.0] - 2026-06-01

### Added
- tdk-retro-collect: collect evidence-backed retro feedback from reviews, phase drift, UT results, Langfuse traces, and user feedback
- tdk-retro-propose: convert active feedback signals into reviewable technical or memory learning deltas
- tdk-retro-apply: apply user-approved technical deltas and delegate memory updates through /tdk-memory-update
- _shared: add retro feedback, learning delta, script command, skill discovery, and signal routing contracts
- README: document retro plugin skills, artifacts, flow, and path resolution rules
