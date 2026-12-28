# Project And Technical Overview

## System Context

One web application for the library group (assumed).

## Slice Boundary Map

| Slice key | Boundary | Depends on |
|---|---|---|
| branch-registry | Maintain branches | none |
| member-registry | Maintain members | none |
| item-catalog | Maintain titles | branch-registry |
| copy-inventory | Track copies of a title | item-catalog |
| member-cards | Issue and block cards | member-registry |
| loan-rules | Set loan limits per branch | branch-registry, member-registry |
| loan-checkout | Lend a copy to a member | copy-inventory, member-cards, loan-rules |
| loan-return | Take a copy back | loan-checkout |
| overdue-tracking | Find loans past their date | loan-checkout |
| fine-ledger | Record fines for late loans | overdue-tracking |
| payment-desk | Take payments for fines | fine-ledger |
| hold-requests | Reserve a copy that is out | copy-inventory, member-cards |
| hold-pickup | Hand over a reserved copy | loan-return, hold-requests |
| loan-renewal | Extend a loan | loan-checkout, hold-requests |
| branch-transfer | Move copies between branches | branch-registry, copy-inventory |
| notification-feed | Tell members about holds and late loans | overdue-tracking, hold-pickup |
| member-portal | Show a member their loans | member-cards, loan-renewal |
| stock-audit | Compare shelves with records | loan-return, branch-transfer |
| activity-dashboard | Show daily activity per branch | payment-desk, notification-feed |
| year-end-export | Export the year for reporting | stock-audit, activity-dashboard |

## Dependency Map

The dependencies are those of the slice table. No sub-workspace is configured, so no sub-workspace docs were read. code-level collisions not checked.

## Interface Assumptions

- Slices share one database (assumed).

## Security Posture

- Staff sign in with their existing accounts (assumed).

## Operability

- One deployment per release (assumed).
