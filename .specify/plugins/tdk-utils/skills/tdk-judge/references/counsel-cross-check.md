# Counsel cross-check

Four gates compare the judge's answers with the answers `tdk-counsel` already gave to the same questions: `validate`, `panel`, `recovery`, and `counsel`. This file owns the grouping, the agreement rate, the fixed strings, and what a general reply accepts. What each gate sends is in `decision-kinds.md`; thresholds, flags, the record line, the caveat, and the output language are in `reading-and-recording.md`.

## Order of work

1. Take the counsel's answers first, one per item, and keep them unchanged.
2. Build the judge state without them. Leave out the counsel's pick, reason, evidence, and needs-human value, along with everything else on the gate's leave-out list.
3. Consult the judge once for all items, then compare.

**Excerpts are verbatim.** Copy each excerpt word for word from the artifact, source file, or log, with its `file:line`, and drop only what must be redacted. Never send a summary in place of an excerpt, and never add a remark about scope, priority, or the merits of an option: whoever writes the context can steer the judge toward their own answer, which makes the agreement rate look higher than it is. When no passage fits, send `excerpt: none`.

## Groups

Put each item in exactly one group, checked from top to bottom:

| Group | When |
|---|---|
| Not compared | The counsel gave no valid recommendation, the item was not sent, or the judge did not answer the item's choice question. A panel row that only keeps an earlier decision belongs to no group and is not counted |
| Needs your confirmation | The judge's top option differs from the counsel's; or the choice carries `low separation`; or the gate asks whether any option fits and the answer reads `no` |
| Both agree | Everything else |

- The flags `unsettled` and `no answer` on the question whether any option fits are shown, and do not move an item to another group.
- Compare by content: map each side's pick to the same option before comparing.
- The main session does not decide which side is right, and never changes the counsel's recommendation.

## Agreement rate

- Rate = Both agree / (Both agree + Needs your confirmation). Print the fraction first, then the percentage rounded to a whole number.
- With exactly one compared item, print `agree` or `differ` in place of the fraction and percentage. The word follows the picks, not the group: the same pick prints `agree`, also when a flag puts the item under Needs your confirmation; name that flag on the item.
- With no compared item, print no rate line and no groups. When the judge answered at least one question, print the usual Judge block of `reading-and-recording.md`; otherwise print the unavailable result.
- A partial result is compared like any other: the items without an answer go to Not compared.

An unavailable result prints only that result: no rate, no groups, no `0%`, and no fallback, since the counsel has already answered. The gate then goes on exactly as it does without a judge.

## Fixed strings

```text
### Counsel and judge agree on <a> of <c> (<p>%) · <u> not compared
Needs your confirmation (<n>)
Both agree (<n>)
Not compared (<n>)
Agreement means both picked the same option, not that the option is right.
```

- For one compared item, the heading reads `### Counsel and judge agree` or `### Counsel and judge differ`, with the same ` · <u> not compared` ending.
- Leave out ` · <u> not compared` when `<u>` is 0, and leave out an empty group.
- Print the groups in this order: Needs your confirmation, Both agree, Not compared. Then print the record line, the caveat, and the agreement line, each once.
- This layout replaces the heading and table of the Judge block at these four gates. In `plan.md`, the heading uses `####`.

## What each item shows

**Needs your confirmation**, in full:

- the question, or the finding's title;
- the counsel's pick, with its reason and `file:line`;
- the judge's pick with its probability, the probability of the counsel's option when the provider returned one, and the flags;
- one line per side on what choosing that option changes in the artifact or the next step.

A decision model returns no reasons. Never write a reason for the judge, and never guess why it differs.

**Both agree**, one row each: the item, the shared pick, the counsel's reason with its `file:line`, and any flag. Keep the counsel's reason, since the counsel may have narrowed the item while picking the same option.

**Not compared**, one row each: the item, the counsel's pick or `no recommendation`, and the judge's pick with its probability and flags when it answered, or `—`. When the judge gave no answer, the record line holds the only explanation.

## What a reply accepts

- A general reply such as `yes` accepts the items under Both agree, and the items under Not compared that have a recommendation. It never accepts an item under Needs your confirmation: the user names each of those.
- Stricter rules of the gate still hold in every group, such as `(needs your call)`, `[MUST NAME]`, and a `(split)` mark carried from an earlier run. Agreement between the two never clears such a mark.
- At the `recovery` gate the user always picks at the gate's own prompt, so there is nothing to accept here.
