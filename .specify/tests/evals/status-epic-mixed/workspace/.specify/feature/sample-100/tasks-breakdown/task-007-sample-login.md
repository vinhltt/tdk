---
task_id: "sample-100"
work_item: "007"
slice_key: "sample-login"
child_spec_title: "Sample login"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# 007. Sample login

## Source Slice

- Slice key: `sample-login`
- Source PRD refs: `../epic-prd.md`
- Source HLD refs: `../high-level-design.md`

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Let members sign in to see their loans. Depends on: sample-core, SSO rollout.
Impact: no sub-workspace configured; code-level collisions not checked.
Seed ref: sample-100#sample-login"
```

## Boundary

### In

- Let members sign in to see their loans.

### Out

- The other slices of the epic.

## Dependencies

- `sample-core`
- SSO rollout (external)

## Assumptions And Risks

- Code-level collisions not checked.

## Clarify In Child Spec

- None.
