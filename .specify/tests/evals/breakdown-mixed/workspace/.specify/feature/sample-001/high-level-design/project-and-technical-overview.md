# Project And Technical Overview

## System Context

One web application for the library group (assumed).

## Slice Boundary Map

| Slice key | Boundary | Depends on |
|---|---|---|
| member-directory | Keep one record per library member | none |
| loan-ledger | Record every loan and return | member-directory |
| loan-api | Offer loan data to other systems | loan-ledger |
| loan-desk-screen | Handle loans at the desk | loan-ledger |
| overdue-report | List overdue loans per branch | loan-desk-screen |
| loan-export | Export loan history as a file | loan-api |
| desk-audit-trail | Show who changed a loan at the desk | loan-desk-screen |
| member-sign-in | Let members sign in to see their loans | loan-api, SSO rollout |

## Dependency Map

The dependencies are those of the slice table. No sub-workspace is configured, so no sub-workspace docs were read. code-level collisions not checked.

## Interface Assumptions

- Slices share one database (assumed).

## Security Posture

- Staff sign in with their existing accounts (assumed).

## Operability

- One deployment per release (assumed).
