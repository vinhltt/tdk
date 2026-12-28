# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [2.1.1] - 2026-12-28

### Changed
- `/tdk-tracker-sync` copies the dependency graph of `tasks-breakdown.md` into the epic issue

## [2.1.0] - 2026-12-24

### Added
- tdk-tracker-pull: read comments, the parent, the epic, sibling tasks, linked items and files, and store them in tracker-snapshot.md and tracker-files/ beside the spec or in the epic directory
- tdk-tracker-pull: carry comment decisions, the boundary with sibling tasks and unsettled questions into the seed
- tdk-tracker-pull: add a reference for the snapshot format, the only reference file of the plugin

### Changed
- tdk-tracker-pull: a re-pull compares with the snapshot and may now write tracker-snapshot.md and tracker-files/, only when the user chooses to refresh; it still never edits spec.md or writes to the tracker
- tdk-tracker-pull: an epic that has a snapshot can be pulled again, and a spec from version 2.0.0 gets an offer to create one
- tdk-tracker-pull: a pull takes longer on a large epic, because it reads every comment and child task

## [2.0.0] - 2026-12-04

### Changed (breaking)

- The plugin is now prompt-only. The bundled action-plan script, the feature ledger, the PreToolUse write guard, the
  provider recipes and the issue templates are removed. `/tdk-tracker-sync` and `/tdk-tracker-pull` say what to sync,
  when, and how to avoid duplicate issues; the integration the project declares does the transport.
- `tracker` in `.specify/.specify.json` is now one free-text string, for example
  `"tracker": "use skill gh-community:gh-cli — repo sample-org/sample-repo, board project 1; sync automatically"`.
  A skill name must match the live catalog verbatim, plugin prefix included. Other forms: `use mcp github`,
  `use glab CLI — project sample-group/sample-repo`.
- Links are recorded in `tracker-links.md` (epic and seeds, in the epic dir) and in `tracker_issue` (spec frontmatter).
  Commit them with the rest of the work: uncommitted files block `/tdk-archive`.

### Migration from 1.x

- Rewrite the 1.x object block (`provider`, `access`, `target`, `auto`, `statusMap`, `closeOn`, ...) as one string.
  Until then, `/tdk-tracker-sync` reports `tracker config invalid` with the expected form; other TDK commands keep
  working, because the object block now parses as absent.
- Say in words what the object said: the target, whether to sync automatically, whether to update status, and what
  the sync may close.
- `tracker-sync.json` is no longer read. Issues created by 1.x carry the line `tdk-ref: <key>`, which the new sync
  finds and adopts, so no issue is created twice. A leftover uncommitted `tracker-sync.json` now blocks
  `/tdk-archive` like any other file: commit or delete it.
- `access: readonly | comment` is no longer enforced by a hook. Scope the tracker credential to what the sync may do.
- Remove the old `PreToolUse` hook entry for `tdk-tracker/hooks/hook-gateway.cjs`: follow the upgrade order in the
  setup guide's tracker migration section.

### Removed

- Bundled action-plan script, tracker-sync.json ledger, tracker-write-guard PreToolUse hook, provider recipes, issue
  templates, references and evals.

### Known limitation

- When a core skill hands off to an automatic sync, its report is written before the sync starts. This ordering is
  best-effort: it depends on the agent following the prompt.
- Not yet verified end to end against a live GitHub repository; the manual runs are scheduled for a later release.

## [1.0.0] - 2026-12-01

### Added
- Scaffold new plugin with opt-in issue tracker sync for TDK epics, seeds and specs
- tdk-tracker-sync: previews the action plan of the bundled script, then creates, links, updates or comments on issues after confirmation (none on an auto run), and records each write in the tracker-sync.json ledger of the feature directory (the epic's for seeds and the child specs promoted from them)
- tdk-tracker-sync: writes only a TDK managed block (between tdk:begin and tdk:end markers, with a tdk-ref: line) in each issue body, keeps the text outside it, never changes the title of an existing issue, and credential-redacts every title, block and comment it composes before the preview
- tdk-tracker-sync: maps lifecycle status through statusMap, closes GitHub and GitLab issues whose lifecycle status is in closeOn, at write access, reports drift, rolls epics up from their seeds, backfills with --all, and adopts an existing issue only after approval
- tdk-tracker-pull: reads one tracker issue, normalizes and redacts it into a seed, and starts a spec through /tdk-specify after confirmation
- Provider recipes: GitHub (gh CLI or MCP); GitLab, Jira and Nulab Backlog as experimental
- tracker-write-guard hook (Claude Code only): blocks the tracker writes and comments it recognizes above tracker.access, and Edit, Write or MultiEdit calls that would weaken it; does nothing without a tracker block in a valid .specify/.specify.json; prevents accidental writes and is not a security boundary. The setup guide section "Write Guard And Its Limits" lists what it covers and what passes
