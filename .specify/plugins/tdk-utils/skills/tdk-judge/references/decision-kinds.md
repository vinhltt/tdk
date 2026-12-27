# Decision kinds per gate

Phrase every judgment in one of two neutral kinds, and let the transport map it to the provider's question types, as the provider's official skill or the declared tool's docs describe:

- **Choice:** pick one of several options named by their content.
- **Yes/no:** rate how likely a statement is true. Phrase it so that a true statement means yes.

Rules for every gate:

- One judgment per question. Split a question joined by "and" or "or" into two.
- Name options by their content, never by letter or position. Describe what each option means in its criteria, not in the question.
- Give each item its own questions. Questions cannot see each other or each other's answers.
- Send only what a person would need to answer quickly: the item and the excerpts it points to, under named fields.
- Never send a field from an item's "leave out" list.
- An item sent without an excerpt gets no evidence question: a red-team finding sent with `excerpt: none`; a review `missing` finding, which points to no lines, or a review finding sent with its claim only; or a clarify question sent with no spec, constitution, or memory excerpt, whose evidence question asks whether the artifacts already answer it. Still ask its other judgments. Its evidence cell reads `—` with no flag, as `reading-and-recording.md` defines.

## Overview

| Gate | State | Judgments | Shown as |
|---|---|---|---|
| `/tdk-plan --validate` | Question, options A–C as content labels (no D) in a neutral order, spec/plan/phase excerpts, related drift rows (ID, type, anchors, and summary only) | Choice among the options; yes/no "does any option fit" | Cross-check groups (`counsel-cross-check.md`) |
| `/tdk-plan --red-team` | Finding title, rationale, proposed fix, and the smallest passage of the finding's target that its rationale refers to, taken only from `plan.md` and the phase files the orchestrator holds, or `excerpt: none` | Yes/no "excerpt supports"; yes/no "significant for this plan"; choice apply/narrow/reject/defer | Judge table after the adjudication table |
| `/tdk-review` | Critical and high findings only, with their ±3-line evidence (none for a `missing` finding) | Yes/no "shown lines establish the claim"; yes/no "significant" | Judge table in chat only |
| `/tdk-clarify` | Question, content-named options, spec/constitution/memory excerpts | Yes/no "artifacts already answer it"; choice among the options | One judge line under the Recommended line |
| `--interview` of `/tdk-discovery`, `/tdk-epic-prd`, `/tdk-epic-hld`, `/tdk-specify` | Question, content-named options, excerpts of the sources the artifact was written from | Choice among the options | One judge line under the Recommended line |
| Review panel of `/tdk-epic-prd`, `/tdk-epic-hld` (`panel`) | Each row of the counsel's table: title, rationale, suggested fix, and the passage each finding targets, or `excerpt: none` | Choice among four directions | Cross-check groups |
| Failed phase of `/tdk-implement` (`recovery`) | Phase goal, the error or failed gate, commands already run, excerpts | Choice among the actions the recovery prompt allows | Agree or differ for one phase, cross-check groups for several, after the counsel's diagnosis |
| Prose answer of `tdk-counsel` (`counsel`) | Each Decision points row: decision, options, related excerpts | Choice among the options; yes/no "does any option fit" | Cross-check groups, chat only |
| `/tdk-judge <focus>` | Items the user points to | The nearest judgments above | Chat only |

The calling gate decides where the block goes and whether it is written to a file.

Table headers and judge flags follow the Output language rule of `reading-and-recording.md`.

## validate

- **Send:** each validation question; its options A–C, each renamed to a label that names its content and sent in a neutral order, such as alphabetical by label, not ordered by letter; and the excerpts of spec, plan, and phase files with the drift rows related to that question, each row as its ID, type, anchors, and summary only.
- **Leave out:** option letters, option D (skip), the counsel's letter, reason, and needs-human value, and each drift row's severity and suggested action, since the suggested action points at one option.
- **Judgments:**
  - Choice: "Which option best settles this question?", among the content labels.
  - Yes/no: "Does any of these options fit this question?"
- **Shown as:** the groups of `counsel-cross-check.md`, laid out by the gate's question message. The session log keeps the table `| V | Judge pick | Any option fits? | Flags |`, with its rows in V order. After the result, map the chosen label back to its letter, so the `Judge pick` cell reads `<letter> — <label> <p>`, and with `low separation` both options read that way: `<letter> — <label> <p> / <letter> — <label> <p>`.

## red-team

- **Send:** for each finding, its title, rationale, and proposed fix, with the smallest passage of the finding's target that its rationale refers to, taken only from `plan.md` and the phase files the orchestrator holds, cited as `file:start-end` relative to the project root, even though the adjudication table shows the target's absolute path. When no such passage can be located, including when the target is outside those files, send the finding with `excerpt: none`; that finding carries the red-team signal.
- **Leave out:** severity, persona, and the adjudication's recommended action or verdict.
- **Judgments:**
  - Yes/no: "Does the excerpt from the target file support this finding?" Not asked for a finding sent with `excerpt: none`. Such a finding shows the judge only the persona's own words (title, rationale, and fix), so its other judgments rest on those words alone; the excerpt count in the record line shows this.
  - Yes/no: "Does this finding matter for this plan?"
  - Choice among four options, with these criteria:
    - `apply`: make the proposed fix as written.
    - `narrow`: make a smaller or more targeted version of the fix.
    - `reject`: the finding does not hold, or the fix is not worth making.
    - `defer`: the finding holds, but the fix belongs in later work.
- **`narrow` in the reply:** a judge `narrow` means the finding is right but the fix should be narrower. The gate's reply has no token for it; the user expresses it in the free-text reply.
- **Table:** `| # | Evidence holds? | Matters? | Judge pick | Flags |`. `#` is the finding number from the adjudication table. `Evidence holds?` reads `—` for a finding sent with `excerpt: none`.

## review

- **Send:** critical and high findings only, selected locally. For each, its claim and the ±3 lines of evidence already read while validating the finding, with `file:line`. The claim is one sentence that states what the finding asserts, drawn from its evidence, or, for a `missing` finding, from its `requirement_ref`. A `missing` finding points to no lines: send its claim only, so it gets only the question whether it matters.
- **Leave out:** the severity itself, the reviewer lens or persona, any verdict, and the finding's `recommendation`.
- **Judgments:**
  - Yes/no: "Do the shown lines, by themselves, establish the claim?" Not asked for a `missing` finding or a finding sent with its claim only.
  - Yes/no: "Does this finding matter for this change?"
- **Table:** `| # | Evidence holds? | Matters? | Flags |`, in chat only, where `#` is the finding's id from the review report. The report the review script writes stays unchanged. A `no` in `Evidence holds?` means the lines sent do not, by themselves, establish the claim; it does not mean the finding is wrong, and the gate prints no further lines for it. A `missing` finding, or one sent with its claim only, shows `—` there.

## clarify

- **Send:** each question with its options named by content, and the excerpts of spec, constitution, and memory related to it.
- **Leave out:** the recommended option, option letters, and any `(depends on …)` tag on the question line, since it names another question's option letter.
- **Judgments:**
  - Yes/no: "Do the existing artifacts already answer this question?" Not asked for a question sent with no excerpt.
  - Choice: "Which option best answers this question?", among the content labels.
- **Shown as:** one judge line directly under each question's Recommended line, with no table. Its format, the fallback line, and the lines printed once per batch are in `reading-and-recording.md`.

## interview

- **Send:** each question with two or more options, its options named by content and in a neutral order, and the related excerpts of the sources the interviewed artifact was written from: the brief, the upstream artifacts, project context, or memory. A question with no such excerpt is sent with its options only.
- **Leave out:** the recommended answer and its reason, option letters, the passage of the artifact that the question is about, and which option the artifact now holds: an excerpt that gives the current choice away would only be repeated back.
- **Judgment:** Choice: "Which option best answers this question?", among the content labels. There is no second judgment, so a consult costs one judgment per question.
- **Shown as:** one judge line directly under each question's Recommended line, with no table. Its format, the fallback line, and the lines printed once per message are in `reading-and-recording.md`.

## panel

- **Send:** one item per row of the counsel's table. For each finding in the row: its title, rationale, and suggested fix, with the passage its target points to, cited as `file:start-end`. A row that merges several findings carries all of them. A finding with no passage is sent with `excerpt: none`. Send carried items too, with their recorded text only, and never fill a missing field from the counsel's answer; leave out a row in which the counsel only keeps an earlier decision.
- **Leave out:** severity, reviewer, and the counsel's disposition, target section, evidence, and needs-human value.
- **Judgment:** Choice: "Which handling fits this finding best?", among four options with these criteria:
  - `blocking question`: the document cannot be completed correctly until a person answers.
  - `fix now`: the finding holds, and the document should change in this round.
  - `record for follow-up`: the finding holds or may hold, and noting it as an assumption, a risk, or later work is enough.
  - `reject`: the finding does not hold, or the document already covers it.
- **Mapping to the counsel's disposition:** `apply` is `fix now`; `blocking-question` is `blocking question`; `non-blocking`, `assumption`, and `risk` are all `record for follow-up`; `reject` is `reject`.
- **Shown as:** the groups of `counsel-cross-check.md`, in the panel's decision message.

## recovery

- **Send:** one item per failed phase: the goal quoted from the phase file, the error or failed gate word for word, the commands already run with their exit codes, and the excerpts they point to. List what was tried without remarks. Redact errors and logs first, and drop a passage that cannot be redacted.
- **Leave out:** the counsel's diagnosis and recommended action, and the session's own view of the cause.
- **Judgment:** Choice: "Which recovery action fits this failure best?", among exactly the actions the gate's recovery prompt allows for that phase, each with what it does as its criteria.
- **Shown as:** the layout of `counsel-cross-check.md`: agree or differ for one phase, directly under its diagnosis; the agreement rate and groups for several, once, after the last diagnosis.

## counsel

- **Send:** one item per row of the counsel's Decision points table: the decision and its options, worded as in the table and in a neutral order, with the related excerpts taken from the files, never from the counsel's own argument.
- **Leave out:** the Recommended cell and the rest of the counsel's answer.
- **Judgments:**
  - Choice: "Which option best settles this decision?", among the row's options.
  - Yes/no: "Does any of these options fit this decision?"
- **Shown as:** the groups of `counsel-cross-check.md`, in chat only.

## standalone

- **Send:** the items the user points to, with their excerpts.
- **Judgments:** the nearest gate's judgments above. When none fits, one yes/no per statement the user wants checked.
- **Shown as:** the Judge block in chat, with a table of `#`, one column per judgment, and `Flags`.
