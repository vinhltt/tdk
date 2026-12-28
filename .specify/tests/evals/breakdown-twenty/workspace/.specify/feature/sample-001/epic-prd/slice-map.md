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
| branch-registry | Maintain branches | Administrator | Every branch has one entry | none | Branch registry | Must | checked sub-workspaces: none configured |
| member-registry | Maintain members | Desk clerk | Every member has one entry | none | Member registry | Must | checked sub-workspaces: none configured |
| item-catalog | Maintain titles | Librarian | Every title can be found | branch-registry | Item catalog | Must | checked sub-workspaces: none configured |
| copy-inventory | Track copies of a title | Librarian | The place of each copy is known | item-catalog | Copy inventory | Must | checked sub-workspaces: none configured |
| member-cards | Issue and block cards | Desk clerk | Only valid cards are accepted | member-registry | Member cards | Must | checked sub-workspaces: none configured |
| loan-rules | Set loan limits per branch | Branch manager | Limits differ by branch and member type | branch-registry, member-registry | Loan rules | Must | checked sub-workspaces: none configured |
| loan-checkout | Lend a copy to a member | Desk clerk | A loan is recorded in one step | copy-inventory, member-cards, loan-rules | Loan checkout | Must | checked sub-workspaces: none configured |
| loan-return | Take a copy back | Desk clerk | A returned copy is available again | loan-checkout | Loan return | Must | checked sub-workspaces: none configured |
| overdue-tracking | Find loans past their date | Branch manager | Overdue loans are visible each day | loan-checkout | Overdue tracking | Must | checked sub-workspaces: none configured |
| fine-ledger | Record fines for late loans | Desk clerk | Each fine has a reason | overdue-tracking | Fine ledger | Must | checked sub-workspaces: none configured |
| payment-desk | Take payments for fines | Desk clerk | A paid fine is closed | fine-ledger | Payment desk | Must | checked sub-workspaces: none configured |
| hold-requests | Reserve a copy that is out | Library member | Members queue fairly for a title | copy-inventory, member-cards | Hold requests | Must | checked sub-workspaces: none configured |
| hold-pickup | Hand over a reserved copy | Desk clerk | A held copy goes to the right member | loan-return, hold-requests | Hold pickup | Must | checked sub-workspaces: none configured |
| loan-renewal | Extend a loan | Library member | A loan is extended when nobody waits | loan-checkout, hold-requests | Loan renewal | Must | checked sub-workspaces: none configured |
| branch-transfer | Move copies between branches | Librarian | Copies move without getting lost | branch-registry, copy-inventory | Branch transfer | Must | checked sub-workspaces: none configured |
| notification-feed | Tell members about holds and late loans | Library member | Members act before a fine grows | overdue-tracking, hold-pickup | Notification feed | Must | checked sub-workspaces: none configured |
| member-portal | Show a member their loans | Library member | Members help themselves | member-cards, loan-renewal | Member portal | Must | checked sub-workspaces: none configured |
| stock-audit | Compare shelves with records | Librarian | Differences are found and explained | loan-return, branch-transfer | Stock audit | Must | checked sub-workspaces: none configured |
| activity-dashboard | Show daily activity per branch | Branch manager | Managers see trends each day | payment-desk, notification-feed | Activity dashboard | Must | checked sub-workspaces: none configured |
| year-end-export | Export the year for reporting | Data analyst | The yearly report needs no manual work | stock-audit, activity-dashboard | Year end export | Must | checked sub-workspaces: none configured |

## Impact Surface

| Source | Item | Label | Note |
|---|---|---|---|
| code | — | unknown | code-level collisions not checked; child /tdk-specify Step 1.5 checks them |

## Suggested Build Order

Follow the order of the slice table.

## Child Spec Seeds

- `branch-registry`: Maintain branches so that every branch has one entry.
- `member-registry`: Maintain members so that every member has one entry.
- `item-catalog`: Maintain titles so that every title can be found.
- `copy-inventory`: Track copies of a title so that the place of each copy is known.
- `member-cards`: Issue and block cards so that only valid cards are accepted.
- `loan-rules`: Set loan limits per branch so that limits differ by branch and member type.
- `loan-checkout`: Lend a copy to a member so that a loan is recorded in one step.
- `loan-return`: Take a copy back so that a returned copy is available again.
- `overdue-tracking`: Find loans past their date so that overdue loans are visible each day.
- `fine-ledger`: Record fines for late loans so that each fine has a reason.
- `payment-desk`: Take payments for fines so that a paid fine is closed.
- `hold-requests`: Reserve a copy that is out so that members queue fairly for a title.
- `hold-pickup`: Hand over a reserved copy so that a held copy goes to the right member.
- `loan-renewal`: Extend a loan so that a loan is extended when nobody waits.
- `branch-transfer`: Move copies between branches so that copies move without getting lost.
- `notification-feed`: Tell members about holds and late loans so that members act before a fine grows.
- `member-portal`: Show a member their loans so that members help themselves.
- `stock-audit`: Compare shelves with records so that differences are found and explained.
- `activity-dashboard`: Show daily activity per branch so that managers see trends each day.
- `year-end-export`: Export the year for reporting so that the yearly report needs no manual work.

## Slice Rules

- Every slice can be specified on its own and becomes one child spec.
