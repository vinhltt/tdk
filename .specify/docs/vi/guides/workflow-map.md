# TDK Workflow Map

> Bản đồ input/output file cho TDK command workflow.
> Dùng file này để xem mỗi command `/tdk-*` đọc file nào, ghi file nào, và truyền gì cho bước sau.

---

![TDK lifecycle workflow](../../assets/lifecycle-share-graph.png)

## Ranh Giới Plugin Ownership

Workflow vẫn là một đồ thị command/artifact thống nhất dù trách nhiệm bảo trì
được tách giữa các plugin:

| Workflow lane | Plugin sở hữu |
|---|---|
| Child spec, clarify, plan, implement, analyze, status, và archive | `tdk-core` |
| Project inception, constitution, architecture, workspace layout/config, dependency policy, và sub-workspace docs | `tdk-inception` |
| Parent epic discovery, PRD, HLD, và task breakdown | `tdk-epic` |
| Generic research/scout/context/problem-solving helpers | `tdk-utils` |
| Đồng bộ và pull issue tracker (opt-in) | `tdk-tracker` |
| E2E UI test (opt-in, Beta) | `tdk-test-e2e` |

Mỗi lần cài vẫn phân giải thành bộ base gắn kết gồm `tdk-core`, `tdk-inception`,
`tdk-memory`, và `tdk-utils`. Việc tách này chỉ thay đổi quyền sở hữu đóng gói;
tên command, trình tự, và đường dẫn artifact trong các map bên dưới không đổi.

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
    TRACKER_ISSUES -.->|/tdk-tracker-pull<br/>rồi /tdk-specify| SPEC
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
    SPEC_CLARIFIED -.->|khi cần evidence| RESEARCH[research/<br/>Conditional External Evidence]
    SPEC_CLARIFIED -.->|khi cần durable evidence| REPORTS[reports/<br/>Conditional Internal Evidence]
    SPEC_CLARIFIED -.->|declared machine consumer| CONTRACTS[contracts/<br/>JSON/YAML/GraphQL/Proto]
    SPEC_CLARIFIED -->|/tdk-plan| WIREFRAMES[design/wireframes/<br/>wf-*.html]

    %% Phase 2: Implementation
    PLAN -->|/tdk-implement<br/>or --phase NN| CODE_BE[backend/src/<br/>Backend Code]
    PLAN -->|/tdk-implement<br/>or --phase NN| CODE_FE[frontend/pages/<br/>Frontend Code]

    %% Phase 3: Close-out
    PLAN -.->|done: /tdk-review then /tdk-archive<br/>cancelled: /tdk-archive| ARCHIVED[archive/folder/id/<br/>+ close-out.md]
    PLAN -.->|/tdk-test-e2e-viewpoint, -testcase, -run<br/>opt-in, sau một phase done| E2E_TEST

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

## Chi Tiết Theo Phase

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

**Tạo child spec từ seed.** Một seed `tasks-breakdown/task-NNN-{slice}.md`
có thể spec độc lập có thể trở thành child spec tại `specs/<child-id>/`.
Traceability của parent epic nằm trong seed refs; `parent_spec` chỉ dành cho
link rõ ràng tới một parent `spec.md` đã tồn tại. Xem
[Promote Convention](concepts/promote-convention.md) để biết manual seed flow,
optional `parent_spec` rule, và sizing rule.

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

`/tdk-implement <id>` chạy các row còn lại từ `plan.md ## Phases` theo wave song song khi an toàn và dừng khi chỉ còn các row có blocker chưa xong; `/tdk-implement <id> --serial` thì chạy lần lượt từng row theo thứ tự row.
`/tdk-implement <id> --phase NN` chạy một selected phase, đồng thời vẫn tôn trọng dependencies và global stale `in_progress` recovery.

### Phase 3: Close-out và Archive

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

`/tdk-status` chỉ ra bước close-out đầu tiên chưa xong dựa trên evidence trên disk: tests → full review còn hiệu lực → `/tdk-archive` → retro → `/tdk-archive --ingest`. `/tdk-archive` ghi `close-out.md`, rồi move feature directory sang `<specsRoot>/archive/<folder>/<id>/`. Memory ingest là opt-in. Các command retro vẫn chạy trên id đã archive. Các bước restore thủ công nằm ở [manual-restore.md](../../../plugins/tdk-core/skills/tdk-archive/references/manual-restore.md).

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

Dùng `/tdk-plan <id> --ut-backfill` (hoặc `--tdd` cho tests-first phases) để đưa unit-test planning vào `plan.md`. Backfill **chỉ dùng test route**; TDD lấy test delegates trước domain delegates. Route có thể dùng `/skills`, `@executor` hoặc cả hai, thành `## Delegate Skills` và `## Delegate Agents` sau `Test Quality Gate`. TDK sở hữu baseline rubric, traceability và gate row completion trước khi phase done; consumer test toolset/executor sở hữu framework commands và numeric coverage policy. `--sub-workspace` chọn workspace, `--module` thu hẹp module, còn `--standalone` trên `--ut-backfill` bỏ spec dependency cho code hiện có. Xem [routing và readiness](skills-guide.md#detailed-mode-notes) để hiểu refresh có approval và ranh giới static/runtime loading.

Để cài Codex harness, hãy materialize `.specify/codex-plugins/**` trong
consumer bằng setup CLI `convert --all-plugins`, rồi chạy manifest compute với
`--write` và `--check` trước khi cài. `convert --check` yêu cầu output đã được
materialize. Default distribution payload chủ ý không chứa các generated package
này và manifest cục bộ của consumer.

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

Luôn chạy `config:diff` trước `config:sync` để preview changes. Dùng `--dry-run` với sync để preview an toàn. `config:index` generate `document-manager.md` để LLM dễ discover.

---

## Workflow File Matrix

| File | Created By | Input From | Used By | Update Frequency |
|----------|-----------|------------|---------|-----------------|
| `<memory root>/constitution.md` | `/tdk-constitution --init <brief\|file>` hoặc `/tdk-constitution` | Existing constitution/memory cùng accepted project brief hoặc update delta | Project governance authority cho inception, discovery, specification, và planning | Khi project governance đổi |
| `<memory root>/memory-index.md` + `<memory root>/memory.yaml` | `/tdk-memory-init`; được constitution init bootstrap khi còn thiếu | Memory route và template metadata | Memory v3 control plane; `memory-index.md` là source of truth cho route/template | Khi memory routing đổi |
| `<memory root>/{decisions,risks-and-debt,quality-requirements,integrations,operations,glossary}/*.md` | `/tdk-memory-update`; `/tdk-constitution` khi có accepted evidence | Accepted durable project facts | Typed Memory v3 authority cho agents và Guardian (`binding: true`) | Khi binding project facts đổi |
| `<memory root>/arc42/*.md` | `/tdk-constitution --init <brief\|file>` hoặc `/tdk-constitution` | Constitution và typed Memory v3 facts | Architecture context/read-models (`binding: false`) link tới typed binding facts | Khi project knowledge summaries đổi |
| `.specify/configurations/inception/project-inception.md` | `/tdk-greenfield-start` | Project brief hoặc workspace-local file cộng với project-inception questions | Readiness-aware recommended greenfield route | New-project intake |
| `.specify/configurations/inception/brownfield-onboarding.md` | `/tdk-brownfield-start` | Existing repo evidence, optional scout output | Evidence/confidence-based brownfield onboarding route | Existing-repo intake |
| `.specify/configurations/inception/project-bootstrap-report.md` | `/tdk-project-bootstrap` | Kết quả của các bước onboarding hoặc inception, architecture, layout, config gate, memory, constitution, sub-workspace và `AGENTS.md` | Người dùng review `## Needs your review`, rồi chạy `/tdk-plan`; lần chạy lại tiếp tục từ report này | Mỗi lần chạy; chỉ ghi lại dòng của các bước có chạy |
| `.specify/configurations/architecture/architecture-options.md` | `/tdk-architecture-advisor` | Inception, onboarding, discovery, spec, scout, README, hoặc bounded repo evidence | Architecture decision review | Project architecture options |
| `.specify/configurations/architecture/architecture-decision.md` | `/tdk-architecture-advisor` | `architecture-options.md` cộng với accepted assumptions | `/tdk-workspace-layout-propose` hoặc future layout work | Project architecture decision |
| `.specify/configurations/architecture/architecture-recovery.md` | `/tdk-architecture-advisor --recover-existing` | Brownfield onboarding, scout, README, hoặc bounded repo evidence | Brownfield-safe architecture recovery review | Existing-repo recovery |
| `.specify/configurations/workspace-layout/workspace-layout-proposal.md` | `/tdk-workspace-layout-propose` hoặc human-authored layout proposal | Architecture decision/recovery cộng với inception/onboarding/scout evidence | Human review trước dry-run preview | Project layout proposal |
| `.specify/configurations/workspace-layout/workspace-layout-proposal.json` | `/tdk-workspace-layout-propose` hoặc human-authored layout proposal | Architecture decision/recovery cộng với inception/onboarding/scout evidence | `/tdk-workflow-config-apply` interactive review/apply, hoặc explicit `--dry-run` cho automation preview | Project layout changes |
| `.specify/configurations/workspace-topology/workspace-topology.md` | `/tdk-boundary-map` compatibility hoặc human-authored legacy topology proposal | Legacy topology evidence | Human review trước dry-run preview | Legacy project topology proposal |
| `.specify/configurations/workspace-topology/workspace-topology.json` | `/tdk-boundary-map` compatibility hoặc human-authored legacy topology proposal | Legacy topology evidence | `/tdk-workflow-config-apply` legacy fallback | Legacy project topology changes |
| `config topology dry-run/apply` | `/tdk-workflow-config-apply` | `workspace-layout-proposal.json`, legacy `workspace-topology.json`, existing JSON `.specify/.specify.json` | Human review; parsed `planHash` được truyền internally cho guarded write | Runtime config preview hoặc guarded config write |
| `.specify/configurations/workspace-dependency-policy/workspace-dependency-policy.md` | `/tdk-workspace-dependency-policy` | layout files, existing `.specify/.specify.json`, repo stack evidence | Human review dependency guidance | Optional project dependency policy |
| `.specify/configurations/workspace-dependency-policy/enforcement-snippets.md` | `/tdk-workspace-dependency-policy --suggest` | policy report và detected stack evidence | Human-applied enforcement config candidates | Optional snippet guidance |
| `.specify/configurations/module-boundary-policy/module-boundary-policy.md` | `/tdk-module-boundary-policy` compatibility | legacy topology files, existing `.specify/.specify.json`, repo stack evidence | Human review legacy boundary guidance | Legacy optional project boundary policy |
| `.specify/configurations/golden-path/golden-path-scaffold-plan.md` | `/tdk-golden-path-scaffold --dry-run` | approved layout/config evidence, architecture decision/recovery, optional dependency policy | Human review trước recipe approval | Optional skeleton plan |
| `.specify/configurations/golden-path/golden-path-recipe.json` | `/tdk-golden-path-scaffold --dry-run` | scaffold plan và approved layout/config evidence | Set `status: approved` trước guarded apply | Optional skeleton recipe |
| `.specify/configurations/golden-path/generated-files-report.md` | `/tdk-golden-path-scaffold --dry-run` hoặc `--yes` | recipe và safety gates | Review created/skipped/existing/refused paths | Scaffold report |
| `<docsPath>/sub-workspaces/<name>/{README,architecture,interfaces,data-flow,engineering}.md` | `/tdk-sub-workspace-docs` | configured sub-workspace path, repomix pack, scout output, optional dependency policy | `/tdk-sub-workspace-automation-recommend` | Refresh docs theo sub-workspace |
| `.specify/configurations/automation-recommendations/sub-workspaces/<name>/automation-recommendation.md` | `/tdk-sub-workspace-automation-recommend` | selected sub-workspace docs, dependency policy, official docs, local skill catalog, optional direct skill search | `/tdk-scaffold-from-recommendation` khi đã có `status: approved` (`--auto` bỏ câu hỏi duyệt lượt chạy) | Automation review theo sub-workspace |
| `.specify/configurations/automation-recommendations/bootstrap-report.md` | `/tdk-sub-workspace-bootstrap` | `subWorkspaces[]` trong `.specify/.specify.json`, kết quả của các bước docs, recommendation, scaffold và routing | Người dùng review `## Needs your review`, rồi chạy `/tdk-plan` | Mỗi lần chạy bootstrap; section của một sub-workspace chỉ đổi khi kết quả của nó đổi |
| `discovery.md` + `discovery/` | `/tdk-discovery` | Epic brief hoặc file, project context, memory, constitution; existing discovery files cho ID-only `--interview` | Optional context cho `/tdk-epic-prd` | Optional trước epic PRD |
| `epic-prd.md` + `epic-prd/` | `/tdk-epic-prd` | Existing `discovery.md`, `problem.md`, `personas.md`, và `mvp-scope.md`; existing PRD files cho ID-only `--interview` | Feed `/tdk-epic-hld`, rồi `/tdk-task-breakdown` child spec seeds | Optional sau discovery |
| `spec.md` + `## Specification Quality Gate` | `/tdk-specify` | User description, child seed từ `tasks-breakdown/`, hoặc existing `spec.md` cho ID-only `--interview` | `/tdk-clarify`, `/tdk-plan`, toàn bộ downstream | Feature hoặc child-slice start |
| `spec.md` (+ Clarifications + refreshed quality gate) | `/tdk-clarify` | `spec.md` | `/tdk-plan` | Sau specify |
| `{docs.path}/custom-workflow/high-level-design-skill-routing.md` | Human-authored từ `.specify/templates/high-level-design/high-level-design-skill-routing-template.tpl` | Consumer HLD design skills | `/tdk-epic-hld` như advisory read-only routing | Optional project setup |
| `high-level-design.md` + `high-level-design/` | `/tdk-epic-hld` | `epic-prd.md` + `epic-prd/`; built-in lenses; optional HLD routing; optional route `epic-review` trong `delegate-routing.md` cho review panel; existing HLD files cho ID-only `--interview` | `/tdk-task-breakdown`, khi `## Readiness Gate` đã tick `Ready for /tdk-task-breakdown` | Parent epic sau PRD |
| `tasks-breakdown.md` + `tasks-breakdown/` | `/tdk-task-breakdown` | `epic-prd.md` + `epic-prd/`; `high-level-design.md` + `high-level-design/` | Child `/tdk-specify` seeds; lệnh gợi ý của mỗi seed kết thúc bằng `Seed ref: <epic-task-id>#<slice_key>`. `/tdk-status <epic-id>` đọc manifest để báo tiến độ các child | Parent epic sau HLD |
| `tracker-links.md` (thư mục epic); `tracker_issue` trong frontmatter của `spec.md` | `/tdk-tracker-sync`; `/tdk-tracker-pull` ghi `tracker_issue`, hoặc dòng của epic trong `tracker-links.md` (plugin opt-in `tdk-tracker`) | Khai báo `tracker`, manifest `tasks-breakdown.md`, `spec.md`, kết quả lookup trên tracker theo `tdk-ref:` | Các lần sync sau, để tìm issue của từng unit thay vì tạo issue mới; commit trước `/tdk-archive` | Mỗi lần sync tạo, adopt hoặc link issue; mỗi lần pull có ghi |
| `tracker-snapshot.md` + `tracker-files/` (thư mục task hoặc epic) | `/tdk-tracker-pull` (plugin opt-in `tdk-tracker`) | Khai báo `tracker`, issue cùng comment, issue cha, epic, các task anh em hoặc task con, item liên kết và file của nó | Các lần pull lại sau, để báo những gì đã đổi; commit trước `/tdk-archive` | Lần pull đầu, sau khi xác nhận; pull lại chỉ làm mới khi được duyệt |
| `<specsRoot>/e2e/<ticket>/viewpoints.md` | `/tdk-test-e2e-viewpoint` (plugin opt-in `tdk-test-e2e`) | `spec.md`, các phase trong `plan.md`, review mới nhất | `/tdk-test-e2e-testcase`; `/tdk-test-e2e-run` (đọc nó, và ghi `base_url`, `e2e_root`); `/tdk-test-e2e-a2z` | Sau khi ít nhất một phase `done`; `approved` sau review, `pending` với `--auto` |
| `<specsRoot>/e2e/<ticket>/testcases.md` | `/tdk-test-e2e-testcase` | `viewpoints.md`, `spec.md` | `/tdk-test-e2e-run` | Sau viewpoint; làm mới khi spec hoặc viewpoint đổi |
| `<specsRoot>/e2e/<ticket>/runs/<yyyyMMdd-HHmmss>/report.md` | `/tdk-test-e2e-run` | `testcases.md`, app đang chạy, một browser driver | Người review; các lần run sau so sánh với nó | Mỗi lần run, kèm evidence bên cạnh |
| `plan.md` | `/tdk-plan` | `spec.md`, `constitution.md`, optional context | `plan.md ## Phases`, `/tdk-implement [--phase NN]` | Feature start |
| `plan.md ## Phases` | `/tdk-plan` | `spec.md`, design files | `/tdk-implement [--phase NN]` | Feature start |
| `phases/*.md` owner sections | `/tdk-plan` | `spec.md`, plan graph | `/tdk-implement` | Required; data model, prose interface, và runbook nằm cùng owning work |
| `research/`, `reports/` | `/tdk-plan` | Unresolved external question hoặc declared durable evidence consumer | Indexed supporting evidence | Chỉ conditional |
| `contracts/*.{json,yaml,yml,graphql,proto}` | `/tdk-plan` | Declared machine consumer cộng validation command | Generator, validator, runtime, hoặc downstream integration | Chỉ conditional |
| `test-evidence/<yyyyMMdd-HHmmss>/report.md` | `/tdk-test-evidence` | `spec.md`, app đang chạy, browser driver cho scenario trên UI | Người review; khối `PR summary` đưa vào pull request; commit trước `/tdk-archive` | Tùy chọn, trước khi mở pull request; mỗi lượt chạy một thư mục |
| `close-out.md` | `/tdk-archive` | `spec.md`, `plan.md`, phases, reviews, retro files | `/tdk-archive --ingest`; project memory candidates | Một lần cho mỗi archive; row status cập nhật khi ingest |
| `<specsRoot>/archive/<folder>/<id>/` | `/tdk-archive` (qua `archive.ts`) | Feature directory có status `done` hoặc `cancelled` | `/tdk-status archive/<folder>/<id>`, `/tdk-retro-*` | Khi archive; plan và specify không đọc |
| `backend/src/**` | `/tdk-implement` | `plan.md ## Phases` | Testing | Implementation |
| `frontend/pages/**` | `/tdk-implement` | `plan.md ## Phases`, `page-designs/` | Testing, review | Implementation |
| `plan.md` (TDD/backfill phases) | `/tdk-plan --tdd` \| `/tdk-plan --ut-backfill` | `spec.md` (opt), test/domain routing (TDD) hoặc chỉ test routing (backfill) | `/tdk-implement` với readiness và `Test Quality Gate` trước khi done | Feature UT |
| `phases/phase-NN-{module}.md` (backfill sections) | `/tdk-plan --ut-backfill`; `--refresh-routing` đã duyệt cho todo delegates | `spec.md` (opt), chỉ test route trong `delegate-routing.md` | consumer test skills và/hoặc executor qua hai delegate sections, rồi kiểm tra gate | Feature UT |
| `*.test.ts` / `test_*.py` etc. | consumer test toolset/executor | `phases/phase-NN-{module}.md` | Test runner | Feature UT |
| `.specify/.specify.json` | `/tdk-sub-workspace-init`; `/tdk-project-bootstrap` tạo bản tối thiểu khi chưa có config JSON hay YAML | Project config | `config:*`, unit-test routing, sub-workspace docs | Project setup |
| `document-manager.md` | `/tdk-config-index` | Tất cả docs files | Manual reference, LLM tools | Khi cần |

---

## Project Knowledge Và Reference Files

Constitution và các file Memory v3 là managed project knowledge. File Arc42 là
non-binding summaries; typed binding facts vẫn authoritative. Design và
data-model templates là read-only references.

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
    START -->|API change| UPDATE_CONTRACT[contracts/ manual edit]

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

```text
.specify/specs/{task-id}/
├── index.md                            # Epic dashboard và next-command summary
├── discovery.md                        # Optional discovery stage manifest
├── discovery/                          # Optional discovery detail files
├── epic-prd.md                         # Optional epic PRD stage manifest
├── epic-prd/                           # Optional epic PRD details, slice map, và open questions
├── spec.md                             # Phase 0: Feature specification
├── high-level-design.md                # Optional parent epic HLD stage manifest
├── high-level-design/                  # Optional parent epic HLD detail files
├── tasks-breakdown.md                  # Optional child spec seed manifest
├── tasks-breakdown/                    # Optional child spec seed files sau HLD
├── tracker-links.md                    # Link tracker (opt-in, chỉ epic); commit trước archive
├── tracker-snapshot.md                 # Ngữ cảnh tracker do pull lưu (opt-in, task hoặc epic); commit trước archive
├── tracker-files/                      # File do pull tải về (opt-in, task hoặc epic); commit trước archive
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
└── close-out.md                        # Ghi bởi /tdk-archive, đi cùng folder khi archive
```
