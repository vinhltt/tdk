# Fix loop (`--loop`)

With `--loop`, `/tdk-implement`, `/tdk-clarify`, and `/tdk-plan --red-team|--validate` apply the points that the gate and the judge agree on, look again, and ask about everything else once, at the end. This file owns which points are confirmed, which ones always go to the user, the rounds, and the final report. Each command owns how a point is applied, what may be edited, where its state is written, and how the reply is read. Questions, thresholds, and flags stay in `decision-kinds.md` and `reading-and-recording.md`.

## One round

1. Find the points as the gate does without the loop. Leave out those that already wait for the user. A point that was fixed and comes back is not left out: it becomes `left for you`, without a new judge call (**Rounds**).
2. Consult the judge once, for every remaining point that the gate can send. A round is one gate run, so a partial result counts, and nothing is asked twice.
3. Put each point in one group (**Groups**).
4. Apply the confirmed points, and run the checks the command names.
5. Write the state of the round to disk before the next round starts, so an interrupted session can be read from there.

Between rounds, print one progress line and ask nothing. Hold the judge's output, also the Judge block, for the final report. The safety prompts a command keeps, which it lists itself, still ask.

## Groups

`left for you` always wins. When a rule here or in a command puts a point in `left for you`, no other rule applies it, also not with its group, through a twin, or by a default. The only exceptions are the ones this file names. A case that no rule covers is `left for you`.

| Group | When |
|---|---|
| `confirmed` | The row of its gate below holds in full, and the point is not sensitive |
| `left for you` | Every other point that needs a decision, also one the gate cannot send, such as a clarify question without options |
| Not sent | The gate never sends this kind of point and no decision is due now, such as a medium or low review finding |

| Gate | `confirmed` when |
|---|---|
| `review` | `Evidence holds?` reads yes and `Matters?` reads yes. A `missing` finding needs only `Matters?` |
| `red-team` | The judge picks `apply` without `low separation`, `Evidence holds?` reads yes, and `Matters?` does not read no |
| `clarify` | The judge picks the recommended option without `low separation` |
| `validate` | The question is under Both agree in `counsel-cross-check.md` |

Any other gate, such as `recovery` for a failed phase, has no `confirmed` points: it asks as usual, also inside a `--loop` run.

- A finding sent without an excerpt is never `confirmed`, whether it was sent with `excerpt: none` or, after redaction, with its claim only. A `missing` finding at the `review` gate is the one exception.
- These always mean `left for you`, also when the row of the gate seems to hold: `no answer` to any question asked about the point, `unsettled` on a question that must read yes, a judge that rejects the point, and two sides that differ.
- A judge that rejects a finding does not dismiss it. The finding goes to the user with both opinions.
- Before applying a `confirmed` point, compare it with every other point of the round and with those that already wait. Two `confirmed` points that ask for the same change are one edit. Two points that change the same passage in different ways are both `left for you`. When the same change is also asked for by a point that is `left for you`, whatever the reason, both are. One exception: a `security` persona or lens alone does not carry over. A confirmed point of another persona that is not sensitive by its own content is applied; the `security` point stays `left for you` and says which fix already covers it. The exception holds only between points of the same round: a point that matches one already waiting stays `left for you`, whoever raises it.

## Sensitive points

These are always `left for you`, also when both sides agree. Decide from the content of the point and its fix, not only from a label:

- it touches security, compliance, or scope;
- it comes from a `security` lens or persona;
- its question carries `(security)` or `(compliance)`, or the counsel marked it needs-human;
- its fix changes the spec, or adds behavior that the spec does not ask for, such as extra logging or a new option. Check the fix against the whole `spec.md` before applying it: the judge sees at most excerpts of it. The `clarify` gate is the one exception, because its answers are written to the spec by design.

## Rounds

- Run at most 3 rounds. Round 3 still applies its confirmed points, and then the loop stops.
- Stop earlier when a round has no `confirmed` point, when the judge is unavailable, or when a gate of the command stops.
- A point that was fixed and comes back in a later round is `left for you`. A point that is already `left for you` is not sent to the judge again.
- Both rules also hold across runs. A point is `left for you`, and is not sent to the judge, when a log on disk of the artifact it would change shows that the user rejected, deferred, skipped, or answered it differently, that the loop fixed it before, or that it still waits from an earlier run. Every such log counts, whichever command wrote it: for a plan, `## Red Team Review`, `## Validation Log`, and `## Loop Log`; for a spec, `## Clarifications` and `## 9`; for a review finding, `## Loop Log`. Name that earlier decision in the final report.
- Match points between rounds and runs by content, meaning the passage they target and what they ask for, never by ID or number.
- When the judge is unavailable, apply nothing in that round and keep the fixes of earlier rounds. In round 1, go on exactly as the command does without the loop, including the gate's own fallback, and print no loop report. In a later round, put the points of that round under `left for you` and print the one final report, with the unavailable result and any fallback once, after the groups.

## Final report

Print one message, after the last round:

```text
### Loop: <r> of 3 rounds · <a> fixed · <p> left for you
Stopped because: <reason>
Fixed without asking (<a>)
Left for you (<p>)
Not sent to the judge (<m>)
<record line of every round>
<caveat, once>
The fixes of the last round have not been reviewed again. Run <command>.
```

- **Fixed without asking:** for each point its title, what changed, where, and in which round. List every one, so the user can undo it.
- **Left for you:** for each point both opinions, why it needs the user, and what each choice changes. The opinion of the judge is its answers and probabilities. Never write a reason for the judge. When it gave no answer, or the point was not sent, write `—` for its opinion.
- **Not sent to the judge:** titles only, with where to read them.
- Leave out an empty group. Print the last line only when the last round changed something, with the command that reviews again.
- The command adds its reply instructions below the report and reads the reply by its own rules.
