---
source_epic: "sample-001"
artifact_type: "prd"
status: draft
created: "2026-01-05T09:00:00Z"
---

# Epic PRD: Loan Desk

## Source Summary

The library team wants to replace paper forms and spreadsheets for this part of its work.

## Problem And Current State

Information is kept in several spreadsheets, and staff copy it by hand between them.

## Personas And Jobs To Be Done

- Desk clerk: keep one record per library member; record every loan and return; handle loans at the desk
- Integration partner: offer loan data to other systems
- Branch manager: list overdue loans per branch
- Data analyst: export loan history as a file
- Auditor: show who changed a loan at the desk
- Library member: let members sign in to see their loans

## Objectives And Outcomes

- A member can be found by name or card.
- The current holder of a book is always known.
- Partners read loan state without desk access.
- A loan is completed on one screen.
- Managers follow up on overdue books each week.
- Analysts work on loan history offline.
- Every desk correction can be explained.
- Members check their loans without calling.

## Scope

In: the 8 slices of `slice-map.md`. Out: purchasing, staff planning, and accounting.

## MVP Appetite

One release for one library group.

## Assumptions

- Each branch has a working network connection.

## Risks And No-Gos

- No import of the old paper forms.

## Source Trace

- Workshop notes of the library team.
