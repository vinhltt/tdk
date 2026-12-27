# Fix loop (`--loop`)

With `--loop`, `/tdk-implement`, `/tdk-clarify`, and `/tdk-plan --red-team|--validate` apply the points that the gate and the judge agree on, look again, and ask about everything else once, at the end. This file owns which points are confirmed, which ones always go to the user, the rounds, and the final report. Each command owns how a point is applied, what may be edited, where its state is written, and how the reply is read. Questions, thresholds, and flags stay in `decision-kinds.md` and `reading-and-recording.md`.

## One round

1. Find the points as the gate does without the loop, and leave out those that an earlier round settled (**Rounds**).
2. Consult the judge once, for every remaining point that the gate can send. A round is one gate run, so a partial result counts, and nothing is asked twice.
3. Put each point in one group (**Groups**).
4. Apply the confirmed points, and run the checks the command names.
5. Write the state of the round to disk before the next round starts, so an interrupted session can be read from there.

Between rounds, print one progress line and ask nothing. Hold the judge's output for the final report. The safety prompts a command keeps, which it lists itself, still ask.

## Groups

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

- A finding sent without an excerpt is never `confirmed`: `excerpt: none`, or its claim only because the rest had to be redacted. A `missing` finding at the `review` gate is the one exception.
- `unsettled` on a question that must read yes, `no answer`, a judge that rejects the point, and two sides that differ all mean `left for you`.
- A judge that rejects a finding does not dismiss it. The finding goes to the user with both opinions.

## Sensitive points

These are always `left for you`, also when both sides agree. Decide from the content of the point and its fix, not only from a label:

- it touches security, compliance, or scope;
- it comes from a `security` lens or persona;
- its question carries `(security)` or `(compliance)`, or the counsel marked it needs-human;
- its fix changes the spec, or adds behavior that the spec does not ask for, such as extra logging or a new option. Check the fix against `spec.md` before applying it: the judge does not see the spec.

## Rounds

- Run at most 3 rounds. Round 3 still applies its confirmed points, and then the loop stops.
- Stop earlier when a round has no `confirmed` point, when the judge is unavailable, or when a gate of the command stops.
- A point that was fixed and comes back in a later round is `left for you`. A point that is already `left for you` is not sent to the judge again.
- Match points between rounds by content, meaning the passage they target and what they ask for, never by ID or number.
- When the judge is unavailable, apply nothing in that round and keep the fixes of earlier rounds. The command then asks as it does without the loop, including the gate's own fallback. When this happens in round 1, print no loop report.

## Final report

Print one message, after the last round:

```text
### Loop: <r> of 3 rounds · <a> fixed · <p> left for you
Stopped because: <reason>
Fixed without asking (<a>)
Left for you (<p>)
Not sent to the judge (<m>)
The fixes of the last round have not been reviewed again. Run <command>.
```

- **Fixed without asking:** for each point its title, what changed, where, and in which round. List every one, so the user can undo it.
- **Left for you:** for each point both opinions, why it needs the user, and what each choice changes. The opinion of the judge is its answers and probabilities. Never write a reason for the judge.
- **Not sent to the judge:** titles only, with where to read them.
- Leave out an empty group. Print the last line only when the last round changed something, with the command that reviews again.
- After the groups, print the record line of every round, then the caveat once.
- The command adds its reply instructions below the report and reads the reply by its own rules.
