---
task_id: "sample-100"
work_item: "008"
slice_key: "sample-legacy"
child_spec_title: "Sample legacy"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 008. Sample legacy

## Source Slice

- Slice key: `sample-legacy`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Read the records of the old desk tool. Depends on: none.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-legacy"
```

## Boundary

### In

- Read the records of the old desk tool.

### Out

- The other slices of the epic.

## Dependencies

- None.

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
