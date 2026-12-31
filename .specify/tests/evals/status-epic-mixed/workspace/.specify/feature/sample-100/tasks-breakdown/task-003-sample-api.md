---
task_id: "sample-100"
work_item: "003"
slice_key: "sample-api"
child_spec_title: "Sample api"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 003. Sample api

## Source Slice

- Slice key: `sample-api`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Offer loan data to other systems. Depends on: sample-core.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-api"
```

## Boundary

### In

- Offer loan data to other systems.

### Out

- The other slices of the epic.

## Dependencies

- `sample-core`

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
