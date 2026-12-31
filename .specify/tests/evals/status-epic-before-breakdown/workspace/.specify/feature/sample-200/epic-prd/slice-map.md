---
source_epic: "sample-200"
artifact_type: "slice-map"
status: draft
created: "2026-01-05T09:00:00Z"
---

# Epic Slice Map

## Slice Table

| Slice key | Capability | Primary actor | Outcome | Depends on | Suggested child spec title | Priority | Impact |
|---|---|---|---|---|---|---|---|
| sample-core | Keep one record per member | Desk clerk | A member can be found by name or card | none | Sample core | Must | checked sub-workspaces: none configured |
| sample-store | Store every loan and return | Desk clerk | The current holder of a book is always known | sample-core | Sample store | Must | checked sub-workspaces: none configured |

## Impact Surface

| Source | Item | Label | Note |
|---|---|---|---|
| code | — | unknown | code-level collisions not checked; child /tdk-specify Step 1.5 checks them |

## Suggested Build Order

Follow the order of the slice table.

## Child Spec Seeds

- `sample-core`: Keep one record per member so that a member can be found by name or card.
- `sample-store`: Store every loan and return so that the current holder of a book is always known.

## Slice Rules

- Every slice can be specified on its own and becomes one child spec.
