# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [3.3.0] - 2026-12-26

### Added
- Skills ship the templates, shared skill docs and cross-skill references they read under their own `references/templates/` and `references/shared/`
- The plugin bundles the `delegate` and `phase-delegates` routing scripts its skills call

### Changed
- Skills load scripts, templates and shared docs from this plugin, so a repo needs only `.specify/.specify.json`
- Skills pass `--template` to `delegate.js`, which exits 1 with `template_missing` when no route file, project override or template exists

## [3.2.3] - 2026-12-22

### Changed
- The two scaffold skills refer to the tested cases of the loading contract by plain name

## [3.2.2] - 2026-12-16

### Changed
- epic-review is an explicit delegate routing domain that registers without a warning and that scaffold never emits

## [3.2.1] - 2026-11-28

### Added
- tdk-scaffold-from-recommendation: the Reviewer Variant generates agents that declare review_contract: full and copy the core reviewer's reading rules and lens checklists verbatim

### Changed
- tdk-scaffold-from-recommendation: the Reviewer Variant takes LENSES and MATERIAL like the core reviewer, returns top-level lenses, and returns "lenses": ["routed"] when it runs alongside without LENSES

## [3.2.0] - 2026-11-26

### Added
- tdk-sub-workspace-bootstrap: one command runs docs, recommendation, scaffold and route registration for every configured sub-workspace without questions, creates only missing artifacts, and writes a review report

### Changed
- tdk-sub-workspace-automation-recommend: --auto turns community search off, keeps an existing file, and writes status: approved with approval: auto-init and approved_at
- tdk-scaffold-from-recommendation: --auto counts status: approved as the run approval and takes the non-writing branch of every other question; scaffold-outcome.json docs list bootstrap as a reader
- tdk-delegate-routing: register --auto registers only add operations into a new section with that diff's digest, then verifies; anything else is reported

## [3.1.1] - 2026-11-21

### Changed
- tdk-scaffold-from-recommendation: the Reviewer Variant takes the same file list with diffFile paths and returns filesReviewed; scaffolded review agents still get no Bash

## [3.1.0] - 2026-11-10

### Added
- tdk-scaffold-from-recommendation: scaffold-outcome.json baseline, written by the skill-local scaffold-outcome-record.ts (record, compare) after each approved run; rows upsert by (kind, path), text hashes fold CRLF to LF, and the next run labels each artifact unchanged, changed, or missing since last scaffold

### Changed
- tdk-scaffold-from-recommendation: a finding on an artifact changed since the last scaffold warns that the patch may undo hand or retro edits; dry-run and declined runs write no sidecar
- tdk-sub-workspace-automation-recommend: reads scaffold-outcome.json as evidence and prefers reuse or patch for artifacts scaffold already reconciled; never hashes files

## [3.0.3] - 2026-10-11

### Changed
- `review` routing domain: recommend evaluates it, scaffold gets a reviewer agent pattern and a lens skill shape, and the routing docs say it is never injected into phases

## [3.0.2] - 2026-10-10

### BREAKING
- Custom scaffolds now target `.claude/skills/` and `.claude/agents/`, not release-owned plugin directories.
- Delegate registration requires the reviewed `--approval <approvalDigest>` plus `--yes`; verification checks route equality only.

### Added
- Executor Decisions separate agents from skill toolsets, prefer reuse, and allow justified `no agent` choices.
- Reviewed artifact reconciliation supports reuse, patch, keep, or confirmed regeneration; patches reject changed snapshots.
- Reuse-only/route-only proposals support explicit executor replacement without silently retaining both agents.
- Optional `--task <id>` checks phase freshness independently of source, runtime, and route readiness; without it, phases remain `not checked`.
- OMP conversion requires a source-checkout CLI; unresolved ownership or loaders remain unready. See the [handoff contract](skills/tdk-scaffold-from-recommendation/SKILL.md).

### Migration
- Move only consumer-created custom artifacts from `.specify/plugins/tdk-scaffold/` to `.claude/`; leave shipped files untouched. Review, convert for OMP if needed, approve route registration, then refresh `todo` delegates. Do not force-adopt unowned OMP targets.

## [3.0.1] - 2026-08-09

### Changed
- tdk-sub-workspace-automation-recommend: reads the data-flow doc when recommending automations

## [3.0.0] - 2026-08-08

### Added
- tdk-delegate-routing skill with 3-action surface (diff, register --yes, verify) supporting /skill and @agent delegates
- delegate-routing-proposal-format.md reference for tdk-scaffold-from-recommendation

### Changed
- tdk-scaffold-from-recommendation routes scaffolded agents into delegate-routing-proposal.json
- tdk-sub-workspace-automation-recommend references updated to delegate routing terminology
- interface.json updated for tdk-scaffold

### Removed
- tdk-plan-skill-routing skill replaced by tdk-delegate-routing
- plan-skill-routing-proposal-format.md reference from tdk-scaffold-from-recommendation

## [2.2.0] - 2026-08-08

### BREAKING
- Route file renamed: `{docs.path}/custom-workflow/plan-skill-routing.md` is now `{docs.path}/custom-workflow/delegate-routing.md`. Nothing reads the old name — `/tdk-plan`, `/tdk-implement`, and `routing delegate` only detect it and warn `Legacy routing file detected; rename to delegate-routing.md and migrate @agent syntax`.
- Skill renamed: `/tdk-plan-skill-routing` is now `/tdk-delegate-routing`. The `init`, `inspect`, `check`, and `optimize` actions were removed; the surface is `diff`, `register --yes`, and `verify`. Creating the route file for the first time is a prompt step, not a command.
- CLI renamed: `bun src/index.ts routing plan-skill <action>` is now `bun src/index.ts routing delegate <diff|register|verify>`.
- Proposal artifact renamed and its field changed: `plan-skill-routing-proposal.json` is now `delegate-routing-proposal.json`, and `entries[].skills` is now `entries[].delegates`. Existing proposals must be renamed and the field key updated before `diff` accepts them.
- Route template renamed: `.specify/templates/plan/plan-skill-routing-template.tpl` is now `.specify/templates/plan/delegate-routing-template.tpl`, and its placeholder is `(default - no delegate)`. The pre-rename `(default - no special skill)` text is still accepted when parsing an existing route file.

### Migration
1. Required — rename the route file:

   ```bash
   mv {docs.path}/custom-workflow/plan-skill-routing.md {docs.path}/custom-workflow/delegate-routing.md
   ```

2. Optional — add `@agent` tokens to route lines. A skill-only route file keeps working unchanged after the rename. Add an agent only when `/tdk-implement` should execute that phase through an agent, for example `- implement: /your-backend-skill, @your-backend-agent`.

### Added
- `tdk-delegate-routing`: routes accept `@agent` delegates alongside `/skill` delegates, and both kinds may share one route line.
- `tdk-scaffold-from-recommendation`: scaffolded agents now enter `delegate-routing-proposal.json` as `@<agent-name>` and travel the same `diff` → `register --yes` path as skills.

### Removed
- `tdk-scaffold-from-recommendation`: dropped the warning `Scaffolded agent <name> has no routing destination yet - the routing file is skill-only until delegate-routing lands.` Agents now have a routing destination.

## [2.1.1] - 2026-07-06

### Changed
- tdk-plan-skill-routing: describe plan-skill-routing.md as the route file for /tdk-plan test modes and /tdk-implement after retiring /tdk-ut-backfill-plan.

## [2.1.0] - 2026-07-05

### Added
- tdk-plan-skill-routing: add reviewed route file init, inspection, diff, register, verify, and optimization workflow
- tdk-scaffold-from-recommendation: add plan-skill-routing proposal artifact format for approved routing suggestions

### Changed
- tdk-scaffold-from-recommendation: parse routing suggestions and scaffold reviewable proposals without mutating route files
- tdk-sub-workspace-automation-recommend: document optional routing suggestions with explicit review/register handoff
- Plugin metadata: advertise route proposal management alongside automation recommendation and golden-path scaffolding

## [2.0.0] - 2026-07-01

### Added
- Added tdk-sub-workspace-automation-recommend skill to recommend skills and agents for a selected sub-workspace.

### Changed
- Streamlined tdk-scaffold-from-recommendation skill implementation to target sub-workspace directories.

### Removed
- Removed tdk-recommend-automations skill (replaced by tdk-sub-workspace-automation-recommend).

## [1.2.2] - 2026-06-30

### Changed
- tdk-golden-path-scaffold: accept workspace layout evidence and workspace dependency policy guidance while keeping legacy topology/policy fallback

## [1.2.1] - 2026-06-30

### Changed
- Updated tdk-golden-path-scaffold references to point to tdk-workflow-config-apply

## [1.2.0] - 2026-06-27

### Added
- Added tdk-golden-path-scaffold skill to support dry-run-first golden-path scaffolding from approved workspace topology

### Changed
- Updated display name, description, and default prompts to include the new golden-path scaffolding capability

## [1.1.0] - 2026-06-27

### Added
- tdk-golden-path-scaffold: add guarded dry-run-first scaffold recipe workflow for approved architecture/topology skeletons.
- Add golden-path output contract, recipe schema, safety gates, dry-run/apply workflows, and report templates.

### Changed
- Update plugin metadata to include golden-path skeleton scaffolding without business-code generation.

## [1.0.0] - 2026-06-15

### Added
- Add .claude-plugin/interface.json interface definition

### Removed
- Move .codex-plugin/plugin.json to codex-plugins registry

## [0.3.1] - 2026-06-14

### Changed
- tdk-scaffold-from-recommendation: clarify prerequisite wording to refer to the installed scaffold plugin rather than a literal path check

## [0.3.0] - 2026-05-29

### Added
- tdk-scaffold-from-recommendation: add skill for scaffolding skills and agents from approved recommendation reports
- tdk-scaffold-from-recommendation: add reusable output pattern references for generated SKILL.md and agent.md files

### Changed
- Update plugin metadata to describe both recommendation and scaffolding workflows
- Register tdk-scaffold in the marketplace catalog with strict loading enabled

## [0.2.0] - 2026-05-29

### Added
- tdk-scaffold-from-recommendation skill (v0.1.0) — reads approved recommendation.md, scaffolds SKILL.md + references/ stubs for skills and agent.md for agents following TDK conventions
- references/skill-output-pattern.md — structural pattern for generated SKILL.md files
- references/agent-output-pattern.md — structural pattern for generated agent.md files

### Changed
- Plugin description updated to reflect both recommend + scaffold scope
- Registered in marketplace.json

## [0.1.0] - 2026-05-24

### Added
- tdk-recommend-automations skill (v0.1.0) — architecture-aware skill/agent recommendations from .specify.json + project docs; maps monolith/modular-monolith→monolith preset and microservices/layered-application→distributed preset; optional vercel-labs:find-skills community discovery; emits .specify/reports/recommendation-<project>.md
- references/architecture-presets.md defining baseline recommendations per category
- three-format plugin.json manifests: .claude-plugin / .codex-plugin / .cursor-plugin
