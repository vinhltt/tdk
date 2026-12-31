---
task_id: "sample-100"
source_epic_prd: "epic-prd.md"
source_hld: "high-level-design.md"
artifact_type: "child-spec-seed-breakdown"
tracker_sync: "consumer-owned"
---

# Task Breakdown

## Source

- Epic PRD: `epic-prd.md`
- Slice Map: `epic-prd/slice-map.md`
- Epic HLD: `high-level-design.md`
- Blocking Questions: `None`

## Child Spec Seeds

| # | Slice key | Child spec title | Depends on | Seed file | Status |
|---|-----------|------------------|------------|-----------|--------|
| 001 | sample-core | Sample core | none | [task-001-sample-core.md](./tasks-breakdown/task-001-sample-core.md) | |
| 002 | sample-store | Sample store | sample-core | [task-002-sample-store.md](./tasks-breakdown/task-002-sample-store.md) | |
| 003 | sample-api | Sample api | sample-core | [task-003-sample-api.md](./tasks-breakdown/task-003-sample-api.md) | |
| 004 | sample-ui | Sample ui | sample-core | [task-004-sample-ui.md](./tasks-breakdown/task-004-sample-ui.md) | |
| 005 | sample-report | Sample report | sample-store | [task-005-sample-report.md](./tasks-breakdown/task-005-sample-report.md) | |
| 006 | sample-export | Sample export | sample-api, sample-ui | [task-006-sample-export.md](./tasks-breakdown/task-006-sample-export.md) | |
| 007 | sample-login | Sample login | sample-core, SSO rollout | [task-007-sample-login.md](./tasks-breakdown/task-007-sample-login.md) | |
| 008 | sample-legacy | Sample legacy | none | [task-008-sample-legacy.md](./tasks-breakdown/task-008-sample-legacy.md) | |
| 009 | sample-migrate | Sample migrate | sample-legacy | [task-009-sample-migrate.md](./tasks-breakdown/task-009-sample-migrate.md) | |
| 010 | sample-audit | Sample audit | none | [task-010-sample-audit.md](./tasks-breakdown/task-010-sample-audit.md) | |
| 011 | sample-alerts | Sample alerts | sample-audit | [task-011-sample-alerts.md](./tasks-breakdown/task-011-sample-alerts.md) | |
| 012 | sample-search | Sample search | none | [task-012-sample-search.md](./tasks-breakdown/task-012-sample-search.md) | |
| 013 | sample-filter | Sample filter | sample-search | [task-013-sample-filter.md](./tasks-breakdown/task-013-sample-filter.md) | |

## Dependency Graph

Generated from the dependency table. Do not edit this section.

- Wave 1: 001, 008, 010, 012
- Wave 2: 002 (after 001), 003 (after 001), 004 (after 001), 007 (after 001; needs X1 SSO rollout), 009 (after 008), 011 (after 010), 013 (after 012)
- Wave 3: 005 (after 002), 006 (after 003, 004)
- Longest chain: 001 → 002 → 005 (3)

```mermaid
flowchart LR
  N001["001 sample-core"]
  N002["002 sample-store"]
  N003["003 sample-api"]
  N004["004 sample-ui"]
  N005["005 sample-report"]
  N006["006 sample-export"]
  N007["007 sample-login"]
  N008["008 sample-legacy"]
  N009["009 sample-migrate"]
  N010["010 sample-audit"]
  N011["011 sample-alerts"]
  N012["012 sample-search"]
  N013["013 sample-filter"]
  X1(["SSO rollout"])
  N001 --> N002
  N001 --> N003
  N001 --> N004
  N002 --> N005
  N003 --> N006
  N004 --> N006
  N001 --> N007
  N008 --> N009
  N010 --> N011
  N012 --> N013
  X1 -.-> N007
```

## Tracker Boundary

These files are portable, tracker-neutral Markdown child spec seeds. TDK core does not create external tracker issues; a consumer that opts in with a free-text `tracker` declaration syncs them with the `tdk-tracker` plugin.

## Sync Boundary

Consumer-owned tracker sync must treat `tasks-breakdown.md` as the manifest. Files not listed in the current manifest are non-authoritative and must not be synced just because they exist in the directory.
