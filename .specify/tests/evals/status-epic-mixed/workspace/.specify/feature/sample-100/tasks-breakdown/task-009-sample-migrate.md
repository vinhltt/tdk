---
task_id: "sample-100"
work_item: "009"
slice_key: "sample-migrate"
child_spec_title: "Sample migrate"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 009. Sample migrate

## Source Slice

- Slice key: `sample-migrate`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Move the old records into the new store. Depends on: sample-legacy.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-migrate"
```

## Boundary

### In

- Move the old records into the new store.

### Out

- The other slices of the epic.

## Dependencies

- `sample-legacy`

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
