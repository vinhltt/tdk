# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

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
