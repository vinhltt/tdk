# Verdict rules and failure classes

The run skill applies these rules in every mode. Expected outcomes always come from `testcases.md`; nothing here allows
changing them to match the app.

## Result of one expect line

| Result | When |
|---|---|
| `met` | The observed text or accessibility snapshot, recorded verbatim, directly shows the outcome the expect line states. |
| `not met` | The observation directly shows a different outcome, or the step's action cannot be performed because the app does not offer what the step needs. |
| `not observable` | The driver cannot observe the outcome at all: a stored record, a sent email, a call to another system. |

"No error was visible" is never `met`. An expect line is `met` only by evidence of the outcome it states.

Absence is judged only on a settled page. An expect line is `not met` because something it states is missing only when
a snapshot or page text taken after the action, separately from the action's own output, still does not show it. A
snapshot that a navigating or acting command writes or prints holds the page as that command ended, before content
that renders a moment later, for example a message set after the first render.

Judge each expect line by its words, never by a reading stricter than the words. When the observation meets the words
but looks wrong, for example "shows an image" while every item shows the same placeholder image, the line is still
`met`. Likewise, when a step without an expect line does not produce the change it implies, for example a sort option
is chosen and the list order stays the same, the verdict still follows the expect lines. In both cases the report says
what looked wrong and proposes a `test case defect` fix, routed as in the failure classes table: a unified diff that
sharpens the expect line or adds the missing one. The verdict does not change, and a `pass` gets no failure class.

## Verdict of one test case (evidence mode)

A test case with no `- expect:` line is never run or recorded; the report lists it as a proposed test case fix.

Apply the first row that matches.

| Verdict | When |
|---|---|
| `fail` | At least one expect line is `not met`. Stop the test case at that step; later steps are not run. |
| `blocked` | The test case could not reach all its expect lines for a reason outside the behaviour under test: the precondition cannot be set up, no test-environment account was given for the role it needs, the app or environment is unreachable, the session expired and cannot be renewed, the driver stopped working. |
| `unverified` | No expect line is `not met`, and at least one is `not observable`. The report names each such line. |
| `pass` | Every expect line is `met`. |

## Codegen outcome of one test case (`--codegen`)

While recording, the run also compares every expect line as above, so each test case still gets a verdict. The file
gets one of these outcomes:

| Outcome | When |
|---|---|
| `automated` | Every expect line has at least one `expect` assertion, and the file passes the stability check. |
| `partial` | The file passes the stability check, but at least one expect line has only a `// manual assert: <Expected>` comment. A `partial` test case is not counted as automated. |
| `not runnable` | The file still fails the stability check after the allowed fixes. The file is deleted from `e2e_root`; its last content stays in the report. |
| `not recorded` | The verdict while recording was `fail` or `blocked`, (with `--auto`) the latest evidence verdict was not `pass`, the driver could not open the signed-out session a sign-in test case needs, a control a step acts on or an expect line reads has no usable locator, or the runner did not list the new file (a configuration problem). No new file is kept for it; an existing file stays as it is and keeps `re-record` when it carries it. Recording a failing test case would turn a bug into a test. |

A test case that is `unverified` while recording can still be recorded: each expect line that was not observable gets
an assertion only when step 3 of the assertion order (a response or API check) can express it, and otherwise a
`// manual assert:` comment, which makes the outcome `partial`.

## Failure classes

Every `fail` and every `blocked` test case gets exactly one class, with the evidence that decided it.

| Class | Meaning | What the run may do | What the report says |
|---|---|---|---|
| `product bug` | The app does not do what the spec, as quoted by the expect line, says. | Nothing to the app. Application code is never edited. | Active feature: suggest `/tdk-plan <SOURCE_SPEC>` to append a fix phase. Archived feature: suggest a new ticket through `/tdk-specify` or a brainstorm, never an appended phase. Never run either. |
| `test case defect` | The test case is wrong against the spec: a misquoted expect line, a wrong step order, a missing precondition, a step the spec never describes. | Nothing to `testcases.md`. The verdict stays `fail`. | A proposed unified diff for `testcases.md`, and the suggestion to run `/tdk-test-e2e-testcase <SOURCE_SPEC>` and ask for that change; its review gate applies it. |
| `test data or state` | A unique value collided, data left by an earlier run got in the way, or the result depends on run order, on the current date, time or time zone, or on random data the test does not control. | Fix the data only: a fresh unique value, cleanup of leftovers, or creating the precondition. Then run the test case once more and report both runs. Expected outcomes and assertions are never touched. | The first failure, the data fix, and the verdict of the second run. |
| `environment` | The app, network, browser or driver failed, a service outside the app failed or timed out, the session expired, or no account was given for the role a test case needs. | When an expired session is the cause and the session already holds a way to renew it (a test-environment account, or the project's own auth setup), renew the storage state into the run's `evidence/` folder and run once more. | The cause, and what the user must fix when it persists. |

When the class is unclear between `product bug` and `test case defect`, compare the expect line with the cited spec
text: a faithful quote makes it a `product bug`; a misquote makes it a `test case defect`.

## Regression outcomes (`--regression`)

A test whose `// tc:` header names a `retired` test case, or no test case of `testcases.md`, gets no evidence run and
no outcome below, passing or failing: report it under `retired test case` with its path, touch no file, and suggest
that the user delete it from `e2e_root`. Each other failing `.spec.ts` test is first run again as its test case in
evidence mode. Then:

| Evidence run shows | Outcome | Action |
|---|---|---|
| The app does what every expect line says, and the test case has no `re-record` | `test drift` | Fix the locator, also one an `expect` targets (never its matcher or expected value), or the wait in the file under the codegen stability rules, `--repeat-each` included. When a small fix does not hold, set the `re-record` flag on the test case and report it. |
| The app does what every expect line says, and the test case carries `re-record` | `stale recording` | The file predates the revised test case. Keep or set `re-record`, touch no locator, and suggest `--codegen`. |
| A data or state problem | `test data or state` | Fix the data as in the table above. |
| The app differs, and a source cited by the test case moved since the `source_spec_rev` of `testcases.md` | `spec changed` | Touch no assertion. Suggest `/tdk-test-e2e-testcase <SOURCE_SPEC>` (update mode) first, then re-recording with `--codegen`. |
| The app differs otherwise, whether the test case carries `re-record` or not | `product bug` | Touch no assertion. Route as in the failure classes table; a misquoted expect line makes it a `test case defect` instead. |
| The environment failed | `environment` | Record the cause. |

Every `test.skip`, `test.fixme`, `test.fail`, `.skip(`, `.fixme(` and `.fail(` in the ticket's `.spec.ts` files is
reported as a finding, whatever its git state, and so is every test of the ticket that the runner lists as skipped. A
`fail` marker matters as much: the runner counts a test that fails as expected as passed. The diff against the last
commit of the `e2e_root` repository, plus untracked files, only says which ones are new. None is ever accepted
silently, and the run never adds one.
