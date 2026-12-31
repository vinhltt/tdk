---
task_id: "sample-100"
work_item: "002"
slice_key: "sample-store"
child_spec_title: "Sample store"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 002. Sample store

## Source Slice

- Slice key: `sample-store`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Store every loan and return. Depends on: sample-core.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-store"
```

## Boundary

### In

- Store every loan and return.

### Out

- The other slices of the epic.

## Dependencies

- `sample-core`

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
