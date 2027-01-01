# Review and Fix Loop (`--loop`)

Load only when `LOOP` is true. The loop implements the phases, reviews the result, appends a fix phase for every group that the review and the judge agree on, and implements again. Round 3 reviews and appends nothing, so one session appends at most twice. Follow `references/fix-loop.md` of the `tdk-judge` skill, gate `review`: it owns which findings are confirmed, which ones always go to the user, the round limit, and the final report.

Before any mutation, check that `tdk-judge`, `/tdk-review`, and `/tdk-plan` are in the live skill catalog, and STOP naming what is missing. Then read **Loop Log** below and settle the round count. `LOOP` holds only in the session where the user started it. The loop never commits.

## One round

1. **Implement.** Run the remaining phases in the mode the flags chose, from Step 0.memory on, so the memory gate, F3 recovery, and routing are checked again after each append.
   - Run Step 6A, under its own skip conditions, the first time this session implements a phase, also when the loop started at step 2: `GIT_MAP` lives only in the session. After that, run it again only when an appended phase touches a repository with no realized row.
   - Print neither the Completion Summary nor the closing next step of `parallel-phase-orchestration.md`, and leave the evidence line and the tracker handoff for **End**.
   - Every row is `done`, `skipped`, or `cancelled`, and at least one is `done`: go on to step 2, also when Step 2 of `project-and-phase-contract.md` would STOP on `done`.
   - A phase fails, or a row stays `blocked` or `todo`: stop the loop. A failed phase takes the existing failure path of `phase-execution.md`, counsel and recovery line included.
2. **Review.** Invoke `/tdk-review {TASK_ID} --judge` in standard mode, as a review that the loop called: its Step 5 returns here. Its judge consult is the only one of the round, so do not ask again. Name the findings that already wait for the user, the ones the user skipped, and the ones an earlier round fixed, in the conversation, by content, never in the arguments, where they would become focus text. The review may report them again, but they are not sent. A review that STOPs, or a `blocked` report, stops the loop.
3. **Confirm the earlier fixes, then group the findings.** From round 2 on, give every finding under Fixed in the rows of this session its status, as **Confirming earlier fixes** of `fix-loop.md` says. Read what it asked for in the report that its row names. Then put every `critical` and `high` finding in `confirmed` or `left for you`. The review gate does not send `medium` and `low` findings, so they stay **Not sent to the judge**, except the ones that step 4 leaves for the user.
4. **Choose the fix groups.** Keep a `G<k>` of the report only when all of these hold:
   - it has at least one `critical` or `high` finding, and all of those are `confirmed`;
   - it does not depend on a group that is not kept.

   The `critical` and `high` findings of every other group are `left for you`, with that reason when they were `confirmed` themselves. The `medium` and `low` findings of a kept group are fixed with it, so list them under **Fixed without asking** as well, marked `fixed with its group`. The exception is a finding that is sensitive, or that `fix-loop.md` leaves for the user whatever its severity, because it came back after a fix, still waits, or was skipped by the user: never fix it with its group. Hand over the finding IDs to keep without it, and list it under **Left for you** with that reason and `—` for the judge. When the `confirmed` findings cannot be fixed without it, do not keep the group.

   In round 3, choose the groups the same way, then go to **End** without steps 5 and 6. The `critical` and `high` findings of a group that would be kept are `left for you`, because the rounds are used up. List the `medium` and `low` findings that would be fixed with it under that group, without a number of their own.
5. **Append.** Invoke `/tdk-plan {TASK_ID} "reviews/<file>"` with the kept groups and, when a finding is left out, the IDs to keep, under **Append called by the loop** in its `handle-existing-plan.md`. Never pass `--fast`, because that skips the memory check.
6. **Log.** Write the `## Loop Log` row before anything else runs. Write it whenever phases were appended, also when a later step of `/tdk-plan` stops the loop. Then go back to step 1.

Stop when no group is kept or nothing was appended, and write nothing to `plan.md` for that round: a write after a clean review makes `/tdk-status` treat that review as stale. Round 3 always stops this way, whatever it found.

**Judge unavailable.** Append nothing. In round 1, print no loop report: print the phase counts, then what Step 5 of `/tdk-review` prints up to its Ready line, with the unavailable result and the fallback that the review handed back, then the next step, the evidence line and the tracker handoff once. In a later round, the `critical` and `high` findings of this review are `left for you`, and **End** follows.

## Loop Log

`/tdk-implement --loop` is the only writer of this section. Add it at the end of `plan.md`; when it already exists, edit it in place:

```markdown
## Loop Log

### Loop Session <n> — <ISO8601>

| Round | Review | Fixed | Left for the user |
|---|---|---|---|
| 1 | reviews/<file>.md | F1, F3 (phase 05) | F2: <title>, judge differs |
```

A finding of an older report that is `still open` goes in the last column with that report: `reviews/<older file>.md F1: <title>, still open: <what is missing>`.

Escape and clean every cell as the other tables of `plan.md`, and copy no evidence.

**Resume.** Read the last session at the start. Only numbered rows count as rounds.

- It is closed when its last row is a `reply` row. Otherwise it is open when a phase named in its last row is not `done`, `skipped`, or `cancelled`, or when it has fewer than 3 rows and no report with `scope: full` is newer than the one in its last row.
- Open: continue its round count. With <r> rows, the next review is round <r> + 1. An older version could write 3 rows: then only step 1 is left. When it succeeds, **End** follows with the loop report: every fix of the session is `not checked`, and the report names the command that reviews again.
- Closed, or no session: the first append starts a new session with the next number.
- Points in the last column of any session stay `left for you`, also when the session is closed or a later review does not raise them again, until a later phase covers them. Take their detail from the report that the row, or the cell itself, names. A point marked `skipped` is not listed again on its own: only when a later review raises it, and then with that earlier decision.

## Questions that still come up

The loop answers none of these for the user:

- the project root or task ID, when it cannot be determined;
- the memory gate, F3 recovery, routing drift, the spike decision, and branch preflight;
- a test gate command that needs approval;
- a review of more than 24 invocations;
- a question in the steps that `/tdk-plan` keeps in this mode. After the answer, the rest of the append still runs, the memory check included, and then the loop ends. A STOP there ends the loop at once. Phases that were appended validly stay in the plan.

## End

However the loop stops, print one message once a review has run, except in round 1 with no judge. After a failed phase it follows the failure report and its recovery line. A stop in step 1 before the first review prints only the existing failure or blocked output, plus the points that wait from an earlier session and line 3 below.

1. The Phases executed and skipped counts of the Completion Summary, for the whole run.
2. The loop report of `fix-loop.md`. Number the points left for the user `P1` to `Pn` across all rounds, each with its report and finding ID (`reviews/<file>.md` F2). The command that reviews again is `/tdk-review {TASK_ID}`.
3. When a phase was left `in_progress`: `After recovery, /tdk-implement {TASK_ID} {RERUN_FLAGS} runs the loop again.`
4. When points are left, the reply line: `Reply: fix P1 P3 · skip P2 · stop`.
5. The next step, the evidence line and the tracker handoff, as in the Completion Summary, once for the whole run. The next step applies when the user does not reply.

Read the reply once:

- `fix` appends phases for the named points, through **Append called by the loop**, one call per report, and hands over the finding IDs to keep in each group. A point left because the rounds were used up takes along the `medium` and `low` findings listed under its group. For a `still open` point, hand over its own report and ID, that it is `still open`, and what is missing. A point whose group depends on work that is neither named nor planned is not appended: say which dependency is missing. Print `/tdk-implement {TASK_ID} {RERUN_FLAGS}`. Do not implement: that is a new run of the user.
- `fix` and `skip` add one row per report with `reply` in the Round cell: the appended points under Fixed, the skipped ones in the last column as `F2: <title>, skipped by the user`. Take both out of the last column of the earlier rows. Start a session when there is none. Write the skipped points before the append is called, so a STOP in `/tdk-plan` cannot lose them. A `skip` alone makes `/tdk-status` ask for a new review, which is right: that review still has open findings.
- With only `stop`, write nothing. Points that are not mentioned stay as they are.
- A general reply such as `yes` or `ok` names no point. Ask once which ones to fix.
