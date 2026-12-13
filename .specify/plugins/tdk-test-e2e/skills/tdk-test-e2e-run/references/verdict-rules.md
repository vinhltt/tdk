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

Presence of a transient message, one that disappears on its own such as a toast, may be judged from the action's own
output: when that output shows the message the expect line states, and the snapshot before the action did not, the line
is `met`. When that snapshot already showed it, the line is `met` only when the message went away and showed again
after the action, and `not observable` when that cannot be seen. Absence still needs the settled page, and a lasting
state the expect line states (a saved value, a changed count) must show on the settled page too.

An expect line that depends on a fixed date, time or time zone from the Data is `not observable` when the driver
cannot set the browser's clock or time zone. Name the missing capability.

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
| `blocked` | The test case could not reach all its expect lines for a reason outside the behaviour under test: the precondition cannot be set up, no test-environment account was given for the role it needs, the app or environment is unreachable, the session expired and cannot be renewed, the driver stopped working, a CAPTCHA or second sign-in factor has no way around it that the user declared (never try to solve one), or the browser the user chose has another sign-in state and the run cannot wait for the user. |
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
| `not recorded` | The verdict while recording was `fail` or `blocked`, (with `--auto`) the latest evidence verdict was not `pass`, the driver could not open the signed-out session that a sign-in test case or a signed-out precondition needs, a control a step acts on or an expect line reads has no usable locator, or the runner did not list the new file (a configuration problem). No new file is kept for it; an existing file stays as it is and keeps `re-record` when it carries it. Recording a failing test case would turn a bug into a test. |

A test case that is `unverified` while recording can still be recorded: each expect line that was not observable gets
an assertion only when step 3 of the assertion order (a response or API check) can express it, and otherwise a
`// manual assert:` comment, which makes the outcome `partial`. This includes a line that was `not observable` because
the driver could not set the browser's clock or time zone.

## Failure classes

Every `fail` and every `blocked` test case gets exactly one class, with the evidence that decided it.

| Class | Meaning | What the run may do | What the report says |
|---|---|---|---|
| `product bug` | The app does not do what the spec, as quoted by the expect line, says. | Before giving this class, run the test case once more in a new session (in a browser the user chose: in that browser, its sign-in state unchanged) and report the frequency, for example `fails 2/2` or `fails 1/2`. The verdict stays `fail` when the second run passes, and the test case is not recorded. In `--regression`, the evidence run of the failing test is that second run, and a diagnosis run counts too ("Regression outcomes"). Nothing to the app. Application code is never edited. | Actual: what the app did, with its evidence (a status code, a page error, a console error), and the environment (base URL, browser). Active feature: suggest `/tdk-plan <SOURCE_SPEC>` to append a fix phase. Archived feature: suggest a new ticket through `/tdk-specify` or a brainstorm, never an appended phase. Active feature, when no cited source moved since the `source_spec_rev` of `testcases.md`: add that an intended behaviour change needs the spec changed first, with `/tdk-clarify <SOURCE_SPEC>`. Never run any of these. |
| `test case defect` | The test case is wrong against the spec: a misquoted expect line, a wrong step order, a missing precondition, a step the spec never describes. | Nothing to `testcases.md`. The verdict stays `fail`. | A proposed unified diff for `testcases.md`, and the suggestion to run `/tdk-test-e2e-testcase <SOURCE_SPEC>` and ask for that change; its review gate applies it. |
| `test data or state` | A unique value collided, data left by an earlier run got in the way, or the result depends on run order, on the current date, time or time zone, or on random data the test does not control. | Fix the data only: a fresh unique value, cleanup of the records the test case itself created, or creating the precondition. Then run the test case once more and report both runs. In evidence mode, a cleanup that fails is reported and changes no verdict. A dependency on the date, time or time zone gets a proposed unified diff of the Data that fixes them, routed like a `test case defect` fix. Expected outcomes and assertions are never touched. | The first failure, the data fix, and the verdict of the second run. |
| `environment` | The app, network, browser or driver failed, a service outside the app failed or timed out, the session expired, no account was given for the role a test case needs, a CAPTCHA or second sign-in factor has no declared way around it, or a browser the user chose is in another sign-in state the run cannot wait for. | When an expired session is the cause and the session already holds a way to renew it (a test-environment account, or the project's own auth setup), renew the storage state and run once more: through the project's own auth setup it stays where the config reads it; through an account, into the run's `evidence/` folder. In a browser the user chose, renew and load nothing: "Browser and session" of [`driver-setup.md`](driver-setup.md) decides. | The cause, and what the user must fix when it persists. |

When the class is unclear between `product bug` and `test case defect`, compare the expect line with the cited spec
text: a faithful quote makes it a `product bug`; a misquote makes it a `test case defect`.

### Evidence for the class

For each step, record the app's failed requests (status 400 or higher, or no response, with the URL masked as the
report rules say) and the page's uncaught errors next to its console errors, or `n/a (driver)` when the driver cannot
read them. A 5xx response from the app's own API at the failing step is never `test drift`; with `n/a (driver)`,
`test drift` needs the runner's error to show a locator failure.

In `--regression`, the runner's error line and the last lines of its call log are evidence for the class too. When
`npx --no --prefix <e2e_root> playwright trace --help` works, also read the failing test's trace (the "Regression
flags" of [`codegen-file-rules.md`](codegen-file-rules.md) write it) from `evidence/trace-<TC-ID>/`, as the setup doc
[`driver-setup.md`](driver-setup.md) says: its actions, errors and requests. Otherwise the report says the trace was not
read.

These decide the class only. The runner's `received` value, a trace, a request or a console line is never the source
of an expected result. The trace stays in `evidence/`; quote from it only what the report rules allow.

## Regression outcomes (`--regression`)

A test whose `// tc:` header names a `retired` test case, or no test case of `testcases.md`, gets no evidence run and
no outcome below, passing or failing: report it under `retired test case` with its path, touch no file, and suggest
that the user delete it from `e2e_root`. The run uses `--retries=0`: a test that fails once is failing; a pass on a
retry never counts. Each other failing `.spec.ts` test is first run again as its test case in evidence mode. A test
case that carries `re-record` then goes straight to the table. Otherwise, when that run does not show the failure,
run the file alone for diagnosis, with `--workers=1 --retries=0`, the runner settings and
its own `--output` (for example `<run folder>/evidence/test-results-diag`), keeping the main run's traces. Passing alone
makes it `test data or state`, and a fix holds only when the file then passes the regression command with its usual
workers and, like the diagnosis run, an `--output` of its own. Failing alone, the runner's error line decides before
the table: an assertion whose error shows a received value or state other than the expect line is a `product bug`,
final, with frequency `fails <failed runs>/<all runs>` over the regression, evidence and diagnosis runs (for example
`fails 2/3`). Any other failure, such as no element found or several found, goes on to the table. Then:

| Evidence run shows | Outcome | Action |
|---|---|---|
| The app does what every expect line says, the runner's error is a locator failure, and the test case has no `re-record` | `test drift` | Fix the locator, also one an `expect` targets (never its matcher or expected value, nor one whose element was found with a wrong value or state), or the wait in the file under the codegen stability rules, `--repeat-each` included. When a small fix does not hold, set the `re-record` flag on the test case and report it. |
| The app does what every expect line says, and the test case carries `re-record` | `stale recording` | The file predates the revised test case. Keep or set `re-record`, touch no locator, and suggest `--codegen`. |
| A data or state problem | `test data or state` | Fix the data as in the table above. |
| The app differs, and a source cited by the test case moved since the `source_spec_rev` of `testcases.md` | `spec changed` | Touch no assertion. Suggest `/tdk-test-e2e-testcase <SOURCE_SPEC>` (update mode) first, then re-recording with `--codegen`. |
| The app differs otherwise, whether the test case carries `re-record` or not | `product bug` | Touch no assertion. Route as in the failure classes table; a misquoted expect line makes it a `test case defect` instead. |
| The environment failed | `environment` | Record the cause. |

Every `test.skip`, `test.fixme`, `test.fail`, `test.only`, `.skip(`, `.fixme(`, `.fail(` and `.only(` in the ticket's
`.spec.ts` files is reported as a finding, whatever its git state, and so is every test of the ticket that the runner
lists as skipped. A `fail` marker matters as much: the runner counts a test that fails as expected as passed. The diff
against the last commit of the `e2e_root` repository, plus untracked files, only says which ones are new. None is ever
accepted silently, and the run never adds one.
