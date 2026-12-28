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
| member-directory | Keep one record per library member | Desk clerk | A member can be found by name or card | none | Member directory | Must | checked sub-workspaces: none configured |
| loan-ledger | Record every loan and return | Desk clerk | The current holder of a book is always known | member-directory | Loan ledger | Must | checked sub-workspaces: none configured |
| loan-api | Offer loan data to other systems | Integration partner | Partners read loan state without desk access | loan-ledger | Loan api | Must | checked sub-workspaces: none configured |
| loan-desk-screen | Handle loans at the desk | Desk clerk | A loan is completed on one screen | loan-ledger | Loan desk screen | Must | checked sub-workspaces: none configured |
| overdue-report | List overdue loans per branch | Branch manager | Managers follow up on overdue books each week | loan-desk-screen | Overdue report | Must | checked sub-workspaces: none configured |
| loan-export | Export loan history as a file | Data analyst | Analysts work on loan history offline | loan-api | Loan export | Must | checked sub-workspaces: none configured |
| desk-audit-trail | Show who changed a loan at the desk | Auditor | Every desk correction can be explained | loan-desk-screen | Desk audit trail | Must | checked sub-workspaces: none configured |
| member-sign-in | Let members sign in to see their loans | Library member | Members check their loans without calling | loan-api, SSO rollout | Member sign in | Must | checked sub-workspaces: none configured |

## Impact Surface

| Source | Item | Label | Note |
|---|---|---|---|
| code | — | unknown | code-level collisions not checked; child /tdk-specify Step 1.5 checks them |

## Suggested Build Order

Follow the order of the slice table.

## Child Spec Seeds

- `member-directory`: Keep one record per library member so that a member can be found by name or card.
- `loan-ledger`: Record every loan and return so that the current holder of a book is always known.
- `loan-api`: Offer loan data to other systems so that partners read loan state without desk access.
- `loan-desk-screen`: Handle loans at the desk so that a loan is completed on one screen.
- `overdue-report`: List overdue loans per branch so that managers follow up on overdue books each week.
- `loan-export`: Export loan history as a file so that analysts work on loan history offline.
- `desk-audit-trail`: Show who changed a loan at the desk so that every desk correction can be explained.
- `member-sign-in`: Let members sign in to see their loans so that members check their loans without calling.

## Slice Rules

- Every slice can be specified on its own and becomes one child spec.
