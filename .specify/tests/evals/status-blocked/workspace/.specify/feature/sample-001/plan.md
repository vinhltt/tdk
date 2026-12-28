---
title: "Loan ledger"
status: planned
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
| 01 | [phase-01-storage-spike](phases/phase-01-storage-spike.md) | todo | 02 | — |
| 02 | [phase-02-ledger](phases/phase-02-ledger.md) | blocked | 03 | 01 |
| 03 | [phase-03-api](phases/phase-03-api.md) | todo | — | 02 |

## Success Metrics

- Every loan has one entry.
