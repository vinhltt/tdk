# testcases.md format

`/tdk-test-e2e-testcase` writes `<TEST_DIR>/testcases.md` in this shape. The run skill drives the browser from it, and
the `--codegen` mode turns each `- expect:` line into an assertion, so keep the structure exact.

The layout follows the Markdown test plan shape Playwright's own test generation reads: `### <group>`, then
`#### <test case>`, then a numbered `**Steps:**` list whose steps carry `- expect:` sub-lines. This plugin adds fixed
IDs and the `**Viewpoints:**`, `**Status:**`, `**Flags:**`, `**Precondition:**` and `**Data:**` lines.

## Template

```markdown
---
source_spec: feature/sample-001   # same value as viewpoints.md
source_spec_rev: 3f9c2e1          # commit of spec.md these test cases were last reconciled with; none when there is none
review_status: pending            # approved | pending
---

# Test cases: sample-001

### VP-001 Order summary after checkout

#### TC-001 Signed-in user confirms the order and sees the summary

**Viewpoints:** VP-001
**Status:** approved
**Flags:** none
**Precondition:** Signed in as a test-environment buyer (storage state). The cart holds one item.
**Data:**
- buyer: storage state of the test-environment buyer account
- order note: `note-<unique>`

**Steps:**
1. Open the cart page.
   - expect: The cart lists the item added in the precondition (UR-1/AS-1)
2. Click "Checkout".
   - expect: The checkout form lists the item added in the precondition (FR-001)
3. Enter the order note from Data and click "Confirm order".
   - expect: The order summary shows the entered order note (UR-1/AS-1)
   - expect: A confirmation email is sent to the buyer (FR-008)

### VP-002 Quantity lower bound

#### TC-003 Quantity 0 is rejected

**Viewpoints:** VP-002
**Status:** pending
**Flags:** rerun
**Precondition:** Signed in as a test-environment buyer (storage state). The cart holds one item.
**Data:**
- quantity: `0`

**Steps:**
1. Open the cart page and set the quantity of the item to the quantity from Data.
   - expect: The quantity field shows the message "Quantity must be at least 1" (FR-003)
   - expect: The "Checkout" button is disabled (Edge-2)

## Assumptions

- 2026-12-08, TC-003: the spec gives no lower-bound message for the API; only the UI message is tested.
- 2026-12-08, TC-003: self-check: step 1 said "an error is shown"; FR-003 names the message, so it now quotes it.

## Review log

- 2026-12-08: written with --auto; TC-001 to TC-004 pending.
- 2026-12-09: user approved TC-001, TC-002, TC-004; edited step 1 of TC-003 (flags set: rerun).
```

## Lines of a test case

| Line | Rule |
|---|---|
| `#### TC-NNN <name>` | Three-digit ID, never renumbered. The name says what the user does and what must happen. |
| `**Viewpoints:**` | The VP-IDs this test case covers. Every one is an `e2e-ui` viewpoint. |
| `**Status:**` | `pending`, `approved` or `retired`. A test case written from a `pending` viewpoint is `pending`. |
| `**Flags:**` | `none`, or a comma list of `rerun` (run it again in evidence mode) and `re-record` (its `.spec.ts` is stale). |
| `**Precondition:**` | The state the test needs and how it is reached: storage state, an existing record, a page. |
| `**Data:**` | Every input value the steps use. A field that must be unique gets `<unique>` in its value; the run replaces it with a fresh value each run, for example a timestamp. A test case whose expect lines depend on the date, time or time zone fixes them: `- clock: 2026-01-15T09:00:00+09:00 (Asia/Tokyo)`. |
| `**Steps:**` | Numbered user-level actions, one action per step. |
| `- expect:` | One observable outcome, under the step that causes it, ending with its source in parentheses. A test case has at least one. |

Source tokens are the ones of `viewpoints.md`: `UR-<n>/AS-<m>`, `FR-<nnn>`, `Edge-<n>`, `SC-<nnn>`, and `Q-<n>` for an
answered question. Several sources are separated by commas: `(UR-1/AS-1, FR-007)`.

## Rules for `- expect:` lines

- The wording comes from the cited source in the spec, or from the user's answer to the cited question. It never comes
  from what the running app shows.
- When the source names a value (a message, a status, an amount), quote it exactly. When it names an observable
  outcome but no value, describe that outcome without inventing a value: write "the quantity field shows an error
  message", not a message text you expect the app to use.
- When the source names no observable outcome at all (a vague Then, an FR such as "MUST handle X gracefully", an Edge
  bullet left as a question), write no expect line: it becomes a question in `viewpoints.md`.
- One expect line holds one outcome. Split "the summary is shown and the cart is empty" into two lines.
- A step that the source says changes a state (creates, edits, deletes, sorts, filters) gets an expect line on that
  state.
- A test case checks one validation rule. A boundary or state-transition case gets its own test case.
- An outcome the browser cannot observe (a stored record, a sent email, a call to another system) is still written as
  an expect line with its source. The run reports it as not observable; it is never dropped.
- No expect line asserts a global count such as the total number of records in the system. Assert on the records this
  test case created, identified by their unique Data values.

## Credentials

- Prefer storage state: the Precondition and Data name it ("storage state of the test-environment buyer account") and
  never hold its content or path.
- When a step is the sign-in itself, Data may hold a plaintext username and password, but only for an account the user
  has said belongs to a test environment. Never write a production credential, and never write a credential the user
  has not given.
- When no account is given, Data names the account's role, and the run matches a test-environment account to it, for
  example `- account: locked test-environment account, given at run time`.

## Retired test cases

A retired test case keeps its block, with `**Status:** retired` and the reason and date in the Review log. Its ID is
never reused.
