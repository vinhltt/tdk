---
task_id: "sample-100"
work_item: "006"
slice_key: "sample-export"
child_spec_title: "Sample export"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 006. Sample export

## Source Slice

- Slice key: `sample-export`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Export loan history as a file. Depends on: sample-api, sample-ui.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-export"
```

## Boundary

### In

- Export loan history as a file.

### Out

- The other slices of the epic.

## Dependencies

- `sample-api`
- `sample-ui`

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
