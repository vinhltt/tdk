# High-Level Design Output Contract

This reference is the single source of truth for `/tdk-epic-hld` Markdown artifacts.

Epic HLD is the parent design stage between `/tdk-epic-prd` and
`/tdk-task-breakdown`. It turns epic PRD context into decomposition-safe
product/system design artifacts. It does not produce implementation plans, code,
child specs, child spec seeds, tasks, or tracker issues.

Built-in lenses and optional consumer HLD routing may enrich design context
before artifact generation. They are advisory design inputs only; they do not
change the six-file output set or requirement authority.

## Output Layout

The stage manifest is written beside the epic dashboard:

```text
{FEATURE_DIR}/high-level-design.md
```

Detail artifacts are written under:

```text
{FEATURE_DIR}/high-level-design/
```

Allowed files (exactly these six, no others):

```text
high-level-design.md
high-level-design/requirement-overview.md
high-level-design/project-and-technical-overview.md
high-level-design/data-flow.md
high-level-design/screen-flow.md
high-level-design/decisions-and-risks.md
```

Do not create `spec.md`, `tasks.md`, `tasks-breakdown/`, tracker config,
implementation plans, or source code. Issue creation and tracker sync are out of
scope for this stage.

`high-level-design.md` is authoritative. Consumers must read the artifacts
listed in the stage manifest, not discover artifacts by globbing the directory.

## Index Schema

`high-level-design.md` must use this structure:

```markdown
---
task_id: "{TASK_ID}"
source_epic_prd: "epic-prd.md"
artifact_type: "high-level-design"
mode: "epic"
status: "draft"
---

# Epic High-Level Design

## Source

- Epic PRD Manifest: `epic-prd.md`
- Epic PRD: `epic-prd/prd.md`
- Slice Map: `epic-prd/slice-map.md`
- Open Questions: `epic-prd/open-questions.md`
- Blocking Questions: `None`

## Artifact Map

| Artifact | Purpose | Primary Epic Sources |
|----------|---------|----------------------|
| [requirement-overview.md](./high-level-design/requirement-overview.md) | Product objective, scope, personas, slice source map | `prd.md`, `slice-map.md` |
| [project-and-technical-overview.md](./high-level-design/project-and-technical-overview.md) | System context, slice boundaries, dependency map, interface assumptions | `slice-map.md`, HLD lenses |
| [data-flow.md](./high-level-design/data-flow.md) | Cross-slice data/entity lifecycle assumptions | `prd.md`, `slice-map.md` |
| [screen-flow.md](./high-level-design/screen-flow.md) | Epic-level journeys and slice touchpoints | `prd.md`, `slice-map.md` |
| [decisions-and-risks.md](./high-level-design/decisions-and-risks.md) | Slice decisions, rejected splits/merges, risks, assumptions, follow-ups | `prd.md`, `open-questions.md`, HLD lenses |

## Breakdown Readiness Map

| Slice key | Boundary | Depends on | Shared design concern | Suggested child spec seed impact |
|---|---|---|---|---|

## Readiness Gate

Tier: <full|light> (<reason>)

| Check | Status | Note |
|---|---|---|

Verdict: <PASS|CONCERNS|FAIL> — <reason>

| Slice | Blocking item | Proposal |
|---|---|---|

- [ ] Epic PRD artifacts exist
- [ ] `epic-prd/open-questions.md` has no blocking questions
- [ ] `epic-prd/slice-map.md` has no catch-all slice
- [ ] Every artifact traces claims to epic PRD sections or slice keys
- [ ] No `UR-*`, `FR-*`, `SC-*`, or `FS-*` identifiers are minted
- [ ] Ready for `/tdk-task-breakdown`

## Review Log
```

The `mode` field is fixed to `epic` in the current contract. Child specs do not
run HLD by default.

`## Readiness Gate` and `## Review Log` follow the sections of the same names in
`.specify/_shared/skills/epic-review-panel.md`, which defines their content.
Write the `Verdict:` line as plain text at the start of its line, because
`/tdk-task-breakdown` reads it. An HLD whose `## Readiness Gate` has no
`Verdict:` line is an old HLD; never detect one by the heading, which old HLDs
also have. `## Review Log` stays the last section and is copied back verbatim on
update or overwrite.

## Artifact Schemas

Each artifact is text-first. Mermaid blocks are optional and must be clearly
marked optional. Mark originated design detail `assumed`.

### requirement-overview.md

```markdown
## Product Objective        # from epic PRD objectives/outcomes
## Scope (In / Out)         # from epic PRD scope and no-gos
## Personas And Jobs        # from epic PRD personas/JTBD
## Slice Source Map         # slice-key table from slice-map.md
## Breakdown Readiness      # what task breakdown can safely seed
```

Mapping means source reference and decomposition implication, not copied PRD
prose.

### project-and-technical-overview.md

```markdown
## System Context           # parent epic context, not repository topology
## Slice Boundary Map       # slice key / boundary / dependency table
## Dependency Map           # cross-slice and external dependency assumptions
## Interface Assumptions    # ORIGINATED, marked `assumed`
## Security Posture         # ORIGINATED, marked `assumed`
## Operability              # ORIGINATED, marked `assumed`
```

### data-flow.md

```markdown
## Key Entities             # from PRD and slice-map wording
## Cross-Slice Flows        # step table by slice key
## External Dependencies    # dependency / purpose table
## State & Lifecycle        # entity state transitions
## Diagram (optional)       # optional Mermaid
```

### screen-flow.md

```markdown
## Epic Journeys            # parent-level journeys
## Slice Touchpoints        # slice key / actor / touchpoint table
## Steps                    # journey / action / response / next table
## Branch Conditions        # condition / branch-to table
## Related Interfaces       # UI/API/system boundary assumptions
## Diagram (optional)       # optional Mermaid
```

### decisions-and-risks.md

```markdown
## Slice Boundary Decisions # what was split/merged and why
## Alternatives Rejected    # rejected decomposition shapes
## Risks & Mitigations      # decomposition and design risks
## Assumptions to Validate  # originated `assumed` items needing confirmation
## Non-Blocking Follow-Ups  # candidates to clarify in child specs
```

## Epic PRD Source Mapping

| Epic PRD source | Feeds artifact | Section in artifact |
|---|---|---|
| `prd.md` product objective / outcomes | requirement-overview.md | Product Objective |
| `prd.md` scope / no-gos | requirement-overview.md | Scope (In / Out) |
| `prd.md` personas / jobs | requirement-overview.md / screen-flow.md | Personas And Jobs / Epic Journeys |
| `slice-map.md` slice table | requirement-overview.md / project-and-technical-overview.md | Slice Source Map / Slice Boundary Map |
| `slice-map.md` dependencies | project-and-technical-overview.md / data-flow.md | Dependency Map / Cross-Slice Flows |
| `open-questions.md` non-blocking questions | decisions-and-risks.md | Assumptions to Validate / Follow-Ups |

Lens or routed-skill findings may be folded into assumptions, risks, decisions,
or follow-ups only. They must not create new artifacts or become requirement
authority.

## Epic PRD Readiness Gate

Read `epic-prd/open-questions.md`.

STOP before writing any artifact when `## Blocking Questions` contains any
unresolved item. Also STOP when `epic-prd/slice-map.md` lacks independently
specifiable slices or contains catch-all slices such as "all features", "entire
MVP", or "whole epic".

## Traceability Rules

Valid traceability sources are:

- `epic-prd.md`
- epic PRD artifact paths
- epic PRD section names
- slice keys from `epic-prd/slice-map.md`

Do not cite or mint `UR-*`, `FR-*`, `SC-*`, or `FS-*`. Only child `spec.md`
artifacts mint formal requirement IDs.

### Decomposition Rule

HLD informs task breakdown; it does not create child spec seeds itself. If the
design reveals a new slice, split, merge, or unresolved product decision, record
it as a follow-up in `decisions-and-risks.md` and direct the user back to
`/tdk-epic-prd {TASK_ID} --interview` or an epic PRD update. Do not hide new
scope inside HLD.
A review panel finding or an interview answer that changes a slice becomes a row of the gate's
`| Slice | Blocking item | Proposal |` table instead, resolved through
`/tdk-epic-prd {TASK_ID} --interview`.

### Design Detail Rule

Design detail that has no epic PRD home may be originated in
`project-and-technical-overview.md`, `data-flow.md`, or `screen-flow.md`, but
every such entry MUST be marked `assumed`. An assumption the user confirmed in an
interview is marked `assumed (confirmed by user)` instead; it is still an
assumption. Originated design detail is not a
requirement and must not be cited as `UR-*`, `FR-*`, `SC-*`, or `FS-*`.

## Self-Review

After the HLD set is written, review it in two passes. The first pass checks
consistency across the six artifacts and against the epic PRD. The second pass
rereads the four epic PRD files and checks that no claim affecting decomposition
was dropped. Fix objective failures in place. Tell the user only when a pass
changes something they already approved. The user's interview answers, those of
earlier runs recorded as `(interview)` entries included, win over the epic PRD:
never restore a claim the user rejected. An answer that changes a slice or the
scope is the exception: its blocking row holds it, and the slice content stays as
the epic PRD has it. Under `--review`, change nothing: each
failed check becomes a review panel finding.

An HLD set passes when:

- Every originated design detail is marked `assumed` or `assumed (confirmed by user)`.
- No entity or interface appears that the epic PRD does not name, except as
  originated detail marked `assumed` or `assumed (confirmed by user)`.
- Every touched unit (sub-workspace, module, entity, interface) belongs to a
  slice, is out of scope, or is a touch point with a named owner.
- Each shared decision lives in one place; other artifacts point to it instead
  of restating it.
- The Slice Boundary Map in `project-and-technical-overview.md` matches the
  Breakdown Readiness Map in `high-level-design.md`: same slice keys, same
  boundaries.
- The Dependency Map carries every `Depends on` entry of
  `epic-prd/slice-map.md` and contradicts none.

## Interview Alignment

`/tdk-epic-hld --interview` asks its regular questions from these sources, in this
order, until the question budget is used:

1. Material assumptions marked `assumed` that the user has not confirmed, those
   with the widest effect first.
2. `## Slice Boundary Decisions`, `## Dependency Map`, `## Cross-Slice Flows`, and
   `## Risks & Mitigations`.

An assumption is **material** when it does at least one of these; every other
assumption is left to the child specs and is not asked about:

- it affects two or more slices;
- it defines or changes a shared contract, interface, or schema;
- it relies on a part another team or sub-workspace owns;
- it concerns security: permissions, personal data, or secrets.

Count the same assumption once, even when several artifacts mention it. An
assumption that contradicts the epic PRD or a sub-workspace doc is asked first.

Write each answer into the existing HLD files:

| Answer | Write |
|---|---|
| `aligned` on an assumption the question named | Mark it `assumed (confirmed by user)` wherever it is marked `assumed`. It stays an assumption, never a requirement |
| `mismatch` on the design | Correct the HLD section that holds the claim and every other place that states it; mark the corrected detail `assumed (confirmed by user)` |
| `mismatch` that changes a slice or the scope | A row of the gate's `\| Slice \| Blocking item \| Proposal \|` table that states the user's decision, verdict FAIL, next step `/tdk-epic-prd {TASK_ID} --interview`. Leave the slice content of the HLD as it is, in the self-review and in a later regenerate too: only `/tdk-epic-prd --interview` changes a slice |
| `unclear` | `decisions-and-risks.md ## Assumptions to Validate`, without marking it confirmed |
| A blocking row or pending item the user dismissed or lowered by name with a reason, or a pending item that is only `(split)` and that the user decided by name | Remove it from the gate or the pending list, as the panel reference allows |

Also record the decisions that a regenerate would lose on the `- Decisions:` line of
this run's session, as `## Review Log` of the panel reference defines.

## Impact Refinement

Refine the impact that `/tdk-epic-prd` recorded. Read docs and config only,
never source code:

1. Take the touched sub-workspaces from the `Impact` column and
   `## Impact Surface` of `epic-prd/slice-map.md`. For an older slice map with
   neither, match the slice text against the configured sub-workspace names
   (`PROJECT_CONTEXT.subWorkspaces[].name`). A project with no configured
   sub-workspace has no sub-workspace docs to read; say so in the Dependency Map.
2. For each touched sub-workspace, read its docs under
   `{PROJECT_CONTEXT.docs.path}/sub-workspaces/<name>/`, such as
   `interfaces.md` and `architecture.md`, when they exist.
3. Read the dependency policy that `/tdk-workspace-dependency-policy` writes,
   `.specify/configurations/workspace-dependency-policy/workspace-dependency-policy.md`,
   when it exists.
4. Write the result by slice key into the Dependency Map of
   `project-and-technical-overview.md` and the Breakdown Readiness Map of
   `high-level-design.md`. Label each item `confirmed`, `candidate`, or
   `unknown`. A clean result states what was read and in what scope.
5. Each dependency policy violation becomes a review panel finding with its
   slice key. Under `--no-review`, record it in
   `decisions-and-risks.md ## Risks & Mitigations` instead.
6. Code-level collisions stay `code-level collisions not checked`, left to the
   child `/tdk-specify` Step 1.5. Keep that line in the Dependency Map.

The refinement adds rows and notes to existing sections only. It never adds a
section or a file.

## Boundary

HLD artifacts are tracker-neutral parent design documents. This stage does not
create implementation plans (`/tdk-plan`), code (`/tdk-implement`), child spec
seeds (`/tdk-task-breakdown`), child specs (`/tdk-specify`), or external tracker
issues. Downstream stages consume `high-level-design.md`.

## Epic Dashboard

The command also updates the generated HLD section in `{FEATURE_DIR}/index.md`.
That epic dashboard section summarizes the current stage manifest, HLD readiness,
and next command, picked by the rule of SKILL.md Step 6.5:
`/tdk-task-breakdown {TASK_ID}` only while the `Ready for /tdk-task-breakdown`
box is ticked; `/tdk-epic-hld {TASK_ID}` when the slices changed in the epic PRD since;
`/tdk-epic-prd {TASK_ID} --interview` when the verdict is FAIL; otherwise
`--review` when the panel reference names it; otherwise answering the pending confirmation. Preserve user-owned content outside generated sections. If a generated
section already exists, replace it only after explicit confirmation or when
`--force` is supplied.

## Legacy Layout Detection

If `high-level-design/index.md` exists and sibling `high-level-design.md` is
missing, STOP with `legacy layout detected`. Tell the user to rerun
`/tdk-epic-hld <epic-id>` with `--force` or recreate the test epic. do not auto-migrate
old nested `index.md` content into the new layout.
