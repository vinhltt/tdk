# Workflow Modes

Single source of truth for `/tdk-plan` flag dispatch. SKILL.md only routes; this file decides what each mode runs.

## Grammar

```
/tdk-plan <TASK_ID> [USER_CONTENT...] [--fast | --hard] [--tdd | --ut-backfill] [--sub-workspace <name>] [--module <name>] [--standalone] [--red-team | --validate | --migrate-artifacts | --refresh-routing] [--judge | --no-judge] [--loop] [USER_CONTENT...]
```

- `<TASK_ID>` — first argument token, mandatory. Regex: `^([a-zA-Z]+/)?([a-zA-Z]+)-([0-9]+)$`.
- `USER_CONTENT` — optional freeform text after `<TASK_ID>`. Preserve order after removing known flags.
- Known mode flags may appear anywhere after `<TASK_ID>`.
- Flags fall into four independent categories: speed (`--fast`, `--hard`), test (`--tdd`, `--ut-backfill`), action (`--red-team`, `--validate`, `--migrate-artifacts`, `--refresh-routing`), judge (`--judge`, `--no-judge`). Flags within the same category are **mutually exclusive**. Multiple flags from the same category → STOP with error.
- `--loop` stands outside the categories. It is valid only with `--red-team` or `--validate`, counts as `--judge`, may be combined with it, and conflicts with `--no-judge`.
- `--fast` is incompatible with `--tdd` and `--ut-backfill` (fast prunes research/UT work). `--hard` and default (no speed flag) both compose with either test flag.
- `--migrate-artifacts` and `--refresh-routing` are action-only. Each conflicts with every speed, test, targeting, judge, and other action flag, `--loop`, and one another. Reject conflicts before any mutation. Migration defaults to a mutation-free dry run; refresh requires an existing plan and explicit approval of a selected-phase preview.
- Any token beginning with `--` that is not an exact whitelisted mode flag → STOP with error.
- Backfill targeting flag values are not `USER_CONTENT`; parse and store them in `BACKFILL_TARGET`.
- No `--auto` flag. No mode auto-detection; Step 0.input classifies the `USER_CONTENT` kind (review report / `.md` file / text). No-flag invocation = default full flow.

## Test Mode Flags

`--tdd` and `--ut-backfill` select `test_mode` for the generated plan. They are independent of the speed mode (`--fast` / `--hard` / default) and independent of action flags (`--red-team` / `--validate`).

| test_mode | Flag | Behavior |
|---|---|---|
| `none` | (no flag) | Current non-test planning behavior. |
| `tdd` | `--tdd` | Canonical phases add tests-first sections (`## Tests Before`, `## Refactor / Implementation`, `## Tests After`, `## Test Quality Gate`, `## Regression Gate`). |
| `ut_backfill` | `--ut-backfill` | Canonical phases add backfill-focused sections (`## Code Summary`, `## Mocks & Fixtures Required`, `## Test Matrix`, `## Test Quality Gate`). |

TDD phases order `## Tests Before`, `## Refactor / Implementation`, `## Tests After`, `## Test Quality Gate`, `## Regression Gate`.

UT backfill phases order `## Code Summary`, `## Mocks & Fixtures Required`, `## Test Matrix`, `## Test Quality Gate`, then `## Delegate Skills` and `## Delegate Agents` when routing injects delegates. Each delegate section is omitted when its group is empty.

`--fast` is incompatible with `--tdd` and `--ut-backfill`. `--hard` and the default speed mode both compose with either test flag. Future rigor modes such as `--deep` or `--parallel`, if added to `/tdk-plan`, should compose with test modes the same way `--hard` does.

## Backfill Targeting Flags

Only valid when `--ut-backfill` is present. STOP if any of these appear without `--ut-backfill`, if `--sub-workspace` or `--module` is missing its value, or if `--module` appears without `--sub-workspace`.

| Flag | Requires | Purpose |
|---|---|---|
| `--sub-workspace <name>` | `--ut-backfill` | Target one sub-workspace for backfill phase generation. |
| `--module <name>` | `--sub-workspace <name>` | Narrow targeting to one module inside the sub-workspace. |
| `--standalone` | `--ut-backfill` | Backfill existing code without requiring `spec.md`. |

Store parsed targeting as:

```text
BACKFILL_TARGET = {
  sub_workspace: "<name>" | "",
  module: "<name>" | "",
  standalone: true | false
}
```

Natural-language sub-workspace/module mentions and CWD auto-detection remain acceptable fallback behavior when these flags are absent, per existing `/tdk-plan` project-context resolution (Step 0.1 `tdk-load-project-context`).

## Judge Flags

`--judge` and `--no-judge` control the optional consult of skill `tdk-judge` at the red-team gate (Step 4.5 / `--red-team`) and the validation gate (Step 4.7 / `--validate`). Store the result as `JUDGE_FLAG`: `judge` | `no-judge` | `none` (no judge flag).

- `--judge` runs the consult at every red-team and validation gate the command reaches. At Step 4.7 it applies only after the user answers `y` to the opt-in; any other answer ends the step and prints nothing from the judge.
- `--no-judge` blocks every judge consult in the command, including the gate's fallback.
- With neither flag, the gate first skips the consult silently when there is no request from the user and no judge declared in personal instructions or in this conversation. The validation gate also accepts a decision-model tool that the user installed at user level, as `tdk-judge` defines under **Undeclared tool**, and sends every question; the red-team gate accepts one only with `--loop`. Otherwise `tdk-judge` decides activation (a plain request from the user, or its auto-call criteria); when it yields no call, the gate prints nothing from the judge.
- Both flags compose with the default speed mode, `--hard`, `--red-team`, `--validate`, and either test flag.
- `--fast` without `--red-team` or `--validate` skips both gates, so either judge flag with it STOPs at Step 0. With an action flag the action outranks `--fast`, so the judge flag applies to that action.
- `--migrate-artifacts` and `--refresh-routing` reject both flags with their existing errors.

Activation, transports, the state sent, output strings, and the fallback contract live in `tdk-judge`; this file only parses the flags.

## Loop Flag

`--loop`, or the user plainly asking for the fix loop together with `--red-team` or `--validate`, sets `LOOP` and `JUDGE_FLAG: judge`. The review then edits plan content for the points that the gate and the judge agree on, reviews again for at most 3 rounds of which the last only reviews, and asks about the rest once. The rules live in `fix-loop.md` of `tdk-judge`, in **Content Edit Rules** and **Loop** of `red-team-workflow.md`, and in section 9 of `validate-workflow.md`. Without it, never mention the loop, except in the goal line of Step 4.8.

## USER_CONTENT Routing

| Mode | Routing |
|---|---|
| default, `--fast`, `--hard` | Treat `USER_CONTENT` as planning instruction for Step 2/3 and append/update intent. On an existing plan with option (b) Append, a non-empty `USER_CONTENT` pre-fills the proposed phase description after one confirm; empty keeps the blank prompt. A review report, another `.md` file, or text that splits into two or more phases instead takes the batch append flow: one confirm table with dependencies pre-filled. |
| `--red-team` | Treat `USER_CONTENT` as red-team focus for reviewer prompts. |
| `--validate` | Treat `USER_CONTENT` as validation focus for question generation. |
| `--migrate-artifacts` | Ignore freeform planning intent; dry-run legacy artifact consolidation for the resolved feature. |
| `--refresh-routing` | Ignore freeform planning intent; preview delegate drift on the existing plan and ask before refreshing eligible phases. |

## Per-Mode Matrix

| Step | default (no flag) | `--fast` | `--hard` |
|---|---|---|---|
| Step 0 Validate TASK_ID | yes | yes | yes |
| Step 0.1 Project context | yes | yes | yes |
| Step 0.1b Skill routing | yes | yes | yes |
| Step 0.memory pre-load | yes | **yes** | yes |
| Step 0.scope (Phase 04) | yes | skip | yes |
| Step 0.deps (Phase 05) | yes | skip | yes |
| Step 1 Setup script | yes | yes | yes |
| Step 1.5 Existing plan | yes | yes | yes |
| Step 1.7 Mode dispatch | — | — | — |
| Step 2 Load context | yes | yes | yes |
| Step 3 Research | 1 researcher | skip | 2 parallel |
| Step 3 Design | yes | minimal | full |
| Step 3 Phase 0.guardian | yes | **skip** | yes |
| Step 3 Test-mode phase generation | when `test_mode != none` | unavailable (`--fast` conflicts) | when `test_mode != none` |
| Step 4 Report | yes | yes | yes |
| Step 4.5 Red team (Phase 06) | no | skip | yes |
| Step 4.7 Validate (Phase 07) | prompt | skip | prompt |
| Step 4.8 Goal line | yes | yes | yes |

`--fast` keeps Step 0.memory and skips Phase 0.guardian. `mode: load` returns
content the plan is actually written from, so it stays; guardian spawns a second
full subagent pass over the drafted plan, making it the most expensive step in
the flow. Guardian skips zero binding coverage; unknown coverage blocks when
validation is selected rather than silently disabling the gate. See
`references/gates.md` Phase 0.guardian for that precondition, spawn details, and
NOT CHECKED handling and persistent blocking state. Only research / scope / deps / guardian / red-team /
validate are skipped in `--fast`; test modes are rejected before dispatch.

`--red-team` and `--validate` are subcommand-equivalent action flags. They short-circuit straight into Phase 06 / 07 over an existing plan right after project context (Step 0.1); they do NOT run Steps 0.1b–4, except that a `--loop` run that edited the plan runs the memory status block and Phase 0.guardian at its end (`gates.md`). `--migrate-artifacts` and `--refresh-routing` short-circuit immediately after project context, before setup or generation: migration follows `migrate-artifacts-workflow.md`; refresh follows **Refresh Routing Only** in `delegate-routing-injection.md`. Neither runs the missing-routing opt-in question, memory, scope, dependencies, design, generation gates, or review workflows.

## Frontmatter Write Rules

- `mode: fast` — written only on `--fast`.
- `mode: hard` — written only on `--hard`.
- No-flag default → omit `mode:` (or leave the reserved default per `plan-output-contract.md`).
- `--red-team` / `--validate` invocations don't change `mode:`. `--red-team` bumps `red_team_session`; `--validate` bumps `validation_session` only when it writes.
- `test_mode: tdd` — written only on `--tdd`.
- `test_mode: ut_backfill` — written only on `--ut-backfill`.
- No test flag → omit `test_mode:` (or leave the reserved default `none` per `plan-output-contract.md`).
- `--red-team` / `--validate` invocations don't change `test_mode:`.
- `--judge` / `--no-judge` change no plan frontmatter. `--loop` bumps the session counter once per round and may renew `memory_gate` (`gates.md`).
- `--refresh-routing` changes no plan frontmatter or statuses; it uses the existing plan-level `test_mode` for resolver anchors and backfill test-only semantics.

## Conflict Handling

| Input | Result |
|---|---|
| `<TASK_ID>` | dispatch default |
| `<TASK_ID> <content>` | dispatch default with `USER_CONTENT` as planning instruction |
| `<TASK_ID> --fast` | dispatch fast |
| `<TASK_ID> --fast <content>` | dispatch fast with `USER_CONTENT` as planning instruction |
| `<TASK_ID> --hard` | dispatch hard |
| `<TASK_ID> <content> --hard` | dispatch hard with `USER_CONTENT` as planning instruction |
| `<TASK_ID> --red-team` | dispatch red-team subcommand |
| `<TASK_ID> <content> --red-team` | dispatch red-team subcommand with `USER_CONTENT` as red-team focus |
| `<TASK_ID> --validate` | dispatch validate subcommand |
| `<TASK_ID> --validate <content>` | dispatch validate subcommand with `USER_CONTENT` as validation focus |
| `<TASK_ID> --red-team --judge` | dispatch red-team subcommand with `JUDGE_FLAG: judge` |
| `<TASK_ID> --validate --judge` | dispatch validate subcommand with `JUDGE_FLAG: judge` |
| `<TASK_ID> --hard --judge` | dispatch hard with `JUDGE_FLAG: judge`; the judge runs at Step 4.5 and, after opt-in `y`, at Step 4.7 |
| `<TASK_ID> --judge` | dispatch default with `JUDGE_FLAG: judge`; the judge runs at Step 4.7 only after opt-in `y` |
| `<TASK_ID> --validate --no-judge` | dispatch validate subcommand with `JUDGE_FLAG: no-judge`; no judge consult or fallback |
| `<TASK_ID> --red-team --loop` | dispatch red-team subcommand with `LOOP` and `JUDGE_FLAG: judge` |
| `<TASK_ID> --validate --loop` | dispatch validate subcommand with `LOOP` and `JUDGE_FLAG: judge` |
| `<TASK_ID> --loop` | STOP — `Error: --loop needs --red-team or --validate.` |
| `<TASK_ID> --hard --loop` | STOP — `Error: --loop needs --red-team or --validate.` |
| `<TASK_ID> --validate --loop --no-judge` | STOP — `Error: --loop and --no-judge are mutually exclusive.` |
| `<TASK_ID> --judge --no-judge` | STOP — `Error: --judge and --no-judge are mutually exclusive.` |
| `<TASK_ID> --fast --judge` | STOP — `Error: --judge and --no-judge need a red-team or validation step; --fast skips both.` |
| `<TASK_ID> --fast --no-judge` | STOP — `Error: --judge and --no-judge need a red-team or validation step; --fast skips both.` |
| `<TASK_ID> --migrate-artifacts` | dispatch migration dry-run; ask before apply |
| `<TASK_ID> --migrate-artifacts --hard` | STOP — `Error: --migrate-artifacts cannot combine with planning or review modes.` |
| `<TASK_ID> --migrate-artifacts --judge` | STOP — `Error: --migrate-artifacts cannot combine with planning or review modes.` |
| `<TASK_ID> --migrate-artifacts --loop` | STOP — `Error: --migrate-artifacts cannot combine with planning or review modes.` |
| `<TASK_ID> --refresh-routing` | dispatch existing-plan all-phase scan, selected-phase preview, approval-bound apply; no generation |
| `<TASK_ID> --refresh-routing --hard` | STOP — `Error: --refresh-routing cannot combine with planning, targeting, or review modes.` |
| `<TASK_ID> --refresh-routing --tdd` | STOP — `Error: --refresh-routing cannot combine with planning, targeting, or review modes.` |
| `<TASK_ID> --refresh-routing --standalone` | STOP — `Error: --refresh-routing cannot combine with planning, targeting, or review modes.` |
| `<TASK_ID> --refresh-routing --red-team` | STOP — `Error: --refresh-routing cannot combine with planning, targeting, or review modes.` |
| `<TASK_ID> --refresh-routing --no-judge` | STOP — `Error: --refresh-routing cannot combine with planning, targeting, or review modes.` |
| `<TASK_ID> --refresh-routing --loop` | STOP — `Error: --refresh-routing cannot combine with planning, targeting, or review modes.` |
| `<TASK_ID> --migrate-artifacts --refresh-routing` | STOP — `Error: --migrate-artifacts and --refresh-routing are mutually exclusive action flags.` |
| `<TASK_ID> --fast --hard` | STOP — `Error: --fast and --hard are mutually exclusive.` |
| `<TASK_ID> --tdd` | dispatch default with `test_mode: tdd` |
| `<TASK_ID> --hard --tdd` | dispatch hard with `test_mode: tdd` |
| `<TASK_ID> --ut-backfill` | dispatch default with `test_mode: ut_backfill` |
| `<TASK_ID> --hard --ut-backfill` | dispatch hard with `test_mode: ut_backfill` |
| `<TASK_ID> --tdd --ut-backfill` | STOP — `Error: --tdd and --ut-backfill are mutually exclusive.` |
| `<TASK_ID> --fast --tdd` | STOP — `Error: --fast is incompatible with --tdd and --ut-backfill.` |
| `<TASK_ID> --fast --ut-backfill` | STOP — `Error: --fast is incompatible with --tdd and --ut-backfill.` |
| `<TASK_ID> --ut-backfill --sub-workspace api` | dispatch default with `test_mode: ut_backfill`, sub-workspace `api` |
| `<TASK_ID> --ut-backfill --sub-workspace api --module orders` | dispatch default with `test_mode: ut_backfill`, sub-workspace `api`, module `orders` |
| `<TASK_ID> --ut-backfill --standalone` | dispatch default with `test_mode: ut_backfill`, standalone (no `spec.md` required) |
| `<TASK_ID> --sub-workspace api` | STOP — `Error: --sub-workspace requires --ut-backfill.` |
| `<TASK_ID> --ut-backfill --sub-workspace` | STOP — `Error: --sub-workspace requires a value.` |
| `<TASK_ID> --ut-backfill --module orders` | STOP — `Error: --module requires --sub-workspace.` |
| `<TASK_ID> --ut-backfill --sub-workspace api --module` | STOP — `Error: --module requires a value.` |
| `<TASK_ID> --foo` | STOP — `Error: unknown flag --foo. Allowed: --fast, --hard, --tdd, --ut-backfill, --red-team, --validate, --migrate-artifacts, --refresh-routing, --judge, --no-judge, --loop.` |
| `<TASK_ID> --foo=bar` | STOP — `Error: unknown flag --foo=bar. Allowed: --fast, --hard, --tdd, --ut-backfill, --red-team, --validate, --migrate-artifacts, --refresh-routing, --judge, --no-judge, --loop.` |
| `<TASK_ID> --phase=02` | STOP — `Error: unknown flag --phase=02. Allowed: --fast, --hard, --tdd, --ut-backfill, --red-team, --validate, --migrate-artifacts, --refresh-routing, --judge, --no-judge, --loop.` |
| `<TASK_ID> --fast=true` | STOP — `Error: unknown flag --fast=true. Allowed: --fast, --hard, --tdd, --ut-backfill, --red-team, --validate, --migrate-artifacts, --refresh-routing, --judge, --no-judge, --loop.` |
| `<TASK_ID> --fast --foo <content>` | STOP — `Error: unknown flag --foo. Allowed: --fast, --hard, --tdd, --ut-backfill, --red-team, --validate, --migrate-artifacts, --refresh-routing, --judge, --no-judge, --loop.` |
| `<content> <TASK_ID>` | STOP — `Error: TASK_ID must be the first argument; known mode flags must appear after TASK_ID.` |

## Banner Output

When mode is non-default, print one line at the start of Step 4 Report:

```
Mode: fast — research / scope / deps / guardian / red-team / validate skipped; test modes unavailable.
Mode: hard — full research, scope challenge, cross-plan deps, red-team review.
```
