# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [1.0.8] - 2026-12-31

### Changed
- `/tdk-task-breakdown` ends with a reminder that `/tdk-status <epic-id>` shows the progress of the epic

## [1.0.7] - 2026-12-28

### Added
- `/tdk-task-breakdown` writes a `## Dependency Graph` section after the seed table and prints its waves and longest chain in the report
- `/tdk-task-breakdown` stops before writing any file when seeds depend on each other in a cycle, and names the command that corrects it

### Changed
- Seed links in `tasks-breakdown.md` open the seed files in `tasks-breakdown/`
- `Depends on` is a comma-separated list of slice keys or `none`, and seeds are numbered in slice table order
- The suggested next step of `/tdk-task-breakdown` is the first seed that depends on no other seed

## [1.0.6] - 2026-12-27

### Changed
- The review panel of `/tdk-epic-prd` and `/tdk-epic-hld` marks a finding `(split)` when counsel and judge differ; it stays pending across runs until you name it, and at HLD it blocks a PASS verdict
- `--judge` and `--no-judge` of `/tdk-epic-prd` and `/tdk-epic-hld` cover the review panel as well as the interview
- The interviews of `/tdk-epic-prd` and `/tdk-epic-hld` settle a `(split)` item by its name and a decision, without a reason

## [1.0.5] - 2026-12-26

### Changed
- `/tdk-epic-hld <epic-id> --interview` checks a complete HLD without regenerating it, or interviews a new HLD before the review panel
- `--interview` asks in at most three turns and accepts `--judge` and `--no-judge` in `/tdk-discovery`, `/tdk-epic-prd` and `/tdk-epic-hld`
- Interview decisions, pending items and blocking rows are kept by `--force`, later interviews and interrupted runs until you settle them
- The breakdown box stays unticked while a blocking row exists, the slices differ from the epic PRD, or a stopped run was never reviewed
- `/tdk-epic-prd --interview` stops when only some of the PRD files exist, and confirms the impact table again only when the interview changed it

## [1.0.4] - 2026-12-16

### Added
- /tdk-epic-prd and /tdk-epic-hld end with a tiered panel of read-only reviewers whose findings counsel triages and you settle in one reply
- /tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review] and /tdk-epic-hld <epic-id> [--force] [--review | --no-review]: --review reviews existing artifacts without regenerating them, and --no-review skips only the panel
- high-level-design.md ## Readiness Gate records the tier, each check's status and a PASS, CONCERNS or FAIL verdict that decides the breakdown box
- epic-prd.md and high-level-design.md keep a ## Review Log that survives --force and keeps rejected findings from coming back
- Blocking items of an earlier run are carried into the next one, marked (carried), until you clear them
- slice-map.md gains an Impact column and ## Impact Surface, scanned from docs and config only

### Changed
- /tdk-discovery self-reviews its four files in two passes and notes candidate impact when the brief names a declared sub-workspace or module
- /tdk-task-breakdown stops on Verdict: FAIL or an unticked breakdown box and warns on CONCERNS, a skipped or pending review, or an HLD without a verdict
- /tdk-task-breakdown self-reviews each seed and carries impact hints into it, ending the seed text with an Impact: line before Seed ref:

## [1.0.3] - 2026-12-04

### Changed
- tdk-task-breakdown: uses the shared tracker handoff; the output contract's Tracker Boundary follows the free-text tracker declaration

## [1.0.2] - 2026-12-01

### Changed
- tdk-task-breakdown: each child seed ends with Seed ref: <epic-task-id>#<slice_key>, and the tracker handoff runs before the next-step question so an automatic epic sync finishes before any child /tdk-specify starts

## [1.0.1] - 2026-07-20

### Changed
- tdk-discovery: route durable discovery facts to the constitution and typed memory instead of treating product-context.md as canonical authority

## [1.0.0] - 2026-07-09

### Added
- Scaffold new plugin with parent epic workflow skills (tdk-discovery, tdk-epic-hld, tdk-epic-prd, tdk-task-breakdown)
