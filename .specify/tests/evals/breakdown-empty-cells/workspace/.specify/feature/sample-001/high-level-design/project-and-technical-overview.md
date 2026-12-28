# Project And Technical Overview

## System Context

One web application for the library group (assumed).

## Slice Boundary Map

| Slice key | Boundary | Depends on |
|---|---|---|
| branch-list | Maintain the list of branches | none |
| opening-hours | Publish weekly opening hours | none |
| branch-search | Find a branch by place | branch-list, branch-list |
| holiday-calendar | Record closing days | none |
| visit-planner | Suggest a day to visit a branch | branch-search, holiday-calendar, visit-planner |

## Dependency Map

The dependencies are those of the slice table. No sub-workspace is configured, so no sub-workspace docs were read. code-level collisions not checked.

## Interface Assumptions

- Slices share one database (assumed).

## Security Posture

- Staff sign in with their existing accounts (assumed).

## Operability

- One deployment per release (assumed).
