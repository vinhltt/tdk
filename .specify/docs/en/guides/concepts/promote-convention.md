# Concept: Promote Convention: Child Spec Seed -> Child Spec

> How to turn a `/tdk-task-breakdown` seed into an independent **child spec**
> that runs the normal child implementation pipeline.

A child spec is **not** a new recursion engine. In the epic flow, the parent lane is:

```text
/tdk-epic-prd -> /tdk-epic-hld -> /tdk-task-breakdown
```

Only after `tasks-breakdown/` exists does a selected seed become a child `spec.md`
through `/tdk-specify`. Parent epic traceability stays in the seed file through
`slice_key`, PRD refs, and HLD refs. The child records which seed it came from as
`promoted_from: "<epic-task-id>#<slice_key>"`, copied from the seed's `Seed ref:`
line, and has no `parent_spec`. `parent_spec` is optional and only applies
when the child is explicitly linked to an existing parent `spec.md`.

---

## Sizing Rule: Seed vs Child Spec

Decompose first with `/tdk-task-breakdown`. For each seed, decide:

| Keep as a **seed/tracker item** | Create a **child spec** |
|-------------------------|-----------------------------|
| Not selected for implementation yet | Needs its own requirements, scope, and acceptance criteria |
| Still just parent decomposition context | Needs its own specify -> clarify -> plan -> implement cycle |
| One seed file under `tasks-breakdown/` | Independent `specs/<child-id>/` directory |

Create a child spec only when the seed is independently specifiable. Do not plan or
implement the parent epic as one large unit after task breakdown.

---

## Manual Seed Flow (MVP)

Seed-to-child-spec is a **manual content-seed** convention. There is no auto-promote
engine and no marker heuristic.

```text
parent epic -> /tdk-epic-prd -> /tdk-epic-hld -> /tdk-task-breakdown
   -> tasks-breakdown/task-NNN-{slice}.md
      -> /tdk-specify <child-id> "<seed content>"
      -> child spec at specs/<child-id>/
      -> child clarify -> child plan -> child implement
```

Steps:

1. Pick a seed from `tasks-breakdown.md`.
2. Choose `<child-id>` — an ordinary task id (e.g. `feat-123`), validated by the normal
   task-id grammar. **No `{epic}/{child}` path nesting** — the link lives only in
   frontmatter, never in the directory path.
3. Run the seed's Suggested Child Spec Command:
   `/tdk-specify <child-id> "<seed content from the seed file>"`. Keep its last
   line, `Seed ref: <epic-task-id>#<slice_key>`; `/tdk-specify` copies that ref
   into the child's frontmatter as `promoted_from`.
4. Carry the seed traceability into the child spec text: source slice key, PRD refs,
   HLD refs, assumptions/risks, and clarify questions.
5. Run child `/tdk-clarify`, child `/tdk-plan`, and child `/tdk-implement`.
   Child specs do not run HLD by default.

---

## `promoted_from` Format Rule

| Child created from | Frontmatter |
|--------------------|-------------|
| A `/tdk-task-breakdown` seed | `promoted_from: "<epic-task-id>#<slice_key>"`, no `parent_spec` |
| A parent `spec.md` | `parent_spec: <[folder/]ticket>` and `promoted_from: "<work-item-id>"` |
| Nothing (root spec) | Neither field |

- `<epic-task-id>` includes the category folder when the epic is not in the
  default folder, as `parent_spec` does: `promoted_from: "epic-001#avatar-upload-validation"`,
  or `promoted_from: "test/epic-002#login-audit"`.
- The older form, `promoted_from: "<work-item-id>"` without `parent_spec`, still
  reads as before in the TDK workflow. The opt-in tracker sync cannot tell which
  seed such a child came from: it reports the spec as `unlinked`, never creates an
  issue for it, and its preview suggests a `<epic-task-id>#<slice_key>` value.
  Write that value into `promoted_from` to link the child to its seed's issue.
  Until then, a child whose old value names the epic keeps the epic's rolled-up
  tracker status at `in_progress`.
- With tracker sync, a child promoted from a seed updates the issue of that seed.
  Its state lives in the epic's `tracker-sync.json`, under `seed:<slice_key>`.
  Sync finds children by `promoted_from`, also under `archive/`.

---

## Optional `parent_spec` Format Rule

Use `parent_spec` only when the child is linked to an actual parent `spec.md`.
Do not use `parent_spec` to point at `epic-prd.md`, HLD artifacts, or
`tasks-breakdown/` seed files.

When used, `parent_spec` MUST use the same `[folder/]ticket` form used to address the spec.
**Include the category folder whenever the parent is not in the default folder.**

| Parent location | Correct `parent_spec` |
|-----------------|-----------------------|
| Default folder (e.g. `feature/feat-100`) | `parent_spec: feat-100` |
| Non-default folder (e.g. `test/aa-100`) | `parent_spec: test/aa-100` |
| Non-default folder (e.g. `sub/feat-100`) | `parent_spec: sub/feat-100` |

A bare `feat-100` resolves through the default folder. Storing a non-default-category
parent **without** its folder resolves to the wrong directory and produces a false
"parent not found" STOP at plan-time.

`parent_spec` is the single source of truth for a spec-to-spec link (`child_specs[]`
is never stored — children are derived by querying `parent_spec`).

---

## Link Integrity (fail-loud at plan-time)

When a child spec declares `parent_spec`, `/tdk-plan` validates the link before
generating a plan. If the parent `spec.md` does not exist, planning **STOPs** with
a non-zero exit and a stderr error.

This is a **hard STOP even when the parent was legitimately archived or deleted**. A
missing parent forces you to demote the child first (clear `parent_spec`) rather than
silently generating a plan against a broken link. The resolution is path-traversal
guarded — a crafted `parent_spec` cannot escape the specs root.

Archiving a parent with `bun src/commands/feature/archive.ts <feature-id>` moves its
directory under `<specsRoot>/archive/`, so every child `parent_spec` that names it
becomes dangling. The archive command reports those children before moving but never
rewrites them; demote them before their next `/tdk-plan`.

---

## Demote / Unlink

Two distinct operations share the word "demote" — pick by intent. Loose coupling
(seed content and optional frontmatter link, not path nesting) makes both safe.

**Unlink (the parent is gone).** When `/tdk-plan` STOPs because `parent_spec` points at
an archived or deleted parent, clear the `parent_spec` field. The child survives as a
normal independent root spec and planning proceeds. Nothing else changes — the child
keeps its own spec, tasks, and history.

**Revert the child spec (back to a seed/tracker item).** When the sub-feature should
no longer be its own spec, delete or archive `specs/<child-id>/`, and update
`tasks-breakdown.md` if your workflow records the child spec status there. TDK does
not close the seed's issue for a deleted child. For a `cancelled` or archived child,
the opt-in tracker sync closes the issue only when that status is listed in
`tracker.closeOn` (GitHub and GitLab, `write` access); otherwise close it on the
tracker by hand.

---

## Scope Boundary (what promote is NOT)

- No automatic promote heuristics or marker engine — manual content-seed only.
- No `{epic}/{child}` path nesting and no project-level epic root.
- No status-rollup dashboards in TDK. The opt-in tracker sync can roll an
  epic's status up on the tracker board only.
- Epic PRD/HLD artifacts are parent decomposition context, not parent `spec.md`.
- Child specs do not run HLD by default; they run specify -> clarify -> plan -> implement.
