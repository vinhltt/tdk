# viewpoints.md template

`/tdk-test-e2e-viewpoint` writes `<TEST_DIR>/viewpoints.md` in this shape. Keep the section names, their order and the
column order: the testcase and run skills read this file by them.

| Part | Written by |
|---|---|
| Frontmatter `source_spec`, `source_spec_rev`, `review_status`; Viewpoints; Coverage check; Questions; Assumptions; Review log | `/tdk-test-e2e-viewpoint` |
| Traceability (VP → TC); `tc-update needed` notes removed; new questions found while writing test cases | `/tdk-test-e2e-testcase` |
| Frontmatter `base_url` and `e2e_root` | `/tdk-test-e2e-run`, when it resolves a value the file does not hold yet |

## Frontmatter

```yaml
---
source_spec: feature/sample-001   # canonical <folder>/<ticket> of the feature, never a path, never archive/
source_spec_rev: 3f9c2e1          # commit of spec.md this file was last reconciled with; none when there is none
base_url: ""                      # empty until the run skill resolves one
e2e_root: ""                      # directory holding playwright.config.*; empty until --codegen or --regression needs it
review_status: pending            # approved | pending
---
```

- `review_status` is `approved` only when every viewpoint that is not `retired` has status `approved`. Otherwise it is
  `pending`.
- `e2e_root` is relative to the project root when it sits inside the project, and absolute when it sits outside (for
  example a separate repository or submodule).

## Body

```markdown
# Viewpoints: sample-001

Sources: `feature/sample-001` spec.md; plan phases done: 01, 02; latest review: reviews/<file>.md (pass);
page designs: none.

## Viewpoints

| VP-ID | Viewpoint | Source | Level | Priority | Technique | Status | Notes |
|---|---|---|---|---|---|---|---|
| VP-001 | A signed-in user who confirms the order sees the order summary | UR-1/AS-1, FR-001, FR-008 | e2e-ui | P1 | use case | approved | |
| VP-002 | Quantity 0 (min-1 of FR-003) is rejected | FR-003, Edge-2 | e2e-ui | P2 | boundary values | pending | spec changed: FR-003 |
| VP-003 | The order total is rounded to two decimals | FR-004 | unit | P2 | equivalence partitioning | approved | deferred: unit, covered by /tdk-plan feature/sample-001 --ut-backfill |
| VP-004 | A confirmed order is stored with status "new" | FR-005 | api | P1 | state transition | approved | deferred: api, no API flow yet |
| VP-005 | A guest sees the sign-in prompt at checkout | UR-2/AS-1 | e2e-ui | P2 | permissions | approved | tc-update needed |
| VP-006 | The removed coupon field shows an error for unknown codes | FR-002 | e2e-ui | P3 | error handling | retired | retired 2026-12-08: FR-002 removed from spec |
| VP-007 | A first-time buyer completes checkout within the time SC-001 states | SC-001 | manual | P2 | timed task | pending | |

## Coverage check

| Source | State | Detail |
|---|---|---|
| UR-1/AS-1 | covered | VP-001 |
| UR-1/AS-2 | awaiting answer | Q-1 |
| UR-2/AS-1 | covered | VP-005 |
| FR-001 | covered | VP-001 |
| FR-003 | covered | VP-002 |
| FR-004 | covered | VP-003 |
| FR-005 | covered | VP-004 |
| FR-006 | excluded | Logging format only; no observable behaviour to test |
| FR-008 | covered | VP-001 |
| Edge-2 | covered | VP-002 |
| Edge-3 | awaiting answer | Q-2 |
| SC-001 | covered | VP-007 |

## Questions

| Q-ID | Source | Question | Answer |
|---|---|---|---|
| Q-1 | UR-1/AS-2 | The Then says "the user is informed". What exactly is shown, and where? | awaiting answer |
| Q-2 | Edge-3 | The edge case asks "What happens when the cart is empty at checkout?" and gives no outcome. What should the user see? | awaiting answer |
| Q-3 | UR-1/AS-1 | Spec gap: UR-1/AS-1 states no outcome when the buyer clicks "Confirm order" twice. What should the buyer see? | awaiting answer |
| Q-4 | FR-003 | Spec gap: FR-003 states no outcome for quantity 1 (min). What should the buyer see? | awaiting answer |

## Traceability (VP → TC)

| VP-ID | TC-IDs |
|---|---|
| VP-001 | TC-001, TC-002 |
| VP-002 | TC-003 |
| VP-005 | TC-004 |

## Assumptions

- 2026-12-08, VP-002: priority P2 chosen because UR-1 is P1 but the boundary is not part of its acceptance scenarios.
- 2026-12-08, FR-006: excluded as not observable.

## Review log

- 2026-12-08: written with --auto; VP-001 to VP-005 pending.
- 2026-12-09: user approved VP-001, VP-003, VP-004, VP-005; edited VP-005 wording.
```

## Column values

| Column | Values |
|---|---|
| VP-ID | `VP-NNN`, three digits, never renumbered |
| Viewpoint | What must be true, in one sentence of observable behaviour |
| Source | One or more of `UR-<n>/AS-<m>` (the m-th acceptance scenario under UR-n), `FR-<nnn>` (as numbered in the spec), `Edge-<n>` (the n-th bullet under Edge Cases), `SC-<nnn>` (as numbered under Success Criteria), `Q-<n>` (an answered question) |
| Level | `e2e-ui`, `api`, `unit`, `manual` |
| Priority | `P1`, `P2`, `P3`; default to the priority of the UR the source belongs to; for an FR, Edge or SC source, the highest priority of a UR that exercises it, else `P2` with an Assumptions line |
| Technique | equivalence partitioning, boundary values, state transition, error handling, permissions, or another named test design technique. A `boundary values` or `state transition` row covers one case derived from a limit or a lifecycle the spec states |
| Status | `pending`, `approved`, `retired` |
| Notes | Free text. Reserved tokens: `deferred: <level>, <route>` for `api` and `unit` rows; `spec changed: <source>` set by update mode; `tc-update needed` when the row changed after test cases were written from it; `retired <date>: <reason>` |

Coverage check states: `covered` (Detail lists VP-IDs), `excluded` (Detail gives the reason), `awaiting answer`
(Detail gives the Q-ID). Every acceptance scenario, FR, Edge case and success criterion of the spec has exactly one
row.

Questions come from any cited source (`UR-<n>/AS-<m>`, `FR-<nnn>`, `Edge-<n>`, `SC-<nnn>`) that names no observable
outcome. A question whose Question cell starts with `Spec gap:` asks for the outcome of an error branch, or of a
boundary or transition case, that the spec leaves out; it never changes a Coverage row. Question answers:
`awaiting answer`; the user's answer with its date; or `excluded: <reason>` with its date, when the user closed the
question without an answer, which makes its Coverage row `excluded` unless it is a spec gap or another viewpoint still
covers that source; or `excluded: source changed` with its date, when update mode ended a viewpoint's wait on it, and
that viewpoint covers the Coverage row. An answered question can be cited as a source.

A Traceability cell lists the viewpoint's test cases that are not retired, or `awaiting Q-<n>` while the testcase skill
waits for that answer to write them. The viewpoint skill clears an `awaiting` cell when it retires the viewpoint or
the source of any question it awaits changes or is removed.
