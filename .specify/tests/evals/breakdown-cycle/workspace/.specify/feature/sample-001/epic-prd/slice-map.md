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
| fine-calculation | Calculate the fine for a late return | Desk clerk | A fine is the same at every desk | payment-record | Fine calculation | Must | checked sub-workspaces: none configured |
| payment-record | Record payments of fines | Desk clerk | Each payment is traceable | member-balance | Payment record | Must | checked sub-workspaces: none configured |
| member-balance | Show what a member still owes | Library member | A member sees one current amount | fine-calculation | Member balance | Must | checked sub-workspaces: none configured |

## Impact Surface

| Source | Item | Label | Note |
|---|---|---|---|
| code | — | unknown | code-level collisions not checked; child /tdk-specify Step 1.5 checks them |

## Suggested Build Order

Not settled. The team starts with the slice table.

## Child Spec Seeds

- `fine-calculation`: Calculate the fine for a late return so that a fine is the same at every desk.
- `payment-record`: Record payments of fines so that each payment is traceable.
- `member-balance`: Show what a member still owes so that a member sees one current amount.

## Slice Rules

- Every slice can be specified on its own and becomes one child spec.
