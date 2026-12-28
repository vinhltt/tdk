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
| theme-settings | Choose a light or dark theme | Visitor | The site is readable in any light | none | Theme settings | Must | checked sub-workspaces: none configured |
| faq-page | Answer common questions | Visitor | Fewer calls about opening rules | none | Faq page | Must | checked sub-workspaces: none configured |
| contact-form | Send a question to a branch | Visitor | A question reaches the right branch | none | Contact form | Must | checked sub-workspaces: none configured |

## Impact Surface

| Source | Item | Label | Note |
|---|---|---|---|
| code | — | unknown | code-level collisions not checked; child /tdk-specify Step 1.5 checks them |

## Suggested Build Order

Follow the order of the slice table.

## Child Spec Seeds

- `theme-settings`: Choose a light or dark theme so that the site is readable in any light.
- `faq-page`: Answer common questions so that fewer calls about opening rules.
- `contact-form`: Send a question to a branch so that a question reaches the right branch.

## Slice Rules

- Every slice can be specified on its own and becomes one child spec.
