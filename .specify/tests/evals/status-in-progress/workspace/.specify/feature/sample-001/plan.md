---
title: "Loan ledger"
status: in_progress
priority: P2
effort: 4h
created: 2026-01-06
schema_version: 3
---

# Plan: Loan ledger

## Goal

One ledger for all loans.

## Phases

| # | File | Status | Blocks | BlockedBy |
|---|------|--------|--------|-----------|
| 01 | [phase-01-setup](phases/phase-01-setup.md) | done | 02, 04, 06 | — |
| 02 | [phase-02-ledger](phases/phase-02-ledger.md) | done | 03 | 01 |
| 03 | [phase-03-api](phases/phase-03-api.md) | in_progress | 05 | 02 |
| 04 | [phase-04-desk-screen](phases/phase-04-desk-screen.md) | todo | 07 | 01 |
| 05 | [phase-05-export](phases/phase-05-export.md) | todo | — | 03 |
| 06 | [phase-06-import](phases/phase-06-import.md) | skipped | 07 | 01 |
| 07 | [phase-07-audit-trail](phases/phase-07-audit-trail.md) | todo | — | 04, 06 |

## Success Metrics

- Every loan has one entry.
