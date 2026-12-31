# TDK Workflow Map

> File input/output map for the TDK command workflow.
> Use this to see which files each `/tdk-*` command reads, writes, and passes downstream.

---

![TDK lifecycle workflow](../../assets/lifecycle-share-graph.png)

## Plugin Ownership Boundary

The workflow remains one command/artifact graph even though its maintainers are
split across plugins:

| Workflow lane | Owning plugin |
|---|---|
| Child spec, clarify, plan, implement, analyze, status, and archive | `tdk-core` |
| Project inception, constitution, architecture, workspace layout/config, dependency policy, and sub-workspace docs | `tdk-inception` |
| Parent epic discovery, PRD, HLD, and task breakdown | `tdk-epic` |
| Generic research/scout/context/problem-solving helpers | `tdk-utils` |
| Opt-in issue tracker sync and pull | `tdk-tracker` |
| Opt-in E2E UI tests, Beta | `tdk-test-e2e` |

Every install still resolves the coupled base `tdk-core`, `tdk-inception`,
`tdk-memory`, and `tdk-utils`. This split changes packaging ownership only;
command names, sequence, and artifact paths in the maps below are unchanged.

## Full Workflow Map

```mermaid
flowchart TD
    %% Phase 0: Specification
    REQ[Requirements<br/>Natural Language]
    CONSTITUTION[constitution.md<br/>Project Governance]
    MEMORY_CONTROL[memory-index.md + memory.yaml<br/>Memory v3 Control Plane]
    TYPED_MEMORY[Typed Memory v3 Routes<br/>binding: true Facts]
    ARC42[arc42/<br/>binding: false Summaries]
    GREENFIELD_INCEPTION[project-inception.md<br/>Greenfield Intake]
    BROWNFIELD_ONBOARDING[brownfield-onboarding.md<br/>Brownfield Onboarding]
    ARCHITECTURE_REPORTS[architecture-options.md<br/>architecture-decision.md<br/>architecture-recovery.md]
    TOPOLOGY[workspace-layout-proposal.md/json<br/>Layout Proposal]
    CONFIG_PATCH[config topology apply<br/>Dry-run / Guarded Apply]
    POLICY[workspace-dependency-policy.md<br/>enforcement-snippets.md]
    GOLDEN_PATH[golden-path-scaffold-plan.md<br/>golden-path-recipe.json]
    SUB_WORKSPACE_DOCS[sub-workspaces/name/<br/>README architecture interfaces data-flow engineering]
    AUTOMATION_RECOMMEND[automation-recommendation.md]
    BOOTSTRAP_REPORT[bootstrap-report.md<br/>Needs your review first]
    PROJECT_BOOTSTRAP_REPORT[project-bootstrap-report.md<br/>Needs your review first]
    DISCOVERY[discovery.md + discovery/<br/>Epic Context]
    EPIC_PRD[epic-prd.md + epic-prd/<br/>PRD + Slice Map]
    HLD[high-level-design.md + high-level-design/<br/>Parent HLD]
    TASK_BREAKDOWN[tasks-breakdown.md + tasks-breakdown/<br/>Child Spec Seeds]
    TRACKER_ISSUES[Tracker issues + tracker-links.md<br/>Opt-in tdk-tracker]
    E2E_TEST[e2e/ticket/<br/>viewpoints.md + testcases.md + runs/ts/report.md<br/>Opt-in tdk-test-e2e]

    %% Phase 0: Feature Specification
    REQ -.->|/tdk-greenfield-start<br/>project intake| GREENFIELD_INCEPTION
    REQ -.->|/tdk-brownfield-start<br/>repo onboarding| BROWNFIELD_ONBOARDING
    REQ -.->|/tdk-project-bootstrap<br/>whole project lane, one config question| PROJECT_BOOTSTRAP_REPORT
    GREENFIELD_INCEPTION -.->|/tdk-architecture-advisor<br/>project decision| ARCHITECTURE_REPORTS
    BROWNFIELD_ONBOARDING -.->|/tdk-architecture-advisor --recover-existing<br/>recovery report| ARCHITECTURE_REPORTS
    ARCHITECTURE_REPORTS -.->|/tdk-workspace-layout-propose<br/>proposal only| TOPOLOGY
    TOPOLOGY -.->|/tdk-workflow-config-apply<br/>review/apply| CONFIG_PATCH
    CONFIG_PATCH -.->|/tdk-workspace-dependency-policy<br/>policy only| POLICY
    POLICY -.->|/tdk-golden-path-scaffold<br/>dry-run first| GOLDEN_PATH
    POLICY -.->|/tdk-sub-workspace-docs<br/>arc42-lite docs| SUB_WORKSPACE_DOCS
    SUB_WORKSPACE_DOCS -.->|/tdk-sub-workspace-automation-recommend<br/>one workspace| AUTOMATION_RECOMMEND
    CONFIG_PATCH -.->|/tdk-sub-workspace-bootstrap<br/>docs to routes, every workspace| BOOTSTRAP_REPORT
    REQ -.->|/tdk-discovery<br/>optional, epic| DISCOVERY
    DISCOVERY -.->|/tdk-epic-prd<br/>product alignment| EPIC_PRD
    EPIC_PRD -.->|/tdk-epic-hld<br/>parent design| HLD
    HLD -.->|/tdk-task-breakdown<br/>child spec seeds| TASK_BREAKDOWN
    TASK_BREAKDOWN -.->|child /tdk-specify<br/>seed| SPEC
    TASK_BREAKDOWN -.->|/tdk-tracker-sync<br/>opt-in| TRACKER_ISSUES
    SPEC -.->|/tdk-tracker-sync<br/>opt-in| TRACKER_ISSUES
    TRACKER_ISSUES -.->|/tdk-tracker-pull<br/>then /tdk-specify| SPEC
    REQ -->|/tdk-specify| SPEC[spec.md<br/>Feature Specification]
    DISCOVERY -.->|context only| SPEC
    MEMORY_CONTROL -.->|routes typed facts| TYPED_MEMORY
    TYPED_MEMORY -.->|summarized by| ARC42
    CONSTITUTION -.->|project authority| GREENFIELD_INCEPTION
    CONSTITUTION -.->|project authority| BROWNFIELD_ONBOARDING
    CONSTITUTION -.->|project authority| DISCOVERY
    CONSTITUTION -.->|project authority| SPEC
    TYPED_MEMORY -.->|project authority| GREENFIELD_INCEPTION
    TYPED_MEMORY -.->|project authority| BROWNFIELD_ONBOARDING
    TYPED_MEMORY -.->|project authority| DISCOVERY
    TYPED_MEMORY -.->|project authority| SPEC
    ARC42 -.->|non-binding context| DISCOVERY
    ARC42 -.->|non-binding context| SPEC
    SPEC -->|/tdk-clarify| SPEC_CLARIFIED[spec.md<br/>+ Clarifications<br/>+ Quality Gate]

    %% Phase 1: Architecture & Design
    SPEC_CLARIFIED -->|/tdk-plan| PLAN[plan.md<br/>Implementation Plan]
    SPEC_CLARIFIED -->|/tdk-plan| PHASES[phases/<br/>Executable Work + Owner Sections]
    SPEC_CLARIFIED -.->|when evidence needed| RESEARCH[research/<br/>Conditional External Evidence]
    SPEC_CLARIFIED -.->|when durable evidence needed| REPORTS[reports/<br/>Conditional Internal Evidence]
    SPEC_CLARIFIED -.->|declared machine consumer| CONTRACTS[contracts/<br/>JSON/YAML/GraphQL/Proto]
    SPEC_CLARIFIED -->|/tdk-plan| WIREFRAMES[design/wireframes/<br/>wf-*.html]

    %% Phase 2: Implementation (Solo Path - Primary)
    PLAN -->|/tdk-implement<br/>or --phase NN| CODE_BE[backend/src/<br/>Backend Code]
    PLAN -->|/tdk-implement<br/>or --phase NN| CODE_FE[frontend/pages/<br/>Frontend Code]

    %% Phase 3: Close-out
    PLAN -.->|done: /tdk-review then /tdk-archive<br/>cancelled: /tdk-archive| ARCHIVED[archive/folder/id/<br/>+ close-out.md]
    PLAN -.->|/tdk-test-e2e-viewpoint, -testcase, -run<br/>opt-in, after a done phase| E2E_TEST

    %% Styling
    classDef phase0 fill:#e1f5ff,stroke:#01579b,stroke-width:2px,color:#0f172a
    classDef phase1 fill:#f3e5f5,stroke:#4a148c,stroke-width:2px,color:#0f172a
    classDef phase2 fill:#fff3e0,stroke:#e65100,stroke-width:2px,color:#0f172a
    classDef phase3 fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px,color:#0f172a
    classDef phase4 fill:#fff9c4,stroke:#f57f17,stroke-width:2px,color:#0f172a
    classDef phase5 fill:#ffebee,stroke:#b71c1c,stroke-width:2px,color:#0f172a
    classDef reference fill:#f5f5f5,stroke:#616161,stroke-width:1px,stroke-dasharray: 5 5,color:#0f172a
    classDef code fill:#e3f2fd,stroke:#0d47a1,stroke-width:2px,color:#0f172a
    classDef infra fill:#fce4ec,stroke:#880e4f,stroke-width:2px,color:#0f172a

    class REQ,GREENFIELD_INCEPTION,BROWNFIELD_ONBOARDING,TOPOLOGY,CONFIG_PATCH,POLICY,SUB_WORKSPACE_DOCS,AUTOMATION_RECOMMEND,BOOTSTRAP_REPORT,PROJECT_BOOTSTRAP_REPORT,DISCOVERY,EPIC_PRD,HLD,TASK_BREAKDOWN,SPEC,SPEC_CLARIFIED phase0
    class PLAN,RESEARCH,DATAMODEL,STATETRANS,CONTRACTS,QUICKSTART,WIREFRAMES phase1
    class CONSTITUTION,MEMORY_CONTROL,TYPED_MEMORY,ARC42,UIUX,REF_DATAMODEL,REF_STATE reference
    class CODE_BE,CODE_FE,TESTS code
    class ARCHIVED phase3
    class TRACKER_ISSUES,E2E_TEST infra
```

---

## Phase-by-Phase Details

### Phase 0: Specification

```mermaid
flowchart LR
    REQ[Requirements]
    GREENFIELD_INCEPTION[project-inception.md]
    BROWNFIELD_ONBOARDING[brownfield-onboarding.md]
    ARCHITECTURE_REPORTS[architecture reports]
    TOPOLOGY[workspace-layout-proposal.md/json]
    CONFIG_PATCH[config dry-run/apply]
    POLICY[workspace-dependency-policy.md<br/>enforcement-snippets.md]
    GOLDEN_PATH[golden-path scaffold<br/>recipe/report]
    SUB_WORKSPACE_DOCS[sub-workspace docs<br/>arc42-lite]
    AUTOMATION_RECOMMEND[automation recommendation<br/>one workspace]
    BOOTSTRAP_REPORT[bootstrap-report.md<br/>every workspace]
    PROJECT_BOOTSTRAP_REPORT[project-bootstrap-report.md<br/>whole project lane]
    DISCOVERY[discovery.md + discovery/<br/>Epic Context]
    EPIC_PRD[epic-prd.md + epic-prd/<br/>PRD + Slice Map]
    HLD[high-level-design.md + high-level-design/<br/>Parent HLD]
    TASKS[tasks-breakdown.md + tasks-breakdown/<br/>Child Spec Seeds]
    SPEC[spec.md]
    SPEC_CLAR[spec.md<br/>+ Clarifications]

    REQ -.->|"/tdk-greenfield-start"| GREENFIELD_INCEPTION
    REQ -.->|"/tdk-brownfield-start"| BROWNFIELD_ONBOARDING
    REQ -.->|"/tdk-project-bootstrap<br/>one config question"| PROJECT_BOOTSTRAP_REPORT
    GREENFIELD_INCEPTION -.->|"/tdk-architecture-advisor"| ARCHITECTURE_REPORTS
    BROWNFIELD_ONBOARDING -.->|"/tdk-architecture-advisor --recover-existing"| ARCHITECTURE_REPORTS
    ARCHITECTURE_REPORTS -.->|"/tdk-workspace-layout-propose"| TOPOLOGY
    TOPOLOGY -.->|"/tdk-workflow-config-apply<br/>review/apply"| CONFIG_PATCH
    CONFIG_PATCH -.->|"/tdk-workspace-dependency-policy<br/>policy only"| POLICY
    POLICY -.->|"/tdk-golden-path-scaffold<br/>dry-run first"| GOLDEN_PATH
    POLICY -.->|"/tdk-sub-workspace-docs"| SUB_WORKSPACE_DOCS
    SUB_WORKSPACE_DOCS -.->|"/tdk-sub-workspace-automation-recommend"| AUTOMATION_RECOMMEND
    CONFIG_PATCH -.->|"/tdk-sub-workspace-bootstrap<br/>docs, recommend, scaffold, route"| BOOTSTRAP_REPORT
    REQ -.->|"/tdk-discovery<br/>epic-id brief"| DISCOVERY
    DISCOVERY -.->|"/tdk-epic-prd<br/>epic-id"| EPIC_PRD
    EPIC_PRD -.->|"/tdk-epic-hld<br/>epic-id"| HLD
    HLD -.->|"/tdk-task-breakdown<br/>epic-id"| TASKS
    TASKS -.->|"child /tdk-specify<br/>seed"| SPEC
    REQ -->|"/tdk-specify<br/>feature-id desc"| SPEC
    DISCOVERY -.->|"context only"| SPEC
    SPEC -->|"/tdk-clarify<br/>feature-id"| SPEC_CLAR

    SPEC_CLAR -.->|contains| CONTENT["- Functional requirements<br/>- User stories<br/>- Acceptance criteria<br/>- Clarifications"]

    classDef input fill:#e1f5ff,stroke:#01579b,stroke-width:2px,color:#0f172a
    classDef output fill:#b3e5fc,stroke:#01579b,stroke-width:2px,color:#0f172a
    classDef note fill:#f5f5f5,stroke:#616161,stroke-width:1px,color:#0f172a

    class REQ input
    class GREENFIELD_INCEPTION,BROWNFIELD_ONBOARDING,TOPOLOGY,CONFIG_PATCH,POLICY,SUB_WORKSPACE_DOCS,AUTOMATION_RECOMMEND,BOOTSTRAP_REPORT,PROJECT_BOOTSTRAP_REPORT,DISCOVERY,EPIC_PRD,SPEC,SPEC_CLAR,HLD,TASKS output
    class CONTENT note
```

**Create a child spec from a seed.** A `tasks-breakdown/task-NNN-{slice}.md`
seed that is independently specifiable can become a child spec at
`specs/<child-id>/`. Parent epic traceability stays in the seed refs; `parent_spec`
is only for explicit links to an existing parent `spec.md`. See
[Promote Convention](concepts/promote-convention.md) for the manual seed flow,
optional `parent_spec` rule, and sizing rule.

### Phase 1: Design & Architecture

```mermaid
flowchart TD
    SPEC_CLAR[spec.md<br/>+ Clarifications]

    subgraph REFERENCES[Reference Files]
        CONST[constitution.md]
        UIUX[ui-ux-design.md]
        REF_DM[data-model-template.md.tpl]
    end

    subgraph PLAN_OUTPUT["/tdk-plan output"]
        PLAN[plan.md]
        PHASES[phases/*.md<br/>Data Model / Interfaces / Runbook owner sections]
        RESEARCH[research/<br/>conditional]
        REPORTS[reports/<br/>conditional]
        CONTRACTS[contracts/<br/>conditional machine files]
    end

    SPEC_CLAR -->|/tdk-plan| PLAN_OUTPUT

    CONST -.->|ref| RESEARCH
    REF_DM -.->|legacy migration reference| PHASES

    classDef input fill:#e1f5ff,stroke:#01579b,stroke-width:2px,color:#0f172a
    classDef output fill:#f3e5f5,stroke:#4a148c,stroke-width:2px,color:#0f172a
    classDef reference fill:#f5f5f5,stroke:#616161,stroke-width:1px,stroke-dasharray: 5 5,color:#0f172a

    class SPEC_CLAR input
    class PLAN,PHASES,RESEARCH,REPORTS,CONTRACTS output
    class CONST,UIUX,REF_DM reference
```

### Phase 2: Implementation Paths

#### Solo Path (Primary)
```mermaid
flowchart TD
    PLAN[plan.md<br/>## Phases table]

    subgraph IMPL_OUTPUT[Implementation Output]
        CODE_BE[backend/src/]
        CODE_FE[frontend/pages/]
        TESTS[tests/]
    end

    PLAN -->|"/tdk-implement<br/>[--phase NN]"| IMPL_OUTPUT

    classDef input fill:#f3e5f5,stroke:#4a148c,stroke-width:2px,color:#0f172a
    classDef code fill:#e3f2fd,stroke:#0d47a1,stroke-width:2px,color:#0f172a

    class PLAN input
    class CODE_BE,CODE_FE,TESTS code
```

`/tdk-implement <id>` runs the remaining rows from `plan.md ## Phases` in parallel waves where safe and stops when only rows with an unfinished blocker are left; `/tdk-implement <id> --serial` runs them one at a time in row order instead.
`/tdk-implement <id> --phase NN` runs one selected phase while still honoring dependencies and global stale `in_progress` recovery.

### Phase 3: Close-out And Archive

```mermaid
flowchart LR
    DONE[spec.md + plan.md<br/>status done or cancelled]
    CLOSE[close-out.md]
    ARCH["archive/folder/id/<br/>status archived"]
    MEM[project memory<br/>via /tdk-memory-update]
    RETRO[retro-feedback.md<br/>learning-delta.md]
    REVIEW[reviews/*.md<br/>latest full review]

    DONE -->|"done: /tdk-review id"| REVIEW
    REVIEW -->|"pass: /tdk-archive id"| CLOSE
    DONE -.->|"cancelled: /tdk-archive id"| CLOSE
    CLOSE -->|archive.ts| ARCH
    ARCH -.->|"/tdk-retro-collect<br/>propose, apply"| RETRO
    RETRO -.->|"/tdk-archive --ingest"| MEM
    ARCH -.->|"--auto-upmem"| MEM
```

`/tdk-status` points at the first unmet close-out step from evidence on disk: tests → a current full review → `/tdk-archive` → retro → `/tdk-archive --ingest`. `/tdk-archive` writes `close-out.md`, then moves the feature directory to `<specsRoot>/archive/<folder>/<id>/`. Memory ingest is opt-in. Retro commands still run on the archived id. Manual restore steps live in [manual-restore.md](../../../plugins/tdk-core/skills/tdk-archive/references/manual-restore.md).

### Unit Testing Pipeline

```mermaid
flowchart TD
    SPEC_UT[spec.md<br/>Feature Spec]
    UT_SKILL["consumer UT skill<br/>.claude/skills/{name}/SKILL.md"]

    subgraph PLANNING_UT["Test Planning"]
        UT_PLAN_CMD["/tdk-plan id --ut-backfill<br/>--sub-workspace name"]
        UT_PLAN["plan.md<br/>Test Strategy"]
        UT_PHASES["phases/phase-NN-{module1}.md<br/>phases/phase-NN-{module2}.md<br/>..."]
    end

    subgraph GENERATION_UT["Routed Test Implementation"]
        UT_GEN["consumer test executor/toolset<br/>from ## Delegate Agents / ## Delegate Skills"]
        TEST_FILES["*.test.ts / test_*.py<br/>*Test.php + fixtures"]
    end

    ROUTING["delegate-routing.md<br/>test route only for backfill"]

    ROUTING -->|selects test skills and/or executor agent| UT_PLAN_CMD
    UT_SKILL -->|conventions| UT_PLAN_CMD
    UT_PLAN_CMD --> UT_PLAN
    UT_PLAN_CMD --> UT_PHASES
    UT_PHASES -->|"Delegate Skills / Delegate Agents"| UT_GEN
    UT_SKILL -.->|conventions| UT_GEN
    UT_GEN --> TEST_FILES
    SPEC_UT -.->|optional input| UT_PLAN_CMD

    classDef planning fill:#f3e5f5,stroke:#4a148c,stroke-width:2px,color:#0f172a
    classDef generation fill:#fff3e0,stroke:#e65100,stroke-width:2px,color:#0f172a
    classDef orchestrator fill:#e1f5ff,stroke:#01579b,stroke-width:2px,color:#0f172a
    classDef reference fill:#f5f5f5,stroke:#616161,stroke-width:1px,stroke-dasharray: 5 5,color:#0f172a

    class UT_PLAN_CMD,UT_PLAN,UT_PHASES planning
    class UT_GEN,TEST_FILES generation
    class SPEC_UT,UT_SKILL reference
```

Use `/tdk-plan <id> --ut-backfill` (or `--tdd` for tests-first phases) to fold unit-test planning into `plan.md` phases. Backfill uses the **test route only**; TDD resolves test delegates before domain delegates. Routes may name `/skills`, an `@executor`, or both, rendered as `## Delegate Skills` and `## Delegate Agents` after `Test Quality Gate`. TDK owns baseline rubric, traceability, and gate row completion before a phase becomes done; the consumer test toolset/executor owns framework commands and numeric coverage policy. `--sub-workspace` targets a workspace, `--module` narrows to a module, and `--standalone` on `--ut-backfill` skips spec dependency for existing code. See [routing and readiness](skills-guide.md#detailed-mode-notes) for approval-bound refresh and static/runtime loading boundaries.

For Codex harness installs, materialize `.specify/codex-plugins/**` in the
consumer with setup CLI `convert --all-plugins`, then run manifest compute with
`--write` and `--check` before installation. `convert --check` requires that
materialized output. The default distribution payload intentionally omits these
generated packages and their consumer-local manifest.

### Config & Workspace Management

```mermaid
flowchart TD
    subgraph WS_INIT["Workspace Setup"]
        SUB_INIT["/tdk-sub-workspace-init<br/>frontend / backend"]
        JSON[".specify/.specify.json<br/>Sub-workspace Config"]
    end

    subgraph DOC_COMPARE["Doc Comparison"]
        DIFF["/tdk-config-diff<br/>--sub-workspace name"]
        DIFF_REPORT["Diff Table<br/>Missing / Outdated / OK"]
    end

    subgraph DOC_SYNC["Synchronization"]
        SYNC_CMD["/tdk-config-sync"]
        TO_SUB["--to-sub-workspace<br/>Workspace → Sub"]
        FROM_SUB["--from-sub-workspace<br/>Sub → Workspace"]
        ALL_WS["--all<br/>All Sub-workspaces"]
    end

    subgraph DOC_INDEX["Documentation Index"]
        INDEX_CMD["/tdk-config-index<br/>--sub-workspace name"]
        DOC_MGR["document-manager.md<br/>Auto-generated Index"]
    end

    SUB_INIT --> JSON
    JSON -->|enables| DIFF
    DIFF --> DIFF_REPORT
    DIFF_REPORT -->|informs| SYNC_CMD
    SYNC_CMD --> TO_SUB
    SYNC_CMD --> FROM_SUB
    SYNC_CMD --> ALL_WS
    JSON -->|enables| INDEX_CMD
    INDEX_CMD --> DOC_MGR

    classDef init fill:#e1f5ff,stroke:#01579b,stroke-width:2px,color:#0f172a
    classDef compare fill:#fff9c4,stroke:#f57f17,stroke-width:2px,color:#0f172a
    classDef sync fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px,color:#0f172a
    classDef index fill:#f3e5f5,stroke:#4a148c,stroke-width:2px,color:#0f172a

    class SUB_INIT,JSON init
    class DIFF,DIFF_REPORT compare
    class SYNC_CMD,TO_SUB,FROM_SUB,ALL_WS sync
    class INDEX_CMD,DOC_MGR index
```

Always run `config:diff` before `config:sync` to preview changes. Use `--dry-run` with sync for safe previews. `config:index` generates `document-manager.md` for LLM discoverability.

---

## Workflow File Matrix

| File | Created By | Input From | Used By | Update Frequency |
|----------|-----------|------------|---------|-----------------|
| `<memory root>/constitution.md` | `/tdk-constitution --init <brief\|file>` or `/tdk-constitution` | Existing constitution/memory plus accepted project brief or update delta | Project governance authority for inception, discovery, specification, and planning | Project governance changes |
| `<memory root>/memory-index.md` + `<memory root>/memory.yaml` | `/tdk-memory-init`; bootstrapped by constitution init when absent | Memory route and template metadata | Memory v3 control plane; `memory-index.md` is the route/template source of truth | Memory routing changes |
| `<memory root>/{decisions,risks-and-debt,quality-requirements,integrations,operations,glossary}/*.md` | `/tdk-memory-update`; `/tdk-constitution` when accepted evidence exists | Accepted durable project facts | Typed Memory v3 authority for agents and Guardian (`binding: true`) | Binding project facts change |
| `<memory root>/arc42/*.md` | `/tdk-constitution --init <brief\|file>` or `/tdk-constitution` | Constitution and typed Memory v3 facts | Architecture context/read-models (`binding: false`) that link to typed binding facts | Project knowledge summaries change |
| `.specify/configurations/inception/project-inception.md` | `/tdk-greenfield-start` | Project brief or workspace-local file plus project-inception questions | Readiness-aware recommended greenfield route | New-project intake |
| `.specify/configurations/inception/brownfield-onboarding.md` | `/tdk-brownfield-start` | Existing repo evidence, optional scout output | Evidence/confidence-based brownfield onboarding route | Existing-repo intake |
| `.specify/configurations/inception/project-bootstrap-report.md` | `/tdk-project-bootstrap` | Outcomes of the onboarding or inception, architecture, layout, config gate, memory, constitution, sub-workspace, and `AGENTS.md` steps | Human review of `## Needs your review`, then `/tdk-plan`; a rerun resumes from it | Each run; only the lines of steps that run are rewritten |
| `.specify/configurations/architecture/architecture-options.md` | `/tdk-architecture-advisor` | Inception, onboarding, discovery, spec, scout, README, or bounded repo evidence | Architecture decision review | Project architecture options |
| `.specify/configurations/architecture/architecture-decision.md` | `/tdk-architecture-advisor` | `architecture-options.md` plus accepted assumptions | `/tdk-workspace-layout-propose` or future layout work | Project architecture decision |
| `.specify/configurations/architecture/architecture-recovery.md` | `/tdk-architecture-advisor --recover-existing` | Brownfield onboarding, scout, README, or bounded repo evidence | Brownfield-safe architecture recovery review | Existing-repo recovery |
| `.specify/configurations/workspace-layout/workspace-layout-proposal.md` | `/tdk-workspace-layout-propose` or human-authored layout proposal | Architecture decision/recovery plus inception/onboarding/scout evidence | Human review before dry-run preview | Project layout proposal |
| `.specify/configurations/workspace-layout/workspace-layout-proposal.json` | `/tdk-workspace-layout-propose` or human-authored layout proposal | Architecture decision/recovery plus inception/onboarding/scout evidence | `/tdk-workflow-config-apply` interactive review/apply, or explicit `--dry-run` for automation preview | Project layout changes |
| `.specify/configurations/workspace-topology/workspace-topology.md` | `/tdk-boundary-map` compatibility or human-authored legacy topology proposal | Legacy topology evidence | Human review before dry-run preview | Legacy project topology proposal |
| `.specify/configurations/workspace-topology/workspace-topology.json` | `/tdk-boundary-map` compatibility or human-authored legacy topology proposal | Legacy topology evidence | `/tdk-workflow-config-apply` legacy fallback | Legacy project topology changes |
| `config topology dry-run/apply` | `/tdk-workflow-config-apply` | `workspace-layout-proposal.json`, legacy `workspace-topology.json`, existing JSON `.specify/.specify.json` | Human review; parsed `planHash` passed internally for guarded write | Runtime config preview or guarded config write |
| `.specify/configurations/workspace-dependency-policy/workspace-dependency-policy.md` | `/tdk-workspace-dependency-policy` | layout files, existing `.specify/.specify.json`, repo stack evidence | Human review of dependency guidance | Optional project dependency policy |
| `.specify/configurations/workspace-dependency-policy/enforcement-snippets.md` | `/tdk-workspace-dependency-policy --suggest` | policy report and detected stack evidence | Human-applied enforcement config candidates | Optional snippet guidance |
| `.specify/configurations/module-boundary-policy/module-boundary-policy.md` | `/tdk-module-boundary-policy` compatibility | legacy topology files, existing `.specify/.specify.json`, repo stack evidence | Human review of legacy boundary guidance | Legacy optional project boundary policy |
| `.specify/configurations/golden-path/golden-path-scaffold-plan.md` | `/tdk-golden-path-scaffold --dry-run` | approved layout/config evidence, architecture decision/recovery, optional dependency policy | Human review before recipe approval | Optional skeleton plan |
| `.specify/configurations/golden-path/golden-path-recipe.json` | `/tdk-golden-path-scaffold --dry-run` | scaffold plan and approved layout/config evidence | Set `status: approved` before guarded apply | Optional skeleton recipe |
| `.specify/configurations/golden-path/generated-files-report.md` | `/tdk-golden-path-scaffold --dry-run` or `--yes` | recipe and safety gates | Review created/skipped/existing/refused paths | Scaffold report |
| `<docsPath>/sub-workspaces/<name>/{README,architecture,interfaces,data-flow,engineering}.md` | `/tdk-sub-workspace-docs` | configured sub-workspace path, repomix pack, scout output, optional dependency policy | `/tdk-sub-workspace-automation-recommend` | Per sub-workspace docs refresh |
| `.specify/configurations/automation-recommendations/sub-workspaces/<name>/automation-recommendation.md` | `/tdk-sub-workspace-automation-recommend` | selected sub-workspace docs, dependency policy, official docs, local skill catalog, optional direct skill search | `/tdk-scaffold-from-recommendation` once `status: approved` (`--auto` skips its run question) | Per sub-workspace automation review |
| `.specify/configurations/automation-recommendations/bootstrap-report.md` | `/tdk-sub-workspace-bootstrap` | `subWorkspaces[]` in `.specify/.specify.json`, outcomes of the docs, recommendation, scaffold, and routing steps | Human review of `## Needs your review`, then `/tdk-plan` | Each bootstrap run; a sub-workspace section changes only when its outcome changes |
| `discovery.md` + `discovery/` | `/tdk-discovery` | Epic brief or file, project context, memory, constitution; existing discovery files for ID-only `--interview` | Optional context for `/tdk-epic-prd` | Optional before epic PRD |
| `epic-prd.md` + `epic-prd/` | `/tdk-epic-prd` | Existing `discovery.md`, `problem.md`, `personas.md`, and `mvp-scope.md`; existing PRD files for ID-only `--interview` | Feeds `/tdk-epic-hld`, then `/tdk-task-breakdown` child spec seeds | Optional after discovery |
| `spec.md` + `## Specification Quality Gate` | `/tdk-specify` | User description, child seed from `tasks-breakdown/`, or existing `spec.md` for ID-only `--interview` | `/tdk-clarify`, `/tdk-plan`, all downstream | Feature or child-slice start |
| `spec.md` (+ Clarifications + refreshed quality gate) | `/tdk-clarify` | `spec.md` | `/tdk-plan` | After specify |
| `{docs.path}/custom-workflow/high-level-design-skill-routing.md` | Human-authored from `.specify/templates/high-level-design/high-level-design-skill-routing-template.tpl` | Consumer HLD design skills | `/tdk-epic-hld` as advisory read-only routing | Optional project setup |
| `high-level-design.md` + `high-level-design/` | `/tdk-epic-hld` | `epic-prd.md` + `epic-prd/`; built-in lenses; optional HLD routing; optional `epic-review` route in `delegate-routing.md` for the review panel; existing HLD files for ID-only `--interview` | `/tdk-task-breakdown`, once `## Readiness Gate` ticks `Ready for /tdk-task-breakdown` | Parent epic after PRD |
| `tasks-breakdown.md` + `tasks-breakdown/` | `/tdk-task-breakdown` | `epic-prd.md` + `epic-prd/`; `high-level-design.md` + `high-level-design/` | Child `/tdk-specify` seeds; each seed command ends with `Seed ref: <epic-task-id>#<slice_key>`. `/tdk-status <epic-id>` reads the manifest for child progress | Parent epic after HLD |
| `tracker-links.md` (epic directory); `tracker_issue` in `spec.md` frontmatter | `/tdk-tracker-sync`; `/tdk-tracker-pull` writes `tracker_issue`, or an epic's line in `tracker-links.md` (opt-in `tdk-tracker` plugin) | `tracker` declaration, `tasks-breakdown.md` manifest, `spec.md`, tracker lookups by `tdk-ref:` | Later syncs, to find each unit's issue instead of creating a new one; commit before `/tdk-archive` | Each sync that creates, adopts or links an issue; each pull that writes |
| `tracker-snapshot.md` + `tracker-files/` (task or epic directory) | `/tdk-tracker-pull` (opt-in `tdk-tracker` plugin) | `tracker` declaration, the issue with its comments, parent, epic, sibling or child tasks, linked items and files | Later re-pulls, to report what changed; commit before `/tdk-archive` | First pull after confirmation; a re-pull refreshes it only on approval |
| `<specsRoot>/e2e/<ticket>/viewpoints.md` | `/tdk-test-e2e-viewpoint` (opt-in `tdk-test-e2e` plugin) | `spec.md`, `plan.md` phases, newest review | `/tdk-test-e2e-testcase`; `/tdk-test-e2e-run` (reads it, and writes `base_url` and `e2e_root`); `/tdk-test-e2e-a2z` | After at least one phase is `done`; `approved` after review, `pending` with `--auto` |
| `<specsRoot>/e2e/<ticket>/testcases.md` | `/tdk-test-e2e-testcase` | `viewpoints.md`, `spec.md` | `/tdk-test-e2e-run` | After viewpoints; refreshed when the spec or viewpoints change |
| `<specsRoot>/e2e/<ticket>/runs/<yyyyMMdd-HHmmss>/report.md` | `/tdk-test-e2e-run` | `testcases.md`, the running app, a browser driver | Human review; later runs compare against it | Each run, with its evidence beside it |
| `plan.md` | `/tdk-plan` | `spec.md`, `constitution.md`, optional context | `plan.md ## Phases`, `/tdk-implement [--phase NN]` | Feature start |
| `plan.md ## Phases` | `/tdk-plan` | `spec.md`, design files | `/tdk-implement [--phase NN]` | Feature start |
| `phases/*.md` owner sections | `/tdk-plan` | `spec.md`, plan graph | `/tdk-implement` | Required; data model, prose interfaces, and runbook live with owning work |
| `research/`, `reports/` | `/tdk-plan` | Unresolved external question or declared durable evidence consumer | Indexed supporting evidence | Conditional only |
| `contracts/*.{json,yaml,yml,graphql,proto}` | `/tdk-plan` | Declared machine consumer plus validation command | Generator, validator, runtime, or downstream integration | Conditional only |
| `test-evidence/<yyyyMMdd-HHmmss>/report.md` | `/tdk-test-evidence` | `spec.md`, the running app, a browser driver for UI scenarios | Human review; the `PR summary` block goes into the pull request; commit before `/tdk-archive` | Optional, before a pull request; one folder per run |
| `close-out.md` | `/tdk-archive` | `spec.md`, `plan.md`, phases, reviews, retro files | `/tdk-archive --ingest`; project memory candidates | Once per archive; row statuses update on ingest |
| `<specsRoot>/archive/<folder>/<id>/` | `/tdk-archive` (via `archive.ts`) | Feature directory with status `done` or `cancelled` | `/tdk-status archive/<folder>/<id>`, `/tdk-retro-*` | On archive; not read by plan or specify |
| `backend/src/**` | `/tdk-implement` | `plan.md ## Phases` | Testing | Implementation |
| `frontend/pages/**` | `/tdk-implement` | `plan.md ## Phases`, `page-designs/` | Testing, review | Implementation |
| `plan.md` (TDD/backfill phases) | `/tdk-plan --tdd` \| `/tdk-plan --ut-backfill` | `spec.md` (opt), test/domain routing (TDD) or test routing only (backfill) | `/tdk-implement` with readiness and `Test Quality Gate` before done | Feature UT |
| `phases/phase-NN-{module}.md` (backfill sections) | `/tdk-plan --ut-backfill`; approved `--refresh-routing` for todo delegates | `spec.md` (opt), `delegate-routing.md` test route only | consumer test skills and/or executor via both delegate sections, then gate validation | Feature UT |
| `*.test.ts` / `test_*.py` etc. | consumer test toolset/executor | `phases/phase-NN-{module}.md` | Test runner | Feature UT |
| `.specify/.specify.json` | `/tdk-sub-workspace-init`; minimal seed by `/tdk-project-bootstrap` when no JSON or YAML config exists | Project config | `config:*`, unit-test routing, sub-workspace docs | Project setup |
| `document-manager.md` | `/tdk-config-index` | All docs files | Manual reference, LLM tools | On demand |

---

## Project Knowledge and Reference Files

The constitution and Memory v3 files are managed project knowledge. Arc42 files
are non-binding summaries; typed binding facts remain authoritative. The design
and data-model templates are read-only references.

```mermaid
flowchart LR
    subgraph PROJECT_KNOWLEDGE[Project Knowledge]
        CONST[memory root/<br/>constitution.md]
        MEMORY_CONTROL[memory-index.md + memory.yaml<br/>Memory v3 Control Plane]
        TYPED_MEMORY[Typed Memory v3 Routes<br/>binding: true]
        ARC42[arc42/<br/>binding: false]
    end

    subgraph TEMPLATES[Read-Only Reference Files]
        UIUX[ui-ux-design.md<br/>Design System]
        REF_DM[.specify/templates/<br/>data-model-template.md.tpl]
        REF_ST[.specify/templates/<br/>state-transitions-template.md.tpl]
    end

    subgraph COMMANDS[Commands That Reference]
        DISCOVERY_CMD[tdk-discovery]
        SPECIFY_CMD[tdk-specify]
        PLAN[tdk-plan]
    end

    MEMORY_CONTROL -->|routes| TYPED_MEMORY
    TYPED_MEMORY -.->|summarized by| ARC42
    CONST -.->|governance| DISCOVERY_CMD
    CONST -.->|governance| SPECIFY_CMD
    CONST -.->|principles| PLAN
    TYPED_MEMORY -.->|binding facts| DISCOVERY_CMD
    TYPED_MEMORY -.->|binding facts| SPECIFY_CMD
    TYPED_MEMORY -.->|binding facts| PLAN
    ARC42 -.->|non-binding context| DISCOVERY_CMD
    ARC42 -.->|non-binding context| SPECIFY_CMD
    ARC42 -.->|non-binding context| PLAN
    UIUX -.->|design| PLAN
    REF_DM -.->|enum format| PLAN
    REF_ST -.->|state format| PLAN

    classDef reference fill:#f5f5f5,stroke:#616161,stroke-width:2px,stroke-dasharray: 5 5,color:#0f172a
    classDef command fill:#e3f2fd,stroke:#0d47a1,stroke-width:2px,color:#0f172a

    class CONST,MEMORY_CONTROL,TYPED_MEMORY,ARC42,UIUX,REF_DM,REF_ST reference
    class DISCOVERY_CMD,SPECIFY_CMD,PLAN command
```

---

## Event-Driven Update Triggers

```mermaid
flowchart TD
    START{Event}

    START -->|New epic| DISCOVERY[tdk-discovery]
    START -->|New feature| SPECIFY[tdk-specify]
    START -->|API change| UPDATE_CONTRACT[owner phase contract<br/>or declared machine contract]

    DISCOVERY --> EPIC_PRD[tdk-epic-prd]
    EPIC_PRD --> HLD_CMD[tdk-epic-hld]
    HLD_CMD --> BREAKDOWN[tdk-task-breakdown]
    BREAKDOWN --> CHILD_SPEC[child tdk-specify]
    BREAKDOWN -.->|opt-in| TRACKER["tdk-tracker-sync (opt-in)"]
    START -->|Tracker issue| PULL["tdk-tracker-pull (opt-in)"]
    PULL --> SPECIFY
    SPECIFY --> CLARIFY[tdk-clarify]
    CHILD_SPEC --> CHILD_CLARIFY[child tdk-clarify]
    CHILD_CLARIFY --> CHILD_PLAN[child tdk-plan]
    CLARIFY --> PLAN[tdk-plan]
    CHILD_PLAN --> IMPLEMENT[tdk-implement]
    PLAN --> IMPLEMENT

    UPDATE_CONTRACT --> PLAN

    classDef event fill:#fff3e0,stroke:#e65100,stroke-width:2px,color:#0f172a
    classDef command fill:#e3f2fd,stroke:#0d47a1,stroke-width:2px,color:#0f172a
    class START event
    class DISCOVERY,EPIC_PRD,SPECIFY,CLARIFY,HLD_CMD,BREAKDOWN,CHILD_SPEC,CHILD_PLAN,PLAN,IMPLEMENT,TRACKER,PULL command
```

---

## Workflow File Directory Structure

```
.specify/specs/{task-id}/
├── index.md                            # Epic dashboard and next-command summary
├── discovery.md                        # Optional discovery stage manifest
├── discovery/                          # Optional discovery detail files
├── epic-prd.md                         # Optional epic PRD stage manifest
├── epic-prd/                           # Optional epic PRD details, slice map, and open questions
├── spec.md                             # Phase 0: Feature specification
├── high-level-design.md                # Optional parent epic HLD stage manifest
├── high-level-design/                  # Optional parent epic HLD detail files
├── tasks-breakdown.md                  # Optional child spec seed manifest
├── tasks-breakdown/                    # Optional child spec seed files after HLD
├── tracker-links.md                    # Opt-in tracker links (epic only); commit before archive
├── tracker-snapshot.md                 # Opt-in tracker context from a pull (task or epic); commit before archive
├── tracker-files/                      # Opt-in files downloaded by a pull (task or epic); commit before archive
├── plan.md                             # Required implementation plan + optional artifact index
├── phases/                             # Required executable phases; owns data model/contracts/runbook prose
│   └── phase-NN-*.md
├── research/                           # Conditional external research evidence
├── reports/                            # Conditional durable internal evidence
├── contracts/                          # Conditional machine-consumable contracts
│   └── *.{json,yaml,yml,graphql,proto}
├── design/wireframes/                  # Phase 1: UI wireframes
│   └── wf-*.html
├── page-designs/                       # Phase 1: Screen specifications
│   └── {category}/
│       └── {screen}.md
└── close-out.md                        # Written by /tdk-archive, moves with the folder
```
