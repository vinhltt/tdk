---
task_id: "sample-100"
work_item: "010"
slice_key: "sample-audit"
child_spec_title: "Sample audit"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 010. Sample audit

## Source Slice

- Slice key: `sample-audit`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Record who changed a loan. Depends on: none.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-audit"
```

## Boundary

### In

- Record who changed a loan.

### Out

- The other slices of the epic.

## Dependencies

- None.

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
