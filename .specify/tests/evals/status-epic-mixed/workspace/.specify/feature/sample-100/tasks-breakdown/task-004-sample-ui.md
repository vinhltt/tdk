---
task_id: "sample-100"
work_item: "004"
slice_key: "sample-ui"
child_spec_title: "Sample ui"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 004. Sample ui

## Source Slice

- Slice key: `sample-ui`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Handle loans on one screen. Depends on: sample-core.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-ui"
```

## Boundary

### In

- Handle loans on one screen.

### Out

- The other slices of the epic.

## Dependencies

- `sample-core`

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
