---
task_id: "sample-100"
work_item: "005"
slice_key: "sample-report"
child_spec_title: "Sample report"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 005. Sample report

## Source Slice

- Slice key: `sample-report`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "List overdue loans per branch. Depends on: sample-store.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-report"
```

## Boundary

### In

- List overdue loans per branch.

### Out

- The other slices of the epic.

## Dependencies

- `sample-store`

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
