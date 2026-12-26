# tdk-epic-prd Quality Guidelines

Use these checks before reporting `/tdk-epic-prd` completion.

## Source Trace

- Every durable claim should trace to `discovery.md`, `problem.md`,
  `personas.md`, or `mvp-scope.md`.
- Mark inferred claims with confidence: `high`, `medium`, or `low`.
- Low-confidence claims should become assumptions or open questions.
- Do not cite discovery as requirement authority. Child specs own requirements.

## Product Alignment

- Keep `prd.md` compact and decision-oriented.
- Capture user/persona value, current pain, MVP appetite, risks, and no-gos.
- Avoid implementation detail, task wording, technical architecture, and formal
  acceptance criteria.
- Product-wide facts stay with constitution/product context workflows, not epic
  PRD.
- The `Impact` column and `## Impact Surface` of `slice-map.md` name only
  sub-workspaces and modules from the project config, memory domains, and
  in-flight work. They are not technical architecture: interface docs,
  architecture docs, and the workspace dependency policy are read by
  `/tdk-epic-hld`.

## Slice Map

- Use slug slice keys such as `onboard-admin-user` or `export-review-report`.
- Slug slice keys are navigation labels only; they are not requirement IDs.
- No catch-all slices.
- Reject rows whose capability is effectively "all features", "entire MVP",
  "complete platform", "everything", or a similarly bundled scope.
- Each slice should be independently specifiable through child `/tdk-specify`.
- At least one slice should be possible without depending on every other slice.
- Use priority for sequencing, not to define requirement authority.

## Open Questions

- `Blocking Questions` are decisions that block reliable downstream epic design
  or breakdown readiness.
- `Non-Blocking Questions` are useful follow-ups that do not block child spec
  seeding.
- Blocking questions must be reflected in `epic-prd.md` readiness.
- If Blocking Questions are non-empty, the PRD blocks downstream epic design or breakdown readiness.

## Interview Alignment

- Ask only artifact-grounded questions.
- Persist durable answers into `prd.md`, `slice-map.md`, `open-questions.md`, or
  `epic-prd.md`.
- Record decisions that a later `--force` must keep as `(interview)` entries in
  `epic-prd.md` `## Review Log`.
- Do not persist raw transcript content.
- Do not add `interview.md`.

## Self-Review

Review the four epic PRD files in two passes. The first pass checks consistency
across `epic-prd.md`, `prd.md`, `slice-map.md`, and `open-questions.md`. The
second pass rereads the discovery artifacts and checks that no claim from them
was dropped. A claim the user rejected or changed in an interview, in this run or
in an `(interview)` entry of `## Review Log`, is not a dropped claim: the user's
answer wins over discovery. Fix objective failures in place. Tell the user only when a pass
changes something they already approved. Under `--review`, fix nothing: report
each failure as a finding for the review panel.

An epic PRD set passes when:

- No slice is cut by technical layer, such as one UI slice, one API slice, and
  one storage slice for the same capability.
- `## Suggested Build Order` has no forward dependency: no slice comes before a
  slice it depends on.
- Every slice delivers value to its primary actor on its own.
- No slice is a catch-all.
- Every unit the epic touches is a slice, is out of scope, or is a touch point
  with a named owner.
- Each shared decision is recorded in one place only; other places point to it.
- `## Blocking Questions` matches the readiness gate in `epic-prd.md`.

## Impact Scan

Scan impact from docs and config only; never read code. Write each finding as a
`## Impact Surface` row of `slice-map.md` with one label:

- `confirmed`: the config or an artifact names it directly.
- `candidate`: inferred, for example from a name match or a memory domain; a
  later check confirms or drops it.
- `unknown`: docs and config cannot decide it.

Sources:

- **Sub-workspaces and modules.** Match each slice against
  `PROJECT_CONTEXT.subWorkspaces[].name` and `subWorkspaces[].modules[].name`.
  A monolith that declares neither gets one row saying so.
- **Memory.** Take `domains` from the memory status block of the review panel
  reference (`## Memory Status`). Write each domain a slice touches as a row
  labeled `candidate`; the memory member of the review panel confirms it later.
  When the memory status is not `ready`, write one row naming the status instead.
- **In-flight work.** Look only in the default folder
  (`PROJECT_CONTEXT.featureEnv.defaultFolder`, fallback `feature`) under
  `SPECS_ROOT`, never under `archive/`. A directory there is in flight when it
  holds a `spec.md` whose `status` is not `done`, `cancelled`, or `archived`,
  or when it holds `epic-prd.md` or `tasks-breakdown.md`. Skip `FEATURE_DIR`
  itself and every spec whose `promoted_from` starts with `<TASK_ID>#`, with or
  without the folder prefix: those are this epic's own children. Read only
  `## 3. Impact Surface` of each spec and `epic-prd/slice-map.md` of each other
  epic. Known limit: other folders, such as `hotfix/`, are not scanned.
- **Cross-epic questions.** Answer three questions and write the answers into the
  slice's `Depends on` and `prd.md` `## Risks And No-Gos`, without adding a
  column:
  - Does the epic change a shared concept, an invariant, or an item of another
    epic?
  - Who owns each cross seam, and what happens while the other side is not done?
  - Do two slices that do not depend on each other share a module or schema? If
    so, add the dependency or merge the slices only in a run that writes the
    slice table (create or `--force`). Under `--review` or in a replay, raise it
    as a finding for the review panel naming both slice keys; in a replay under
    `--no-review`, add it to `## Blocking Questions` naming both slice keys.

Each clean result states what was checked and in which scope, for example
`no overlap in 4 in-flight specs under feature/`. Write "nothing found"
differently from "not checked". Always keep the row stating
`code-level collisions not checked`; child `/tdk-specify` Step 1.5 checks them.
