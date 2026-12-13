# Run report template

Every run of `/tdk-test-e2e-run` writes one new `<TEST_DIR>/runs/<yyyyMMdd-HHmmss>/report.md` in this shape. The run
creates that directory, with `evidence/` and its `.gitignore`, before its first driver action (in `--regression`,
before its first runner command), or at the report when it used neither, and names it with the local time at that
moment. When that directory already exists, use the next second. Screenshots go to `evidence/` beside the report.

## Frontmatter

```yaml
---
source_spec: feature/sample-001
mode: evidence                 # evidence | codegen | regression
auto: false                    # true when run with --auto
generated_at: 2026-12-08T16:05:07+07:00
base_url: https://sample.test  # with --codegen or --regression, the URL the runner resolves
base_url_env: ""               # the config's base URL variable, when the run set it to the user's URL; else empty
base_url_source: "use.baseURL of e2e/playwright.config.ts, from BASE_URL"  # where the base URL came from, masked
browser: "blank (default)"     # evidence mode: the browser the user named, or "blank (default)"
driver: "the browser driver the user declared, in their words"
e2e_root: ""                   # set for codegen and regression
project: ""                    # the Playwright project passed with --project, when the config declares several
test_cases: [TC-001, TC-002, TC-003]
---
```

## Body

Sections appear in this order. Leave out a section that has nothing to say, except Summary.

`## Awaiting your review` is written only by `/tdk-test-e2e-a2z`, directly under the title of the first run report of
an a2z run. It has one bullet per line shown below; write `none` for an empty one. A run started on its own never
writes it.

````markdown
# E2E run: sample-001 (evidence)

## Awaiting your review

- Pending viewpoints: VP-002, VP-005 (viewpoints.md)
- Pending test cases: TC-003, TC-004 (testcases.md)
- Assumptions made without you:
  - 2026-12-08, VP-002: priority P2 chosen because the boundary is not part of UR-1's acceptance scenarios
  - 2026-12-08, TC-003: only the UI message is tested; the spec gives none for the API
  - 2026-12-08, TC-001: self-check: expect 1.1 rewritten to quote UR-1/AS-1; it named a count the spec does not give
- Questions on unclear outcomes and spec gaps: Q-1 (UR-1/AS-2): <question>; Q-3 (UR-1/AS-1): Spec gap: <question>
- Partial and unverified: TC-004 unverified (expect 3.2 not observable: a confirmation email is sent)
- Failed and blocked: TC-002 fail, product bug: <one line>; TC-005 blocked, environment: no account for the locked role
- Proposed test case fixes: TC-003, diff in its section below
- Codegen: skipped, <reason> | recorded in runs/<yyyyMMdd-HHmmss>/report.md; passed but not recorded at level P1:
  TC-006 (P2), record with `/tdk-test-e2e-run feature/sample-001 --codegen --priority P2`
- Regression: skipped, <reason> | runs/<yyyyMMdd-HHmmss>/report.md
- Other reports of this a2z run: runs/<yyyyMMdd-HHmmss>/report.md (regression)

## Summary

| TC | Review | Verdict | Class | Note |
|---|---|---|---|---|
| TC-001 | approved | pass | | |
| TC-002 | approved | fail | product bug | Summary omits the order note |
| TC-003 | pending (not yet approved) | fail | test case defect | Expect cites FR-003 wording that the spec changed |

Counts: 1 pass, 2 fail, 0 blocked, 0 unverified. Not yet approved: TC-003.

## TC-002 Signed-in user confirms the order and sees the summary

Verdict: fail. Class: product bug.
Precondition: storage state of the test-environment buyer account loaded; cart holds one item.
Data used: order note `note-20261208160507`.

1. Action: open the cart page.
   Observed:
   ```text
   list "Cart items": listitem "Sample item, quantity 1"
   ```
   - expect: The cart lists the item added in the precondition (UR-1/AS-1): met
   Screenshot: evidence/TC-002-step-1.png
   Console errors: none. Failed requests: none. Page errors: n/a (driver).
2. Action: click "Checkout". ...
3. Action: enter the order note from Data and click "Confirm order".
   Observed:
   ```text
   heading "Order summary"; text "Items: 1"
   ```
   - expect: The order summary shows the entered order note (UR-1/AS-1): not met
   screenshot: n/a (driver)
   Console errors: none. Failed requests: none. Page errors: n/a (driver).

Evidence for the class: the expect line quotes UR-1/AS-1 faithfully; the summary has no note text.
Frequency: fails 2/2 (second run in a new session).
Actual: the summary shows `Items: 1` and no note; no failed request. Environment: https://sample.test,
Chromium, blank browser.
Next: `/tdk-plan feature/sample-001` to append a fix phase. If the missing note is an intended change, change the spec
first with `/tdk-clarify feature/sample-001`.

## Codegen results

| TC | Verdict while recording | Outcome | File | Stability check |
|---|---|---|---|---|
| TC-001 | pass | automated | tests/sample-001/TC-001-confirm-order.spec.ts | 3 of 3 passed |
| TC-004 | unverified | partial | tests/sample-001/TC-004-guest-prompt.spec.ts | 3 of 3 passed; manual assert: expect 3.2 |

Left out by the level (`--priority P1`, no file yet): TC-006 (P2); record with
`/tdk-test-e2e-run feature/sample-001 --codegen --priority P2`.

A `not runnable` file is deleted from e2e_root; its last content goes in a `ts` code block in the section of its test
case.

Locators that are not a role with a name, a label or a test id:

| TC | Step | Locator in the file | Snapshot line | Why |
|---|---|---|---|---|
| TC-001 | Precondition | `getByTestId('product-card').first()` | `generic [ref=e21]`, test id read through the driver | The precondition takes the first product: position scoping |
| TC-004 | 2 | `getByText('Sign in or continue as a guest')` | `paragraph [ref=e9]: Sign in or continue as a guest` | Static copy the test case names; no role with a name around it |
| TC-004 | 3 | `getByRole('form', { name: 'Guest details' }).getByRole('alert')` | `alert [ref=e14]` in `form "Guest details"` | Scoped role: the alert has a role but no name |

## Regression results

Command: `npx --no playwright test --grep "@sample-001\b" --retries=0 --trace retain-on-failure
--output=<run folder>/evidence/test-results` in e2e_root, plus `--project=<name>` and the base URL variable when used.

| Spec test | TC | Outcome | Action |
|---|---|---|---|
| TC-001: Signed-in user confirms... | TC-001 | test drift | Locator of "Confirm order" updated; 3 of 3 passed |
| TC-003: Quantity 0 is rejected | TC-003 | stale recording | `re-record` kept; record again with `--codegen` |
| TC-009: Coupon field accepts a code | TC-009 | retired test case | Test case retired; delete tests/sample-001/TC-009-....spec.ts from e2e_root |

## Findings

- `test.fixme()` in tests/sample-001/TC-002-....spec.ts, new since the last commit; the runner lists TC-002 as skipped.
- Unstable locator: the quantity field set in TC-003 step 1 has no role with a name, no label and no test id
  (`data-testid` checked; no config named it); suggest a label or a test id to the developer.
- Unstable locator: the alert read in TC-004 step 3 has a role but no name, no label and no test id (`data-testid`
  checked; no config named it); it is located through `form "Guest details"`. Suggest a label or a test id to the
  developer.
- No test case covers the bug fixed in phase 03: proposed viewpoint "<viewpoint>" and a test case for it. Run
  `/tdk-test-e2e-viewpoint feature/sample-001` and ask for that viewpoint, then `/tdk-test-e2e-testcase feature/sample-001`.

## Proposed test case fixes

TC-003: the expect line no longer quotes its source. The spec now reads:

> **FR-003** `[web/cart]`: UI MUST reject a quantity below 1 with the message "Enter a quantity of 1 or more".

```diff
--- testcases.md
+++ testcases.md
@@ TC-003
-   - expect: The quantity field shows the message "Quantity must be at least 1" (FR-003)
+   - expect: The quantity field shows the message "Enter a quantity of 1 or more" (FR-003)
```

## Next steps

- product bug in TC-002: `/tdk-plan feature/sample-001`
- test case defect in TC-003: `/tdk-test-e2e-testcase feature/sample-001`
- keep storage state files and the driver's output folders out of version control
````

## Rules for the report

- Observed text is verbatim: copied from the page text or the accessibility snapshot, never paraphrased. Quote only
  the part an expect line needs.
- Screenshot is a path under `evidence/` when the driver can save a file; `screenshot: n/a (driver)` when it cannot;
  `screenshot: n/a (credentials on page)` when the page shows a password or a list of accounts, which a screenshot
  cannot mask. Console errors are listed when the driver can read them.
- The report never holds a password, a token or storage state content. Mask as `<test-password>` any password or list
  of accounts the page itself prints, and refer to credentials by their name in Data.
- Mask every URL the report or a note the run writes in `evidence/` shows: userinfo (`user:password@`) and the value
  of a query or fragment parameter that carries a token or a session, such as `access_token`, `id_token`, `code`,
  `token`, `session` or `sid`, become `<masked>`.
- A failed request is written as its method, status or "no response", and masked URL. A driver that cannot read
  failed requests or page errors gets `Failed requests: n/a (driver)` and `Page errors: n/a (driver)`, never `none`.
- A cleanup that failed adds `Cleanup: failed: <reason>` under its test case; a trace the run could not read adds
  `trace not read: <reason>`.
- `base_url_source` says where the base URL came from: the user's words in this session, the config with the variable
  it read, a variable the user named, or `viewpoints.md`.
- A test case run in a browser the user chose names that in its Precondition line, with `signed in by the user` or
  `signed out by the user` when the user changed its sign-in state by hand.
- The driver's own output files go into `evidence/` when the driver's working directory or output folder can be
  chosen. Otherwise, for example when the driver must run in `e2e_root`, they stay in the driver's own folder there,
  which the reminder at the end of the run covers. Any storage state the run renews itself goes into `evidence/`; one
  the project's own setup renews stays where its config writes it. Nothing of this goes elsewhere under the test task
  folder.
- Expect lines are numbered `<step>.<line>` when the report refers to one, for example `expect 3.2`.
- `evidence/` holds a `.gitignore` with two lines, `*` and `!.gitignore`, so nothing in it is committed by default.
