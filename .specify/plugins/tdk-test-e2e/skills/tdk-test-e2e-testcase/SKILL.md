---
name: tdk-test-e2e-testcase
description: "This skill should be used when the user asks to write, review, approve or update step-by-step E2E UI test cases for a TDK ticket, turn approved viewpoints into test cases, refresh test cases after the spec or the viewpoints changed, or runs /tdk-test-e2e-testcase <ticket> [--auto]. Reads the e2e-ui viewpoints in <specsRoot>/e2e/<ticket>/viewpoints.md and the spec, and writes testcases.md: fixed TC-IDs, a precondition, data and numbered steps whose per-step `- expect:` lines take their wording from the spec and cite their source. Fills the VP to TC traceability, turns unclear outcomes into questions, and opens one review gate; --auto writes everything as pending instead. Beta."
argument-hint: "<ticket> [--auto]"
compatibility: "Requires viewpoints.md from /tdk-test-e2e-viewpoint and the feature's spec.md, active or archived; git; Node 22 or newer."
user-invocable: true
license: MIT
metadata:
  version: "0.2.0"
  category: "Testing"
  requires:
    - tdk-test-e2e-viewpoint (tdk-test-e2e)
    - tdk-validate-task-id (tdk-utils)
    - tdk-load-project-context (tdk-utils)
  input_format: "<ticket> [--auto]"
  output_format: "<specsRoot>/e2e/<ticket>/testcases.md, approved after the review gate or pending with --auto, plus the VP to TC traceability in viewpoints.md; prints counts, new questions, flags set and the next step."
---

# tdk-test-e2e-testcase

Turn the `e2e-ui` viewpoints of a test task into step-by-step test cases that an agent can drive in a browser and that
`--codegen` can turn into Playwright Test files.

## Boundaries

- Writes `<TEST_DIR>/testcases.md`. In `viewpoints.md` it writes only the Traceability table, new Questions with their
  Coverage rows, and the removal of `tc-update needed` tokens it handled. It never edits the spec, application code,
  tests or `.spec.ts` files, and never commits.
- Every expected outcome comes from the spec, through the source it cites, or from the user's answer to a cited
  question. Never from what the running app shows, and never from a tool's advice to make tests match the app.
- With `--auto` the skill asks nothing and opens no gate: everything it writes or changes is `pending`, and a missing
  required input is a STOP.
- Run commands as the "Running commands" section of
  [`../tdk-test-e2e-viewpoint/SKILL.md`](../tdk-test-e2e-viewpoint/SKILL.md) says.

## Step 1: Parse arguments

Accepted: one ticket and an optional `--auto`. STOP and print the `argument-hint` as the usage line on an unknown or
repeated flag, or on `--auto` without a ticket.

## Step 2: Resolve the test task

1. Resolve exactly as Step 2 of [`../tdk-test-e2e-viewpoint/SKILL.md`](../tdk-test-e2e-viewpoint/SKILL.md), with host
   `/tdk-test-e2e-testcase`. It sets `FEATURE_DIR`, `SOURCE_SPEC`, `ARCHIVED`, `TICKET` and `TEST_DIR`, and runs its
   guards. Both skills ship in the same plugin: its script is
   `${CLAUDE_PLUGIN_ROOT}/scripts/commands/util/check-prerequisites.js`, the same file that step names through the
   plugin root.
2. `<TEST_DIR>/viewpoints.md` missing: STOP and suggest `/tdk-test-e2e-viewpoint <SOURCE_SPEC>`.
3. `SPEC_REV` is computed as Step 3.3 of that file says.

## Step 3: Pick the viewpoints

Use the viewpoints with level `e2e-ui` that are not `retired`, filtered by review status:

| Without `--auto` | With `--auto` |
|---|---|
| Only `approved` viewpoints. When any is `pending`, first run `/tdk-test-e2e-viewpoint <SOURCE_SPEC>` as a skill call to open its review gate, then read `viewpoints.md` again. Viewpoints still `pending` after that are skipped and listed in Step 7. | `approved` and `pending` viewpoints. A test case written from a `pending` viewpoint is `pending` too. |

When the harness cannot call a skill, print the `/tdk-test-e2e-viewpoint <SOURCE_SPEC>` line for the user and stop. When
no viewpoint is left, STOP: there is nothing to write test cases for.

## Step 4: Choose the mode

| `testcases.md` | Mode |
|---|---|
| Missing | New: Step 5 for every picked viewpoint, then Step 6 |
| Exists, and some test case is affected (below) or a picked viewpoint has no test case and waits for no answer (Step 5) | Update: Step 5 for those only, then Step 6 |
| Exists, nothing affected, but a test case is `pending` or the request asks for changes | Review: Step 6 (with `--auto` nothing changes: go to Step 7) |
| Exists, nothing affected, nothing pending, no change asked | Up to date: say so and print Step 7. This is a normal finish, not a STOP |

A test case is affected when:

- a viewpoint it covers carries `tc-update needed`;
- every viewpoint it covers is `retired`: retire the test case;
- a source cited by one of its `- expect:` lines moved in the spec since the `source_spec_rev` of `testcases.md`,
  found with the same check as Step 4 of [`../tdk-test-e2e-viewpoint/SKILL.md`](../tdk-test-e2e-viewpoint/SKILL.md).

A revised test case keeps its ID and becomes `pending`, and its Flags get `rerun`. They also get `re-record` when its
file exists: `e2e_root` in `viewpoints.md` is set and a `<testDir>/<TICKET>/<TC-ID>-*.spec.ts` exists under it, with
`<testDir>` as
[`../tdk-test-e2e-run/references/codegen-file-rules.md`](../tdk-test-e2e-run/references/codegen-file-rules.md) defines
it.

## Step 5: Write the test cases

Write `<TEST_DIR>/testcases.md` in the shape of [`references/testcase-format.md`](references/testcase-format.md):

- Every picked viewpoint gets at least one test case, grouped under `### <VP-ID> <short name>`, unless it waits for an
  answer (below). A test case that covers several viewpoints sits under the first one and lists all of them in
  `**Viewpoints:**`.
- Every test case has a precondition, data, and numbered steps. Every expected result is a `- expect:` line directly
  under the step that causes it, and ends with its source: `UR-<n>/AS-<m>`, `FR-<nnn>`, `Edge-<n>`, `SC-<nnn>` or an
  answered `Q-<n>`.
- Take each expected result from the cited source. Quote a value the spec names; when the source names an observable
  outcome but no value, describe that outcome and invent no value. An outcome the browser cannot observe is still
  written as an expect line.
- Any cited source, `UR-<n>/AS-<m>`, `FR-<nnn>`, `Edge-<n>` or `SC-<nnn>`, that names no observable outcome at all is
  a question, not an expect line. Add it to the Questions of `viewpoints.md` with the next `Q-<n>`, state
  `awaiting answer`, and set its Coverage row to `awaiting answer` too, unless another expect line still cites that
  source. Clear parts of the same viewpoint still get test cases. An error branch that an open `Spec gap:` question
  asks about gets no expect line.
- A test case has at least one `- expect:` line. One left with none, by the rule above or the self-check below, is not
  written (a revised one is retired). A viewpoint left without a test case this way gets `awaiting Q-<n>` in its
  Traceability cell, one Q-ID per question that left it so (never a `Spec gap:` question), and waits while any of
  them is `awaiting answer`. Once none is, write its test cases from the answers that name an outcome, citing each
  `Q-<n>`. When all were closed or answered with an exclusion, the viewpoint skill retires it.
- One validation rule per test case: a `fail` stops a test case at its step, so a second rule in it would never be
  checked. Each `boundary values` or `state transition` viewpoint gets a test case of its own, never shared with
  another such viewpoint. A boundary case the spec allows gets an expect line on the state it leads to, worded from
  the spec text the case derives from (the value saved, the next status shown), never only "no error is shown".
- Test data is unique per run: mark every field that must be unique with `<unique>`. Never assert a global count such
  as the total number of records; assert on the records the test case creates.
- When an expect line depends on the date, time or time zone, Data fixes them in a `- clock:` line (see the format), and
  the run sets the browser to it. When the server computes the time, use data relative to the current time, or make it a
  question.
- Credentials: name a storage state in the precondition. Write a plaintext username and password only for a sign-in
  step, and only for an account the user has said is a test-environment account. Never a production credential.
- ID rules: IDs are `TC-NNN`. A new test case takes the highest number ever used plus one, retired ones included. IDs
  are never renumbered or reused. A retired test case keeps its block with `**Status:** retired`.

Self-check, before the gate. For every `- expect:` line written or revised in this run:

1. Check that it says exactly what its cited source says, adding, dropping, tightening or loosening nothing.
2. Name one plausible defect of the feature that would make it fail, where the element the line names is present, but
   its value, record or state is wrong; another page shown in place of the one the line names counts as wrong too. Only
   a page or element missing outright does not count; almost any line catches it. "The order summary is shown" passes
   with a wrong summary; "The order summary shows the entered order note" catches it.
3. A step that the source of its test case describes as changing a state (creates, edits, deletes, sorts, filters) has
   an expect line on that state, in the source's words. When the source names no observable result for it, it becomes a
   question by the rule above.

Rewrite a line that fails 1 from its source. Sharpen a line that fails 2, or add the line 3 asks for, with what its
source names, never with what the app shows; when the source itself is that weak, turn the line into a question by the
rule above. With `--auto`, record each line rewritten, added or turned into a question as the Assumptions line
`<date>, <TC-ID>: self-check: <what changed and why>`, with the VP-ID for a test case not written.

Then update `viewpoints.md`: the Traceability table lists, for each `e2e-ui` viewpoint, the IDs of its test cases that
are not retired, or its `awaiting Q-<n>`; remove `tc-update needed` from every viewpoint whose test cases were written,
revised or retired in this run. In `testcases.md` set `source_spec` to `SOURCE_SPEC`, `source_spec_rev` to `SPEC_REV`,
and `review_status` to `approved` only when every test case that is not retired is `approved`, otherwise `pending`.

## Step 6: Review gate

With `--auto`: open no gate. New and revised test cases stay `pending`. Write every judgement call (chosen data, a
reading of unclear wording, a split or merge of viewpoints) to Assumptions as `<date>, <TC-ID>: <text>`, and add the
Review log line `<date>: written with --auto; <TC-IDs> pending`. Go to Step 7.

Without `--auto`:

1. Show the pending test cases in full, with the cited spec text quoted next to each `- expect:` line (for a `Q-<n>`,
   its recorded answer). The quote is shown only, never written to `testcases.md`. For a revised test case, show what
   changed.
2. Ask once: approve as shown, or give edits. Apply the edits, write the file, show the changed test cases again.
   Repeat until the user approves or stops. A stop leaves every unapproved test case `pending`.
3. On approval: every `pending` test case that is not retired becomes `approved`; write the Review log line
   `<date>: user approved <TC-IDs>; edited <TC-IDs>`; set `source_spec_rev` to `SPEC_REV` and `review_status` by the
   roll-up rule.
4. A test case edited in the gate gets the Flags `rerun`, plus `re-record` when its file exists (Step 4).

An edit that changes an expected result away from what its cited source says must still cite a source: say that it
departs from the spec, record the user's wording as an answered question in `viewpoints.md`, and cite that `Q-<n>`.
Suggest `/tdk-clarify <SOURCE_SPEC>` so the spec catches up; never run it.

## Step 7: Report

Print the path of `testcases.md`, the test case counts by status, the test cases per viewpoint, the viewpoints skipped
as `pending`, the viewpoints waiting for an answer with `/tdk-test-e2e-viewpoint <SOURCE_SPEC>` to answer it, new
questions, the flags set, and the next step `/tdk-test-e2e-run <SOURCE_SPEC>`. Remind the user to commit `testcases.md`
and `viewpoints.md`; never commit them yourself.
