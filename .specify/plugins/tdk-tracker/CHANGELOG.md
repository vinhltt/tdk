# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [1.0.0] - 2026-12-01

### Added
- Scaffold new plugin with opt-in issue tracker sync for TDK epics, seeds and specs
- tdk-tracker-sync: previews the action plan of the bundled script, then creates, links, updates or comments on issues after confirmation (none on an auto run), and records each write in the tracker-sync.json ledger of the feature directory (the epic's for seeds and the child specs promoted from them)
- tdk-tracker-sync: writes only a TDK managed block (between tdk:begin and tdk:end markers, with a tdk-ref: line) in each issue body, keeps the text outside it, never changes the title of an existing issue, and credential-redacts every title, block and comment it composes before the preview
- tdk-tracker-sync: maps lifecycle status through statusMap, closes GitHub and GitLab issues whose lifecycle status is in closeOn, at write access, reports drift, rolls epics up from their seeds, backfills with --all, and adopts an existing issue only after approval
- tdk-tracker-pull: reads one tracker issue, normalizes and redacts it into a seed, and starts a spec through /tdk-specify after confirmation
- Provider recipes: GitHub (gh CLI or MCP); GitLab, Jira and Nulab Backlog as experimental
- tracker-write-guard hook (Claude Code only): blocks the tracker writes and comments it recognizes above tracker.access, and Edit, Write or MultiEdit calls that would weaken it; does nothing without a tracker block in a valid .specify/.specify.json; prevents accidental writes and is not a security boundary. The setup guide section "Write Guard And Its Limits" lists what it covers and what passes
