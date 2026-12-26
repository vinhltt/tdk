# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [1.3.0] - 2026-12-26

### Added
- Skills ship the templates, shared skill docs and cross-skill references they read under their own `references/templates/` and `references/shared/`
- The plugin bundles the plan, testcase and codegen environment scripts its skills call

### Changed
- Skills load scripts, templates and shared docs from this plugin, so a repo needs only `.specify/.specify.json`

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
