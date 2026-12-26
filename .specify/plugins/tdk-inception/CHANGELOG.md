# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [1.3.0] - 2026-12-26

### Added
- Skills ship the templates, shared skill docs and cross-skill references they read under their own `references/templates/` and `references/shared/`
- The plugin bundles the config index, config diff, topology apply, scout, sub-workspace docs and splicer scripts its skills call

### Changed
- Skills load scripts, templates and shared docs from this plugin, so a repo needs only `.specify/.specify.json`
- `tdk-sub-workspace-docs` hands `tdk-docs-writer` an absolute `splicerScript` path that the agent runs with `node`
- `tdk-sub-workspace-init` creates `rules.md` with a heading instead of copying a template
- `tdk-constitution` writes template amendments to the project override under `.specify/templates/`

## [1.2.3] - 2026-12-24

### Changed
- `/tdk-project-bootstrap` no longer creates a `CLAUDE.md`; Claude Code 2.1.281 or later reads the root `AGENTS.md` directly
- The bootstrap report lists an OMP item only when `.omp/AGENTS.md` imports a root file that no longer exists

## [1.2.2] - 2026-12-22

### Changed
- `/tdk-constitution` states the stop-on-error rule in plain sentences and still returns the error line to the caller under `--auto`

## [1.2.1] - 2026-11-28

### Changed
- Command blocks of `tdk-config-diff`, `tdk-config-index`, `tdk-config-sync` and `tdk-workflow-config-apply` write positionals as `${N}`, so a skill argument no longer replaces them; the three config skills get their `ARGUMENTS:` line back

## [1.2.0] - 2026-11-28

### Added
- tdk-project-bootstrap: one command takes a new or existing repository to a configured TDK project; the config confirmation is the only question. It seeds a minimal config when none exists, previews the layout and asks Apply or Stop, infers business memory domains as preconfirmed blocks, runs the constitution with --auto and the sub-workspace step when a configured path exists, writes a root AGENTS.md with a one-line CLAUDE.md bridge, and reports every step under Needs your review
- tdk-constitution: --init --auto asks nothing; each question takes its non-writing branch and is listed for review, RATIFICATION_DATE becomes a TODO, templates are only reported, and a script error is returned to the caller

### Changed
- tdk-brownfield-start, tdk-greenfield-start: name /tdk-project-bootstrap as the one-command route for the steps after them

## [1.1.4] - 2026-11-26

### Changed
- tdk-workflow-config-apply, tdk-brownfield-start, tdk-architecture-advisor: next steps point at /tdk-sub-workspace-bootstrap, with /tdk-sub-workspace-docs --all as the route without tdk-scaffold
- tdk-sub-workspace-docs: keeps .specify/cache/tdk-docs/ and prints its path instead of asking whether to delete it

## [1.1.3] - 2026-11-04

### Changed
- tdk-constitution: list reader among the status block fields it may use

## [1.1.2] - 2026-10-27

### Changed
- tdk-constitution resolves the memory root from the `/tdk-memory-query --status` block and reads and writes `constitution.md` there, including an external root; it stops when tdk-memory is missing or the status is `error`
- tdk-constitution keeps rejecting briefs and input files outside the workspace; only the constitution and memory targets under the status-block root may be outside it
- Constitution template and its authority wording name the project memory root instead of a fixed path

## [1.1.1] - 2026-09-25

### Changed
- Constitution init and update invoke memory template materialization by skill name before writing. Templates are read from the selected memory root, not another plugin or the removed shared seed directory.
- Existing malformed memory manifests stop constitution writes during shared preflight; existing domains and template receipts remain intact.

## [1.1.0] - 2026-08-09

### Added
- tdk-sub-workspace-docs: eval suite (evals/evals.json)

### Changed
- tdk-sub-workspace-docs: generates and validates the new data-flow.md sub-workspace doc
- tdk-docs-writer: renders data-flow edge tables and their mermaid projection

## [1.0.3] - 2026-08-08

### Changed
- tdk-workspace-dependency-policy output contract updated to reference delegate-routing.md
- tdk-workspace-layout-propose output contract, taxonomy, and template updated to reference delegate-routing.md

## [1.0.2] - 2026-07-29

### Changed
- tdk-docs-writer treats a missing or unreadable scoutReport as a degradation rather than a hard stop — generates from the pack alone and reports that it did, so a degraded run stays distinguishable from a full one
- tdk-sub-workspace-docs checks scout's exit status, warns and continues to the next target on failure, and surfaces per-target scout availability in the run summary

## [1.0.1] - 2026-07-20

### Changed
- tdk-constitution: add explicit --init/--update/no-flag mode resolution and stop on invalid combinations

## [1.0.0] - 2026-07-14

### Added
- Add the tdk-inception plugin interface and synchronized Claude, Codex, and Cursor manifests
- Project inception suite: consolidate 15 project-inception and workspace-foundation skills under dedicated ownership
- tdk-docs-writer: add the sub-workspace documentation agent under inception ownership
