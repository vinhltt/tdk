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
| book-catalog | Maintain titles and copies | Librarian | Every copy can be found by title | none | Book catalog | Must | checked sub-workspaces: none configured |
| hold-request | Ask for a book that is on loan | Library member | A member reserves a book that is out | book-catalog | Hold request | Must | checked sub-workspaces: none configured |
| hold-queue | Order waiting members for one book | Librarian | The next member in line is always known | hold-request | Hold queue | Must | checked sub-workspaces: none configured |
| pickup-notice | Tell a member that a held book is ready | Library member | A member collects the book in time | hold-queue | Pickup notice | Must | checked sub-workspaces: none configured |

## Impact Surface

| Source | Item | Label | Note |
|---|---|---|---|
| code | — | unknown | code-level collisions not checked; child /tdk-specify Step 1.5 checks them |

## Suggested Build Order

Follow the order of the slice table.

## Child Spec Seeds

- `book-catalog`: Maintain titles and copies so that every copy can be found by title.
- `hold-request`: Ask for a book that is on loan so that a member reserves a book that is out.
- `hold-queue`: Order waiting members for one book so that the next member in line is always known.
- `pickup-notice`: Tell a member that a held book is ready so that a member collects the book in time.

## Slice Rules

- `hold-request` and `hold-queue` become one child spec; see the slice boundary decisions of the high-level design. Every other slice becomes one child spec.
