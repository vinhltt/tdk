---
name: tdk-test-e2e-a2z
description: "This skill should be used when the user asks to test an implemented TDK feature end to end without supervision, run the whole E2E test flow from A to Z, get automated UI tests right after implementing, re-test a ticket after a fix in one go, or runs /tdk-test-e2e-a2z <ticket> [--priority P1|P2|P3]. Asks every question once in a preflight, then runs /tdk-test-e2e-viewpoint, /tdk-test-e2e-testcase and /tdk-test-e2e-run with --auto, records Playwright tests only for test cases that passed, up to the --priority level (P1 by default), when the codegen conditions hold, and puts an Awaiting your review list at the top of the run report. Everything it writes stays pending until the user reviews it. Beta."
argument-hint: "<ticket> [--priority P1|P2|P3]"
compatibility: "Requires what /tdk-test-e2e-run needs for its evidence mode; codegen and regression run only when their conditions hold. Example drivers and install commands: ../tdk-test-e2e-run/references/driver-setup.md."
user-invocable: true
license: MIT
metadata:
  version: "0.2.0"
  category: "Testing"
  requires:
    - tdk-test-e2e-viewpoint (tdk-test-e2e)
    - tdk-test-e2e-testcase (tdk-test-e2e)
    - tdk-test-e2e-run (tdk-test-e2e)
  input_format: "<ticket> [--priority P1|P2|P3]"
  output_format: "viewpoints.md and testcases.md marked pending, one or more run reports under <specsRoot>/e2e/<ticket>/runs/, .spec.ts files for passing test cases when codegen ran; the first run report opens with Awaiting your review."
---

# tdk-test-e2e-a2z

Run the whole E2E test flow for one ticket without supervision, right after implementing, and leave the review for
later. This skill is only a sequence: it holds the preflight and the run order. Every rule, format and guard belongs to
the skills it calls and stays in force under `--auto`: expected results never change to make a test pass, application
code is never edited, no production credential is used, no `skip`, `fixme`, `fail` or `only` marker is accepted
silently, and nothing is installed.

## Step 1: Parse arguments

Accepted: exactly one ticket and, as the only flag, `--priority` followed by `P1`, `P2` or `P3`; the level is `P1`
without it. Otherwise STOP and print the `argument-hint` as the usage line.

## Step 2: Preflight

This is the only point where the skill asks anything. Collect every open question first, ask them all in one batch,
and start nothing before the answers.

1. Resolve the ticket and check the feature exactly as Steps 2 and 3 of
   [`../tdk-test-e2e-viewpoint/SKILL.md`](../tdk-test-e2e-viewpoint/SKILL.md) say, with host `/tdk-test-e2e-a2z`. Put
   any question they would ask into the batch. A feature with no `done` phase is a STOP; a missing passing review is a
   warning only.
2. Resolve the evidence items of Step 3 of [`../tdk-test-e2e-run/SKILL.md`](../tdk-test-e2e-run/SKILL.md) in the order
   it gives: the driver and its capabilities, the base URL, and sign-in. Check the driver's capabilities from its
   description only, without acting through it: no run folder exists yet to hold its output. For sign-in, for each
   precondition role (for a new test task, each signed-in role the spec needs) that the config's storage state does not
   serve, ask for a storage state file, a test-environment account, or confirmation that no sign-in is needed. When the
   spec describes signing in, also ask for one test-environment account per role that the Data of the sign-in test cases
   names, or, for a new test task, per role that the spec's sign-in scenarios need (for example a valid account and a
   locked one). A role left without an account makes its test cases `blocked`; it does not stop the run.
3. Resolve every codegen and regression item and capability of the same step: `e2e_root`, `@playwright/test` and its
   browsers there, the Playwright project and the runner's base URL ("Runner settings" in
   [`../tdk-test-e2e-run/references/codegen-file-rules.md`](../tdk-test-e2e-run/references/codegen-file-rules.md)), a
   driver with the evidence capabilities whose accessibility snapshot shows roles and names, plus reading an element's
   attribute by its snapshot reference (to read test ids) and opening a session of its own that loads a given storage
   state, with no Playwright version rule, and, when a precondition needs a signed-in user, a storage state or
   a setup project that signs in from its environment. When such a storage state or setup project exists, a precondition
   role that it does not serve is not a missing codegen condition: in codegen its test cases are `blocked` and not
   recorded. A test-environment account alone still serves the test cases whose steps are the sign-in itself. A
   `playwright.config.*` found in the project is only a proposal for `e2e_root` (and its base URL): put its confirmation
   in the batch, listing every config found when there are several. That confirmation counts as a path the user gave in
   this session. The questions of the runner settings go in the batch too: which project, and, when the runner cannot
   use the user's URL, the base URL question in its a2z form, with three answers: use the config's URL for every mode;
   evidence only, at your URL; or stop.
4. Put each missing item in the batch:
   - A missing evidence item that the answer does not supply ends the run: STOP. A sign-in role, for a precondition
     or for sign-in steps, left without a source only makes its test cases `blocked`.
   - A missing codegen condition is one question: continue without codegen, or stop. "Continue" makes the missing
     condition the codegen skip reason.
   - A declined runner setting, the project or the URL ("evidence only"), is the skip reason of both codegen and
     regression.
   - A missing driver capability or Playwright install comes with the matching install suggestion from the setup doc
     [`../tdk-test-e2e-run/references/driver-setup.md`](../tdk-test-e2e-run/references/driver-setup.md). Never install
     anything. When the user installs and says so, check that item once more.
   - The browser follows "Browser and session" of the setup doc: when the declared driver drives only the user's
     everyday browser and none was named, ask "use that browser, or stop"; when its own browser keeps a profile on
     disk, ask whether its in-memory mode is on and, for "off", "use that browser, or stop". When the user chose their
     own browser, say that the run will not wait for a sign-in or sign-out by hand: a test case that needs another
     sign-in state is `blocked`.
5. Show each base URL the run lines will use (evidence, runner) and its source, masked and worded as the report rules of
   [`../tdk-test-e2e-run/references/run-report-template.md`](../tdk-test-e2e-run/references/run-report-template.md)
   say (`base_url_source`), even when nothing is asked about it. Step 3 of the run skill decides when a URL is a STOP.
6. After the answers, ask nothing more. The called skills run with `--auto` and find the answers in this session.

## Step 3: Run order

Run each line as a skill call, in order, and wait for each to finish. `<SOURCE_SPEC>` is the `<folder>/<ticket>`
resolved in Step 2, and `<LEVEL>` the level of Step 1. Only the codegen line takes `--priority`.

New test task (`<TEST_DIR>/viewpoints.md` did not exist at preflight):

1. `/tdk-test-e2e-viewpoint <SOURCE_SPEC> --auto`
2. `/tdk-test-e2e-testcase <SOURCE_SPEC> --auto`
3. `/tdk-test-e2e-run <SOURCE_SPEC> --auto`
4. `/tdk-test-e2e-run <SOURCE_SPEC> --codegen --priority <LEVEL> --auto`, unless codegen is skipped or line 3 gave no
   `pass`. The run skill records only test cases within the level whose latest verdict is `pass`.

Existing test task (fix or further implementation since the last run). Nothing is rebuilt from scratch:

1. `/tdk-test-e2e-viewpoint <SOURCE_SPEC> --auto`: its update mode marks what the spec diff affects.
2. `/tdk-test-e2e-testcase <SOURCE_SPEC> --auto`: its update mode revises the affected test cases and flags them.
3. When the ticket has `.spec.ts` files in `e2e_root`, Playwright is ready there and regression is not skipped:
   `/tdk-test-e2e-run <SOURCE_SPEC> --regression --auto`, then `/tdk-test-e2e-run <SOURCE_SPEC> --auto --tc <IDs>` for
   the test cases that are new (no verdict in any report) or carry `rerun`, never a `retired` one, when there are any.
   Otherwise `/tdk-test-e2e-run <SOURCE_SPEC> --auto` for every test case.
4. `/tdk-test-e2e-run <SOURCE_SPEC> --codegen --priority <LEVEL> --auto`, unless codegen is skipped. Of the test cases
   whose latest verdict is `pass`, it records those with no file within the level and those with a file that carry
   `re-record`.

The a2z run report is the report written by the first run line of this a2z run.

When the harness cannot call a skill, print the remaining lines in order for the user and stop.

## Step 4: Stops inside the sequence

- A line that finishes as "Up to date" did not STOP: continue with the next line.
- A STOP from the viewpoint line, the testcase line or the first run line ends the sequence. Go to Step 5 with what
  exists, and report the STOP.
- A STOP from a later run line is the reason that line was skipped. Record it and continue.
- Install suggestions belong to the preflight only. A later STOP about a missing capability is recorded as a skip
  reason that points to the preflight, without repeating the suggestion and without asking.

## Step 5: Awaiting your review

Write the `## Awaiting your review` section directly under the title of the a2z run report, in the shape the
[`../tdk-test-e2e-run/references/run-report-template.md`](../tdk-test-e2e-run/references/run-report-template.md)
template gives. It lists:

- the pending viewpoints and test cases;
- the Assumptions lines this a2z run added to `viewpoints.md` and `testcases.md`, `self-check:` lines included;
- the open questions on unclear outcomes and the spec-gap questions (Question cell starting with `Spec gap:`);
- the `partial` and `unverified` test cases;
- the failed and blocked test cases with their class, and the proposed test case fixes with their diff;
- the skip reason of codegen and of regression, or their reports, and the test cases the codegen report left out by
  the level whose latest verdict is `pass`, with `/tdk-test-e2e-run <SOURCE_SPEC> --codegen --priority <level>`,
  `<level>` being the lowest priority among them;
- the other run reports of this a2z run.

When no run report exists because the sequence stopped early, print the list in the reply instead.

## Step 6: Report

Print the path of the a2z run report and its Awaiting your review list. Then say how to review:
`/tdk-test-e2e-viewpoint <SOURCE_SPEC>` and `/tdk-test-e2e-testcase <SOURCE_SPEC>`, run without `--auto`, open their
review gates on the pending items; test cases edited there are flagged to run and record again, and the next
`/tdk-test-e2e-a2z <SOURCE_SPEC>` does that. Remind the user to commit the test task and the test files, or, when `e2e_root` is not a git repository, to keep
the test files together and put them under version control when they want; never commit them yourself.
