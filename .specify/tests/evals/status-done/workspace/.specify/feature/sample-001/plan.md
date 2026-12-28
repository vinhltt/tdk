---
title: "Loan ledger"
status: done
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
| 01 | [phase-01-setup](phases/phase-01-setup.md) | done | 02 | — |
| 02 | [phase-02-ledger](phases/phase-02-ledger.md) | done | 03, 04 | 01 |
| 03 | [phase-03-api](phases/phase-03-api.md) | done | — | 02 |
| 04 | [phase-04-import](phases/phase-04-import.md) | skipped | — | 02 |

## Success Metrics

- Every loan has one entry.
