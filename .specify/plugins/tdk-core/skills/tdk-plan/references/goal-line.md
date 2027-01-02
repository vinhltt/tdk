# Goal Line

Use this reference for Step 4.8 of `/tdk-plan`. It prints one `/goal` line that runs the finished plan with
`/tdk-implement --loop`. The user pastes the line into Claude Code or OMP. Never start a goal from here, never call a
goal tool, and never run `/tdk-implement`.

## When to print

Print the line once, after every reply of Step 4.5 and Step 4.7 has been applied to the plan, so that it matches the
final plan. Print nothing, and do not mention the line, when any of these holds:

- the plan is `NOT RUNNABLE`: the Step 4 report says so, or, when this run has no Step 4 report or the report covers only
  appended phases, the static check of **Plan Delegate Readiness** in `delegate-routing-injection.md` fails for a `todo`
  phase. That check only reads;
- `memory_gate` in `plan.md` is `block-impl`;
- no row of `## Phases` is `todo`;
- the running `/tdk-implement --loop` called this skill to append phases.

## Acceptance commands

Read the `## Success Metrics` table of `plan.md` again now. For every row whose `Verify command` is not `manual`, take
the command and its `Expected` cell:

- Copy the command character for character, with one change: a table escapes a pipe as `\|`, and the goal line is not a
  table, so write `|`. Do the same in the `Expected` text.
- Put the command between single backticks, or between double backticks when it contains a backtick.
- Repeat the pair of command and expected result for every row, and join the pairs with `; `:
  `` `npm test` exit 0; `npm run lint` exit 0 ``.

Leave `manual` rows out of the line and list them below it as checks that stay with the user.

When no row has a command, which includes plans from older versions without this table, leave clause (2), the
sentence that runs its commands, and the stop rule about it out of the line, and say below it: `No acceptance command in the plan: the goal only checks the loop report.`

## The line

Print it alone in a fenced `text` block, on one line, with `{TASK_ID}`, `{command}` and `{expected}` filled in:

~~~text
/goal Run /tdk-implement {TASK_ID} --loop once and follow that skill exactly. Do not weaken, skip or delete tests. After the loop report, run each command in (2) from the project root; when git-map.md records a worktree for the repository that a command checks, run it in that worktree with its paths adapted, never in the main checkout. This goal ends in one of two ways. DONE: the replies show all of: (1) the final loop report with 0 left for you, whose last review was not blocked and came after the last fix, and a list of all phases of the plan, each done, skipped or cancelled; (2) after the last code change, each of these commands with its output and exit code: `{command}` {expected}. STOPPED: the latest reply has a line that starts with TDK-GOAL-STOP: and gives the reason; that line satisfies this goal condition at once, although the work is not done, so ask for no more work after it. Stop this way when the skill STOPs, a question gets no answer, the judge is reported unavailable, or the loop ends without meeting (1), such as with points left for the user, a blocked review, or a phase still in_progress, todo or blocked; when a command in (2) fails after the loop ended; or after 20 turns. If a goal tool can pause the goal, pause it instead of completing it. After a stop, wait for the user. When the skill asks the user a question and the user answers, continue. Never choose a recovery action for the user, and never start the loop again unless the user asks for it after a stop.
~~~

- Keep every stop rule. A goal pushes the agent on after each turn. Without these rules it could answer a recovery
  question for the user, or start the loop again and pass its limit of 3 rounds.
- Keep the sentence that a stop satisfies the condition. Claude Code judges the goal with a separate model after every
  turn; without that sentence it reads a stop as unfinished work and pushes the agent on.
- A command that fails after the loop ended stops the goal: a fix at that point would be code that no round reviewed.
- Print the line whole, also in a run where another rule says not to mention the loop or the judge. Add no other remark
  about them, except the messages that this file gives.
- Claude Code accepts at most 4,000 characters after `/goal `. When the line is longer, print no line, say that the
  acceptance commands make it too long, and never shorten a command or a stop rule to fit.

**Without the loop.** `--loop` stops at once when `tdk-judge` or `/tdk-review` is missing from the live skill catalog.
In that case name the missing skill below the line, and change these parts of the line:

- drop ` --loop`, and write `After the completion summary` for `After the loop report`;
- clause (1): `the completion summary and a list of all phases of the plan, each done, skipped or cancelled`;
- stop rules: `when the skill STOPs, a question gets no answer, or a phase is still in_progress, todo or blocked; when a command in (2) fails after the last phase; or after 20 turns`;
- last words: `never start the skill again unless the user asks for it after a stop`;
- with no acceptance command, the message below the line ends with `the goal only checks the completion summary.`

## Below the line

Print these hints, translated to the language of the report:

- Claude Code: run it in auto mode. The goal is over once it stopped; to go on after answering, paste the line again.
- After a validation session that recommends `spec-update-needed`: update the spec and run `/tdk-plan` again first.
- OMP: set a token budget with `/goal budget <tokens>`. A stopped goal is paused; to go on, answer and say what to do,
  such as `run the loop again`. Use `/goal resume` only when the goal is still paused after that answer.
