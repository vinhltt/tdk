---
task_id: "sample-001"
source_epic_prd: "epic-prd.md"
artifact_type: "high-level-design"
mode: "epic"
status: "draft"
---

# Epic High-Level Design

## Source

- Epic PRD Manifest: `epic-prd.md`
- Epic PRD: `epic-prd/prd.md`
- Slice Map: `epic-prd/slice-map.md`
- Open Questions: `epic-prd/open-questions.md`
- Blocking Questions: `None`

## Artifact Map

| Artifact | Purpose | Primary Epic Sources |
|----------|---------|----------------------|
| [requirement-overview.md](./high-level-design/requirement-overview.md) | Objective, scope, slices | `prd.md`, `slice-map.md` |
| [project-and-technical-overview.md](./high-level-design/project-and-technical-overview.md) | Boundaries and dependencies | `slice-map.md` |
| [data-flow.md](./high-level-design/data-flow.md) | Cross-slice data | `prd.md`, `slice-map.md` |
| [screen-flow.md](./high-level-design/screen-flow.md) | Epic journeys | `prd.md`, `slice-map.md` |
| [decisions-and-risks.md](./high-level-design/decisions-and-risks.md) | Decisions and risks | `prd.md`, `open-questions.md` |

## Breakdown Readiness Map

| Slice key | Boundary | Depends on | Shared design concern | Suggested child spec seed impact |
|---|---|---|---|---|
| branch-list | Maintain the list of branches | none | none | one child spec |
| opening-hours | Publish weekly opening hours | none | none | one child spec |
| branch-search | Find a branch by place | branch-list, branch-list | none | one child spec |
| holiday-calendar | Record closing days | none | none | one child spec |
| visit-planner | Suggest a day to visit a branch | branch-search, holiday-calendar, visit-planner | none | one child spec |

## Readiness Gate

Tier: light (no sensitive data)

| Check | Status | Note |
|---|---|---|
| self-review | PASS | all artifacts |
| impact scan | PASS | no sub-workspace configured |
| skeptic | PASS | no finding |

Verdict: PASS — every required check ran

| Slice | Blocking item | Proposal |
|---|---|---|

- [x] Epic PRD artifacts exist
- [x] `epic-prd/open-questions.md` has no blocking questions
- [x] `epic-prd/slice-map.md` has no catch-all slice
- [x] Every artifact traces claims to epic PRD sections or slice keys
- [x] No `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifiers are minted
- [x] Ready for `/tdk-task-breakdown`

## Review Log

### Session 1 — 2026-01-05 — create — tier light
- Members: skeptic PASS
- Raw findings: skeptic 0
- Dispositions: apply 0, blocking-question 0, non-blocking 0, assumption 0, risk 0, reject 0
- Rejected: none
- Pending: none
