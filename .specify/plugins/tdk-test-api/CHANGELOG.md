# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [1.2.1] - 2026-12-22

### Changed
- The three API test skills use a plain `Error Handling` heading; their error tables are unchanged

## [1.2.0] - 2026-06-15

### Added
- Add .claude-plugin/interface.json interface definition

## [1.1.1] - 2026-05-21

### Changed
- tdk-test-api-plan: update template path references to renamed .md.tpl extension
- tdk-test-api-generate-testcase: update template path references to renamed .md.tpl extension

## [2.0.0] - 2026-05-17

### Changed
- Port all skill environment scripts from Bash to TypeScript (Bun runtime)
- Updated SKILL.md execution steps to reference `bun .specify/scripts/ts/src/commands/test-api/*.ts` instead of shell scripts

### Removed
- `run.sh` from all 3 skills (`tdk-test-api-plan`, `tdk-test-api-generate-testcase`, `tdk-test-api-gen-code-playwright-ts`) — replaced by TypeScript equivalents
