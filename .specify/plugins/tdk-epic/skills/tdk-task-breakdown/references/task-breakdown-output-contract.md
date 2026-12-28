# Task Breakdown Output Contract

This reference is the single source of truth for `/tdk-task-breakdown` Markdown
artifacts.

Task breakdown is the parent epic decomposition step after `/tdk-epic-hld`. It
turns epic PRD slices plus HLD design context into child spec seeds. It does not
create child specs, implementation plans, code, formal requirement IDs, or
tracker issues.

## Output Layout

The stage manifest is written beside the epic dashboard:

```text
{FEATURE_DIR}/tasks-breakdown.md
```

Seed files are written under:

```text
{FEATURE_DIR}/tasks-breakdown/
```

Allowed files:

```text
tasks-breakdown.md
tasks-breakdown/task-NNN-{slice}.md
```

Do not create `tasks.md`, `spec.md`, tracker config, implementation plans, or
source code.

`tasks-breakdown.md` is authoritative. Consumers and agents must read seed
files listed in the stage manifest, not discover files by globbing the
directory.

## Index Schema

`tasks-breakdown.md` must use this structure:

```markdown
---
task_id: "{TASK_ID}"
source_epic_prd: "epic-prd.md"
source_hld: "high-level-design.md"
artifact_type: "child-spec-seed-breakdown"
tracker_sync: "consumer-owned"
---

# Task Breakdown

## Source

- Epic PRD: `epic-prd.md`
- Slice Map: `epic-prd/slice-map.md`
- Epic HLD: `high-level-design.md`
- Blocking Questions: `None`

## Child Spec Seeds

| # | Slice key | Child spec title | Depends on | Seed file | Status |
|---|-----------|------------------|------------|-----------|--------|
| 001 | avatar-upload-validation | Avatar upload validation | none | [task-001-avatar-upload-validation.md](./tasks-breakdown/task-001-avatar-upload-validation.md) | |

## Dependency Graph

Generated from the dependency table. Do not edit this section.

- Wave 1: 001
- Longest chain: 001 (1)

## Tracker Boundary

These files are portable, tracker-neutral Markdown child spec seeds. TDK core does not create external tracker issues; a consumer that opts in with a free-text `tracker` declaration syncs them with the `tdk-tracker` plugin.

## Sync Boundary

Consumer-owned tracker sync must treat `tasks-breakdown.md` as the manifest. Files not listed in the current manifest are non-authoritative and must not be synced just because they exist in the directory.
```

## Dependency Graph Rules

Derive `## Dependency Graph` from the `## Child Spec Seeds` table with
`.specify/_shared/skills/dependency-graph-section.md`. The table's `#` is the
number and `Slice key` is the item name.

- Write `Depends on` as a comma-separated list, or `none`. Name another seed by the
  `Slice key` of its row, without a note. When the needed slice was grouped into
  another seed, write that seed's `Slice key`; when it was grouped into this seed,
  leave it out.
- Name an external dependency in a few words without a comma. Conditions, owners,
  impact labels, and explanations go in the seed's `## Dependencies`, not in this cell.
- Rewrite the section every time the table is written.
- An ordering preference, such as `## Suggested Build Order` in the slice map,
  appears in the graph only when the `Depends on` cell already states it.

## Seed File Schema

Each `task-NNN-{slice}.md` must use this structure:

```markdown
---
task_id: "{TASK_ID}"
work_item: "NNN"
slice_key: "avatar-upload-validation"
child_spec_title: "Avatar upload validation"
source_epic_prd: "../epic-prd.md"
source_hld: "../high-level-design.md"
tracker_sync: "consumer-owned"
---

# NNN. Avatar upload validation

## Source Slice

- Slice key: `avatar-upload-validation`
- Source PRD refs: `../epic-prd/slice-map.md`, `../epic-prd/prd.md`
- Source HLD refs: `../high-level-design.md`, relevant listed artifact(s)

## Suggested Child Spec Command

```text
/tdk-specify <child-id> "Seed text derived from this slice, boundary, dependencies, assumptions, and risks.
Impact: candidate overlap with the sample-api media module; code-level collisions not checked.
Seed ref: {TASK_ID}#avatar-upload-validation"
```

## Boundary

### In

- Capability and outcome included in this child spec seed.

### Out

- Related parent epic scope explicitly excluded from this child spec seed.

## Dependencies

- Upstream/downstream slice keys or external dependencies.
- Impact hint from `../epic-prd/slice-map.md`: shares the `sample-api` media module with slice `sample-slice` (candidate).

## Assumptions And Risks

- Assumptions or risks that the child spec should clarify.
- Impact hint: overlaps in-flight work `sample-001` on upload limits (candidate); code-level collisions not checked.

## Clarify In Child Spec

- Questions the child `/tdk-clarify` should resolve before planning.
```

## Filename Rules

- Number items from `001`, in the order of the `Slice Table` in `epic-prd/slice-map.md`. A seed that groups several slices takes the place of the first one. When regenerating, seeds that already have a number keep it, and a new seed takes the next number after the highest one in the manifest or in `tasks-breakdown/`.
- Use `task-NNN-{slice}.md`.
- Use lowercase kebab-case for `{slice}`.
- `{slice}` derives from the source slice key.
- Keep filenames stable if regenerating unless the slice meaning changes.

## Seed Ref Rules

- Every seed has one canonical ref, `<epic-task-id>#<slice_key>`: the seed file's `task_id` (the category folder included when non-default, as `parent_spec` does), `#`, and its `slice_key`.
- The seed text of the Suggested Child Spec Command ends with the line `Seed ref: <epic-task-id>#<slice_key>`, alone on its line, with no trailing punctuation.
- `/tdk-specify` copies that ref into the child spec as `promoted_from: "<epic-task-id>#<slice_key>"`. Tracker sync finds the child of a seed by that value, not by `child_spec`.

## Slice Granularity Rules

- One seed should map to one independently specifiable child spec.
- Each seed must cite one source slice key.
- Group tightly related slice-map rows only when they cannot be specified independently.
- Split seeds when actors, outcomes, dependencies, or clarification questions differ materially.
- Do not include implementation file paths unless the epic PRD or HLD already states them.
- Do not add owners, estimates, priorities, labels, milestones, or tracker IDs unless the epic PRD already states them.

## Self-Review

Before writing, review every seed in two passes. The first pass checks that the seed is
consistent with its slice, the epic PRD, and the HLD. The second pass checks that no claim
those sources make about the slice was dropped. A seed passes when:

- A child `/tdk-specify` can run from it without inventing a decision that the seed, the epic
  PRD, or the HLD does not record.
- `### In` and `### Out` draw a real boundary, not a restatement of the slice title.
- It does not duplicate in-flight work recorded in `## Impact Surface` of
  `epic-prd/slice-map.md`.
- It carries the slice's impact hints, when Step 4 found any, in `## Dependencies`,
  `## Assumptions And Risks`, and the seed text before the `Seed ref:` line.

When a source answers a gap, fix the seed wording. When no source answers it, add the
question to `## Clarify In Child Spec`. Tell the user only when a pass changes something they
already approved.

## Source Authority Rules

Valid parent traceability sources:

- `epic-prd.md`
- `epic-prd/prd.md`
- `epic-prd/slice-map.md`
- `epic-prd/open-questions.md`
- `high-level-design.md` and listed HLD artifacts
- slice keys from `epic-prd/slice-map.md`

Task breakdown must not mint `UR-*`, `FR-*`, `SC-*`, or `FS-*`. Only child
`spec.md` artifacts mint formal requirement IDs after `/tdk-specify`.

## Tracker Boundary

Generated seed files are tracker-neutral. Downstream GitHub, GitLab, Backlog,
Jira, or other issue creation is owned by the consumer project and must not be
performed by TDK core.

`tracker_sync: "consumer-owned"` means consumer opt-in via the free-text
`tracker` declaration in `.specify/.specify.json` (for example
`use skill gh-community:gh-cli`) and the `tdk-tracker` plugin, which works through
the integration that declaration names. This skill's own steps never create tracker issues;
when the consumer opts in, sync runs as a separate skill after this one and reads
`tasks-breakdown.md` as the manifest.

## Epic Dashboard

The command also updates the generated task-breakdown section in
`{FEATURE_DIR}/index.md`. That epic dashboard section summarizes the current
stage manifest, number of child spec seeds, tracker boundary, and next command
for child `/tdk-specify`. Preserve user-owned content outside generated
sections. If a generated section already exists, replace it only after explicit
confirmation or when `--force` is supplied.

## Legacy Layout Detection

If `tasks-breakdown/index.md` exists and sibling `tasks-breakdown.md` is missing,
STOP with `legacy layout detected`. Tell the user to rerun
`/tdk-task-breakdown <epic-id>` with `--force` or recreate the test epic. do not auto-migrate
old nested `index.md` content into the new layout.
