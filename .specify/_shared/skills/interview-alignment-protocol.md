# Interview Alignment Protocol

Use this reference for opt-in `--interview` gates that check artifact alignment
before a command reports completion. The interview confirms that the generated
artifact says what the user intended; it is not user research, usability testing,
or a replacement for `/tdk-clarify`.

The calling skill names its must-settle items, its number of regular questions,
where its claims come from, and where each answer is written. Everything else is
defined here.

## Question Budget

Ask 3-6 questions, or the narrower number the calling skill sets. Must-settle
items do not count toward it. Each question must point at a concrete claim
already written in the artifact set.

Use a mix of:

- teach-back: ask the user to restate the artifact's main claim in their words.
- challenge: ask what claim, omission, or priority feels wrong.
- forced boundary: ask the user to choose which side of a documented boundary is
  correct.
- contradiction probe: ask about a likely conflict between two artifact claims.

## Claim Map

Before asking, build a short internal claim map from the artifact sections the
command owns. Prefer claims that would materially affect scope, requirements,
success criteria, risk, or readiness. Never ask again about a claim the artifact
marks as confirmed by the user.

## Turns

Ask in plain chat messages, not through `AskUserQuestion`, and end the turn after
each message. Keep the answers in this session until the last one, then write the
artifacts once.

| Turn | Message | How the user answers |
|---|---|---|
| 1. Must-settle items | Only when the calling skill has any: all of them in one message, each with its name, what it blocks, and what an answer needs | One explicit answer per item. `yes` settles none of them. An item that needs a name and a reason stays until the user gives both |
| 2. Open questions | The 1-2 claims with the most impact, one message each; only 1 when turn 1 was used | In their own words. Offer no options and no recommended answer, and do not hint at one: the point is to see whether the user's picture matches the artifact |
| 3. Remaining questions | All other questions in one message, in the shape below | `yes`, `Q3: B`, or free text |

An interview therefore takes at most three replies, plus one follow-up. Skip a
turn that has nothing to ask.

Shape of each question in turn 3:

```text
**Q3.** <question> (<artifact file, section or line>)
A. <option>
B. <option>
**Recommended:** B — <reason> (<file:line or section of the evidence>)
```

- Give 2-3 options whenever the plausible answers can be listed; otherwise ask
  for a short answer and leave the option lines out.
- Number the questions of turns 2 and 3 in one sequence.
- End the message by saying how to answer: `yes` accepts every recommended answer
  the reply does not change, `Q3: B` picks one, free text works too, and `stop`
  ends the interview.

## Recommended Answers

A recommended answer needs evidence other than the claim being asked about: an
upstream artifact, project context, memory, or an answer the user already gave in
this interview. The claim itself, or another place that only repeats it, is not
evidence. Without such evidence write `**Recommended:** none — needs your answer`.
Recommend against the artifact when the evidence says so.

## Judge Consult

Consult the decision judge once per interview, after the recommended answers of
turn 3 are settled and before that message is shown. Send only the questions with
two or more options; turns 1 and 2 are never sent.

- With `--no-judge`, skip the consult and its fallback.
- When `tdk-judge` is not in the live skill catalog, skip the consult. Only when
  the user passed `--judge` or asked for the judge, print the line
  `judge unavailable — existing recommendation unchanged` above the questions.
- Otherwise follow the `tdk-judge` skill with gate `interview`. Its Activation
  rules decide whether to call, and its interview layout says where the judge
  lines go.
- When it returns the unavailable result, ask `tdk-counsel` once for a second
  opinion under the fallback contract of `tdk-judge`. When that fails too, ask
  the questions without it.
- Whenever the consult is skipped without a line to print, never mention the
  judge, its flags, or this check, unless the user asks about them.

The judge never changes a recommended answer and never fills in for a missing
one, `yes` never accepts the judge's pick, and no judge or fallback output is
written to an artifact.

## Reading Replies

- `yes` accepts the recommended answer of every question of turn 3 that the reply
  does not mention. It never answers a question without a recommended answer, a
  must-settle item, or an open question.
- Without `yes`, a question the reply does not mention is unanswered.
- An accepted recommended answer or a picked option is an explicit answer.
- After turn 3, send one follow-up message at most for the whole interview. It
  names together every must-settle item and question that is still unanswered or
  ambiguous. Whatever stays unanswered after it is `unclear`; a must-settle item
  stays as it was.
- Silence or an empty reply answers nothing.

## Stopping Early

- Replay against an existing artifact: write nothing until the last answer is in.
  `stop`, or no reply, leaves every file as it was.
- During creation, the draft is already on disk. On `stop`, apply the answers
  given so far, treat the remaining questions as `unclear`, and continue with the
  next step of the command. With no reply, the draft stays as written.

## Answer States

Classify every answer as:

- `aligned`: the artifact matches intent.
- `mismatch`: the artifact says the wrong thing, misses a needed boundary, or
  includes something the user rejects.
- `unclear`: the user cannot decide yet or the answer reveals a still-open
  decision.

Critical mismatch means the current artifact would mislead the next workflow
step if left unchanged.

## Completion Rule

Critical mismatch must be integrated into the artifact or explicitly accepted as
unresolved before command completion. Do not move on with a known mismatch hidden
in chat.

When the answers changed an artifact, rerun the command's self-review, where it
has one. In that pass the user's answers win over the brief and every upstream
artifact: never restore a claim the user just rejected, and fix the other places
that still state it. An answer the command may not apply itself, such as a slice
change at HLD, stays where the command records it.

## Persistence Rule

Persist only durable artifact changes, concise accepted decisions, and
unresolved/open questions in the command's existing output files. Do not persist a full raw transcript.
