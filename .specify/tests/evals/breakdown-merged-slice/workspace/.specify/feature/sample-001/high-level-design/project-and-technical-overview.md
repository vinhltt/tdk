# Project And Technical Overview

## System Context

One web application for the library group (assumed).

## Slice Boundary Map

| Slice key | Boundary | Depends on |
|---|---|---|
| book-catalog | Maintain titles and copies | none |
| hold-request | Ask for a book that is on loan | book-catalog |
| hold-queue | Order waiting members for one book | hold-request |
| pickup-notice | Tell a member that a held book is ready | hold-queue |

## Dependency Map

The dependencies are those of the slice table. No sub-workspace is configured, so no sub-workspace docs were read. code-level collisions not checked.

## Interface Assumptions

- Slices share one database (assumed).

## Security Posture

- Staff sign in with their existing accounts (assumed).

## Operability

- One deployment per release (assumed).
