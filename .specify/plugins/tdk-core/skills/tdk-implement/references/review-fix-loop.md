# Review and Fix Loop (`--loop`)

Load only when `LOOP` is true. The loop implements the phases, reviews the result, appends a fix phase for every group that the review and the judge agree on, and implements again. Follow `references/fix-loop.md` of the `tdk-judge` skill, gate `review`: it owns which findings are confirmed, which ones always go to the user, the round limit, and the final report. When `tdk-judge`, `/tdk-review`, or `/tdk-plan` is not in the live skill catalog, STOP before any mutation and name what is missing.

`LOOP` holds only in the session where the user started it. The loop never commits.

## One round

1. **Implement.** Run the remaining phases in the mode the flags chose, from Step 0.memory on, so the memory gate, F3 recovery, and routing are checked again after each append. Run Step 6A again only when a phase touches a repository that has no realized `GIT_MAP` row. Do not print the Completion Summary.
   - Every row is `done`, `skipped`, or `cancelled`, and at least one is `done`: go straight to step 2, also when Step 2 of `project-and-phase-contract.md` would STOP on `done`.
   - A phase fails, or a row stays `blocked` or `todo`: stop the loop. A failed phase takes the existing failure path of `phase-execution.md`, counsel and recovery line included.
2. **Review.** Invoke `/tdk-review {TASK_ID} --judge` in standard mode, as a review that the loop called: its Step 5 returns here. Its judge consult is the only one of the round, so do not ask again. Name the findings that already wait for the user, by content: the review may report them again, but they are not sent. A review that STOPs, or a `blocked` report, stops the loop.
3. **Group the findings.** Put every `critical` and `high` finding in `confirmed` or `left for you`. The review gate does not send `medium` and `low` findings.
4. **Choose the fix groups.** Keep a `G<k>` of the report only when all of these hold:
   - it has at least one `critical` or `high` finding, and all of those are `confirmed`;
   - no finding in it, at any severity, is a sensitive point;
   - it does not depend on a group that is not kept.

   The `critical` and `high` findings of every other group are `left for you`, with that reason when they were `confirmed` themselves. The `medium` and `low` findings of a kept group are fixed with it, so list them under **Fixed without asking** as well, marked `fixed with its group`.
5. **Append.** Invoke `/tdk-plan {TASK_ID} "reviews/<file>"` with the kept groups, under **Append called by the loop** in its `handle-existing-plan.md`. Never pass `--fast`, because that skips the memory check.
6. **Log.** Write the `## Loop Log` row before anything else runs. Write it whenever phases were appended, also when a later step of `/tdk-plan` stops the loop. Then go back to step 1.

Stop when no group is kept or nothing was appended, and write nothing to `plan.md` for that round: a write after a clean review makes `/tdk-status` treat that review as stale. After the append of round 3, run step 1 once more and stop without another review.

When the judge is unavailable, append nothing. The review has already printed its own fallback. In round 1, finish like `/tdk-review` without the loop: print its Step 5 output, then the next step.

## Loop Log

`/tdk-implement --loop` is the only writer of this section. It is the last section of `plan.md`:

```markdown
## Loop Log

### Loop Session <n> — <ISO8601>

| Round | Review | Fixed | Left for the user |
|---|---|---|---|
| 1 | reviews/<file>.md | F1, F3 (phase 05) | F2: <title>, judge differs |
```

Escape and clean every cell as the other tables of `plan.md`, and copy no evidence.

**Resume.** At the start, read the last session. It is still open when a phase named in its last row is not `done`, `skipped`, or `cancelled`, or when it has fewer than 3 rows and no report with `scope: full` is newer than the one in its last row. Then continue its round count: with <r> rows, the next review is round <r> + 1, and with 3 rows only step 1 is left. Otherwise start a new session with the next number. The points left for the user in an open session stay `left for you`, and go into the final message even when a later review does not raise them again.

## Questions that still come up

The loop answers none of these for the user:

- the project root or task ID, when it cannot be determined;
- the memory gate, F3 recovery, routing drift, the spike decision, and branch preflight;
- a test gate command that needs approval;
- a review of more than 24 invocations;
- a question or STOP in the steps that `/tdk-plan` keeps in this mode, which also ends the loop. Phases that were appended validly stay in the plan.

## End

Print one message:

1. The Phases executed and skipped counts of the Completion Summary, for the whole run.
2. The loop report of `fix-loop.md`. Number the points left for the user `P1` to `Pn` across all rounds, each with its report and finding ID (`reviews/<file>.md` F2). The command that reviews again is `/tdk-review {TASK_ID}`.
3. When points are left, the reply line: `Reply: fix P1 P3 · skip P2 · stop`.
4. The next step and the tracker handoff, as in the Completion Summary, once for the whole run.

Read the reply once:

- `fix` appends phases for the groups that hold those points, through **Append called by the loop**, one call per report. When a group holds another point that the user did not name, say which one and append only what was named. Then add the row or cells to the `## Loop Log`, and print `/tdk-implement {TASK_ID} --loop`. Do not implement: that is a new run of the user.
- `skip` and points that are not mentioned stay in the report, unchanged. `stop` ends the run.
- A general reply such as `yes` or `ok` names no point. Ask once which ones to fix.
