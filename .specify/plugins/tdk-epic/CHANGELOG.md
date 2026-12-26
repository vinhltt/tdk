# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [1.1.0] - 2026-12-26

### Added
- Skills ship the templates, shared skill docs and cross-skill references they read under their own `references/templates/` and `references/shared/`
- The plugin bundles the phase status, phase-file validation and memory-gate scripts its skills call

### Changed
- Skills load scripts, templates and shared docs from this plugin, so a repo needs only `.specify/.specify.json`
- Review and panel agents are spawned by plugin-qualified names such as `tdk-utils:tdk-code-reviewer`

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
