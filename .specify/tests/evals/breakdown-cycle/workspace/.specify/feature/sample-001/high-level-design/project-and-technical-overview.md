# Project And Technical Overview

## System Context

One web application for the library group (assumed).

## Slice Boundary Map

| Slice key | Boundary | Depends on |
|---|---|---|
| fine-calculation | Calculate the fine for a late return | payment-record |
| payment-record | Record payments of fines | member-balance |
| member-balance | Show what a member still owes | fine-calculation |

## Dependency Map

The dependencies are those of the slice table. No sub-workspace is configured, so no sub-workspace docs were read. code-level collisions not checked.

## Interface Assumptions

- Slices share one database (assumed).

## Security Posture

- Staff sign in with their existing accounts (assumed).

## Operability

- One deployment per release (assumed).
