# Reading and recording judge results

The fixed strings a consult prints come from this file, and the gate tables from `decision-kinds.md`; setup output follows `setup.md`. Copy each fixed string exactly, in the output language below, and fill only its `<...>` placeholders.

## Output language

Print every fixed string, table header, flag, and setup message in English by default. When the user's messages, personal instructions, or project instructions ask for another response or output language, print them in that language, translated faithfully, keeping placeholders, separators, table columns, numbers, and Markdown heading levels unchanged. When several ask, the user's latest message that asks wins, then personal instructions, then project instructions. The language of the artifacts or of tool output is not such a request. The same language applies to the block a gate writes into a file.

- **Translate:** headings, the cross-check group names, rate line, and agreement line, the headings and labels of the fix-loop report, record-line labels, the caveat, the unavailable line, the setup hint text and its `<what is missing>` values, the setup checklist words, table headers (the fallback table header too, when printed), the clarify and interview judge-line and fallback-line labels, the `Note:` label, the judge flags `unsettled`, `low separation`, and `no answer`, the word `model` in the flag `model <id>`, the record line's reasons for missing answers, and the prose filled into placeholders.
- **Never translate:** the feature names `judge`, `Judge`, and `Counsel`, commands and their arguments, CLI flags, model ids, transport names, paths and `file:line`, `—`, option labels taken from artifacts, the reply words `apply`, `narrow`, `reject`, and `defer`, the `yes`/`no` cell values, and the whole prompt sent to the second-opinion agent, including its required table header; that prompt asks for `reason` cells in the output language.

Backticks in these files mark exact strings; they do not by themselves keep a string in English.

## Thresholds and flags

- **Yes/no.** A probability of yes above 0.7 reads as yes, below 0.3 reads as no. From 0.3 to 0.7 the question is not settled: add the flag `unsettled`.
- **Choice.** The top option is the reading. When the top two probabilities differ by less than 0.15, add the flag `low separation`.
- These are starting points. Do not fit them again to a handful of cases.

Cell formats in a gate table:

- Yes/no cell: the more likely answer and its probability, two decimals: `yes <p>` or `no <p>`. For `no`, `<p>` is the returned probability of no, or one minus the returned probability of yes when only that is returned.
- Choice cell: `<option> <p>`. With `low separation`, show the top two: `<option> <p> / <option> <p>`. Where options carry letters (validate, clarify, interview), each `<option>` reads `<letter> — <label>`, mapped back after the result.
- A question that was not asked, such as the evidence question for an item sent without an excerpt, gets `—` in its cell and adds no flag.
- A question that was asked and got no answer gets `—` in its cell and adds the flag `no answer`. When another question of the same row was answered, follow the flag with the headers of the unanswered columns in parentheses: `no answer (Matters?, Judge pick)`.
- `Flags` cell: the row's flags, separated by `, `; empty when there is none. When the table has more than one yes/no column, follow `unsettled` with that column's header in parentheses.

## Pace and repeats

- The transport's own waiting and repeating is part of the call: let it finish, for as long as the tool's docs say it may take.
- When the transport does not repeat by itself, such as a direct provider API call, a rate limit allows one more try in the whole consult: stop asking, wait as long as the provider asks, or one minute when it names no time, then ask only the questions that met the rate limit or were not sent yet, with the same model and transport. When the provider asks for more than a few minutes, do not wait.
- Never repeat a question after any other failure; go on with the next one.
- A rejected key, used-up credit or quota, a rate limit with no try left, or three timeouts or provider errors in a row end the consult. The questions it did not reach count as asked, with no answer, for the reason that ended the consult, also when the transport itself stopped early.

## A failed call is not an answer

- A question that was asked and got no answer (a call error, a refusal, a malformed response) is a missing answer. Never read it as no.
- Show every answer that came back, even when the call also reports an error. A **partial result**, with at least one answer and at least one missing, is a Judge block like any other and never triggers the fallback.
- The result is **unavailable** only when no question was answered, no transport is callable, or a chat model answered (below).
- A request that the runtime refuses before it leaves the session, such as a native judge helper rejecting its arguments, is not a call yet. Read how the runtime's helper takes its arguments before the first attempt, correct the request, and send it again, at most twice more; when it is still refused, its questions have no answer. When no request left the session at all, the unavailable result has no record line.
- When the request left the session but reading its result failed locally, such as a helper whose return value the agent could not await, read that request's result again through the runtime, for example by attaching to its job, and never send it again. When it cannot be read, its questions have no answer.
- An error while calling the judge is never an error under the gate's STOP rules: the gate goes on.
- Do not retry with another model, and do not move on to another transport.
- Take every number from the real response. Never invent, estimate, or fill in a number.

## Model id

Never write an alias, meaning a name that moves to newer models over time. Take the id in this order:

1. The id the transport reports, when it is a concrete, versioned id.
2. Otherwise the id pinned in the declaration (for a native judge, the model of the runtime's `judge` role), when it is concrete and versioned and nothing suggests another model answered.
3. Otherwise `unknown`. An `unknown` id still prints the Judge block.

When the transport reports more than one model in one consult, the record line lists each id, separated by `, `, in the order they first answered. Every row with an answer from a model after the first gets the flag `model <id>`.

## Signs that a chat model answered

These apply to the runtime's native judge only. A runtime with no real decision model behind its judge role may let an ordinary chat model answer in that role.

- **Before the call.** The runtime's `judge` role is unset or names a chat model, or the runtime's own model list does not confirm the role's model. The native judge is then not callable, and transport resolution moves on to the next declared transport. No call was made, so this is not a failover.
- **In the response.** The answers arrive as prose instead of typed answers with probabilities, or a runtime notice or the usage metadata of the judge call names a chat model. Ask nothing more: the whole consult is then unavailable, its numbers are discarded, and the next transport is not tried.

## Token estimate

Estimate tokens as the character count of everything sent (items, excerpts, and questions) divided by 4. Write `<k>` without a `~`, which the record line already has: below 1,000 as a whole number (`840`), from 1,000 up in thousands with one decimal (`1.2k`).

## Fixed strings

Unavailable line, printed exactly on its own line, with nothing appended:

```text
judge unavailable — existing recommendation unchanged
```

The **unavailable result** is that line alone. When a request already left the session, print the record line directly under it, with the model id from the rules above and `answered 0 of <b>`, and no caveat, since no judgment is shown. In a gate run, the reason in the record line is the only explanation of a missing answer or an unavailable result: add none in any message of the command, progress notes included, unless the user asks why. The prompt-injection notice that the Credentials section of `SKILL.md` requires is still printed, on its own line after the judge output and any fallback block, never inside a block that a gate writes to a file; it states only what the repository content asked and where, and never names the transport it affected or links it to the unavailable result.

Setup hint, printed only by standalone `/tdk-judge`, on its own line directly under the unavailable line, when no call was made (no declaration, or no callable transport) and the step-1 checks of `setup.md`, run silently, find a step missing. Print only this line, never the checklist, and never print it after a request left the session. A gate never prints it.

```text
Setup: <what is missing>. Run /tdk-judge setup for the steps.
```

- `<what is missing>`: the missing pieces from those checks, such as `judge role not set`, `judge role unknown`, or `key variable not set`; `no judge declared` when there is no declaration; `no provider chosen` when the provider API may be used and no provider is named (`setup.md` step 1); never a value.

At the cross-check gates, the rate heading and groups of `counsel-cross-check.md` take the place of the heading and gate table below; the record line and the caveat stay the same. Judge block, made of the heading, the gate table, the **record line**, and the **caveat**:

```text
### Judge (advisory; the recommendation above is unchanged)
<gate table from decision-kinds.md>
judge · model <id> · transport <transport> · sent <n> items + <m> excerpts (~<k> tokens) · answered <a> of <b> · called because: <reason>
Advisory judgment from a decision model, not a measured probability.
```

- `<id>`: the model id from the rules above.
- `<transport>`: the transport as used: the runtime's native judge (`<runtime> native`), the provider API with the client and the official skill used (`<provider> HTTP API (<client>, <official skill>)`), or the name of the declared tool.
- `<n>` and `<m>`: the number of items and the number of excerpts sent; an item sent without an excerpt, such as one with `excerpt: none`, adds none. `<k>`: the token estimate. Count only what left the session, and a repeated question once.
- `<a>` and `<b>`: the number of questions answered and the number asked, always printed, and counted in questions, not items. When `<a>` is smaller, add the most frequent reason in parentheses, such as `answered 37 of 39 (rate limit)`: `rate limit`, `credit or quota`, `key rejected`, `timeout`, `refused`, `chat model answered`, or, for anything else, `provider error`.
- `<reason>`: `--judge` or `--loop`, whichever the user typed, the user's request, or, for an auto-call, the signal and the items it covers.

Fallback heading:

```text
### Counsel (fallback, judge unavailable) — LLM opinion, not a calibrated judgment
```

When a gate writes either block into plan.md, both headings use `####` instead of `###`.

## Clarify layout

Clarify has no table and no Judge heading. Clarify judge line, one per question under its Recommended line:

```text
Judge: Answered by artifacts? <cell> · Judge pick <cell> · Flags <flags>
```

- `Judge pick` reads `<letter> — <label> <p>`, mapped back after the result; with `low separation`, both options read that way. Cells and flags follow the gate-table rules above. Leave out ` · Flags <flags>` when there is no flag.
- When none of the question's judgments was answered, the line reads `Judge: — · Flags no answer`.
- When the judge ran, print the record line, then the caveat, once after the last question.
- When the judge is unavailable, print the unavailable result once, directly above the first question. When the fallback runs, the fallback heading follows it there, and each question sent to the consult gets the clarify fallback line in place of a judge line: `Counsel (fallback): <answer> · <reason> (<file:line>)`. Its `<answer>` reads `<letter> — <label>`, mapped back after the result as on the judge line. A fallback `Note:` line prints once after the last question.

## Interview layout

Interview follows the clarify layout, with the questions of the interview's turn 3 message as the batch. Only the judge line differs, because there is one judgment per question:

```text
Judge: <cell> · Flags <flags>
```

- `<cell>` reads `<letter> — <label> <p>`, mapped back after the result; with `low separation`, both options read that way. Leave out ` · Flags <flags>` when there is no flag.
- A question left out of the consult gets no judge line and no fallback line.

## Fallback contract for calling gates

When the result is unavailable, never when it is partial, the calling gate, not this skill, may add a labelled second opinion.

- Under `--no-judge` no consult happens, so print nothing.
- The four cross-check gates (`validate`, `panel`, `recovery`, `counsel`) have no fallback: the counsel already answered the same questions there.
- Skip the fallback for standalone `/tdk-judge`, when the gate's mode runs without subagents, and when the gate's own flow already consulted the same second-opinion agent on the same questions. In those cases print only the unavailable result, followed, for standalone `/tdk-judge` only, by its setup hint when no call was made and the step-1 checks of `setup.md`, run silently, find a step missing.
- Ask the gate's second-opinion agent **once**, with the same excerpts and the same questions the judge received, or would have received. Do not retry.
- Put the instructions outside the `=== CALLER CONTEXT ===` fence, and only data inside it.
- Require exactly the table `| # | answer | reason | file:line |`, with no confidence, probability, or score. One `Note:` line after the table is allowed, such as the agent's model-fallback notice.
- Print the unavailable result, then the fallback heading, the table, and any `Note:` line directly under the table, where the Judge block would go. Clarify and interview use the layouts above instead.
- When the agent fails, returns no valid table, or the runtime has no subagent tool, print only the unavailable result.
- The fallback never changes a recommendation, letter, severity, or verdict, and never becomes a source label.

Prompt shape:

```text
Give a second opinion on each numbered item below. Read the excerpts and cite evidence.
Return exactly this table and nothing else, one row per item number. One `Note:` line after the table is allowed.
| # | answer | reason | file:line |
- answer: the chosen option when the questions include a choice; otherwise the yes/no answers in question order, separated by " / ". Write `—` for a question this item was not asked but other items were, for example `— / yes`.
- reason: one line, in <output language>. Do not put `|` inside a cell.
- file:line: the evidence for the answer, relative to the project root, the feature directory, or the memory root (`memory/<file>:line`), as the state cites it, never absolute.
Give no confidence, probability, or score.
=== CALLER CONTEXT ===
<the same items, excerpts, and questions as the judge state>
=== CALLER CONTEXT ===
```
