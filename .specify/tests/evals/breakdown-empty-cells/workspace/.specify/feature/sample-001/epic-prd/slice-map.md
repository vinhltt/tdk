---
source_epic: "sample-001"
artifact_type: "slice-map"
status: draft
created: "2026-01-05T09:00:00Z"
---

# Epic Slice Map

## Slice Table

| Slice key | Capability | Primary actor | Outcome | Depends on | Suggested child spec title | Priority | Impact |
|---|---|---|---|---|---|---|---|
| branch-list | Maintain the list of branches | Administrator | Every branch has one current entry |  | Branch list | Must | checked sub-workspaces: none configured |
| opening-hours | Publish weekly opening hours | Branch manager | Visitors see correct hours | — | Opening hours | Must | checked sub-workspaces: none configured |
| branch-search | Find a branch by place | Visitor | A visitor finds the nearest branch | branch-list, branch-list | Branch search | Must | checked sub-workspaces: none configured |
| holiday-calendar | Record closing days | Administrator | Closing days are known in advance | - | Holiday calendar | Must | checked sub-workspaces: none configured |
| visit-planner | Suggest a day to visit a branch | Visitor | A visitor picks a day when the branch is open | branch-search, holiday-calendar, visit-planner | Visit planner | Must | checked sub-workspaces: none configured |

## Impact Surface

| Source | Item | Label | Note |
|---|---|---|---|
| code | — | unknown | code-level collisions not checked; child /tdk-specify Step 1.5 checks them |

## Suggested Build Order

Follow the order of the slice table.

## Child Spec Seeds

- `branch-list`: Maintain the list of branches so that every branch has one current entry.
- `opening-hours`: Publish weekly opening hours so that visitors see correct hours.
- `branch-search`: Find a branch by place so that a visitor finds the nearest branch.
- `holiday-calendar`: Record closing days so that closing days are known in advance.
- `visit-planner`: Suggest a day to visit a branch so that a visitor picks a day when the branch is open.

## Slice Rules

- Every slice can be specified on its own and becomes one child spec.
