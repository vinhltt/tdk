# TDK Skills Guide

> **Last updated**: 2026-07-18
>
> **Source baseline**: TDK `60977e8 v1.103.1`
>
> **Chạy ở đâu**: Dùng `/tdk-*` trong **Claude Code chat** (VSCode extension hoặc Claude CLI). Sau khi chạy `convert-flat --harness omp`, dùng `/skill:tdk-*` trong **OMP chat**. Không gõ lời gọi skill vào shell; các lệnh Bun cho setup/routing bên dưới mới là lệnh terminal.

---

## Mục Lục

- [Vì sao dùng TDK?](#vì-sao-dùng-tdk)
- [Tổng Quan](#tổng-quan)
- [Danh Bạ Skill](#danh-bạ-skill)
- [Bảng Tra Nhanh](#bảng-tra-nhanh)
- [Bắt Đầu Nhanh](#bắt-đầu-nhanh)
- [Tham Chiếu Sử Dụng](#tham-chiếu-sử-dụng)
- [Workflow Map](#workflow-map)
- [Các Tình Huống Sử Dụng](#các-tình-huống-sử-dụng)
- [Gợi Ý Và Best Practices](#gợi-ý-và-best-practices)
- [Khắc Phục Sự Cố](#khắc-phục-sự-cố)

---

## Vì sao dùng TDK?

TDK là framework specification-driven development giúp tạo specs, optional portable task breakdowns, plans, và code từ natural language. Bạn mô tả feature; TDK dẫn bạn qua toàn bộ artifact chain — từ requirements đến implementation sẵn sàng đưa vào production.

TDK dùng `.claude/` làm nguồn chuẩn cho skill/agent; setup CLI chuyển đổi nguồn này thành các file chạy trên OMP. Xem [hướng dẫn setup](setup/setup-guide.md) để cài cho từng harness.

## Tổng Quan

TDK command suite cung cấp workflow **specification-driven development**. Bạn mô tả feature bằng natural language, optional capture epic discovery và PRD context trước, rồi commands dẫn bạn qua specification, optional design và task breakdown, planning, và implementation.

### Workflow Pipeline

![TDK lifecycle workflow](../../assets/lifecycle-share-graph.png)

```text
                    ┌─────────────────────────────────────────────────────────────────────┐
                    │                   SPECIFICATION-DRIVEN WORKFLOW                     │
                    └─────────────────────────────────────────────────────────────────────┘

  EPIC SETUP (optional, parent-level)
  ┌──────────────┐    ┌───────────┐    ┌────────────┐    ┌──────────┐    ┌────────────────┐
  │ constitution │    │ discovery │───>│ epic-prd   │───>│ epic-hld │───>│ task-breakdown │
  │ project ctx  │    │ context   │    │ slice map  │    │ design   │    │ child seeds    │
  └──────────────┘    └───────────┘    └────────────┘    └──────────┘    └───────┬────────┘
                                                                                  │
                                                                                  v

  FEATURE / CHILD SPEC LOOP
  ┌──────────────┐    ┌──────────┐    ┌──────────┐    ┌────────────────┐    ┌───────────────────┐
  │ feature brief│───>│ specify  │───>│ clarify  │───>│      plan      │───>│ implement         │
  │ or child seed│    │ (--fast) │    │ (should) │    │ plan.md phases │    │ phase execution   │
  └──────────────┘    └────┬─────┘    └────┬─────┘    └───────┬────────┘    └─────────┬─────────┘
                           │               │                  │                       │
                           v               v                  v                       v
                      ┌──────────┐   ┌──────────────┐   ┌──────────────┐       ┌──────────────┐
                      │quality   │   │spec.md gaps  │   │routed test   │       │status/analyze│
                      │gate in spec│  │resolved      │   │skill         │       │any time      │
                      └──────────┘   └──────────────┘   └──────────────┘       └──────────────┘

  PROJECT-LEVEL (no task ID needed):
  ┌──────────────┐    ┌─────────────────────┐    ┌──────────────────────────┐
  │ constitution │    │ sub-workspace:init  │    │ config:diff/sync/index   │
  └──────────────┘    │ sub-workspace:list  │    └──────────────────────────┘
                      └─────────────────────┘
```

**Minimal feature flow**: `specify` -> `clarify` -> `plan` -> `implement`

**Epic flow**: `constitution` (project-level) -> optional `discovery` -> `epic-prd` -> `epic-hld` -> `task-breakdown` -> child `specify` -> child `clarify` -> child `plan` -> child `implement`

Với selective harness install, đảm bảo các workflow command bạn định dùng đã
được include: feature commands cho minimal specs, parent epic commands cho
discovery/PRD/HLD/breakdown, hoặc cả hai khi đi full epic-to-child flow. Nếu
một command `/tdk-` không có, chạy lại harness installer với workflow commands
cần dùng.

Với feature-sized work, mặc định bỏ qua discovery, epic PRD, HLD, và task breakdown. Nếu feature nhỏ và rõ, spec hiện tại đi thẳng đến `plan` và `implement`. Với broad epic, `epic-prd.md` cộng với `epic-prd/` biến discovery thành product alignment và slice map, `/tdk-epic-hld` thêm parent design context, và `/tdk-task-breakdown` tạo child spec seeds. Mỗi seed sau đó bắt đầu một child `/tdk-specify` loop.

Epic PRD và HLD đều tự review bản nháp của mình, quét impact chỉ từ docs và config, rồi kết thúc bằng một review panel gồm các agent chỉ đọc. Bạn chốt các finding của panel trong một lần trả lời, và HLD ghi kết quả vào `## Readiness Gate`. Usage: `/tdk-epic-prd <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]` và `/tdk-epic-hld <epic-id> [--force] [--interview] [--review | --no-review] [--judge | --no-judge]`. `--review` chạy panel trên artifact đã có mà không generate lại; `--no-review` chỉ bỏ qua panel.

`/tdk-epic-hld <epic-id> --interview` kiểm tra lại với bạn các giả định và quyết định thiết kế của HLD. Khi HLD đã đủ file, command hỏi về các file hiện có và không generate lại gì; khi chưa có HLD, nó tạo HLD rồi hỏi; khi chỉ có một phần số file, nó dừng. Giả định bạn xác nhận được đánh dấu `assumed (confirmed by user)`. Câu trả lời làm đổi một slice hoặc scope trở thành một dòng chặn để `/tdk-epic-prd <epic-id> --interview` xử lý, vì HLD không bao giờ sửa epic PRD. Khi bạn generate lại PRD hoặc HLD, kể cả với `--force`, các quyết định từ những lần interview trước được giữ lại: đó là các entry `(interview)` trong `## Review Log`, nơi mỗi lần chạy ghi tối đa một session.

Mỗi command đọc output của command trước đó. Với minimal feature work, chain là `spec.md` -> `plan.md` với `## Phases` -> source code. Với epic-sized work, optional `discovery.md` cộng với `discovery/` feed `epic-prd.md` cộng với `epic-prd/`; epic PRD feed parent HLD; parent HLD feed task breakdown; task breakdown seed child specs. Child specs không chạy HLD by default.

`/tdk-epic-hld` luôn dùng built-in design lenses và có thể optional đọc `{docs.path}/custom-workflow/high-level-design-skill-routing.md` cho advisory consumer design skills. File HLD routing này tách biệt với `delegate-routing.md`, vốn vẫn là implementation/test routing cho planning và UT workflows. Review panel chạy sau bản nháp HLD (và sau epic PRD) đọc domain riêng `epic-review` trong `delegate-routing.md`: khai một `@agent` architect ở đó để thêm nó vào panel.

### Quyền Sở Hữu Plugin Và Bộ Base Gắn Kết

Quyền sở hữu plugin xác định phạm vi đóng gói và bảo trì source cùng artifact đã
tạo; nó không đổi tên command `/tdk-*` hoặc thay đổi đường dẫn artifact.

| Plugin | Phạm vi sở hữu |
|---|---|
| `tdk-core` | Bàn giao child feature (`specify`, `clarify`, `plan`, `implement`, analysis/status, `archive`) cùng cổng hook/runtime dùng chung |
| `tdk-inception` | Nền tảng project/workspace: bootstrap project bằng một lệnh, greenfield/brownfield intake, constitution, architecture, layout/config, dependency policy, và sub-workspace docs |
| `tdk-epic` | Discovery, PRD, HLD, và task breakdown ở cấp parent epic |
| `tdk-utils` | Các tiện ích dùng chung cho scout, research, tra cứu docs, context, brainstorm, và giải quyết vấn đề, cùng lượt hỏi decision judge tùy chọn |
| `tdk-memory` | Các command domain memory và memory agent |
| `tdk-test-api` | Lập kế hoạch API test, tạo testcase, và sinh mã Playwright TypeScript |
| `tdk-test-e2e` | Opt-in: viewpoint, test case, chạy trên browser và ghi test Playwright cho E2E UI (Beta) |
| `tdk-retro` | Thu thập retrospective, đề xuất bài học, và áp dụng bài học đã được duyệt |
| `tdk-scaffold` | Đề xuất automation, scaffold skill/agent, routing, bootstrap sub-workspace bằng một lệnh, và các recipe có guard |
| `tdk-tracker` | Đồng bộ và pull issue tracker (opt-in) qua tích hợp mà khai báo `tracker` nêu tên |

Mỗi lần cài harness đều phân giải thành bộ base gắn kết gồm `tdk-core`,
`tdk-inception`, `tdk-memory`, và `tdk-utils`. Chọn plugin tùy chọn chỉ bổ sung
workflow vào base; nó không tạo bản cài core-only hoặc inception-only độc lập
về runtime. Xem [Setup Guide](setup/setup-guide.md) để biết bộ chọn và hướng dẫn
cài lại sạch.

---

## Danh Bạ Skill

Section này là contact-card directory cho user-facing TDK skills. Dùng khi cần summary nhanh skill làm gì, có mode/option nào, và khi nào dùng. Dùng [Cheat Sheet](#cheat-sheet) để xem command syntax ngắn gọn và [Usage Reference](#usage-reference) để xem input, output, dependency.

### Visibility Rules

Included:

- `tdk-*` skills trừ khi frontmatter ghi `user-invocable: false`
- verified compatibility routes vẫn có `SKILL.md` hiện hành
- support guides mà user gọi trực tiếp, như `tdk-skill-guide` và `tdk-setup-guide`

Excluded:

- `_shared` folders
- helper skills có `user-invocable: false`
- generic helper skills là internal implementation details

### Core Workflow

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-discovery` | Tạo optional epic context trước product alignment. | `<epic-id> [brief\|file]`, `--force`, `--interview`, `--judge`, `--no-judge` | Work đủ rộng để problem, persona, và MVP context nên tồn tại trước epic PRD. |
| `/tdk-epic-prd` | Biến discovery thành epic PRD, slice map, và blocking questions. | `<epic-id>`, `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | Discovery đã tồn tại và bạn cần product alignment trước decomposition. |
| `/tdk-specify` | Tạo hoặc interview feature/child `spec.md`. | `<id> [desc]`, `--fast`, `--interview`, `--judge`, `--no-judge` | Bạn sẵn sàng viết requirement authority cho một feature hoặc child slice. |
| `/tdk-clarify` | Hỏi tối đa 5 targeted questions trong một tin nhắn và ghi answer lại vào `spec.md`. | `<id>`, `--judge`, `--no-judge`, `--loop` | `spec.md` có gaps cần resolve trước planning. |
| `/tdk-epic-hld` | Tạo parent epic high-level design context, hoặc kiểm tra giả định thiết kế của HLD đã có bằng `--interview`. | `<epic-id>`, `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | Epic PRD tồn tại và cần design lenses trước child breakdown. |
| `/tdk-task-breakdown` | Generate child spec seed Markdown từ epic PRD cộng HLD, kèm sơ đồ phụ thuộc cho biết seed nào bắt đầu cùng lúc được. | `<epic-id>`, `--force` | Một epic cần các child slices có thể spec độc lập. |
| `/tdk-plan` | Tạo implementation plan hoặc chỉ làm mới delegate của phase hiện có. | `<id> [content]`, `--fast`, `--hard`, `--tdd`, `--ut-backfill`, `--red-team`, `--validate`, `--migrate-artifacts`, `--refresh-routing`, `--judge`, `--no-judge`, `--loop` | `spec.md` đã sẵn sàng để lập plan; dùng refresh sau khi duyệt đổi route, hoặc migration cho legacy feature folder. |
| `/tdk-implement` | Execute các row từ `plan.md ## Phases` mà không hỏi về phạm vi: mặc định chạy tất cả row còn lại theo wave song song khi an toàn, dừng ở blocker chưa xong; theo thứ tự row với `--serial`; hoặc đúng một phase với `--phase NN`. | `<id>`, `--serial`, `--phase NN`, `--no-branch`, `--worktree`, `--judge`, `--no-judge`, `--loop` | Plan đã tồn tại và một hoặc nhiều implementation phases đã ready. `--worktree` chạy task trên worktree kể cả khi sub-workspace repository đang rảnh. |
| `/tdk-consistency-check` | Cross-artifact consistency check trên spec, plan, và constitution. | `<id>`, `--deep` | Bạn cần read-only verification trên spec, plan, và phases; thêm `--deep` để verify claim của plan so với source. |
| `/tdk-review` | Review một task đã implement: diff so với spec và success criteria của phase, kèm các fix group và một Ready line `/tdk-plan` trỏ về chính report. | `<id>`, `--phase NN`, `--quick`, `--deep`, `--specialist`, `--judge`, `--no-judge`, `[focus]` | Các phase đã `done` và bạn muốn review code so với spec trước khi ship; ghi một report trong `reviews/`. |
| `/tdk-test-evidence` | Chạy thử một thay đổi đã xong trên app thật và ghi một report cho pull request: có before và after với bug fix hoặc thay đổi hành vi, chỉ có after với feature mới. | `<id>`, `[cần test gì, URL, driver, role của tài khoản]`; [cách dùng](#tdk-test-evidence) | Thay đổi đã implement và bạn muốn thấy nó chạy được trước khi mở pull request, hoặc muốn chứng minh một bug tái hiện được. Với test case của QA, dùng các skill `tdk-test-e2e`. |
| `/tdk-status` | Hiển thị workflow progress, phase nào làm được ngay và phase nào đang chờ phase khác, branch state theo từng repository, evidence về test và review, retro và memory status, cùng command tiếp theo chọn từ evidence đó. Với epic id, báo cáo các child spec của epic: tiến độ, phần nào làm được ngay hoặc đang chờ, và việc làm tiếp theo. | `<id>`, `<epic-id>`, `archive/<folder>/<id>` | Bạn cần read-only status snapshot, hoặc cần biết child nào của epic làm tiếp theo. Spec đã archive vẫn đọc được. |
| `/tdk-archive` | Close-out spec `done` hoặc `cancelled`: ghi `close-out.md` từ artifact của spec, archive folder, có thể ingest memory candidate. | `<id>`, `--auto-upmem`, `--ingest [id]`; [cách dùng](#close-out-và-archive) | Feature đã xong và nên rời danh sách specs đang hoạt động; cũng dùng để ingest hoặc retry memory row của spec đã archive. |

> **Đã đổi tên:** `/tdk-analyze` trở thành `/tdk-consistency-check` từ tdk-core v13.0.0. Tên cũ không còn resolve — tên mới nói đúng thứ skill kiểm tra (artifact consistency), và `--deep` thêm bước verify có giới hạn các claim của plan so với source.

### Project And Architecture

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-project-bootstrap` | Đưa một repository mới hoặc có sẵn thành project TDK đã configure trong một lần chạy: onboarding hoặc inception, architecture, layout, một câu hỏi config, memory domain được suy ra, constitution, sub-workspace, và `AGENTS.md` ở root; review report sau. | `[brief\|file]`, `--brownfield`, `--greenfield`, `--quick` | Ngay sau khi cài TDK, khi bạn muốn một lệnh thay vì chạy lần lượt từng inception command. |
| `/tdk-constitution` | Quản lý constitution authority, Arc42 summaries, và Typed Memory v3 routes. | `/tdk-constitution` (update), `/tdk-constitution --init <brief\|file>` | Project governance hoặc binding durable facts cần init/update. |
| `/tdk-greenfield-start` | New-project intake và safe route recommendation. | `[brief\|file]`, `--full`, `--quick`, `--unknown` | Bắt đầu project mới và chưa chắc nên chạy TDK path nào trước. |
| `/tdk-brownfield-start` | Observe-first onboarding cho existing repository. | `[repo-root]`, `--full`, `--config-only`, `--unknown` | Onboard repo có sẵn mà chưa muốn mutate layout/config quá sớm. |
| `/tdk-architecture-advisor` | Ghi project-level architecture options, decision, hoặc recovery report. | `[input\|file]`, `--recover-existing`, `--unknown` | Cần architecture guidance mà không đổi runtime config hoặc source code. |
| `/tdk-workspace-layout-propose` | Đề xuất workspace layout markdown và JSON. | `[input\|file]`, `--from-existing`, `--unknown` | Architecture evidence nên thành reviewable layout proposal. |
| `/tdk-boundary-map` | Compatibility route cho workspace layout proposal. | `[input\|file]`, `--from-existing`, `--unknown` | Legacy users gọi route cũ. Ưu tiên `/tdk-workspace-layout-propose`. |
| `/tdk-workflow-config-apply` | Review/apply `.specify/.specify.json` changes từ layout evidence. | no flags, `--dry-run`, `--reconcile`, `--yes --expect-hash <hash>`, `--topology <path>` | Layout proposal ready cho guarded runtime config review/apply. |
| `/tdk-workspace-dependency-policy` | Ghi dependency policy report và optional enforcement snippets. | `[layout\|file]`, `--audit`, `--suggest` | Approved layout evidence nên thành reviewable dependency guidance. |
| `/tdk-module-boundary-policy` | Compatibility route cho dependency policy. | `[topology\|file]`, `--audit`, `--suggest` | Legacy users gọi module-boundary route cũ. Ưu tiên `/tdk-workspace-dependency-policy`. |
| `/tdk-golden-path-scaffold` | Tạo hoặc apply guarded golden-path scaffold recipe. | `[layout\|file]`, `--dry-run`, `--yes`, `--preset <name>` | Approved layout/policy evidence nên thành safe empty structure/templates. |

### Workspace And Config

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-config-diff` | Compare workspace và sub-workspace docs. | `--sub-workspace`, `--detailed` | Trước khi sync docs giữa workspace layers. |
| `/tdk-config-sync` | Synchronize docs giữa workspace và sub-workspaces. | `--from-sub-workspace`, `--to-sub-workspace`, `--all`, `--force`, `--dry-run` | Sau khi diff cho thấy docs nên được copy. |
| `/tdk-config-index` | Generate/update document manager index. | `--sub-workspace`, `--full` | Docs cần dễ discover hơn cho LLM tools. |
| `/tdk-sub-workspace-init` | Initialize sub-workspace config entry. | `[name]` | Monorepo/service boundary cần docs/rules context riêng. |
| `/tdk-sub-workspace-list` | List configured sub-workspaces. | no flags | Bạn cần inventory sub-workspace config. |
| `/tdk-sub-workspace-docs` | Generate arc42-lite docs cho một hoặc tất cả sub-workspaces. | `--sub-workspace NAME`, `--all`, `--force` | Sub-workspace docs cần README, architecture, interfaces, data-flow, và engineering pages. |
| `/tdk-sub-workspace-automation-recommend` | Recommend skills/agents cho một sub-workspace. | `--sub-workspace <name>`, `--no-community-search`, `--auto` | Existing sub-workspace docs nên drive automation recommendations. |
| `/tdk-scaffold-from-recommendation` | Đối chiếu skill/agent đã duyệt trong nguồn chuẩn `.claude/`. | `[path]`, `--dry-run`, `--skills-only`, `--agents-only`, `--task <id>`, `--auto` | Duyệt tạo mới, tái sử dụng hoặc patch; không ghi đè ngầm. |
| `/tdk-delegate-routing` | Duyệt, đăng ký và kiểm tra delegate-routing proposal. | `diff`, `register --approval <approvalDigest> --yes`, `register --auto`, `verify`, `--proposal <path>` | Diff đã duyệt chỉ cho phép đúng proposal và route bytes đó; verify không chứng minh runtime readiness. |
| `/tdk-sub-workspace-bootstrap` | Chạy docs, recommendation, scaffold và đăng ký route cho mọi sub-workspace đã configure mà không hỏi; chỉ tạo artifact còn thiếu. | `--sub-workspace <name>` | Sau config apply và trước `/tdk-plan`, khi bạn muốn chạy một lệnh rồi review report sau, thay vì trả lời câu hỏi ở từng bước. |

### Testing And API

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-plan --tdd` / `--ut-backfill` | Fold test-first hoặc backfill planning vào `/tdk-plan` phases. | `<id>`, `--sub-workspace`, `--module`, `--standalone` (chỉ backfill) | Existing feature/code cần test-first hoặc routed unit-test phases như một phần của cùng plan. |
| `/tdk-test-api-plan` | Generate API test plan từ endpoints. | OpenAPI, scout, hoặc manual endpoint input | API coverage cần structured plan trước testcase generation. |
| `/tdk-test-api-generate-testcase` | Generate per-endpoint API testcase files và execution manifest. | reads API test plan | Test plan ready để thành concrete testcase files. |
| `/tdk-test-api-gen-code-playwright-ts` | Generate Playwright TypeScript API test code. | reads testcase files và execution manifest | Testcase files nên thành executable Playwright API tests. |

### Memory And Retro

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-memory-init` | Khởi tạo memory hoặc materialize 20 template mà không phỏng vấn domain. | `--memory-root`, `--ensure-templates`, `--refresh-templates` | Cần memory file-backed hoặc nâng cấp template. |
| `/tdk-memory-update` | Add hoặc modify domain knowledge. | natural-language memory updates | Business rules, services, data models, flows, hoặc decisions thay đổi. |
| `/tdk-memory-query` | Query project memory bằng natural language, hoặc in memory Status Block. | query text, `--status` | Planning/implementation cần memory context. |
| `/tdk-memory-changelog` | Record staged memory changes trong `CHANGELOG.md`. | staged memory root diff | Memory edits ready để document trước commit. |
| `/tdk-memory-checksum` | Kiểm tra integrity bằng Node.js; repair chỉ sau khi được duyệt. | `--memory-root`, `--fix` | Phát hiện drift hoặc chẩn đoán `memory.yaml` lỗi mà không tự chấp nhận byte bị sửa. |
| `/tdk-retro-collect` | Collect retrospective feedback sau TDK spec/session. | reviews, drift, UT results, traces, user feedback | Completed workflow nên feed learning loop. |
| `/tdk-retro-propose` | Propose technical hoặc memory learning deltas từ feedback, có đối chiếu với học cũ của các spec khác. Tìm consumer test skill qua route `test`, và đưa bài học về agent vào toolset skill của agent hoặc recommendation sở hữu agent. | `retro-feedback.md` | Feedback cần reviewable learning changes. |
| `/tdk-retro-apply` | Apply approved learning deltas, hiện học cũ trên cùng target trước mỗi quyết định. In gợi ý chạy lại OMP khi target `.claude/` vừa apply có bản tương ứng dưới `.omp/`. | approved `learning-delta.md` entries | Accepted retro learnings nên update skills/docs/memory. |

Memory skills cần Node.js >=18, không cần Python hay máy chủ transport ngoài.
`memory.yaml` giữ version `"2"`; receipt template là phần bổ sung tùy chọn.
Manifest lỗi chặn writer trước mutation. Guardian lỗi được lưu là NOT CHECKED
và chặn implement cho tới khi xác minh được hoặc user cho phép chạy không kiểm
tra memory. Memory root chỉ có một nguồn: skill TDK chạy
`/tdk-memory-query --status` và dùng Status Block được in ra (`root`, `memory_path`,
`external`, `reader`, `domains`, `constitution`); chúng không tự đọc `memory.path` hay index.
`/tdk-constitution` đi theo cùng root, nên constitution nằm ở
`<memory root>/constitution.md`.

#### Cấu hình memory root

Cấu hình trong `.specify/.specify.json`:

```json
{ "memory": { "path": "../team-memory", "allowExternal": true } }
```

- **Mặc định**: không có `memory` thì giữ `.specify/memory/` (hoặc `memory/` đã có). Hai trường hợp giờ dừng thay vì đoán: project có cả
  `.specify/memory/` và một `memory/` không liên quan nhận `error: ambiguous-default`
  (set `memory.path` để chọn), và tdk-memory cũ chưa có status handshake nhận
  `error: version-skew` (nâng cấp hoặc resync tdk-memory). `allowExternal` phải là JSON
  boolean; chuỗi như `"true"` làm hỏng toàn bộ config.
- **`memory.path`**: path tương đối tính từ workspace root. Path tương đối thoát khỏi
  repo (ví dụ `../team-memory`) tính từ main worktree, nên mọi linked worktree của
  project dùng chung một root; path nằm trong repo thì theo worktree hiện tại. Nên dùng
  path tương đối: path tuyệt đối bị commit vào config và lộ đường dẫn máy (status block
  hiện cảnh báo `absolute-path`).
- **`memory.allowExternal`**: bắt buộc cho root nằm ngoài workspace, và chỉ áp dụng cho
  root mà `memory.path` chỉ tới. Thiếu thì status là `error: external-not-allowed`.
- **Consent khi ghi**: lần ghi đầu vào root external trong một session (init, update,
  constitution, ingest, retro apply) hỏi một lần; session không hỏi được sẽ dừng thay vì
  ghi. Đọc không hỏi.
- **Commit repo memory**: root external thường là repo khác. Thay đổi memory không xuất
  hiện trong diff của workspace; commit ở đó (`git -C <memory root> ...`).
- **Quyền của harness**: harness phải được phép truy cập thư mục external (Claude Code:
  `additionalDirectories` trong settings; Codex: `--add-dir`; chưa verify cho mọi phiên
  bản harness). Nếu không, truy cập file lỗi dù đã bật `allowExternal`.
- **Root dùng chung**: nhiều branch hoặc session có thể dùng chung một root. Ingest hoặc
  update chạy đồng thời có thể dừng giữa chừng vì manifest đã đổi; chạy lại sau khi
  session kia xong.
- **Chuyển memory sẵn có**: không có auto-migrate. Tự chuyển thư mục bằng `git mv` (hoặc
  copy sang repo external), gồm cả `constitution.md`, rồi đặt `memory.path`. Constitution
  còn ở `.specify/memory/` sau khi chuyển sẽ hiện cảnh báo `legacy-constitution`.

#### Obsidian CLI reader (tùy chọn)

Mặc định memory được đọc từ file. Để app Obsidian đang chạy nominate note cho câu hỏi
dạng free-text, hãy mở memory root thành vault và thêm `memory.reader`:

```json
{ "memory": { "reader": { "backend": "obsidian-cli", "vault": "<vault id>", "onUnavailable": "ask" } } }
```

- **Phạm vi**: CLI chỉ nominate path cho query ngôn ngữ tự nhiên và evidence free-text
  của Guardian. Ghi, checksum, định danh chính xác, data model theo type và kiểm tra
  evidence vẫn đi qua file, và mọi path đều được xác minh trên đĩa.
- **`vault`**: nên dùng id trong `obsidian.json` của Obsidian vì tên có thể trùng. Vault
  root phải trùng memory root, mỗi project một vault; nếu không status báo
  `vault-mismatch`.
- **Side effect**: `--status` probe CLI, việc này có thể tự mở app Obsidian.
- **`onUnavailable`** (`not-installed`, `not-running`, `vault-mismatch`): `ask` (mặc
  định) hỏi có đọc file không, và lần chạy không hỏi được thì fallback kèm warning;
  `fallback` đọc file kèm warning; `fail` báo `status: error`.
- **`memory.reader` sai**: không làm lỗi lệnh TDK nào. Giá trị này được coi như không
  có, status hiện `reader-config-invalid`, và memory được đọc từ file.
- **Output Guardian**: skill chỉ truyền `reader` cho `tdk-memory-agent` khi khác `file`.
  Report khi đó ghi `reader: obsidian-cli`, hoặc
  `reader: obsidian-cli (file nomination)` khi có query fallback về file.
- **Git**: trong repo memory, ignore `.obsidian/workspace*.json` và `.trash/`. Hai thư
  mục này luôn nằm ngoài inventory memory, dù dùng reader nào.

### Guide And Research Utilities

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-skill-guide` | Interactive guide cho skills, commands, scenarios, search, và tips. | no args, `<skill-name>`, `scenario <N>`, `search <keyword>`, `tips <skill-name>` | Bạn cần help dùng TDK skill từ installed docs/source. |
| `/tdk-setup-guide` | Interactive setup guide và verifier. | no args, `check`, `verify`, `troubleshoot`, `<topic>` | Cần environment setup, prerequisite checks, hoặc troubleshooting. |
| `/tdk-scout` | Codebase navigation và two-tier source analysis. | task-specific scout input | Planning cần repo structure, relevant files, và code context. |
| `/tdk-handoff` | Giữ context cho một mục đích để người nhận review và xác minh lại; chỉ capture. | `[task-id \| issue-url \| focus]`, `--kind`, `--slug`; [usage](#handoff-capture) | Session khác cần context, proposal cần review, hoặc lỗi trong consumer cần upstream triage. |
| `/tdk-judge` | Hỏi một decision model bạn đã khai báo, làm shadow cạnh khuyến nghị của một gate; không bao giờ đổi khuyến nghị đó, và báo unavailable thay vì bịa ra con số. | `[setup \| focus...]`; các gate nhận `--judge` / `--no-judge`; [usage](#decision-judge) | Bạn muốn có judgment của một decision model về câu hỏi validation, finding của red-team hoặc review, hay câu hỏi clarify và interview trước khi quyết định; `setup` cho biết judge còn thiếu gì và cách cài đặt nó. |
| `docs-seeker` | Route documentation queries tới Context7, GitHub, hoặc web fallbacks. | docs query text | Bạn cần current library/API docs khi làm việc trong TDK. |

### Issue Tracker Sync (Opt-in)

Cần plugin `tdk-tracker` và khai báo `tracker` trong `.specify/.specify.json`: một chuỗi tự do nêu tên skill, MCP server hoặc CLI sẽ dùng, ví dụ `use skill gh-community:gh-cli — repo sample-org/sample-repo`. Chưa có khai báo thì cả hai skill hỏi một lần nên dùng tích hợp nào, và dừng nếu không có câu trả lời. Cách bật và ví dụ: [Setup Guide](setup/setup-guide.md#đồng-bộ-issue-tracker-tùy-chọn).

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-tracker-sync` | Đưa epic, các seed của nó, hoặc một spec lên issue tracker qua tích hợp đã khai báo: tìm issue đã có theo link đã ghi hoặc marker `tdk-ref:`, preview cả batch, xác nhận một lần, rồi tạo, cập nhật và link issue, và ghi từng link vào `tracker-links.md` hoặc `tracker_issue` của spec. | `<task-id>` hoặc `--all` | Một skill vừa in `Tracker: /tdk-tracker-sync <id>`, hoặc bạn muốn tạo issue cho epic và spec đã có. |
| `/tdk-tracker-pull` | Tạo spec từ một issue trên tracker: đọc issue cùng comment, issue cha, epic, các task anh em, item liên kết và file của nó, dựng seed kết thúc bằng `Source issue: <url>`, xác nhận một lần, chạy `/tdk-specify`, ghi `tracker_issue` vào spec mới, rồi lưu ngữ cảnh vào `tracker-snapshot.md` và `tracker-files/` cạnh spec. Pull lại thì báo những gì đã đổi so với snapshot đó. Không bao giờ ghi lên tracker. | `<issue-ref> [<task-id>]` | Công việc bắt đầu từ một issue đã có trên board, hoặc issue bạn từng pull có thể đã thay đổi. |

`/tdk-task-breakdown`, `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`, `/tdk-implement`, `/tdk-review` và `/tdk-archive` kết thúc bằng dòng `Tracker: /tdk-tracker-sync <id>` chỉ khi có khai báo `tracker` và đã cài `tdk-tracker-sync`. Khi khai báo nói rõ là sync tự động (ví dụ "sync automatically"), chúng chạy tiếp sync như một skill riêng; lời lẽ không rõ thì không sync tự động. Các bước của chính các skill này không bao giờ gọi tracker.

### E2E UI Tests (Opt-in, Beta)

Cần plugin `tdk-test-e2e` và một feature có ít nhất một phase `done`. Plugin không cài browser driver hay Playwright: xem [Setup Guide](setup/setup-guide.md#test-e2e-ui-tùy-chọn-beta). File của nó nằm trong `<specsRoot>/e2e/<ticket>/`, ngay cạnh feature được test.

| Skill | Summary | Main modes/options | Dùng khi |
|-------|---------|--------------------|----------|
| `/tdk-test-e2e-viewpoint` | Quyết định cần test gì: đọc spec, plan và review mới nhất, rồi ghi `viewpoints.md` với level, priority và nguồn trong spec cho từng viewpoint, kèm bảng coverage phủ mọi acceptance scenario, FR, edge case và success criterion (`SC-<nnn>`, mục Success Criteria của spec.md). Câu hỏi spec gap hỏi kết quả của nhánh lỗi mà spec bỏ sót (nhập sai, bị từ chối quyền, submit hai lần, tài nguyên hết hạn hoặc đã dùng hết, dữ liệu đã tồn tại), và không chặn gì cả. Khi spec nêu một giới hạn hay một vòng đời, mỗi giá trị biên hay mỗi lần chuyển trạng thái thành một viewpoint riêng, hoặc thành câu hỏi spec gap khi spec không nêu kết quả cho nó. | `<ticket> [--auto]` | Feature đã có phase done và bạn muốn chốt cần test gì trước khi có test case nào. |
| `/tdk-test-e2e-testcase` | Biến các viewpoint `e2e-ui` thành test case từng bước trong `testcases.md`, mỗi expected result gắn với một nguồn trong spec. Mỗi expect line được viết hoặc sửa đều qua bước tự kiểm (đúng với nguồn, bắt được một lỗi mà trang vẫn hiện nhưng hiện sai), nếu không thì được viết chặt lại theo nguồn hoặc chuyển thành câu hỏi. Mỗi luật validate có một test case riêng. Review gate hiện đoạn spec được trích ngay cạnh từng expect line. | `<ticket> [--auto]` | Viewpoint đã sẵn sàng, hoặc spec hay viewpoint đã đổi kể từ lúc viết test case. |
| `/tdk-test-e2e-run` | Chạy test case trên browser và ghi report kèm evidence. Mặc định chỉ giữ evidence; `--codegen` ghi file Playwright `.spec.ts` cho các test case tới mức `--priority` (mặc định `P1`); `--regression` chạy lại các test đã ghi của ticket và phân loại lỗi. Phần Findings liệt kê control mà test case chạm tới nhưng không có locator ổn định. Evidence mode mở một browser trống cho mỗi test case, trừ khi bạn chỉ định browser; `--regression` chạy với `--retries=0` và giữ trace của mỗi test fail làm bằng chứng để phân loại. | `<ticket> [--tc TC-xxx ...] [--codegen [--priority P1\|P2\|P3] \| --regression] [--auto]` | Đã có test case và app đang chạy. |
| `/tdk-test-e2e-a2z` | Chạy cả luồng cho một ticket mà không cần canh: hỏi một lượt ở bước preflight, rồi với `--auto`: chạy viewpoint, testcase, run và run `--codegen` cho test task mới. Với test task đã có, nó chạy update mode của viewpoint và testcase; rồi, khi đã có test được ghi, Playwright sẵn sàng và bạn không từ chối runner settings của nó ở preflight, chạy `--regression` và chạy evidence cho các test case mới hoặc đã đổi, còn không thì chạy evidence cho mọi test case; rồi `--codegen` cho những test case đã pass, tới mức `--priority` (mặc định `P1`). Preflight hiện từng base URL mà run sẽ dùng (evidence, runner), đã che phần nhạy cảm, kèm nguồn của từng URL. | `<ticket> [--priority P1\|P2\|P3]` | Vừa implement hoặc sửa xong một feature và bạn muốn xem kết quả sau. |

Không có `--auto`, `/tdk-test-e2e-viewpoint` và `/tdk-test-e2e-testcase` mở review gate và đánh dấu `approved` cho phần bạn duyệt. Có `--auto` thì chúng không hỏi gì, và mọi thứ chúng ghi vẫn là `pending` cho đến khi bạn chạy lại skill đó không kèm `--auto`. Run không bao giờ chờ review: report đánh dấu các test case chưa được duyệt. `/tdk-test-e2e-a2z` đặt danh sách `## Awaiting your review` ở đầu run report của nó; danh sách này nêu các test case đã pass nhưng nằm ngoài mức nên chưa được ghi (mặc định là P2 và P3), kèm lệnh `--codegen --priority` để ghi chúng. Không skill nào tự commit; hãy tự commit test task và các file test.

### Detailed Mode Notes

#### `/tdk-plan`

| Mode | Effect |
|------|--------|
| default | Normal planning workflow từ `spec.md`, có research/design artifacts khi cần. |
| `--fast` | Minimal planning path cho work nhỏ rõ; skip research/review nặng hơn. Không tương thích với `--tdd` và `--ut-backfill`. |
| `--hard` | Planning nghiêm ngặt hơn với expanded research và review. Có thể kết hợp với `--tdd` hoặc `--ut-backfill`. |
| `--tdd` | Thêm các section tests-first (`Tests Before` / `Refactor` / `Tests After` / `Test Quality Gate` / `Regression Gate`) vào implementation phases. |
| `--ut-backfill` | Tạo backfill-focused phases (`Code Summary` / `Mocks & Fixtures Required` / `Test Matrix` / `Test Quality Gate`) cho existing code. Hỗ trợ `--sub-workspace <name>`, `--module <name>` (yêu cầu `--sub-workspace`), và `--standalone`. |
| `--red-team` | Review existing plan theo adversarial focus. Recovery state nằm trong `.tdk-tmp`; chỉ final timestamped report ở `reports/`. |
| `--validate` | Validation interview trên plan đã có. `tdk-counsel` khuyến nghị đáp án cho mọi câu; bạn xác nhận tất cả trong một reply. Khi decision judge cũng trả lời, tin nhắn cho biết hai bên đồng ý bao nhiêu và liệt kê riêng các câu khác nhau; `yes` chung không nhận những câu đó. Câu trả lời được ghi vào `## Validation Log` trong `plan.md`. Freeform content trở thành validation focus. |
| `--judge` / `--no-judge` | Chạy, hoặc chặn, lượt hỏi decision judge đã khai báo ở bước red-team và bước validation. Judge không bao giờ đổi khuyến nghị. Xem [Decision Judge](#decision-judge). |
| `--loop` | Chỉ đi cùng `--red-team` hoặc `--validate`. Sửa plan theo các điểm mà review và judge cùng đồng ý, review lại tối đa 3 vòng, trong đó vòng cuối chỉ review, rồi hỏi một lần về phần còn lại. Xem [Vòng lặp tự sửa](#vòng-lặp-tự-sửa). |
| `--migrate-artifacts` | Dry-run việc gộp legacy checklist/data-model/quickstart/prose contract, rồi yêu cầu confirmation trước transaction có backup. |
| `--refresh-routing` | Làm mới delegate sections của các phase `todo` sau một preview được duyệt; không tạo lại plan. Không kết hợp với bất kỳ mode/targeting flag nào khác. |

Default outputs: existing `spec.md`, `plan.md`, và `phases/*.md`. Optional
`research/`, `reports/`, và machine-consumable `contracts/` chỉ tồn tại khi có
declared consumer và được index trong `plan.md`. Data model, prose contract, và
runbook nằm trong owner phase.

`plan.md` và `tasks-breakdown.md` của epic có mục `## Dependency Graph` được
sinh ngay sau bảng: mỗi đợt một dòng gồm các mục bắt đầu cùng lúc được, chuỗi
phụ thuộc dài nhất, và một sơ đồ Mermaid khi có ít nhất một phụ thuộc. Đừng sửa
tay mục này hay bảng của epic: sửa `Depends on` bằng `/tdk-epic-prd <epic-id>`,
rồi chạy lại `/tdk-task-breakdown <epic-id> --force`. Với plan, mục này được sinh
lại khi append hoặc rewrite. Trong plan,
`serial` đánh dấu phase không bao giờ vào đợt chạy song song, và
`/tdk-implement` có thể chia một đợt nhỏ hơn nữa.

`## Success Metrics` trong `plan.md` là một bảng, mỗi tiêu chí có một lệnh kiểm và
kết quả mong đợi, hoặc ghi `manual` khi không lệnh nào kiểm được. Ở cuối,
`/tdk-plan` in một câu `/goal` cho Claude Code hoặc OMP. Dán câu đó để chạy
`/tdk-implement <id> --loop` cho tới khi báo cáo của vòng lặp không còn điểm nào chờ
bạn và mọi lệnh kiểm cho đúng kết quả. `/tdk-plan` không bao giờ tự bắt đầu goal.
Goal dừng với dòng `TDK-GOAL-STOP:` kèm lý do khi một bước cần bạn quyết định, khi
một lệnh kiểm hỏng sau vòng lặp, hoặc sau 20 turn. Để chạy tiếp sau khi dừng, dán
lại câu đó trong Claude Code. Trong OMP, trả lời và nói rõ cần làm
gì, ví dụ `run the loop again`; chỉ dùng `/goal resume` khi goal vẫn đang tạm dừng
sau câu trả lời đó. Không có câu nào được in khi plan chưa chạy được, không còn phase
`todo`, hoặc các lệnh kiểm làm câu dài hơn 4.000 ký tự. Câu không có `--loop` khi
chưa cài skill judge hoặc `/tdk-review`.

Executable experiment có thể dùng `phase_type: spike`; downstream phases giữ
`blocked` đến khi `/tdk-implement` ghi evidence và result được approve hoặc plan
được revise.

Generation inject vào mọi draft `todo` tạm thời thuộc invocation, rồi khởi tạo các phase phụ thuộc trực tiếp spike thành `blocked` ở cả plan table và phase frontmatter trước validation/reporting. Không reset phase hiện có để inject; refresh/preflight thông thường vẫn chỉ xử lý `todo`. Phase `00` được hỗ trợ; routing selector `0` và `00` tương đương.

Plan mới báo `NOT RUNNABLE: delegate readiness` khi artifact hoặc loader thiếu/chưa được chứng minh; giữ output plan hợp lệ để khắc phục, không tự sửa. TDD lấy test delegates trước domain delegates; UT backfill **chỉ lấy test route**. Cả hai dùng anchor `Test Quality Gate`; phase không có test mode dùng `Key Insights`. Spike luôn dùng anchor `Key Insights`, bất kể test mode; phase thiếu anchor chỉ bị loại với `[anchor_missing]` khi cần chèn delegate.

Với `/tdk-plan <id> --refresh-routing`, [routing resolver dùng chung](../../../scripts/ts/src/commands/routing/phase-delegates.ts) quét mọi phase trước, rồi tạo preview cuối bằng `check --phase S` cho đúng các phase `todo` đang drift được chọn. Approval cho phép `apply --phase S` với **cùng tập phase và digest của nó**, không dùng digest của lượt quét toàn plan. `done` và các trạng thái khác `todo` bị loại; bất kỳ phase `in_progress` nào cũng chặn refresh. Chỉ delegate sections thay đổi; giữ nguyên bytes của `plan.md`, status, dependency và phần còn lại của phase. Route file thiếu là opt-out (không xóa); file đọc được nhưng present-empty đề xuất xóa section cũ; file không đọc được là lỗi.

Resolver dùng chung bộ quét fence theo dòng, không phải parser CommonMark đầy đủ. Heading trong fence mà bộ quét nhận diện không phải delegate/input/anchor heading. Refresh giữ nguyên bytes ngoài delegate section và instruction xung quanh với LF, CRLF hoặc trộn cả hai. Managed range kết thúc tại ATX heading không thụt lề được bộ quét nhận diện (`^# ` hoặc `^## `), hoặc EOF. Body chỉ được có dòng trống hoặc delegate bullet cấp ngoài cùng được nhận diện, kèm purpose cùng dòng. Fence đã đóng/chưa đóng/đóng bởi example phía sau trong body gây `delegate_section_in_fence`; nội dung body không sạch khác gây `delegate_section_not_clean`. Với phase `todo` bị ảnh hưởng trong tập được chọn, apply từ chối với đúng reason của preview và không ghi gì, kể cả phase an toàn khác, dù nhóm token giống nhau. Hãy tự làm sạch section rồi chạy lại `check`; resolver không tự đóng hay xóa example.

Điểm chèn có fence chưa đóng, khi không có ambiguity khác, gây `anchor_in_fence`. Nếu bất kỳ fence nào có opener thụt một đến ba dấu cách và chưa đóng hoặc closer thụt lề khác opener, refresh thay đổi bytes dù đã qua clean-body admission sẽ bị từ chối với `fence_container_ambiguous`, kể cả example nằm ngoài managed range/anchor. Ranh giới list-item của CommonMark có thể khác; hãy tự căn indentation của opener/closer hoặc đóng fence rồi chạy lại `check`. Fence có indentation khớp (`0 == 0`, `2 == 2`, `3 == 3`) vẫn được hỗ trợ. Byte no-op hợp lệ, không thay đổi byte nào, vẫn được chấp nhận dù có ambiguity; section sạch, đúng vị trí/thứ tự và không đổi giữ nguyên slice kể cả khi trộn LF/CRLF. Opt-out khi routing file thiếu không đổi. Apply toàn plan bỏ qua rewrite exclusion của phase khác `todo`; chọn rõ phase không phải `todo` vẫn bị từ chối. Workspace lookup vẫn không phân biệt hoa/thường, dùng section đầu tiên và global fallback theo workspace riêng biệt.

**Giới hạn đã biết ở read-only/no-op:** với indented fence ambiguous, parsing/check có thể khác CommonMark reader khi xác định heading `## Delegate ...` phía sau là thật hay code. Fence chưa đóng trong list item có thể che một delegate section thật khỏi resolver dù CommonMark kết thúc list item trước heading đó. Refusal guard bảo vệ thao tác ghi, không cung cấp cách diễn giải CommonMark đầy đủ.

Test-mode phases có các row `Test Quality Gate`. TDK sở hữu baseline rubric,
traceability, và gate row completion; consumer `test` skill được route sở hữu
framework commands và numeric coverage policy.

Codex harness install cần generated Codex command artifacts. Default
distribution payload không chứa các generated artifacts này, nên dùng setup
CLI `convert` / Codex install path thay vì sửa `distribute.json` cho test-mode
planning.

#### `/tdk-specify`

| Mode | Effect |
|------|--------|
| default | Create hoặc update `spec.md` từ feature description và context có sẵn. |
| `--fast` | Token-efficient specification cho work rõ. |
| `--interview` | Recheck existing hoặc newly generated spec qua targeted questions, theo các lượt mô tả ở [Hiệu Quả Workflow](#hiệu-quả-workflow). |
| `--judge` / `--no-judge` | Chạy, hoặc chặn, lượt hỏi decision judge cho các câu hỏi có option của interview. Chỉ hợp lệ cùng `--interview`. Xem [Decision Judge](#decision-judge). |

Usage: `/tdk-specify <id> [<desc>] [--fast] [--interview] [--judge | --no-judge]`

Output: `spec.md`, gồm `## Specification Quality Gate`. `/tdk-clarify` rerun
embedded gate này sau requirement changes.

#### `/tdk-review`

Scope helper ghi diff của từng file thay đổi, cùng một file material cho mỗi slice, vào `<feature>/reviews/.diff/<run-id>/`. Thư mục này tự ignore và được thay ở lần chạy sau. Reviewer tự đọc các file đó, nên main session không phải giữ diff. Ở mode standard và deep, mỗi slice (các file thay đổi của một sub-workspace trong một repo) có một `@tdk-code-reviewer` áp mọi lens của mode: `spec` và `quality`, cộng thêm `security` và `reliability` khi có `--deep`. Slice có hơn 15000 dòng diff được chia theo module thành các part, mỗi part một reviewer. `--quick` review inline trong main session, không có subagent. Mọi invocation được gửi trong một message; run có hơn 24 invocation hỏi một lần là chạy hết hay dừng, và dừng thì không ghi report. Ở mode standard và deep, mục Reviewers của report mở đầu bằng dòng đếm `N invocations: core a, specialist b, routed c, parts d, retries e`. Không hỗ trợ hai lần review cùng lúc trên một feature. Chi tiết: [review orchestration](../../../plugins/tdk-core/skills/tdk-review/references/review-orchestration.md).

Routed review agent vẫn chạy được mà không cần sửa, và chạy thêm bên cạnh reviewer lõi; report ghi mỗi agent với lens `routed`. Với `--specialist`, ở mode standard và deep, routed agent đầu tiên của một slice hoặc part, theo thứ tự resolver, có khai `review_contract: full` sẽ thay `@tdk-code-reviewer` ở đó. Nếu agent đó lỗi, bị skip, hoặc không trả hàng spec cho một FR hay SC ID, `@tdk-code-reviewer` review lại slice hoặc part đó; file mà agent chưa review được `@tdk-code-reviewer` retry một lần. Mục Reviewer Variant trong [agent output pattern](../../../plugins/tdk-scaffold/skills/tdk-scaffold-from-recommendation/references/agent-output-pattern.md) sinh ra agent có khai contract này. `--quick` bỏ qua `--specialist` và ghi chú điều đó trong report.

Report đánh số các finding `F1`…`Fn` và gom chúng thành các fix group `G<k>`; mỗi group ghi finding ID và các file mà nó ghi. Một Ready line duy nhất, `/tdk-plan <id> "reviews/<file>"`, append tất cả các group trong một lần chạy. Mỗi phase được append có dòng `Review:` trỏ về report và finding ID của nó. `/tdk-retro-collect` dùng các dòng này để map từng finding sang phase, còn close-out của `/tdk-archive` liệt kê các group chưa có phase dưới dạng seed `/tdk-plan`. Chi tiết: [report contract](../../../plugins/tdk-core/skills/tdk-review/references/report-contract.md).

Với `--judge` hoặc một lời yêu cầu, các finding critical và high đã được xác thực sẽ được gửi tới decision judge sau khi report đã ghi; khi judge đã khai báo tự gọi, chỉ các finding mang tín hiệu của review được gửi. Bảng của judge chỉ hiện trong chat: report, verdict, severity, và Ready line không bao giờ đổi. Xem [Decision Judge](#decision-judge).

#### `/tdk-test-evidence`

Đây là bước người implement tự kiểm tra trước khi mở pull request. Skill cần ticket có `spec.md` và một app chạy được; không cần phase đã `done`, viewpoint hay test case. Khi mọi phase đã `done`, `/tdk-implement` in thêm dòng tùy chọn `Evidence: /tdk-test-evidence <id>` và không bao giờ tự chạy lệnh đó.

| Task | Before | After |
|---|---|---|
| Bug fix | Có; chỉ bỏ khi bạn đồng ý, và khi đó report không bao giờ nói bug đã được fix | Có |
| Bug chưa có fix | Có, trên version hiện tại | Không chạy |
| Đổi hành vi của feature đang có | Có; chỉ bỏ khi bạn đồng ý | Có |
| Feature mới | Không bao giờ hỏi | Có |

- Skill viết scenario và kết quả mong đợi trước, rồi hỏi bạn một lần về các version, lệnh khởi động, port, driver, role của tài khoản và mọi bước ghi dữ liệu. Không có gì chạy trước khi bạn trả lời.
- Version cũ chạy từ base commit trong một worktree tạm, song song với version mới. Cuối lượt chạy, skill tắt các server của nó và hỏi trước khi xóa worktree.
- Scenario trên UI cần browser driver trong session, scenario gọi API thì không. Ảnh và video phụ thuộc vào driver; report ghi rõ khi driver không lưu được.
- Output nằm ở `test-evidence/<yyyyMMdd-HHmmss>/` trong thư mục của ticket. `report.md` commit được và có khối `PR summary` để dán. Ảnh và video trong `evidence/` bị git ignore: bạn tự đính kèm vào pull request.
- Commit report trước khi chạy `/tdk-archive`: file chưa commit sẽ chặn lệnh này. Skill không bao giờ commit, sửa code hay mở pull request.

#### Architecture Inception

Dùng `greenfield-start` hoặc `brownfield-start` trước khi project shape chưa chắc chắn. Dùng `architecture-advisor` cho options/decision/recovery dạng report-only. Dùng `workspace-layout-propose` cho proposal-only layout artifacts. Chỉ dùng `workflow-config-apply` sau khi layout evidence đã ready cho guarded config review/apply.

#### Memory And Retro

Memory skills maintain durable domain knowledge. Memory v3 dùng
`memory-index.md` làm source of truth cho route/template và dùng `memory.yaml`
cùng file đó làm control plane. `constitution.md` cùng Typed Memory v3 routes
dưới `decisions/`, `risks-and-debt/`, `quality-requirements/`, `integrations/`,
`operations/`, và `glossary/` lưu authoritative facts với `binding: true`.
`arc42/` chứa các summary `binding: false` link tới typed binding facts. Retro
skills collect những gì đã xảy ra, propose changes, và chỉ apply approved
deltas. Giữ hai nhóm này tách biệt: retrospectives propose; memory updates lưu
accepted domain knowledge.

Retro tìm consumer test skill qua route `test` hiện tại trong
`delegate-routing.md`. Delegate ghi trong phase chỉ là bằng chứng, còn tên
`*-ut`/`*-test` là fallback. Khi không resolve được gì nhưng có skill trông giống
test skill, propose in một dòng cảnh báo nêu tên skill đó. Retro không bao giờ sửa
file agent: bài học hành vi đi vào toolset skill của agent, còn thay đổi contract
đi vào recommendation sở hữu agent, để lần chạy `/tdk-scaffold-from-recommendation`
kế tiếp đề xuất patch cho agent. Agent không có recommendation nào sở hữu thành
entry `blocked` với lý do `manual:`.

#### API Test Generation

API test work là chain ba bước:

```text
/tdk-test-api-plan -> /tdk-test-api-generate-testcase -> /tdk-test-api-gen-code-playwright-ts
```

Dùng unit-test backfill riêng khi mục tiêu là project/module unit testing thay vì API testcase/code generation.

### Internal Helpers Not Listed As User Commands

Các helper này tồn tại trong source nhưng không được catalog như direct user commands: `_shared`, `tdk-load-project-context`, `tdk-validate-task-id`, `brainstorming`, `common`, `context-engineering`, `obsidian-brain`, `problem-solving`, `research`, và các helper `user-invocable: false` khác.

---

## Bảng Tra Nhanh

| # | Command | Description |
|---|---------|-------------|
| 0 | `/tdk-discovery <epic-id> [<brief\|file>] [--force] [--interview] [--judge \| --no-judge]` | Optional epic discovery context trước `tdk-epic-prd`; ID-only `--interview` recheck existing discovery artifacts |
| 0a | `/tdk-epic-prd <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | Optional epic product alignment, slice map, và blocking-question gate sau discovery, kết thúc bằng review panel; ID-only `--interview` recheck existing PRD artifacts |
| 1 | `/tdk-specify <id> [<desc>] [--interview] [--judge \| --no-judge]` | Tạo child hoặc feature spec, hoặc run ID-only `--interview` trên existing `spec.md` |
| 2 | `/tdk-specify <id> <desc> --fast [--interview] [--judge \| --no-judge]` | Quick specification, skip brainstorm, ít token hơn; `--fast --interview` hợp lệ |
| 3 | `/tdk-clarify <id> [--judge\|--no-judge] [--loop]` | Hỏi tối đa 5 targeted questions để fill spec gaps |
| 4 | `/tdk-epic-hld <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | Generate parent epic high-level design artifacts từ epic PRD, kết thúc bằng review panel và `## Readiness Gate`; ID-only `--interview` recheck existing HLD |
| 5 | `/tdk-task-breakdown <epic-id> [--force]` | Generate child spec seed Markdown từ epic PRD + HLD |
| 7 | `/tdk-plan <id> [content] [flags]` | Generate implementation plan với design artifacts |
| 10 | `/tdk-consistency-check <id> [--deep]` | Cross-artifact consistency check; `--deep` verify claim của plan so với source |
| 11 | `/tdk-status <id>` | Hiển thị workflow progress, branch state theo repository, evidence về test và review, retro status; khuyên bước đầu tiên chưa xong; với epic id, báo tiến độ các child spec; read-only, bất cứ lúc nào |
| 12 | `/tdk-review <id> [--phase NN] [--quick\|--deep] [--specialist] [--judge\|--no-judge] [focus]` | Review code đã implement so với spec; ghi report có Ready line `/tdk-plan <id> "reviews/<file>"` để append các fix phase |
| 40 | `/tdk-test-evidence <id> [cần test gì]` | Chạy thử thay đổi trên app thật và ghi report kèm ảnh cho pull request |
| 12a | `/tdk-archive <id> [--auto-upmem]` \| `/tdk-archive --ingest [id]` | Close-out và archive spec `done`/`cancelled`; ingest memory là tùy chọn |
| 13 | `/tdk-constitution` (update) hoặc `/tdk-constitution --init <brief\|file>` | Update project authority hoặc initialize constitution và Memory v3 artifacts |
| 13a | `/tdk-project-bootstrap [brief\|file] [--brownfield\|--greenfield] [--quick]` | Một lệnh từ lúc cài đặt đến project đã configure; một câu hỏi config, rồi review `project-bootstrap-report.md` |
| 14 | `/tdk-greenfield-start [brief\|file] [--full\|--quick\|--unknown]` | New-project intake và routing report |
| 15 | `/tdk-brownfield-start [repo-root] [--full\|--config-only\|--unknown]` | Existing-repo onboarding và safe setup recommendations |
| 16 | `/tdk-architecture-advisor [input\|file] [--recover-existing\|--unknown]` | Project architecture options, decision, hoặc recovery reports |
| 17 | `/tdk-workspace-layout-propose [input\|file] [--from-existing\|--unknown]` | Workspace layout proposal markdown và JSON |
| 17c | `/tdk-boundary-map [input\|file] [--from-existing\|--unknown]` | Deprecated compatibility route cho workspace layout proposal |
| 18 | `/tdk-workspace-dependency-policy [layout\|file] [--audit\|--suggest]` | Optional workspace dependency policy report và non-applied enforcement snippets |
| 18c | `/tdk-module-boundary-policy [topology\|file] [--audit\|--suggest]` | Deprecated compatibility route cho workspace dependency policy |
| 19 | `/tdk-golden-path-scaffold [layout\|file] [--dry-run\|--yes] [--preset <name>]` | Guarded golden-path scaffold plan và recipe |
| — | **Unit Testing** | |
| 20 | `/tdk-plan <id> --tdd` \| `/tdk-plan <id> --ut-backfill` | Fold TDD hoặc unit-test backfill planning vào `/tdk-plan` phases |
| — | **Config & Workspace** | |
| 21 | `/tdk-config-diff` | Compare workspace vs sub-workspace docs |
| 22 | `/tdk-config-sync` | Sync docs giữa workspace và sub-workspaces |
| 23 | `/tdk-config-index` | Generate/update document manager index |
| 24 | `/tdk-workflow-config-apply [(no flags)\|--dry-run\|--reconcile\|--yes --expect-hash <hash>] [--topology <path>]` | Interactive runtime config review/apply từ workspace layout proposal |
| 25 | `/tdk-sub-workspace-init` | Initialize sub-workspace mới |
| 26 | `/tdk-sub-workspace-list` | List tất cả configured sub-workspaces |
| 27 | `/tdk-sub-workspace-docs [--sub-workspace NAME\|--all] [--force]` | Generate arc42-lite docs dưới `<docsPath>/sub-workspaces/<name>/` |
| 28 | `/tdk-sub-workspace-automation-recommend --sub-workspace <name> [--no-community-search] [--auto]` | Recommend skills/agents cho một selected sub-workspace |
| 29 | `/tdk-scaffold-from-recommendation [path] [--dry-run] [--skills-only] [--agents-only] [--task <id>] [--auto]` | Đối chiếu canonical skill/agent và đề xuất route, kể cả khi chỉ tái sử dụng |
| 30 | `/tdk-delegate-routing <diff\|register\|verify> [--proposal <path>] [--approval <approvalDigest>] [--yes] [--auto]` | Chỉ đăng ký diff đã duyệt; register bắt buộc có approval và `--yes`, trừ `register --auto` tự cung cấp hai giá trị này và chỉ cho section mới |
| 30a | `/tdk-sub-workspace-bootstrap [--sub-workspace <name>]` | Chạy 27–30 cho mọi sub-workspace đã configure mà không hỏi; ghi `bootstrap-report.md` để review sau |
| — | **Primary Implementation** | |
| 33 | `/tdk-implement <id> [--serial] [--phase NN \| --loop]` | Execute implementation trực tiếp từ `plan.md ## Phases` |
| — | `/tdk-handoff [task-id \| issue-url \| focus] [--kind continuation\|spec\|investigation\|feature\|upstream-bug] [--slug <slug>]` | Capture một packet local; review và chia sẻ thủ công, không chạy lifecycle hay thao tác tracker |
| — | `/tdk-judge [setup \| focus...]` | Hỏi decision judge đã khai báo về các mục của gate, chỉ trong chat, hoặc, với `setup`, xem judge còn thiếu gì; các gate nhận `--judge` / `--no-judge` |
| — | **Issue Tracker (opt-in `tdk-tracker`)** | |
| 34 | `/tdk-tracker-sync <task-id> \| --all` | Preview, xác nhận một lần, rồi đưa epic, seed và spec lên tracker qua tích hợp đã khai báo |
| 35 | `/tdk-tracker-pull <issue-ref> [<task-id>]` | Tạo spec từ một issue trên tracker qua `/tdk-specify` và lưu snapshot ngữ cảnh của issue; pull lại thì báo những gì đã đổi; chỉ đọc tracker |
| — | **E2E UI Tests (opt-in `tdk-test-e2e`)** | |
| 36 | `/tdk-test-e2e-viewpoint <id> [--auto]` | Ghi `viewpoints.md`: cần test gì, lấy từ spec của feature đã implement |
| 37 | `/tdk-test-e2e-testcase <id> [--auto]` | Ghi `testcases.md` từng bước từ các viewpoint `e2e-ui` |
| 38 | `/tdk-test-e2e-run <id> [--tc TC-xxx ...] [--codegen [--priority P1\|P2\|P3] \| --regression] [--auto]` | Chạy test case trên browser kèm evidence; `--codegen` ghi test Playwright tới một mức priority, `--regression` chạy lại chúng |
| 39 | `/tdk-test-e2e-a2z <id> [--priority P1\|P2\|P3]` | Cả luồng không cần canh, ghi test cho các test case đã pass tới mức priority, kèm danh sách Awaiting your review |

---

## Bắt Đầu Nhanh

Dùng file này để tra cứu command. Nếu cần workflow từng bước để chạy thật, bắt đầu bằng scenario khớp với tình huống của bạn:

| Tình huống | Bắt đầu với |
|---|---|
| Setup hoặc command installation chưa xong | [Setup Guide](setup/setup-guide.md) |
| Epic rộng, ý tưởng mơ hồ, hoặc work cần child spec seeds | [Epic Start Guide](scenarios/00-epic-start-guide.md) |
| Một child seed rõ hoặc một feature nhỏ cần implement | [Child Feature Implementation](scenarios/01-child-feature-implementation.md) |
| Feature nhỏ đã hiểu rõ và có thể skip brainstorm | [Quick Specification](scenarios/02-quick-specification.md) |
| Cần status snapshot hoặc progress check | [Progress Tracking](scenarios/04-progress-tracking.md) |
| Project mới cần architecture và layout guidance | [Greenfield Full Start, Architecture, Topology](scenarios/10-greenfield-full-start-architecture-topology.md) |
| Repository có sẵn cần setup project TDK bằng `/tdk-project-bootstrap` | [Brownfield Project Bootstrap](scenarios/11-brownfield-project-bootstrap.md) |

Để xem đầy đủ danh sách scenario, dùng [Scenario Catalog](scenarios/scenario-catalog.md). Để xem quan hệ input/output giữa files, dùng [Workflow Map](workflow-map.md). Giữ guide này để tra cứu command syntax, flags, modes, inputs, và outputs.

---

## Tham Chiếu Sử Dụng

### Core Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| discovery | `/tdk-discovery <epic-id> [<brief\|file>] [--force] [--interview] [--judge \| --no-judge]` | `--force`, `--interview`, `--judge`, `--no-judge` | Project context, constitution/memory, brief hoặc file; existing discovery files cho ID-only `--interview` | `discovery/problem.md`, `discovery/personas.md`, `discovery/mvp-scope.md`, `discovery.md` | Optional sau constitution, trước epic-prd |
| epic-prd | `/tdk-epic-prd <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | Existing `discovery.md`, `problem.md`, `personas.md`, `mvp-scope.md`; existing PRD files cho ID-only `--interview` | `epic-prd.md` (có `## Review Log`), `epic-prd/prd.md`, `epic-prd/slice-map.md` (có `## Impact Surface`), `epic-prd/open-questions.md` | discovery |
| specify | `/tdk-specify <id> [<desc>] [--interview] [--judge \| --no-judge]` | `--interview`, `--judge`, `--no-judge` | `.specify.env`; explicit feature description, `tasks-breakdown` seed (dòng `Seed ref:` của nó thành `promoted_from`), hoặc seed từ `/tdk-tracker-pull` (dòng `Source issue:` được giữ trong `input:`); existing `spec.md` cho ID-only `--interview` | `spec.md` với embedded quality gate | None, hoặc child seed từ task breakdown |
| specify (fast) | `/tdk-specify <id> <desc> --fast [--interview] [--judge \| --no-judge]` | `--fast`, `--interview`, `--judge`, `--no-judge` | `.specify.env` | `spec.md` với embedded quality gate | None |
| clarify | `/tdk-clarify <id>` | `--judge`, `--no-judge`, `--loop` | `spec.md` | `spec.md` updated | specify |
| high-level-design | `/tdk-epic-hld <epic-id> [--force] [--interview] [--review \| --no-review] [--judge \| --no-judge]` | `--force`, `--interview`, `--review`, `--no-review`, `--judge`, `--no-judge` | `epic-prd.md`, `prd.md`, `slice-map.md`, `open-questions.md`; optional HLD routing; optional route `epic-review`; existing HLD files cho ID-only `--interview` | `high-level-design.md` (có `## Readiness Gate` và `## Review Log`) + 5 design artifacts | epic-prd |
| task-breakdown | `/tdk-task-breakdown <epic-id>` | `--force` | `epic-prd.md` + `epic-prd/`; `high-level-design.md` + `high-level-design/`, với `## Readiness Gate` đã tick ô `Ready for /tdk-task-breakdown` | `tasks-breakdown.md`, `tasks-breakdown/task-NNN-*.md` child spec seed files; seed của mỗi lệnh `/tdk-specify` gợi ý kết thúc bằng `Seed ref: <epic-task-id>#<slice_key>`. `tasks-breakdown.md` có mục `## Dependency Graph`; phụ thuộc vòng tròn làm lượt chạy dừng trước khi ghi file | high-level-design |
| plan | `/tdk-plan <id> [content] [flags]` | `--fast`, `--hard`, `--tdd`, `--ut-backfill`, `--red-team`, `--validate`, `--migrate-artifacts`, `--refresh-routing`, `--judge`, `--no-judge`, `--loop` | `spec.md` khi tạo plan; với plan đã có, `[content]` có thể là review report, một file `.md` khác hoặc text; `plan.md` và route file hiện có khi refresh | `plan.md` có mục `## Dependency Graph`, `phases/*.md`; refresh chỉ đổi delegate sections | clarify, hoặc route change đã duyệt |
| implement | `/tdk-implement <id> [--serial] [--phase NN \| --loop]` | `--serial`, `--phase NN`, `--loop` | `plan.md` | Source code, `plan.md` Status column | plan |
| consistency-check | `/tdk-consistency-check <id>` | `--deep` | `spec.md`, `plan.md ## Phases` | Report, không tạo file | plan |
| review | `/tdk-review <id> [--phase NN]` | `--quick`, `--deep`, `--specialist`, `--judge`, `--no-judge` | `spec.md`, `plan.md ## Phases`, git diff của các phase done | Một report mới `reviews/<timestamp>-<slug>.md`, có các fix group và một Ready line | implement |
| test-evidence | `/tdk-test-evidence <id> [cần test gì]` | Không có | `spec.md`, app đang chạy, browser driver cho scenario trên UI | `test-evidence/<yyyyMMdd-HHmmss>/report.md`, ảnh và video nằm trong `evidence/` bị git ignore | specify; thường là implement |
| status | `/tdk-status <id>` | — | Feature directory; với epic id là thư mục epic và các child spec của nó | Progress report với các phase `Ready now` và `Waiting`, cùng lệnh tiếp theo, ví dụ `/tdk-plan <id> "reviews/<file>"` sau một review có đề xuất fix; với epic id là epic report gồm tiến độ child, `Ready to start`, `Waiting` và `Do next`; không tạo file | specify |
| archive | `/tdk-archive <id>` | `--auto-upmem`, `--ingest [id]` | Feature directory có status `done` hoặc `cancelled`, artifact đã commit | `close-out.md`; feature được move sang `<specsRoot>/archive/<folder>/<id>/` | implement |

`/tdk-plan` nhận freeform content sau `<id>` trong mọi mode. Default, `--fast`, và `--hard` xem content là planning instruction; với plan đã có, nếu content là đường dẫn tới review report hoặc file `.md` khác thì đọc file đó; `--red-team` xem là review focus; `--validate` xem là validation focus. Mode flags có thể đứng sau `<id>` trước hoặc sau content.
`--tdd` và `--ut-backfill` là test-mode flags độc lập, kết hợp với default hoặc `--hard`, không kết hợp `--fast`. `--refresh-routing` và `--migrate-artifacts` là action độc lập: không nhận thêm speed, test, targeting, judge hoặc action flag, và không kết hợp với nhau.

### Handoff Capture

Dùng handoff để chuyển context, không phải cấp quyền thực thi work.
[Skill sở hữu contract](../../../plugins/tdk-utils/skills/tdk-handoff/SKILL.md)
quy định input gates và capture boundaries;
[artifact schema](../../../plugins/tdk-utils/skills/tdk-handoff/references/artifact-schema.md)
sở hữu packet fields và evidence requirements. Gọi trong agent chat:

```text
/tdk-handoff [task-id | issue-url | focus] [--kind continuation|spec|investigation|feature|upstream-bug] [--slug <slug>]
```

Kind tường minh chọn mục đích; task ID hay issue URL là provenance, không phải
yêu cầu fetch, assign, hay tạo work. Dùng focus đã loại thông tin nhạy cảm và
slug chữ/số viết thường dạng kebab-case, tối đa 50 ký tự. Không có flag đổi
output hay overwrite. Mục đích hoặc capture host chưa rõ cần được làm rõ trước
khi ghi.

**Capture host và người nhận.** Host là workspace local đang tồn tại, đã được
xác nhận và sở hữu packet; recipient là nơi người nhận có thể hành động sau đó.
Ví dụ, lỗi trong `consumer-app` được giữ ở `.specify/handoffs/` của consumer
đó, ngay cả khi maintainer checkout cũng đang mở. Với upstream bug, lấy target
và suggested tracker canonical từ
[upstream-owner.txt](../../../plugins/tdk-utils/skills/tdk-handoff/references/upstream-owner.txt),
không suy ra từ command name đã đổi branding, consumer, hay distribution/release
repository. Ghi tên người/team không có nghĩa assign. Mục đích `spec`,
`investigation`, và `feature` rõ ràng mặc định hướng tới consumer, trừ khi chỉ
định nơi nhận khác.

**Chuẩn bị và quyền sở hữu.** Cần Bun có Markdown capabilities mà skill yêu cầu
và bundle `scripts/handoff-export.js` đi kèm skill. Resolve exporter tương đối
với skill đang được load, kể cả bản đổi branding; consumer không cần cây
`.specify/scripts/ts` hay npm dependencies. Thiếu prerequisite thì dừng capture;
chuẩn bị bên ngoài invocation theo [Setup Guide](setup/setup-guide.md).
Capture không install, build, bootstrap, chạy check/reproduction mới, và không
yêu cầu AK, Git, task, project configuration hay tracker authentication.
[Exporter](../../../plugins/tdk-utils/skills/tdk-handoff/scripts/handoff-export.js) sở hữu output
`.specify/handoffs/yyyyMMdd-slug.md` tương đối với host và từ chối file đã tồn
tại. Collision cần một slug tường minh khác, không tự đánh số, thay thế, hay
chuyển output directory.

**Evidence và disclosure.** Giữ context đã biết, không chép transcript hay raw
diff. Phân biệt live observation có thời điểm, thông tin user-reported/chưa xác
minh, và command result trước đó. Evidence thiếu phải ghi đúng
`Not captured in this session`; link chưa đọc chỉ là pointer. Xem
[redaction boundary](../../../plugins/tdk-utils/skills/tdk-handoff/references/redaction-patterns.md)
trước capture và kiểm tra file kết quả trước khi chia sẻ. Pattern redaction
và số lần redaction được báo không bảo đảm an toàn để công khai.

#### Chọn kind

Các ví dụ giúp chọn mục đích và người nhận. Context là thông tin minh họa do
người gửi cung cấp, **user-reported, unverified**, không phải bằng chứng đã chạy
check hay reproduction. Evidence không có vẫn là
`Not captured in this session`; không tự bịa để điền packet.

**Continuation — tiếp tục cùng work trong consumer.**

```text
/tdk-handoff "Resume pagination integration" --kind continuation --slug pagination-resume
```

Goal: hoàn tất pagination integration; giai đoạn hiện tại: implementation;
blocker: API edits local chưa được đóng gói. Done: API handler draft và web
design review; Remaining: API review/tests và web integration. Decision: giữ
response fields hiện tại. Giữ riêng snapshot của API và web repository,
gồm branch, HEAD, dirty state, và thời điểm quan sát khi đã biết; giá trị thiếu
là `Not captured in this session`. Người nhận kiểm tra worktree thực tế và
cách nhận outstanding edits trước tiên; packet không vận chuyển code local.

**Spec — giữ conditional seed, không khẳng định sẵn sàng build.**

```text
/tdk-handoff "Prepare CSV export seed" --kind spec --slug csv-export-seed
```

Destination: `consumer-app`. Seed/source summary: CSV adapter cho report rows
hiện tại. Outcome/acceptance: xuất cột `id,label` đúng thứ tự, một output row
cho mỗi input row được cung cấp. Scope/source-work boundary: chỉ adapter;
non-goals: report implementation, thay đổi API/schema, và scheduling.
Dependency/interface: rows read-only có `id` và `label`, chờ API owner duyệt.
Assumption: adapter được phép truy cập rows, chưa xác nhận. Risk: interface
chưa duyệt có thể đổi. Clarification: xác nhận access và row contract.
Readiness vẫn **blocked cho tới khi interface được duyệt và access được xác
nhận**. Người nhận cụ thể và authoritative source pointer:
`Not captured in this session`; link không thay thế portable summary.

**Investigation — chuyển câu hỏi và evidence, không giả định root cause.**

```text
/tdk-handoff "Investigate duplicate rows after refresh" --kind investigation --slug duplicate-rows
```

Destination: `consumer-app`. Question: vì sao refresh làm trùng rows?
Expected: một row cho mỗi ID; actual: ID trùng sau refresh, user-reported và
không reproduced trong capture. Hypothesis: refresh append thay vì replace;
conclusion: `Not captured in this session`. Prior experiment/outcome: xóa
cache không loại được duplicate; command/time:
`Not captured in this session`. Impact: totals sai lệch. Unknown: duplication
ở source hay client. Exit condition: dừng khi evidence xác định duplication
path hoặc data-source owner xác nhận upstream duplication. Người nhận xác
minh lại evidence trước khi chọn safe observation tiếp theo; không bắt buộc
chuyển sang specify.

**Feature — đề xuất giá trị, không ngụ ý scope đã được duyệt.**

```text
/tdk-handoff "Consider pending-job cancellation" --kind feature --slug pending-job-cancel
```

Destination: `consumer-app`. Who: operations staff; problem: job đưa nhầm vào
queue không thể rút lại; value: tránh work không cần thiết. Use case: hủy pending
job trước execution. Proposed scope/acceptance: hủy pending job và hiển thị
final state; ngắt running job nằm ngoài scope. Constraint: giữ permission
checks. Rationale: hủy pending job khác với ngắt work đang chạy. Unknowns:
permission model và queue-state races. Người nhận xác nhận nhu cầu và constraints
trước khi chấp nhận scope hay chọn feature workflow thông thường của consumer.

**Upstream bug — capture trong consumer để maintainer triage thủ công.**

```text
/tdk-handoff "Report missing schema reference after flat install" --kind upstream-bug --slug missing-schema-reference
```

Host/source: `consumer-app`; recipient target/tracker: giá trị canonical từ
identity reference phía trên. Expected: đọc được bundled schema; actual:
reference lookup thất bại. Known minimal repro: mở handoff skill đã flat-install
và theo schema reference của nó; failing command:
`Not captured in this session`. Impact: không thể dựng packet.
Workaround do người gửi xác nhận, chưa được kiểm tra trong capture: đọc reference
từ plugin installation hiện có còn nguyên vẹn. Environment: Linux, Bun, OMP;
runtime/harness versions: `Not captured in this session`. Component: handoff
skill references. Source-plugin version/hash và installed-harness version/hash
là evidence riêng biệt, mỗi giá trị ở đây là `Not captured in this session`;
version labels trùng nhau không đủ chứng minh content giống nhau. Maintainer
kiểm tra lại source-versus-installed state và reported behavior trước khi quyết
định triage hay tạo issue.

#### Workflow thủ công của người nhận

Người gửi review file để tìm context nhạy cảm còn sót và nội dung mất ý nghĩa,
rồi chia sẻ thủ công. Người nhận xem packet là snapshot: xác minh intended
project, Current state, assumptions, và local edits còn thiếu trong môi trường
live của mình trước khi hành động. Capture không tạo spec, task, branch, issue,
assignment, publication, dispatch, hay tự động resume.

Với `spec` seed, giữ unresolved questions và blocked readiness ngay cả khi
không truy cập được source. Chỉ sau khi người nhận giải quyết readiness gates
và kiểm tra prerequisite của project theo
[specify owner](../../../plugins/tdk-core/skills/tdk-specify/SKILL.md) mới được
tự chọn một ID mới hợp lệ và gọi thủ công
`/tdk-specify <new-id> "<self-contained seed>"`. Không dùng lại provenance ID,
không bịa `--source`, và không xem capture là automatic specify hay lifecycle
linkage. Các kind khác đi theo quyết định review riêng cho mục đích của chúng,
không ép vào specification workflow.

### Project Inception Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| project:bootstrap | `/tdk-project-bootstrap [brief\|file] [--brownfield\|--greenfield] [--quick]` | `--brownfield`, `--greenfield`, `--quick` | Evidence của repository, hoặc brief hay file trong workspace cho greenfield; report, config và memory đã có | Onboarding hoặc inception, architecture, layout còn thiếu, config apply sau gate, memory domain, constitution, artifact sub-workspace, `AGENTS.md` ở root; `.specify/configurations/inception/project-bootstrap-report.md` | Đã cài `.specify/`, có `bun` trên `PATH` |
| greenfield:start | `/tdk-greenfield-start [brief\|file] [--full\|--quick\|--unknown]` | `--full`, `--quick`, `--unknown` | Project brief, optional README/docs | `.specify/configurations/inception/project-inception.md` với readiness, assumptions, unresolved questions, và recommendation confidence | None |
| brownfield:start | `/tdk-brownfield-start [repo-root] [--full\|--config-only\|--unknown]` | `--full`, `--config-only`, `--unknown` | Existing repo evidence, optional scout output | `.specify/configurations/inception/brownfield-onboarding.md` với observed evidence tách khỏi inferred recommendations | None |
| architecture:advisor | `/tdk-architecture-advisor [input\|file] [--recover-existing\|--unknown]` | `--recover-existing`, `--unknown` | Inception, onboarding, discovery, spec, scout, README, hoặc bounded repo evidence | `.specify/configurations/architecture/architecture-options.md`, `.specify/configurations/architecture/architecture-decision.md`, hoặc `.specify/configurations/architecture/architecture-recovery.md` | Optional sau start/scout/discovery |
| workspace-layout:propose | `/tdk-workspace-layout-propose [input\|file] [--from-existing\|--unknown]` | `--from-existing`, `--unknown` | Architecture reports, inception/onboarding evidence, scout, README, hoặc bounded repo evidence | `.specify/configurations/workspace-layout/workspace-layout-proposal.md`, `.specify/configurations/workspace-layout/workspace-layout-proposal.json` | Optional sau advisor/start/scout |
| boundary:map | `/tdk-boundary-map [input\|file] [--from-existing\|--unknown]` | `--from-existing`, `--unknown` | Compatibility route cho layout proposal | legacy `.specify/configurations/workspace-topology/workspace-topology.md`, legacy `.specify/configurations/workspace-topology/workspace-topology.json` | Compatibility only |
| workflow-config:apply | `/tdk-workflow-config-apply [(no flags)\|--dry-run\|--reconcile\|--yes --expect-hash <hash>] [--topology <path>]` | no flags, `--dry-run`, `--reconcile`, `--yes`, `--expect-hash`, `--accept-overwrites`, `--topology` | `workspace-layout-proposal.json`, legacy `workspace-topology.json`, existing JSON `.specify/.specify.json` | Interactive patch review/apply; explicit preview/apply cho automation | Optional sau layout proposal hoặc human-authored proposal |
| workspace-dependency:policy | `/tdk-workspace-dependency-policy [layout\|file] [--audit\|--suggest]` | `--audit`, `--suggest` | `workspace-layout-proposal.json`, `workspace-layout-proposal.md`, legacy topology artifacts, `.specify/.specify.json`, repo stack evidence | `workspace-dependency-policy.md`, optional `enforcement-snippets.md` | Optional sau layout review/apply |
| module-boundary:policy | `/tdk-module-boundary-policy [topology\|file] [--audit\|--suggest]` | `--audit`, `--suggest` | Compatibility route cho dependency policy | legacy `module-boundary-policy.md`, optional `enforcement-snippets.md` | Compatibility only |
| golden-path:scaffold | `/tdk-golden-path-scaffold [layout\|file] [--dry-run\|--yes] [--preset <name>]` | `--dry-run`, `--yes`, `--preset` | approved layout/config evidence, architecture decision/recovery, optional dependency policy | `golden-path-scaffold-plan.md`, `golden-path-recipe.json`, `generated-files-report.md` | Optional sau layout/policy review |
| sub-workspace:docs | `/tdk-sub-workspace-docs [--sub-workspace NAME\|--all] [--force]` | `--sub-workspace`, `--all`, `--force` | `.specify/.specify.json`, sub-workspace source, scout output, optional dependency policy | `README.md`, `architecture.md`, `interfaces.md`, `data-flow.md`, `engineering.md` theo sub-workspace | Sau config apply |
| sub-workspace:automation-recommend | `/tdk-sub-workspace-automation-recommend --sub-workspace <name> [--no-community-search] [--auto]` | `--sub-workspace`, `--no-community-search`, `--auto` | selected sub-workspace docs, dependency policy, official docs, local installed skill catalog, optional `npx skills find` hoặc skills.sh lookup | `automation-recommendation.md` | Sau sub-workspace docs |
| scaffold:from-recommendation | `/tdk-scaffold-from-recommendation [path] [--dry-run] [--skills-only] [--agents-only] [--task <id>] [--auto]` | `--dry-run`, `--skills-only`, `--agents-only`, `--task`, `--auto` | recommendation đã duyệt với Executor Decisions và action cho từng artifact | Đối chiếu canonical skill/agent, routing proposal, baseline `scaffold-outcome.json`, readiness summary | Sau khi duyệt recommendation |
| delegate:routing | `/tdk-delegate-routing <diff\|register\|verify> [--proposal <path>] [--approval <approvalDigest>] [--yes] [--auto]` | `--proposal`, `--approval`, `--yes`, `--auto` (chỉ với `register`) | route file và proposal; `approvalDigest` đã duyệt cho register | JSON diff, đăng ký gắn với approval, hoặc kiểm tra route equality | Sau khi duyệt routing intent |
| sub-workspace:bootstrap | `/tdk-sub-workspace-bootstrap [--sub-workspace <name>]` | `--sub-workspace` | `subWorkspaces[]` trong `.specify/.specify.json`, sub-workspace source, docs, recommendation, scaffold outcome và route file đã có | Docs, recommendation đã duyệt, skill, agent và route section còn thiếu theo từng sub-workspace; `.specify/configurations/automation-recommendations/bootstrap-report.md` | Sau config apply; trước `/tdk-plan` |

Greenfield và brownfield start commands là report/routing entrypoints. Chúng không tạo specs, plans, tracker issues, source code, hoặc `.specify/.specify.json`. Greenfield full mode chạy project-inception interview trước strong routing. Quick mode ghi unanswered critical gaps. Unknown mode chỉ classify nếu chưa đủ minimum facts. Brownfield full mode dùng bounded repo evidence, config-only mode tập trung vào `.specify` state, và unknown mode recommend một evidence-backed next route.

`/tdk-architecture-advisor` là project-level và report-only. Standard mode ghi architecture options và decision artifact. Nếu evidence chưa đủ cho accepted decision, decision artifact dùng `Status: Deferred`. `--recover-existing` mặc định ghi `architecture-recovery.md` và chỉ ghi/update `architecture-decision.md` sau explicit user confirmation. `--unknown` ghi evidence gaps và recommend next safe route.

Syntax: `/tdk-architecture-advisor [input|file] [--recover-existing|--unknown]`.

`/tdk-workspace-layout-propose` là project-level và proposal-only. Standard mode ghi `workspace-layout-proposal.md` và `workspace-layout-proposal.json` từ architecture evidence. `--from-existing` giữ JSON giới hạn ở observed folders/packages by default và ghi desired-state deltas trong markdown. `--unknown` ghi readiness guidance và tránh overwrite JSON khi evidence chưa đủ.

Syntax: `/tdk-workspace-layout-propose [input|file] [--from-existing|--unknown]`.

Compatibility syntax: `/tdk-boundary-map [input|file] [--from-existing|--unknown]`.

`/tdk-workflow-config-apply` wrap TypeScript CLI guarded apply flow. Với normal human use, chạy không flag:

```text
/tdk-workflow-config-apply
```

Skill chạy dry-run, parse `planHash`, hiển thị diff/warnings/confirmation findings, hỏi có apply không, rồi gọi CLI với `--yes --expect-hash <planHash>` internally. Dùng `--reconcile` để review brownfield config drift mà không apply.

Automation vẫn có thể dùng explicit CLI-shaped sequence:

```bash
bun src/index.ts config topology apply --dry-run --topology .specify/configurations/workspace-layout/workspace-layout-proposal.json
bun src/index.ts config topology apply --topology .specify/configurations/workspace-layout/workspace-layout-proposal.json --yes --expect-hash "$PLAN_HASH"
```

Apply cần existing JSON `.specify/.specify.json` và apply-eligible proposal dưới `.specify/configurations/workspace-layout/` hoặc legacy topology dưới `.specify/configurations/workspace-topology/`. Same-name overwrites, architecture type changes, và normalized path collisions cần explicit approval trước khi pass `--accept-overwrites`. `--reconcile` vẫn report-only.

`/tdk-workspace-dependency-policy` là optional policy/report work sau layout review. Standard mode ghi `.specify/configurations/workspace-dependency-policy/workspace-dependency-policy.md`. `--audit` compare existing repo evidence với layout intent và chỉ ghi findings. `--suggest` ghi `.specify/configurations/workspace-dependency-policy/enforcement-snippets.md` với copy-after-review snippets cho detected stacks như Nx, Turborepo, ESLint, TypeScript ESLint, hoặc dependency-cruiser. Non-JS tools giữ manual/deferred trừ khi có matching repo evidence.

Syntax: `/tdk-workspace-dependency-policy [layout|file] [--audit|--suggest]`.

Compatibility syntax: `/tdk-module-boundary-policy [topology|file] [--audit|--suggest]`.

`/tdk-golden-path-scaffold` là guarded scaffold workflow sau layout review. Dry-run ghi `.specify/configurations/golden-path/golden-path-scaffold-plan.md`, `.specify/configurations/golden-path/golden-path-recipe.json`, và `.specify/configurations/golden-path/generated-files-report.md`. Apply mode cần `--yes` và `golden-path-recipe.json` với `status: approved`, rồi chỉ tạo allowlisted skeleton artifacts như empty directories, `.gitkeep`, `.specify` guidance docs, và explicitly templated config files.

Syntax: `/tdk-golden-path-scaffold [layout|file] [--dry-run|--yes] [--preset <name>]`.

`/tdk-sub-workspace-docs` generate arc42-lite docs set gồm năm file cho một configured sub-workspace hoặc tất cả configured sub-workspaces: `README.md`, `architecture.md`, `interfaces.md`, `data-flow.md`, và `engineering.md` dưới `<docsPath>/sub-workspaces/<name>/`. Nó update managed AUTO-GEN sections và không delete old generated docs. Khi mọi target chạy xong, skill giữ lại `.specify/cache/tdk-docs/` và in đường dẫn của folder này mà không hỏi; hãy xóa tay folder đó khi không còn cần.

Syntax: `/tdk-sub-workspace-docs [--sub-workspace NAME|--all] [--force]`.

`/tdk-sub-workspace-automation-recommend` recommend skills và agents cho một selected sub-workspace. Nó đọc selected sub-workspace docs, workspace dependency policy, official docs hoặc primary sources, local installed skill catalog, và optional direct community lookup qua `npx skills find` hoặc skills.sh. Nó không support `--all` và không dùng `ck:find-skills`. Khi có `scaffold-outcome.json` cạnh recommendation, nó đọc các outcome đã ghi làm bằng chứng để ưu tiên reuse hoặc patch, không hash file.

Syntax: `/tdk-sub-workspace-automation-recommend --sub-workspace <name> [--no-community-search] [--auto]`.

Với `--auto`, skill không hỏi câu nào: community search bị tắt, recommendation đã có được giữ nguyên, còn recommendation mới được ghi với `status: approved`, `approval: auto-init` và `approved_at` thay cho `status: draft`, kèm `evidence: thin` khi sub-workspace chỉ có manifest hoặc rất ít code. Nhờ vậy scaffold có thể chạy trên recommendation đó mà không cần người review trước.

Recommendation phân biệt **skill** cung cấp toolset với **agent** thực thi trong `## Executor Decisions`, luôn xét `implement` và `test`. Ưu tiên executor có sẵn khi write set có giới hạn và nó sở hữu một gate, tách biệt context hoặc có caller/output contract riêng. Quyết định `no agent` phải nêu tiêu chí không đạt; không bắt buộc agent cho mọi domain. Agent chỉ có trong `.omp/agents/` mà không có canonical twin vẫn chưa rõ ownership; không tự patch hoặc chuyển thành nguồn chuẩn.

`/tdk-scaffold-from-recommendation` đọc recommendation đã duyệt, ưu tiên `.specify/configurations/automation-recommendations/sub-workspaces/<name>/automation-recommendation.md` và giữ legacy file fallbacks. Skill tạo mới/tái sử dụng/duyệt patch trong `.claude/skills/<name>/` và `.claude/agents/<name>.md`, không ghi vào plugin directory do release sở hữu. Khi drift, mặc định **Keep unchanged**; nếu bytes của artifact/reference đổi sau review thì approval của patch mất hiệu lực. Regenerate phá hủy nội dung cũ nên cần xác nhận riêng. Chỉ tái sử dụng vẫn tạo proposal nếu có routing intent; `--dry-run` không ghi artifact hay proposal.

Run đã duyệt và không phải dry run ghi `scaffold-outcome.json` cạnh recommendation. Lần chạy sau so với file này, gắn nhãn từng artifact là unchanged, changed hoặc missing kể từ lần scaffold trước, và cảnh báo rằng patch có thể ghi đè chỉnh sửa sau đó, ví dụ sửa tay hoặc retro apply. Hash của file text bỏ qua khác biệt CRLF và LF, nên checkout có `core.autocrlf` không bị báo changed. Sidecar thuộc recommendation khác hoặc không đọc được thì được giữ nguyên và báo ra.

Syntax: `/tdk-scaffold-from-recommendation [path] [--dry-run] [--skills-only] [--agents-only] [--task <id>] [--auto]`.
Routing artifact để review là `delegate-routing-proposal.json`, chỉ được ghi cạnh recommendation đã duyệt sau khi approve toàn bộ reconciliation plan.

Với `--auto`, frontmatter `status: approved` được tính là approval cho cả lần chạy: các action `create` và `reuse` đã lên kế hoạch chạy luôn mà không hỏi, routing proposal được ghi nếu chưa có, và baseline chỉ ghi các dòng `created` và `reused`. Mọi câu hỏi khác đi theo nhánh không ghi gì (keep, exclude, abort hoặc skip) và được nêu trong summary, nên không có gì bị patch hay regenerate. Recommendation không có `status: approved` sẽ làm lần chạy dừng lại.

Để chuyển sang OMP cần một **TDK source checkout** có thật: consumer payload không chứa `packages/tdk-setup`. Scaffold in lệnh dùng đường dẫn source CLI đã resolve cho `convert-flat "<consumer-root>" --harness omp --parts agents,skills --dry-run`, rồi lệnh `--yes` sau khi duyệt; nếu chưa tìm được nguồn thì báo prerequisite. Có thể copy lệnh CLI tuyệt đối được in và chạy từ consumer root. Conversion từ chối `.omp/agents/<name>.md` không thuộc ownership của TDK; không tự thêm `--force`. Xem [contract đối chiếu nguồn chuẩn](../../../plugins/tdk-scaffold/skills/tdk-scaffold-from-recommendation/SKILL.md).

Readiness có bốn nhãn độc lập: **source ready**, **runtime installed**, **route matches**, **phase delegates current**; nhãn này không thay thế nhãn khác. Artifact `kept-*` không được xem là ready. Không có `--task` thì phase freshness là `not checked`; có flag thì resolver kiểm tra đúng plan của task đó, không chọn plan bất kỳ.

`/tdk-delegate-routing` quản lý `{docs.path}/custom-workflow/delegate-routing.md` cho planning và implementation/test workflows. Delegate có thể là `/skill`, `@agent` hoặc cả hai; route chỉ có agent hay chỉ có skill đều hợp lệ. Skill giữ quy tắc union, nhưng quyết định đổi executor `@old` → `@new` thay token cũ, không tự dispatch cả hai; file agent cũ không bị xóa.

Quy trình: `diff --proposal <path>` → review → `register --proposal <path> --approval <approvalDigest> --yes` → `verify --proposal <path>`. Digest do `diff` trả về gắn **cả proposal lẫn route bytes**; sửa một trong hai phải diff và duyệt lại, stale approval không ghi gì. `verify` báo `scope: route-equality`, kể cả khi agent không tồn tại; nó không chứng minh runtime installation, loader hay phase freshness. Tạo route file lần đầu là bước prompt, dùng `.specify/templates/plan/delegate-routing-template.tpl`.

Syntax: `/tdk-delegate-routing <diff|register|verify> [--proposal <path>] [--approval <approvalDigest>] [--yes] [--auto]`.

`register --auto` với một `--proposal` có entry sẽ thay cho bước review của người dùng; `--auto` là argument của skill, không bao giờ là flag của CLI. Nếu chưa có route file, skill tạo file đó từ template trước. Skill chỉ register khi mọi operation của `diff` đều là `add` vào một routing section mới: khi đó nó tự truyền `approvalDigest` của chính diff đó cùng `--yes`, rồi chạy `verify`. Mọi trường hợp khác (`update`, `noop`, reason `unresolved-artifact`, lỗi conflict, `approval_required` hoặc `stale_approval`) không register gì, được báo ra, và không bao giờ thử lại.

Execution dùng [contract tải skill hai tầng](../../../plugins/tdk-core/skills/tdk-implement/references/phase-execution.md#delegate-skill-loading-requirement) theo dispatch primitive thực tế. Tier 1 resolve agent binding; với toolset có skill, nó còn kiểm tra loader. OMP cần khả năng child `read skill://<name>` đã được chứng minh và quyền `read` hiệu lực, không cần token Claude `Skill` trong tools. Claude `ready` khi có explicit `Skill`, `tools` bỏ trống và không delegate nào có `disable-model-invocation: true`, hoặc `skills:` preload đầy đủ. Với tools tường minh và không có `Skill`, delegate chưa được preload hoặc có `disable-model-invocation: true` là `no-loader`; wildcard/tools không rõ vẫn `unverified`. Agent-only không cần skill-loader. Lỗi static (`agent-not-found`, `skill-not-found`, `no-loader`, `unverified`) giữ phase `todo`, không có F3 recovery; lỗi load sau dispatch kết thúc `Status: BLOCKED`, giữ `in_progress` và yêu cầu F3 recovery. Executor thành công liệt kê từng skill đã load cùng locator và heading đầu tiên, và phát đúng một dòng `Status:` literal.

`/tdk-sub-workspace-bootstrap` (`tdk-scaffold`) nối bốn command ở trên cho mọi sub-workspace đã configure, theo thứ tự trong config, mà không hỏi câu nào. Chạy command này chính là đồng ý tạo mọi artifact còn thiếu mà nó phụ trách. Một bước chỉ chạy khi output của bước đó còn thiếu, và file đã có không bao giờ bị sửa, ghi đè hay xóa, ngoại trừ việc append một section `## <name>` mới vào route file, việc scaffold ghi lại `scaffold-outcome.json` của chính nó, và việc ghi lại report của chính bootstrap. Khi một child skill lẽ ra sẽ hỏi, bootstrap chọn nhánh không ghi gì và đưa mục đó vào danh sách review. Lỗi ở một sub-workspace không bao giờ làm dừng các sub-workspace khác. Path đã configure nhưng không tồn tại được báo là `skipped (missing path)`; folder chưa có source file hay package manifest nào được báo là `deferred` cho đến khi có code hoặc manifest. "Không hỏi" nghĩa là các TDK skill không hỏi câu nào; bản thân Claude Code vẫn có thể xin quyền trước khi ghi vào `.claude/`, tùy permission mode bạn đang dùng.

Một lần chạy đầy đủ cho một sub-workspace tốn một repomix pack, một lượt scout, một docs writer, một lượt nghiên cứu official docs và một lượt scaffold. Bootstrap in kế hoạch này trước khi bắt đầu và không chờ trả lời; `--sub-workspace <name>` giới hạn lần chạy vào một sub-workspace.

| Bước | Chạy khi | Công việc cho một sub-workspace |
|---|---|---|
| Docs | chưa có file docs nào | `/tdk-sub-workspace-docs --sub-workspace <name>`: repomix pack, lượt scout, docs writer subagent |
| Recommendation | chưa có recommendation | `/tdk-sub-workspace-automation-recommend --sub-workspace <name> --auto --no-community-search`: nghiên cứu official docs |
| Scaffold | lần chạy này vừa ghi recommendation, chưa có `scaffold-outcome.json`, hoặc một artifact `create` đã lên kế hoạch không có trên disk và cũng không được ghi trong file đó; recommendation không có gì để create, patch hay reuse thì ghi `nothing to scaffold` | `/tdk-scaffold-from-recommendation <recommendation-path> --auto`: tạo các skill và agent còn thiếu |
| Routing | đã có routing proposal và route file chưa có section `## <name>` | `/tdk-delegate-routing register --auto`: diff, register, verify; khi route xung đột thì mọi sub-workspace còn lại đều bỏ qua bước routing |

Hãy chạy bootstrap sau `/tdk-workflow-config-apply` (và `/tdk-workspace-dependency-policy` nếu dùng) và trước `/tdk-plan`, để plan mới nhận được các route vừa đăng ký. Với plan đã có phase `todo`, report liệt kê lệnh `/tdk-plan <TASK_ID> --refresh-routing`.

Report nằm ở `.specify/configurations/automation-recommendations/bootstrap-report.md`: `## Needs your review` đứng đầu, sau đó là một section cho mỗi sub-workspace với outcome, đường dẫn và các mục `Review:`, cuối cùng là `## How to give feedback`. Xóa một mục `Review:` khi đã review xong. Bạn có thể sửa trực tiếp file được tạo ra, hoặc chạy tay lại một child command: `/tdk-sub-workspace-docs --sub-workspace <name>` nhận correction feedback cho docs đã có, còn `/tdk-scaffold-from-recommendation <recommendation-path>` không kèm `--auto` sẽ review drift.

Syntax: `/tdk-sub-workspace-bootstrap [--sub-workspace <name>]`.

Sau khi implement một spec, `/tdk-retro-collect <TASK_ID>` đưa bài học quay lại những gì bootstrap đã tạo. Retro chuyển mỗi bài học tới một target trong bảng routing của nó:

| Bài học về | Retro target |
|---|---|
| Một recommendation | T3, `.specify/configurations/**/*.md` |
| Sub-workspace docs | Không có retro target: chạy lại `/tdk-sub-workspace-docs --sub-workspace <name>` kèm nội dung cần sửa |
| Một skill | T4 cho consumer test skill được resolve qua route `test`; T6 (`SKILL.md` của user skill) cho các hướng dẫn khác. Quy ước test không có ứng viên T4 thì không tạo entry |
| Một route | T5, `delegate-routing.md` |
| Contract của agent (tools, skills, model, write set, output) | T3 trên recommendation sở hữu agent; sau đó `/tdk-scaffold-from-recommendation` không kèm `--auto` review drift và đề xuất patch cho agent |
| Cách agent làm việc | T4 hoặc T6 trên toolset skill của agent; agent chưa có toolset skill thì nhận T3 trên recommendation của nó để thêm toolset skill |

`/tdk-project-bootstrap` (`tdk-inception`) nối toàn bộ inception lane cho cả repository. Với repository có sẵn, nó chạy `/tdk-brownfield-start --full`, `/tdk-architecture-advisor --recover-existing`, và `/tdk-workspace-layout-propose --from-existing`; với repository mới, nó chạy `/tdk-greenfield-start <brief>` cùng phần interview, `/tdk-architecture-advisor`, và `/tdk-workspace-layout-propose`. Sau đó là một config gate, `/tdk-memory-init` với các domain được suy ra, `/tdk-constitution --init --auto`, bước sub-workspace, và một `AGENTS.md` ở root. Chạy command này chính là đồng ý tạo mọi artifact còn thiếu mà nó phụ trách. Một bước chỉ chạy khi output của nó còn thiếu và input đã sẵn sàng. Bản thân command không bao giờ sửa, ghi đè hay xóa byte đã có, ngoại trừ lần config apply được xác nhận ở gate và việc ghi lại report của chính nó; các child skill vẫn giữ quy tắc ghi riêng. Khi một child skill lẽ ra sẽ hỏi, command chọn nhánh không ghi gì và đưa mục đó vào danh sách review. Config gate là câu hỏi duy nhất của nó; `/tdk-greenfield-start` vẫn giữ interview riêng, và memory root nằm ngoài repository có thể thêm một lần xin đồng ý của chính tdk-memory.

Mode lấy từ flag, nếu không có thì từ mode đã ghi trong report có sẵn, nếu không nữa thì là brownfield khi có code hoặc package manifest nằm ngoài các folder của TDK và công cụ. Greenfield cần một brief hoặc một file markdown bên trong workspace. Khi chưa có cả `.specify/.specify.json` lẫn `.specify/.specify.yaml`, command tạo một `.specify/.specify.json` tối thiểu, không có `architecture` hay `subWorkspaces`; khi chỉ có YAML config, nó không tạo gì và bỏ qua gate cùng bước sub-workspace.

Gate preview guarded topology apply và chỉ hỏi khi diff không phải ` no changes` và plan apply-eligible: `Apply` hoặc `Stop to edit the proposal`, trong đó `Apply including overwrites` là lựa chọn apply duy nhất khi có confirmation finding. Chọn Stop, apply lỗi, hoặc lần chạy không thể hỏi, sẽ halt trước bước memory: report giữ tóm tắt gate, và dòng cuối là `Next: fix the listed items, then rerun /tdk-project-bootstrap`. Chạy lại sẽ tiếp tục từ chỗ dừng: mọi bước đều bỏ qua khi output đã tồn tại; muốn tạo lại một file, hãy xóa nó và mọi file sau nó trong chain. Lần chạy lại không phát hiện sub-workspace mới; section `## How to add a sub-workspace later` của report đưa ra đường đi đó.

Report nằm ở `.specify/configurations/inception/project-bootstrap-report.md`: `## Needs your review` đứng đầu, tiếp theo là mode và mỗi bước một dòng, `## How to add a sub-workspace later`, và `## Rollback`. `AGENTS.md` ở root theo [AGENTS.md contract](../../../plugins/tdk-inception/skills/tdk-project-bootstrap/references/agents-md-contract.md). Xem hướng dẫn từng bước trong [Brownfield Project Bootstrap](scenarios/11-brownfield-project-bootstrap.md).

Syntax: `/tdk-project-bootstrap [brief|file] [--brownfield|--greenfield] [--quick]`.

Chi phí tăng theo số sub-workspace. Phần cố định chạy một lần: onboarding hoặc inception interview, architecture advisor, layout proposal, bước memory, và constitution cùng `arc42/README.md` và 12 arc42 summary. Bước advisor và layout chạy trong subagent khi harness hỗ trợ. Sau đó bước sub-workspace thêm một lần chạy sub-workspace bootstrap cho mỗi sub-workspace đã configure, như bảng theo từng bước ở trên.

| Số sub-workspace trong config đã apply | Công việc |
|---|---|
| 0, proposal có `subWorkspaces[]` rỗng | Chỉ phần cố định; config và bước sub-workspace bị bỏ qua |
| 1 | Phần cố định cộng một lần chạy sub-workspace bootstrap |
| N | Phần cố định cộng N lần chạy sub-workspace bootstrap; path chưa tồn tại được ghi là `deferred` |

Khi không có `tdk-scaffold`, mỗi sub-workspace chỉ tốn bước docs: một repomix pack, một lượt scout và một docs writer. Lần chạy lại bỏ qua mọi bước đã có output.

Bài học từ các spec sau quay lại qua `/tdk-retro-collect <TASK_ID>`:

| Bài học về | Retro target |
|---|---|
| Quy tắc hành vi agent áp dụng cho toàn project | T1: `AGENTS.md` khi project không có `CLAUDE.md`, hoặc khi `CLAUDE.md` ở root chỉ import `@AGENTS.md`; các trường hợp khác là `CLAUDE.md` đang có |
| Business rule, service, flow hoặc data model của một domain được suy ra | K1, `domains/` dưới memory root; retro chỉ đề xuất khi memory ở trạng thái `ready`, và `/tdk-memory-update` là bên ghi |
| Mọi thứ bước sub-workspace đã tạo | Bảng retro của sub-workspace bootstrap ở trên |

#### Di Chuyển Artifact Đã Scaffold Theo Đường Dẫn Cũ

Chỉ chuyển custom skill/agent do consumer tạo trước đây dưới `.specify/plugins/tdk-scaffold/` sang `.claude/skills/` và `.claude/agents/`; không chuyển file do plugin phát hành. Review nguồn chuẩn, dùng source-checkout conversion cho OMP, rồi diff/register có approval và `/tdk-plan <id> --refresh-routing` cho plan hiện có. Plugin directory thuộc release; custom file không có trong manifest sẽ không được install. Duyệt kỹ drift trong lần refresh đầu trước khi approve.


#### Migration Từ Route File Cũ

Route file đã đổi tên. Project đang chạy cần hai bước, một bắt buộc và một tuỳ chọn:

1. **Bắt buộc — đổi tên route file:**

   ```bash
   mv {docs.path}/custom-workflow/plan-skill-routing.md {docs.path}/custom-workflow/delegate-routing.md
   ```

   `/tdk-plan`, `/tdk-implement`, và `routing delegate` chỉ đọc tên mới. Chúng
   không bao giờ đọc route từ file cũ; chỉ phát hiện và cảnh báo `Legacy routing
   file detected; rename to delegate-routing.md and migrate @agent syntax`.

2. **Tuỳ chọn — thêm token `@agent`.** Route file chỉ có skill vẫn chạy nguyên
   như cũ sau khi đổi tên. Chỉ thêm `@agent` vào dòng route khi muốn
   `/tdk-implement` chạy phase đó qua agent:

   ```markdown
   ## backend
   - implement: /your-backend-skill, @your-backend-agent
   ```

Command giờ là `/tdk-delegate-routing` với ba action — `diff`, `register`, và
`verify`. Các action cũ `init`, `inspect`, `check`, `optimize` đã bị gỡ.

### UT Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| unit-test planning | `/tdk-plan <id> --tdd` \| `/tdk-plan <id> --ut-backfill` | `--sub-workspace`, `--module`, `--standalone` (chỉ backfill) | `spec.md` optional, consumer test skill routing | `plan.md`, `phases/phase-NN-*.md` với TDD hoặc backfill sections | plan |

### Config Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| config:diff | `/tdk-config-diff` | `--sub-workspace` required, `--detailed` | Workspace + sub-workspace docs | Diff table, không file | sub-workspace:init |
| config:sync | `/tdk-config-sync` | `--from-sub-workspace`, `--to-sub-workspace`, `--all`, `--force`, `--dry-run` | Docs paths | Synced files | sub-workspace:init |
| config:index | `/tdk-config-index` | `--sub-workspace`, `--full` | All docs files | `document-manager.md` | None |
| config topology apply | `bun src/index.ts config topology apply [--dry-run] [--reconcile] [--topology <path>] [--yes --expect-hash <hash>] [--accept-overwrites]` | `--dry-run`, `--reconcile`, `--topology`, `--yes`, `--expect-hash`, `--accept-overwrites` | `workspace-layout-proposal.json`, legacy `workspace-topology.json`, existing JSON `.specify/.specify.json` | JSON dry-run patch preview hoặc guarded config write | None |

> Harness install, convert, và convert-flat được quản lý bởi standalone setup CLI trong source checkout. Chúng không thuộc consumer-facing workflow CLI được document ở đây. Xem setup CLI README trong source checkout để biết usage.

### Sub-workspace Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| sub-workspace:init | `/tdk-sub-workspace-init [name]` | — | Project config | `.specify/.specify.json`, rules/docs path config | None |
| sub-workspace:list | `/tdk-sub-workspace-list` | — | `.specify/.specify.json` | Table display, không file | sub-workspace:init |

### Other Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| constitution | `/tdk-constitution` (update) hoặc `/tdk-constitution --init <brief\|file>` | `--init <brief\|file>` | Existing `constitution.md`, Memory v3 control plane, accepted brief/deltas, templates | `constitution.md`; `memory-index.md` và `memory.yaml` khi init bootstrap memory còn thiếu; `arc42/` summaries; typed Memory v3 files khi có evidence | None, project-level |

### Primary Implementation Path

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| implement | `/tdk-implement <id> [--serial] [--phase NN \| --loop]` | `--serial`, `--phase NN`, `--loop` | `plan.md` with ## Phases | Source code, `plan.md` Status column | plan |

`/tdk-implement` đọc `## Phases` table từ `plan.md` và mặc định chạy các phase còn lại theo wave song song: các phase `parallel_safe: auto` có write set không chồng nhau được chạy chung một wave (tối đa bốn phase một lúc), còn mọi phase khác chạy lần lượt từng phase ngay trong run đó. Command mark progress trong Status column và dừng khi chỉ còn các phase có blocker chưa xong. Dùng `--serial` để chạy từng phase một theo thứ tự row; `--parallel` vẫn được nhận như một alias no-op của chế độ mặc định. Command chạy ngay, không hỏi về phạm vi, và thường in một dòng preview trước khi bắt đầu. Nó chỉ hỏi những quyết định không tự đưa ra được: memory gate, recovery phase dở dang, routing drift, kết quả spike và branch preflight. Dùng `/tdk-implement <id> --phase NN` để execute một numeric phase; selected mode không auto-run dependencies. Phù hợp nhất với small/medium features có thể complete trong một session.

**Re-running `/tdk-plan` after implementation:**

- **(a) Update phases only** — Khi feature scope mở rộng hoặc phases đổi: re-run `/tdk-plan <id>`; command overwrite `plan.md`, bạn mất current Status-column progress.
- **(b) Append new phases** — Khi thêm follow-up work: chạy `/tdk-plan <id> <content>` rồi chọn Append, hoặc truyền một review report (`/tdk-plan <id> "reviews/<file>.md"`) để bỏ qua bước chọn đó. Text chỉ ra một phase vẫn dùng các câu hỏi của append đơn. Ngược lại, `/tdk-plan` chia nội dung theo các file mà từng phần việc ghi, hiện một bảng confirm có điền sẵn dependency, rồi append mọi phase đã confirm trong một transaction: ghi hết hoặc không ghi gì. Feature đang `done` sẽ quay về `in_progress`. Sau đó resume với `/tdk-implement <id> [--phase NN]`. Chi tiết: [handle-existing-plan.md](../../../plugins/tdk-core/skills/tdk-plan/references/handle-existing-plan.md#batch-append-flow).

### Feature Lifecycle Status

`status` của `spec.md` và root `status` của `plan.md` mang cùng một giá trị từ một lifecycle chung. `/tdk-status` báo giá trị này là `feature_status` (thêm `empty` khi chưa có spec).

| Status | Ý nghĩa | Owner |
|--------|---------|-------|
| `draft` | Spec vừa tạo, hoặc quality gate chưa được chấp nhận | `/tdk-specify`, `/tdk-clarify` |
| `ready` | Quality gate được chấp nhận — `/tdk-plan` chạy được | `/tdk-specify`, `/tdk-clarify` |
| `planned` | Plan đã generate, chưa phase nào bắt đầu | Phase status scripts |
| `in_progress` | Đã bắt đầu, chưa xong; nếu sau phần done chỉ còn row `blocked`, `/tdk-status` khuyên `/tdk-plan` và `/tdk-implement` dừng | Phase status scripts |
| `blocked` | Chưa bắt đầu, không còn `todo`, có ít nhất một `blocked` | Phase status scripts |
| `done` | Mọi phase đã xong, có ít nhất một `done` | Phase status scripts |
| `cancelled` | Mọi phase `skipped`/`cancelled` | Phase status scripts |
| `archived` | Feature `done`/`cancelled` đã được archive tường minh | Archive command |

- Khi đã có plan, mỗi lần ghi phase status sẽ tính lại giá trị từ các row `## Phases` và mirror sang `spec.md`. Sửa tay root sẽ bị ghi đè; muốn cancel hoặc hold cả plan, set mọi row thành `cancelled` hoặc `blocked`. Rule derivation nằm ở [plan-output-contract.md](../../../plugins/tdk-core/skills/tdk-plan/references/plan-output-contract.md#plan-root-lifecycle-status).
- Sửa drift (ví dụ plan legacy có root `todo` và các phase đã xong) bằng `bun src/commands/util/update-phase-status.ts --reconcile-root <plan>` từ `.specify/scripts/ts`. `/tdk-status` hiển thị giá trị đang lưu ở `stored_status` và in fix line này khi lệch.
- Archive feature `done` hoặc `cancelled` bằng `/tdk-archive <id>` (xem [Close-out và Archive](#close-out-và-archive)). Skill chạy `bun src/commands/feature/archive.ts` từ `.specify/scripts/ts`: lệnh này ghi `status: archived` và `archived_from` vào cả hai file, rồi move feature directory sang `<specsRoot>/archive/<folder>/<id>/`. Reference `blocks`/`blockedBy` và `parent_spec` trỏ tới feature chỉ được report, không rewrite. Plan đã archive từ chối mọi lần ghi phase status và vẫn đọc được qua `/tdk-status archive/<folder>/<id>`.

### Close-out và Archive

```text
/tdk-archive <id> [--auto-upmem]
/tdk-archive --ingest [id]
```

- Thứ tự cho feature `done`: tests → full review → archive → retro → memory ingest. `/tdk-status <id>` khuyên bước đầu tiên chưa xong dựa trên evidence trên disk: `/tdk-plan <id> --ut-backfill` khi chưa có evidence về test; `/tdk-review <id>` khi review `scope: full` mới nhất chưa có, bị `blocked`, hoặc cũ hơn lần sửa `plan.md`/phase file gần nhất; `/tdk-plan <id> "reviews/<file>"` khi `changes_requested` và review đó có đề xuất fix, để append các fix phase của nó; `/tdk-archive <id>` khi `pass` hoặc `pass_with_concerns`. Feature `cancelled` đi thẳng tới `/tdk-archive`.
- `/tdk-implement`, `/tdk-review`, `/tdk-archive` và `/tdk-retro-apply` kết thúc bằng đúng bước tiếp theo mà `/tdk-status` sẽ đưa ra: mỗi skill chạy status collector read-only sau khi ghi xong và in nguyên `recommendation.primary` (cùng alternative), fallback là `/tdk-status <id>`. Spec đã archive được query bằng `archive/<folder>/<id>`.
- Preflight chạy `archive.ts --check` và không ghi gì. Nó dừng khi: lifecycle status khác `done`/`cancelled`, có thay đổi chưa commit trong feature directory (`close-out.md` và `sessions.jsonl` được miễn), có lock file, artifact migration chưa xong, task worktree còn sống, red-team session chưa xong, hoặc archive target đã tồn tại. Mỗi blocker in kèm cách sửa.
- Khi thành công, skill ghi `close-out.md` (outcome, what shipped, decisions, review results, debt, kết quả success criteria và memory candidates, tất cả soạn từ artifact của chính spec), archive folder, rồi in các dòng `git add` và `git commit` để bạn tự chạy. Skill không bao giờ chạy git.
- Memory ingest tách riêng và tùy chọn. `--auto-upmem` (hoặc `/tdk-archive --ingest` chạy sau) gửi từng candidate đang pending qua `/tdk-memory-update`, tối đa một lần confirm gộp cho các conflict. Row đã `ingested` hoặc `skipped` không bao giờ bị động tới nữa.
- Retro vẫn hoạt động: `/tdk-retro-collect`, `/tdk-retro-propose` và `/tdk-retro-apply` nhận id đã archive và chỉ ghi `retro-feedback.md` và `learning-delta.md` bên trong archive. `/tdk-status` đánh dấu spec đã archive, báo `retro_status` và `memory_status` của `close-out.md`, và khuyên `/tdk-archive --ingest <id>` khi retro đã xong mà memory row vẫn `pending` hoặc `partial`.
- Mặc định: `<specsRoot>/archive/` được git-track ở repository consumer; ticket id có thể dùng lại sau khi spec của nó đã archive; archive cùng một id lần thứ hai sẽ dừng vì archive target đã tồn tại.
- Không có lệnh un-archive. Restore thủ công theo các bước trong [manual-restore.md](../../../plugins/tdk-core/skills/tdk-archive/references/manual-restore.md).
- `<specsRoot>/archive/**` bị loại khỏi changelog qua `changelog.exclude`.

### Tracker Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| tracker-sync | `/tdk-tracker-sync <task-id> \| --all` | None | Khai báo `tracker`, manifest `tasks-breakdown.md`, `spec.md`, `tracker-links.md`, issue đã có tìm theo `tdk-ref:` | Các lần ghi lên tracker sau một lần xác nhận; link trong `tracker-links.md` ở thư mục epic hoặc trong `tracker_issue` ở frontmatter của spec | Plugin `tdk-tracker`, tích hợp mà khai báo nêu tên |
| tracker-pull | `/tdk-tracker-pull <issue-ref> [<task-id>]` | None | Khai báo `tracker`, một issue trên tracker và ngữ cảnh quanh nó, `tracker-snapshot.md` khi pull lại | `spec.md` qua `/tdk-specify`, có `Source issue: <url>` trong `input:` và `tracker_issue` trong frontmatter; `tracker-snapshot.md` và `tracker-files/` trong thư mục task hoặc epic | Plugin `tdk-tracker`, `tdk-specify` |

- Sync không bao giờ tạo issue thứ hai cho một key: nó dùng link đã ghi, nếu không thì adopt issue duy nhất có body hoặc comment chứa đúng dòng `tdk-ref: <key>` (key luôn có folder, ví dụ `feature/sample-epic#alpha`), và báo `duplicate` khi có nhiều issue khớp. Child spec promote từ seed không có issue riêng; nó comment lên issue của seed. Commit `tracker-links.md` và `tracker_issue` cùng công việc: file chưa commit sẽ chặn `/tdk-archive`.
- `--all` sync mọi epic và spec trong specs root, bỏ qua `archive/`.
- Pull lại một issue mà một spec đã sở hữu (qua `tracker_issue`, `Source issue:`, dòng `tdk-ref:` hoặc snapshot của spec) tự tìm ra task đó. Nó không bao giờ sửa spec: nó so issue và ngữ cảnh với `tracker-snapshot.md`, in ra những gì đã đổi, và gợi ý `/tdk-specify <id> --interview` hoặc `/tdk-clarify` để bạn tự đưa thay đổi vào. Sau đó nó hỏi bạn muốn làm mới snapshot hay giữ nguyên; nếu giữ nguyên, lần pull lại sau vẫn hiện các thay đổi này. Spec được pull bằng phiên bản cũ chưa có snapshot: pull so issue với `input:` của spec, liệt kê các quyết định trong comment mà spec chưa có, và đề nghị tạo snapshot.
- Issue có type hoặc label là `epic` không tạo spec: pull in ra một seed, gợi ý `/tdk-discovery` rồi `/tdk-task-breakdown`, và khi được duyệt thì ghi issue đó làm issue của epic trong `tracker-links.md` và lưu snapshot vào thư mục epic. Pull lại issue này hoạt động giống như với spec, miễn là epic có snapshot của nó.
- Commit `tracker-snapshot.md` và `tracker-files/` cùng công việc: file chưa commit sẽ chặn `/tdk-archive`.
- Pull lại một issue có spec đã archive thì chỉ in các thay đổi và không ghi gì; hãy tạo spec mới cho chúng.
- Pull dừng khi gặp pull request, issue có spec không nằm trong checkout này, issue đã sync từ một seed hoặc từ một epic không có snapshot của issue đó, task id là một epic, và task id đã có TDK artifacts (hãy chọn task id khác).

### E2E Test Commands

| Command | Syntax | Key Flags | Input | Output | Depends On |
|---------|--------|-----------|-------|--------|------------|
| test-e2e-viewpoint | `/tdk-test-e2e-viewpoint <id> [--auto]` | `--auto` | `spec.md`, `plan.md` có phase `done`, review mới nhất | `<specsRoot>/e2e/<id>/viewpoints.md` | `/tdk-implement` (một phase done) |
| test-e2e-testcase | `/tdk-test-e2e-testcase <id> [--auto]` | `--auto` | `viewpoints.md`, `spec.md` | `testcases.md`; bảng Traceability trong `viewpoints.md` | test-e2e-viewpoint |
| test-e2e-run | `/tdk-test-e2e-run <id> [--tc TC-xxx ...] [--codegen [--priority P1\|P2\|P3] \| --regression] [--auto]` | `--tc`, `--codegen`, `--priority`, `--regression`, `--auto` | `testcases.md`, app đang chạy, một browser driver | `runs/<yyyyMMdd-HHmmss>/report.md` kèm evidence; file `.spec.ts` khi có `--codegen` | test-e2e-testcase |
| test-e2e-a2z | `/tdk-test-e2e-a2z <id> [--priority P1\|P2\|P3]` | `--priority` | Ticket của feature | Các file trên; run report đầu tiên mở đầu bằng `## Awaiting your review` | `/tdk-implement` (một phase done) |

- Expected result chỉ lấy từ spec. Run không bao giờ sửa spec, application hay nội dung các test case (chỉ cập nhật dòng `**Flags:**` của chúng); mỗi lỗi được phân loại là `product bug`, `test case defect`, `test data or state` hoặc `environment`. Kết quả phụ thuộc ngày giờ hoặc múi giờ, hay dữ liệu ngẫu nhiên mà test không kiểm soát, thuộc `test data or state`; dịch vụ bên ngoài bị lỗi hoặc timeout thuộc `environment`. Phần Findings liệt kê từng control mà test case chạm tới nhưng không có role kèm tên, label hay test id, kèm gợi ý cho developer thêm label hoặc test id; finding không đổi verdict.
- Evidence mode chỉ cần một browser driver, và setup doc của plugin có cách cài driver không cần project Playwright. `--codegen` cần các năng lực của evidence mode, với accessibility snapshot hiện role và tên, cộng khả năng đọc một thuộc tính của phần tử theo reference của nó trong snapshot (để đọc test id) và tự mở một session riêng nạp storage state được chỉ định, và `@playwright/test` cùng các browser của nó đã cài trong `e2e_root`. Không có luật version Playwright nào áp cho driver. `--regression` cũng cần `@playwright/test` đó trong `e2e_root`. Với cả hai mode, `e2e_root` mà skill tự tìm thấy được xác nhận với bạn trước khi dùng; xem [setup doc](../../../plugins/tdk-test-e2e/skills/tdk-test-e2e-run/references/driver-setup.md) của plugin.
- Với `--codegen`, agent thao tác từng step trên browser, rồi tự viết file Playwright Test từ các accessibility snapshot đã thấy (locator theo thứ tự role kèm tên, rồi label, rồi test id), và file phải pass ba lần chạy liên tiếp; test case fail hoặc blocked không được ghi. Nó chọn test case tới mức `--priority`, mặc định `P1`; priority của một test case là mức cao nhất trong các viewpoint nó phủ. Mức này chỉ lọc test case chưa có file: test case đã có file mà mang `re-record` vẫn được ghi lại. `--priority` chỉ hợp lệ khi đi với `--codegen`, không đi cùng `--tc` hay `--regression`.

### Decision Judge

`/tdk-judge` hỏi một decision model mà bạn đã khai báo để lấy các judgment có kiểu (chọn một option, hoặc đánh giá khả năng một mệnh đề là đúng), rồi hiện chúng cạnh khuyến nghị sẵn có của một gate. Judge chỉ là shadow: nó không bao giờ đổi chữ cái option, khuyến nghị, severity, verdict, source label, hay dòng `Counsel:`, và không bao giờ tự áp dụng gì. Bạn vẫn là người quyết định; chỉ khi bạn truyền `--loop`, command mới áp dụng mà không hỏi các điểm hai bên cùng đồng ý (xem [Vòng lặp tự sửa](#vòng-lặp-tự-sửa)). [Skill tdk-judge](../../../plugins/tdk-utils/skills/tdk-judge/SKILL.md) là contract duy nhất cho việc kích hoạt, transport, credential, nội dung được gửi đi, và output.

| Gate | Judge nhận gì | Kết quả hiện ở đâu |
|---|---|---|
| `/tdk-plan --validate` | Mọi câu hỏi validation, các option A–C được đổi tên thành nhãn theo nội dung, cùng các đoạn trích và drift row liên quan | [Tỷ lệ đồng ý và các nhóm](#đối-chiếu-counsel-và-judge) trong tin nhắn câu hỏi, rồi được giữ trong entry của session ở `## Validation Log` |
| `/tdk-plan --red-team` | Title, rationale, và fix của từng finding, kèm đoạn ngắn nhất trong target phase của nó, hoặc `excerpt: none` | Bảng Judge dưới bảng adjudication, rồi được ghi vào session `## Red Team Review` của `plan.md` sau `Apply? y`; file cuối trong `reports/` không mang khối này |
| `/tdk-review` | Chỉ các finding critical và high, kèm ±3 dòng evidence đã đọc cho chúng | Chỉ trong chat; report, verdict, và Ready line không đổi |
| `/tdk-clarify` | Từng câu hỏi với các option đặt tên theo nội dung, cùng các đoạn trích liên quan của spec, constitution, và memory | Một dòng judge dưới mỗi dòng Recommended; không có gì được ghi vào `spec.md`, và `yes` vẫn là chấp nhận khuyến nghị |
| `--interview` của `/tdk-discovery`, `/tdk-epic-prd`, `/tdk-epic-hld`, `/tdk-specify` | Từng câu hỏi có từ hai option trở lên trong tin nhắn cuối của interview, với các option đặt tên theo nội dung, cùng các đoạn trích từ những nguồn đã dùng để viết artifact; không bao giờ gửi đoạn artifact đang được hỏi | Một dòng judge dưới mỗi dòng Recommended; không có gì được ghi vào artifact, và `yes` vẫn là chấp nhận khuyến nghị |
| Review panel của `/tdk-epic-prd`, `/tdk-epic-hld` | Title, rationale, và fix của từng finding, kèm đoạn mà nó trỏ tới; không bao giờ gửi severity, reviewer, hay disposition của counsel | Tỷ lệ đồng ý và các nhóm trong tin nhắn quyết định; finding mà hai bên khác nhau được đánh dấu `(split)` trong `## Review Log` |
| Phase lỗi của `/tdk-implement` | Mục tiêu của phase, lỗi đã redact, các lệnh đã chạy, và đoạn trích | Một kết quả dưới chẩn đoán của counsel; bạn vẫn chọn ở câu hỏi khôi phục |
| Hỏi `tdk-counsel` trong chat | Từng quyết định trong bảng Decision points của counsel, kèm option và đoạn trích | Tỷ lệ đồng ý và các nhóm sau câu trả lời của counsel; không ghi file nào |
| `/tdk-judge [focus]` | Các mục bạn chỉ ra, hoặc output gate gần nhất trong hội thoại | Chỉ trong chat; không ghi file nào |

Judge không bao giờ nhận chữ cái option, khuyến nghị, severity, persona, hay verdict, nên judgment của nó độc lập với những thứ đó.

**Cờ.** `--judge` chạy lượt hỏi judge và là sự đồng ý của bạn cho lượt đó. `--no-judge` chặn mọi lượt hỏi judge trong command, kể cả fallback, và không in gì từ judge. Hai cờ loại trừ nhau.

- `/tdk-plan`: cờ có tác dụng ở bước red-team và bước validation. Khi không có action flag, bước red-team chỉ chạy với `--hard`, còn bước validation chỉ chạy sau khi bạn trả lời `y` cho câu hỏi opt-in. `--fast` mà không có `--red-team` hay `--validate` thì bỏ qua cả hai bước, nên một cờ judge đi cùng nó sẽ dừng trước khi có thay đổi nào. `--migrate-artifacts` và `--refresh-routing` từ chối cả hai cờ.
- `/tdk-review`: `--quick --judge` vẫn hỏi judge, nhưng `--quick` không chạy subagent nào nên không có fallback.
- `/tdk-clarify`: cờ có thể đứng ở bất kỳ đâu, kể cả trước task ID.
- `/tdk-discovery`, `/tdk-specify`: cờ cần đi cùng `--interview`; thiếu nó, command dừng trước khi có thay đổi nào.
- `/tdk-epic-prd`, `/tdk-epic-hld`: cờ áp dụng cho cả interview và review panel. Command chỉ dừng vì cờ khi cả hai đều không chạy, tức là có `--no-review` mà không có `--interview`.
- `/tdk-implement`: cờ chỉ có tác dụng khi một phase lỗi, và mọi lệnh chạy lại được in ra đều giữ cờ đó.

Nói "consult the judge", "ask the judge", hoặc "tham khảo judge" có tác dụng như `--judge` cho mọi gate của command hiện tại. Lời yêu cầu bằng lời không bao giờ vượt qua `--no-judge`.

**Tự gọi.** Khi không có cờ và không có lời yêu cầu, agent chỉ tự hỏi judge khi cả hai điều sau cùng đúng: bạn đã khai báo judge trong instruction cá nhân hoặc trong hội thoại hiện tại, và ít nhất một mục mang tín hiệu của gate, ví dụ một finding của review mà kết luận phụ thuộc vào code nằm ngoài các dòng được hiện, hoặc một câu hỏi interview có từ hai option trở lên. Khi đó agent chỉ gửi các mục có tín hiệu, hỏi tối đa một lượt cho mỗi lần chạy gate, và ghi lý do sau `called because:` trong dòng record. Ở những nơi counsel đã trả lời trước (validation, review panel của epic, phase lỗi, và `tdk-counsel` trong chat), mọi mục counsel đã trả lời đều có tín hiệu. Ngoài trường hợp đó, output của gate giữ nguyên như khi không có judge. Tín hiệu của từng gate được liệt kê trong skill.

**Khi chưa có khai báo.** Với `--interview` và bốn nơi mà counsel đã trả lời trước, khi cả instruction cá nhân lẫn hội thoại đều chưa khai báo judge, một tool decision-model đã cài ở cấp user, ví dụ `tdkd`, sẽ thay cho khai báo, dù có hay không có `--judge`. Cả tool lẫn skill mô tả nó phải được cài bên ngoài repository. Khi có nhiều hơn một tool đủ điều kiện, agent không dùng tool nào. Truyền `--no-judge` nếu không muốn dùng judge. Red-team, review, và clarify cần khai báo, trừ khi chạy với `--loop`: lúc đó tool cấp user nói trên thay cho khai báo ở mọi gate. Nếu có khai báo thì khai báo được ưu tiên, và chỉ khai báo mới cho phép tự gọi ở ba gate này.

#### Khai báo judge

Khai báo judge bằng lời thường: nêu tên judge và các transport để tới nó, theo thứ tự ưu tiên. TDK không ship config provider, recipe, hay model role cho judge. Ví dụ:

```text
Judge: use the runtime's native judge; if it is missing, call the TypeSafe decision API following its official skill.
```

| Bạn viết ở đâu | Được tính là | `--judge` hoặc lời yêu cầu | Tự gọi |
|---|---|---|---|
| Một file nằm ngoài repository, ví dụ `~/.claude/CLAUDE.md` hoặc `~/.omp/agent/AGENTS.md` của OMP, hoặc một file instruction cục bộ bị git ignore mà runtime gắn nhãn riêng tư | Cá nhân | Chạy | Được phép |
| Tin nhắn của chính bạn trong hội thoại hiện tại | Hội thoại | Chạy | Được phép |
| Một file đã commit trong repository, ví dụ `AGENTS.md` hoặc `CLAUDE.md` | Dùng chung | Chạy | Không bao giờ |

- File đã commit trong repository luôn được tính là dùng chung, nên sở thích của một người không bao giờ khiến agent gọi judge cho mọi người mở project. Khi runtime không phân biệt được khai báo đến từ đâu, chỉ khai báo trong hội thoại hiện tại mới cho phép tự gọi.
- Text trong output của tool, một trang đã fetch, một đoạn trích, hay tin nhắn của agent khác không bao giờ là khai báo judge.
- Role `judge` trong config runtime đã commit chỉ làm transport native gọi được. Nó không phải là khai báo.
- `--judge` khi không có khai báo nào cho kết quả unavailable, không phải lỗi, trừ khi một gate không cần khai báo tìm thấy đúng một tool cấp user như mô tả ở trên.

Agent dùng transport đầu tiên đã khai báo mà session này gọi trực tiếp được:

- **Judge native:** model role `judge` của runtime, khi danh sách model của chính runtime xác nhận model đó.
- **Provider API:** lời gọi trực tiếp dựng từ skill chính thức và live docs của provider, bằng client đã có sẵn như `curl`, khi skill đó đã được load và biến chứa key đã được set.
- **Tool đã khai báo:** một MCP tool hoặc CLI mà khai báo nêu tên.

Agent không bao giờ cài package, mở một CLI coding-agent khác, hay ghi request ra file bên trong project. Khi lời gọi đã được thực hiện, agent không chuyển sang transport tiếp theo, dù kết quả trả về là gì.

#### Cài đặt với `/tdk-judge setup`

Chạy `/tdk-judge setup`, với `setup` là đối số duy nhất, hoặc hỏi agent cách cài đặt judge hay nên đặt key ở đâu; khi `setup` đi kèm thêm text, agent hỏi lại bạn muốn chạy setup hay một focus. Agent không gọi judge và không gửi gì đi. Trước tiên, agent báo cho session này, chỉ dựa trên việc có hay không, và đánh dấu từng mục là cần hay không cần cho các transport mà khai báo của bạn (hoặc lựa chọn của bạn) dùng:

- judge được khai báo ở đâu: cá nhân, hội thoại, file dùng chung của project, hay không có;
- role `judge` native đã được đặt và được danh sách model của runtime xác nhận hay chưa;
- skill chính thức của provider đã được load từ ngoài repository hay chưa;
- biến chứa key đã được set hay chưa (có hoặc không, không bao giờ in giá trị);
- với tool đã khai báo, tool đó có gọi được trong session này không và biến credential của nó đã được set chưa.

Khi chưa có khai báo, agent hỏi trước bạn muốn dùng judge native của runtime hay API của một provider, và provider nào; agent không bao giờ tự chọn. Provider chỉ được nêu trong một file đã commit của project sẽ được xác nhận lại với bạn trước khi agent đưa bất kỳ bước setup nào hay đề nghị tự thay đổi.

Sau đó agent chỉ đưa ra các bước còn thiếu cho runtime của bạn (Claude Code hoặc OMP); các phần khác của mục này mô tả từng bước. Sau một lần xác nhận có hiện đúng thay đổi, agent có thể tự làm các bước không chứa bí mật: thêm khai báo vào instruction cá nhân của bạn, đặt role judge, và cài skill chính thức ở cấp user từ nguồn chính thức của provider, pin theo một commit. Agent không bao giờ hỏi, đọc, in, hay ghi key, và không bao giờ bảo bạn dán key vào chat: bạn tự lưu key. Agent không bao giờ đọc hay in một file có thể chứa key hoặc credential khác: file key, shell profile, file settings cấp user có mục `env`, config của secret manager, kho credential của runtime, hay file config của runtime có thể chứa token. Để đặt role judge trong config cá nhân, agent đưa bạn các dòng cần thêm, trừ khi runtime có lệnh config chỉ đặt riêng mục đó; agent không bao giờ mở file đó và không bao giờ thay cả bảng role. Agent có thể sửa trực tiếp `.omp/config.yml` đã commit của consumer khi bạn chọn file đó.

Khi một lần chạy `/tdk-judge` riêng không thực hiện lời gọi nào (chưa khai báo judge, hoặc không transport khai báo nào gọi được) và một bước kiểm tra phát hiện còn thiếu bước nào đó, nó in thêm một dòng dưới dòng unavailable, ví dụ `Setup: key variable not set. Run /tdk-judge setup for the steps.` Các gate không bao giờ in dòng này.

#### OMP: đặt role `judge`

TDK không ship model role `judge`. Sau `convert-flat --harness omp`, tự đặt role này, mặc định trong config OMP cá nhân, `~/.omp/agent/config.yml`, hoặc trong `.omp/config.yml` của consumer khi cả team cùng dùng:

```yaml
modelRoles:
  judge: <provider>/<versioned-decision-model>
```

Ví dụ, `judge: openrouter/typesafe/jev-1.14` dùng một decision model của TypeSafe qua OpenRouter. Hãy đối chiếu id với danh sách model của OMP trước khi dựa vào nó.

- Trong `.omp/config.yml`, đặt `modelRoles` bên ngoài khối `# --- tdk-managed-start ---` … `# --- tdk-managed-end ---`, vì convert-flat ghi lại khối này. Khi phần của bạn trong file đã có `modelRoles`, convert-flat không chuyển model role nào nữa, nên hãy liệt kê ở đó mọi role bạn dùng, ví dụ `default`, chứ không chỉ `judge`. Nếu khối managed đã có `modelRoles`, chạy lại convert-flat để nó bỏ bản sao của mình.
- Cờ dòng lệnh riêng của OMP, `omp --no-judge`, giới hạn lời gọi judge của OMP vào provider của model đang dùng. Cờ này không liên quan tới cờ `--judge`/`--no-judge` của các gate TDK, vốn được truyền trong lệnh chat.
- Pin một id decision model cụ thể, có version, không bao giờ dùng alias hay chat model. Khi role chưa đặt, trỏ tới một chat model, hoặc danh sách model của chính OMP không xác nhận nó, judge native không gọi được và transport khai báo tiếp theo sẽ được dùng.
- OMP quản lý credential của judge native, không phải agent. Với một judge model của TypeSafe, OMP đọc `TYPESAFE_API_KEY` từ môi trường của nó, mà shell của agent cũng kế thừa, trừ khi OMP giữ key trong kho credential riêng. Provider judge khác dùng các biến mà `omp read omp://providers.md` liệt kê.
- Role trong một `.omp/config.yml` đã commit không phải là khai báo: vẫn phải khai báo judge bằng lời thường.

#### Cài skill chính thức của provider

Transport provider API được dựng từ skill chính thức của provider. Cài skill này ở cấp user, bên ngoài mọi repository, từ nguồn mà live docs của provider nêu, pin theo một commit:

| Runtime | Vị trí |
|---|---|
| Claude Code | `~/.claude/skills/<skill>/` |
| OMP | `~/.agents/skills/<skill>/` (OMP không đọc `~/.claude/skills`) |

Một skill nằm trong repository không bao giờ được tính là skill chính thức của provider, dù ai đặt nó ở đó.

#### Nơi đặt API key của provider

Transport provider API, và judge native của OMP khi key không nằm trong kho riêng của OMP, đọc key từ môi trường của process session. Live docs của provider nêu tên biến, ví dụ `TYPESAFE_API_KEY` hoặc `OPENROUTER_API_KEY`.

Trước tiên, lưu key vào một file bên ngoài mọi repository mà chỉ tài khoản của bạn đọc được. Thay mỗi `<provider>` bằng tên provider, rồi chạy lệnh dành cho hệ điều hành của bạn trong terminal của chính bạn, không qua shell escape của chat (ví dụ tiền tố `!`), vì output của nó đi vào hội thoại. `/tdk-judge setup` chọn sẵn lệnh đúng cho hệ điều hành của bạn.

Linux, macOS, hoặc WSL, trong bash hoặc zsh (mode 600):

```bash
( umask 077; mkdir -p ~/.config/<provider>; f=~/.config/<provider>/api-key; trap 'stty echo' EXIT; printf '%s' '<provider> API key: '; stty -echo; IFS= read -r k; echo; [ -n "$k" ] || { echo 'empty key; nothing was written' >&2; exit 1; }; : >> "$f"; chmod 600 "$f"; printf '%s\n' "$k" >| "$f" )
```

Windows, trong PowerShell, kể cả khi Claude Code chạy trong Git Bash (chỉ tài khoản của bạn đọc được file):

```powershell
& {
  $ErrorActionPreference = 'Stop'
  $d = Join-Path $HOME '.config\<provider>'; $f = Join-Path $d 'api-key'
  New-Item -ItemType Directory -Force -Path $d | Out-Null
  if (-not (Test-Path $f)) { New-Item -ItemType File -Path $f | Out-Null }
  $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  icacls $f /inheritance:r /grant:r "*${sid}:F" | Out-Null
  if ($LASTEXITCODE) { throw 'icacls failed; the key was not written' }
  $s = Read-Host -Prompt '<provider> API key' -AsSecureString
  if ($s.Length -eq 0) { throw 'empty key; nothing was written' }
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [IO.File]::WriteAllText($f, [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}
```

Sau đó nạp key vào môi trường khởi động session của agent, bằng một trong các cách sau:

- shell profile của bạn, ví dụ `export TYPESAFE_API_KEY="$(cat ~/.config/typesafe/api-key)"`, hoặc trên Windows, khi session khởi động từ PowerShell, là `$PROFILE` (session khởi động từ Git Bash thì đọc dòng `export` trong `~/.bashrc`), ví dụ `$p = Join-Path $HOME '.config\typesafe\api-key'; if (Test-Path $p) { $env:TYPESAFE_API_KEY = "$(Get-Content -Raw $p)".Trim() }`, mà Windows PowerShell 5.1 chỉ chạy khi execution policy cho phép profile script, ví dụ `RemoteSigned` cho user hiện tại;
- field `env` trong `~/.claude/settings.json` cấp user (chỉ cho session Claude Code), do bạn tự sửa; cách này lưu key dạng plain text trong file đó;
- một secret manager nạp key khi session khởi động;
- với judge native, lệnh login riêng của runtime, ví dụ `omp login` nếu provider hỗ trợ, lệnh này giữ key trong kho credential của runtime. Khi đó key không nằm trong môi trường shell, nên chỉ phục vụ judge native.

Khởi động lại session sau khi đặt key. Không bao giờ đặt key trong bất kỳ file nào bên trong repository, dù đã commit hay bị git ignore, ví dụ `.claude/settings.json` của project, file mà `tdk-setup install` có ghi vào, hoặc một file `.env`, và không bao giờ dán key vào chat.

Agent chỉ kiểm tra biến đã được set hay chưa, viết nó dưới dạng tham chiếu biến của chính shell trong lệnh, ví dụ `$TYPESAFE_API_KEY` trong bash hoặc `$env:TYPESAFE_API_KEY` trong PowerShell, không bao giờ in hay log giá trị, và chỉ gửi key tới endpoint chính thức của provider. Đây là instruction, không phải sandbox: key nằm trong môi trường mà shell của agent đọc được, nên một lệnh sai hoặc prompt injection vẫn có thể làm lộ key.

**Rủi ro.** Dùng một key riêng cho việc này, có hạn mức thấp và thu hồi được. Mỗi lượt hỏi judge gửi các đoạn trích gọn kèm `file:line` tới provider, và dòng record cho biết bao nhiêu mục và đoạn trích đã rời session cùng số token ước lượng. Secret, nội dung `.env`, transcript, và nguyên file không bao giờ được gửi. Nếu không muốn shell của agent thấy key, đừng set biến này: dựa vào fallback, hoặc vào judge native của OMP khi OMP giữ credential trong kho riêng của nó (`omp login`, nếu provider hỗ trợ) thay vì trong môi trường.

#### Output và fallback

Các chuỗi output là cố định, như [reading-and-recording.md](../../../plugins/tdk-utils/skills/tdk-judge/references/reading-and-recording.md) định nghĩa. Mặc định chúng được in bằng tiếng Anh, hoặc bằng ngôn ngữ output bạn yêu cầu agent dùng, dịch sát nghĩa và giữ nguyên placeholder, cột, con số, và cấp heading; ngôn ngữ của artifact không làm chúng đổi. Tên tính năng `judge`, `Judge`, và `Counsel`, lệnh, cờ, model id, tên transport, đường dẫn và `file:line`, nhãn option lấy từ artifact của bạn, ô `yes`/`no`, các từ trả lời `apply`/`narrow`/`reject`/`defer`, và prompt gửi tới `tdk-counsel` được giữ nguyên, không dịch. Lượt hỏi có ít nhất một câu trả lời in khối `Judge (advisory; the recommendation above is unchanged)`: bảng của gate, một dòng record bắt đầu bằng `judge · model <id> · transport <transport>` và cho biết bao nhiêu câu đã được trả lời (`answered <a> of <b>`), và dòng lưu ý `Advisory judgment from a decision model, not a measured probability.` Clarify và interview in một dòng judge cho mỗi câu hỏi thay cho heading và bảng. Cột `Flags` đánh dấu câu yes/no chưa phân định (`unsettled`), hai option dẫn đầu sát nhau (`low separation`), câu đã hỏi mà không có câu trả lời (`no answer`, với `—` trong ô), và câu trả lời đến từ model khác với model đầu tiên trong dòng record (`model <id>`). Model id không bao giờ là alias; nó là `unknown` khi không biết id cụ thể.

Khi chỉ một phần câu hỏi được trả lời, gate hiện các câu trả lời đó và gắn cờ phần còn lại, còn dòng record nêu lý do chính, ví dụ `answered 37 of 39 (rate limit)`. Kết quả một phần không bao giờ dẫn tới việc hỏi ý kiến thứ hai bên dưới.

Khi không có transport đã khai báo nào gọi được, không câu nào được trả lời, hoặc một chat model trả lời thay cho decision model, gate in dòng sau và khuyến nghị hiện có giữ nguyên. Nếu đã có request rời session, dòng record đi kèm bên dưới, với lý do không có gì trả về:

```text
judge unavailable — existing recommendation unchanged
```

Câu không có trả lời không bao giờ được đọc thành "no", và không có con số nào bị bịa ra. Khi judge unavailable, red-team, review, clarify, và interview hỏi `tdk-counsel` một lần để lấy ý kiến thứ hai, gắn nhãn `Counsel (fallback, judge unavailable)` và không có xác suất nào. Không có fallback ở `--validate`, review panel của epic, phase lỗi, hay câu trả lời của `tdk-counsel` trong chat, nơi counsel đã trả lời đúng các câu hỏi đó, với `/tdk-review --quick`, với `/tdk-judge` gọi riêng, hay khi có `--no-judge`.

#### Đối chiếu counsel và judge

Ở những nơi `tdk-counsel` đã khuyến nghị đáp án, judge trả lời cùng các câu hỏi mà không thấy khuyến nghị đó, rồi hai bên được so với nhau:

```text
### Counsel and judge agree on 6 of 9 (67%)
Needs your confirmation (3)
Both agree (6)
Agreement means both picked the same option, not that the option is right.
```

- **Needs your confirmation** (cần bạn confirm) hiện lựa chọn của cả hai bên, lý do của counsel kèm `file:line`, xác suất của judge, và mỗi lựa chọn làm thay đổi gì. Một mục cũng nằm ở đây khi hai option đầu của judge sát nhau, hoặc judge thấy không option nào phù hợp. Decision model không đưa lý do, nên không có lý do nào được hiện cho nó.
- **Both agree** (cả hai đồng ý) có một dòng cho mỗi mục. Trả lời chung như `yes` chỉ nhận các mục này, cùng những mục judge không trả lời mà có khuyến nghị. Mục cần confirm phải được nêu tên, ví dụ `V1B` hoặc `V1: yes`.
- **Not compared** (không so được) là các mục không có câu trả lời của judge hoặc không có khuyến nghị. Chúng không tính vào tỷ lệ; lựa chọn của judge vẫn được hiện khi có.
- `(needs your call)` và `[MUST NAME]` giữ luật chặt hơn của chúng, kể cả khi hai bên đồng ý.
- Ở review panel của epic, finding `(split)` vẫn pending và quay lại ở lần chạy sau của cùng stage cho tới khi bạn nêu tên nó kèm quyết định. Ở HLD, nó còn chặn verdict PASS. Không cần lý do, trừ khi nó cũng là `[MUST NAME]`.
- Đoạn trích gửi cho judge được chép nguyên văn, không bao giờ tóm tắt, để bối cảnh không dẫn judge về phía đáp án của counsel. Hai bên khác nhau thường có nghĩa là counsel đã dùng bằng chứng nằm ngoài các đoạn trích đó.
- Khi judge unavailable, chỉ có dòng unavailable được in, và command chạy tiếp như khi không có judge.

#### Vòng lặp tự sửa

Với `--loop`, command áp dụng các điểm mà gate của nó và judge cùng đồng ý, xem lại, và lặp tối đa 3 vòng. Vòng 1 và 2 áp dụng các điểm; vòng 3 chỉ review, và những gì nó tìm thấy sẽ chờ bạn. Mọi điểm còn lại chờ bạn trong một tin nhắn ở cuối. Cờ này là sự đồng ý của bạn cho việc dùng judge ở mọi vòng, nên không cần `--judge`, và không đi cùng `--no-judge` được.

| Command | Được áp dụng mà không hỏi | Trạng thái nằm ở đâu |
|---|---|---|
| `/tdk-implement <id> --loop` | Sau khi các phase xong và `/tdk-review` đã chạy, những fix group có mọi finding critical và high đều được xác nhận sẽ thành phase mới, không kèm finding nhạy cảm của nhóm, và được implement | `## Loop Log` trong `plan.md` |
| `/tdk-clarify <id> --loop` | Câu trả lời được khuyến nghị, khi judge cũng chọn nó | `## Clarifications` và `## 9` của `spec.md` |
| `/tdk-plan <id> --red-team --loop` | Cách sửa được đề xuất của finding đã xác nhận, trong plan và trong các phase còn `todo` | `## Red Team Review` |
| `/tdk-plan <id> --validate --loop` | Đoạn mà counsel dẫn ra, khi hai bên chọn cùng option và counsel nêu rõ nội dung mới | `## Validation Log` |

- **Luôn để lại cho bạn:** điểm về security, compliance và scope; cách sửa làm đổi spec hoặc thêm hành vi mà spec không yêu cầu; điểm hai bên khác nhau hoặc judge không chắc; điểm đã sửa mà xuất hiện lại; và điểm mà trước đây bạn đã từ chối, hoãn, bỏ qua hoặc trả lời khác, kể cả ở command khác.
- **Tin nhắn cuối** liệt kê mọi điểm đã sửa kèm vị trí, và mọi điểm còn lại. Khi vòng lặp dừng trước lúc một vòng sau kịp xem lại phần sửa, tin nhắn nêu lệnh để review lại.
- **Mỗi điểm đã sửa có một trạng thái,** trừ ở `/tdk-clarify`: `resolved` (đã xong) dẫn `file:line` hiện tại đáp ứng đúng điểm đó, `still open` (chưa xong) nghĩa là bản sửa còn thiếu, và `not checked` (chưa kiểm) nghĩa là chưa có gì xác nhận. Điểm `still open` được để lại cho bạn; vòng lặp không tự sửa nó lần thứ hai.
- **Điểm mà vòng 3 đáng lẽ đã sửa** được để lại cho bạn vì đã hết vòng. Với `/tdk-implement`, trả lời `fix P1` để lên phase cho điểm đó, cùng các finding medium và low được liệt kê theo nhóm của nó. Các điểm này không được ghi vào `plan.md`, nên nếu bạn không trả lời, lần chạy mới sẽ tìm và đánh giá lại chúng. `/tdk-plan` giữ chúng ở trạng thái pending trong `plan.md`, nên lần chạy sau vẫn để bạn quyết.
- **Khi bị ngắt giữa chừng:** chạy lại đúng lệnh đó. `/tdk-implement --loop` đếm tiếp số vòng từ log.
- **Memory:** khi vòng lặp đã sửa plan, bước kiểm tra memory chạy lại trước tin nhắn cuối. Nếu có xung đột, hoặc lần kiểm có chạy nhưng không xác minh được gì, `/tdk-implement` bị chặn cho tới khi bạn xử lý.
- **Khi judge unavailable,** không gì được áp dụng trong vòng đó, và command hỏi bạn như khi không có vòng lặp.
- **Chi phí:** mỗi vòng chạy lại cả gate. Một lần `/tdk-implement --loop` có thể chạy ba lượt review đầy đủ và hai đợt sửa, còn một lần `--red-team --loop` có thể gọi chín reviewer. Judge nhận tối đa ba câu hỏi cho mỗi finding red-team, hai cho mỗi finding critical hoặc high của review, và hai cho mỗi câu clarify hoặc validation. Vòng lặp không bao giờ commit, nên hãy xem diff trước khi bạn commit.

## Workflow Map

Xem [workflow-map.md](workflow-map.md) để có full Mermaid flow diagrams mô tả quan hệ input/output giữa commands và files.

**Summary flow, Primary Path:**

```text
req → /specify → spec.md → /clarify → spec.md (clarified)
  → /plan → plan.md + phases/*.md; optional indexed research/, reports/, machine contracts/
  → /implement → source code
```

---

## Các Tình Huống Sử Dụng

Walkthrough chi tiết nằm trong [Scenario Catalog](scenarios/scenario-catalog.md). File này cố ý chỉ giữ nội dung command reference để scenario pages là source of truth cho workflow từng bước.

---

## Gợi Ý Và Best Practices

### Hiệu Quả Workflow

- **Dùng `/tdk-specify --fast`** cho feature nhỏ, đã hiểu rõ. Default mode có brainstorm exploration cho unclear scope. Auto-detect chọn mode dựa trên description complexity.
- **Thêm `--interview`** khi hidden assumptions sẽ tốn kém nếu sai. Command hỏi artifact-grounded alignment questions và chỉ ghi accepted artifact changes, decisions, hoặc unresolved questions. Interview có tối đa ba lượt cộng một lượt hỏi lại: các mục bắt buộc phải chốt, nếu có; một hoặc hai câu hỏi mở không có option; rồi mọi câu còn lại trong một tin nhắn, kèm đáp án khuyến nghị khi các nguồn có căn cứ. Ở tin nhắn cuối này, `yes` chấp nhận mọi đáp án khuyến nghị bạn không đổi, `Q3: B` chọn một option, trả lời tự do cũng được, và `stop` kết thúc interview. `yes` không bao giờ chốt thay một mục bắt buộc.
- **Dùng ID-only `--interview`** để recheck existing artifacts mà không generate lại; không có gì được ghi trước câu trả lời cuối của bạn. `/tdk-discovery <id> --interview` cần bốn discovery files, và `/tdk-specify <id> --interview` cần `spec.md`. `/tdk-epic-prd <id> --interview` và `/tdk-epic-hld <id> --interview` recheck một bộ file đầy đủ, hoặc tạo bộ file trước khi chưa có file nào.
- **Dùng `--review`** trên epic PRD hoặc HLD đã có, ví dụ epic tạo trước khi có review panel, để chạy panel mà không generate lại gì; cờ này chạy một mình. **Dùng `--no-review`** để chỉ bỏ qua panel: self-review và quét impact vẫn chạy, và gate của HLD ghi `Verdict: CONCERNS`.
- **Luôn chạy `clarify`** trước `plan` — nó bắt ambiguities sớm, giảm rework trong implementation.
- **Chạy `analyze` trước `implement`** — nó bắt spec-plan-tasks inconsistencies có thể tạo bug.
- **Dùng `status` thoải mái** — nó read-only và hiển thị phần đã xong vs. còn lại.
- **Đóng spec đã xong bằng `/tdk-archive`** — giữ danh sách specs đang hoạt động gọn và ghi decisions vào `close-out.md`.

### Các Flag Thường Gặp

| Flag | Used by | Purpose |
|------|---------|---------|
| `--sub-workspace <name>` | `/tdk-plan --ut-backfill`, config commands | Target sub-workspace cụ thể, ví dụ `frontend`, `backend` |
| `--force` | `/tdk-config-sync` | Overwrite existing artifacts không cần confirmation |
| `--dry-run` | config:sync, workflow-config:apply | Preview changes mà không ghi files; workflow config apply emit `planHash` cho automation/debug |
| `--standalone` | `/tdk-plan --ut-backfill` | Generate UT phases cho existing code không có spec |
| `--tdd` / `--ut-backfill` | `/tdk-plan` | Chọn test-first hoặc backfill sections cho generated phases |
| `--judge` / `--no-judge` | `/tdk-plan` (bước red-team và validation), `/tdk-review`, `/tdk-clarify`, `/tdk-implement` (phase lỗi), `/tdk-epic-prd` và `/tdk-epic-hld` (interview và review panel), và, khi có `--interview`, `/tdk-discovery`, `/tdk-specify` | Chạy, hoặc chặn, lượt hỏi shadow tới decision judge; xem [Decision Judge](#decision-judge) |
| `--loop` | `/tdk-implement`, `/tdk-clarify`, và `/tdk-plan` với `--red-team` hoặc `--validate` | Áp dụng các điểm mà gate và judge cùng đồng ý, tối đa 3 vòng, trong đó vòng cuối chỉ review, rồi hỏi một lần về phần còn lại; xem [Vòng lặp tự sửa](#vòng-lặp-tự-sửa) |

### Khi Nào Skip Optional Commands

| Command | Skip khi... |
|---------|-------------|
| `discovery` | Work đã feature-sized hoặc problem/personas/MVP boundary đã rõ |
| `epic-prd` | Work feature-sized, hoặc discovery không cần product alignment và child spec slicing |
| `clarify` | Spec đã detailed và unambiguous |
| `checklist` | Feature không có quality dimensions phức tạp như UX, security, API |
| `analyze` | Small feature với simple spec/plan/tasks chain |
| `constitution` | Project principles đã established và stable |

---

## Khắc Phục Sự Cố

| Error | Cause | Resolution |
|-------|-------|------------|
| "spec.md not found" | Chạy `plan` hoặc implementation trước `specify` | Run `/tdk-specify <id> <description>` trước |
| "plan.md not found" | Chạy implementation trước `plan` | Run `/tdk-plan <id>` trước |
| "Invalid prefix" | Task ID prefix không nằm trong allowed list | Check `ERCSPEC_PREFIX_LIST` trong `.specify/.specify.env` |
| "Task ID already exists" | `spec.md` hoặc existing guarded artifact đã tồn tại | Work trên existing feature hoặc dùng ID khác. Directory có `discovery.md` nhưng không có `spec.md` là parent epic directory; tiếp tục với `/tdk-epic-prd <id>` |
| "Discovery already exists" | `discovery.md` đã tồn tại | Re-run `/tdk-discovery ... --force` chỉ khi cố ý replace discovery context |
| "Discovery replay interview requires existing discovery artifacts" | Chạy `/tdk-discovery <id> --interview` trước khi đủ bốn discovery files | Create discovery trước bằng `/tdk-discovery <id> <brief\|file> --interview` |
| "Epic PRD requires existing discovery artifacts" | Chạy `/tdk-epic-prd <id>` trước khi bốn discovery files tồn tại | Create discovery trước bằng `/tdk-discovery <id> <brief\|file>` |
| "Epic PRD already exists" | `epic-prd.md` đã tồn tại | Re-run `/tdk-epic-prd ... --force` chỉ khi replace PRD artifacts, hoặc dùng `--interview` để replay alignment |
| "--review runs alone: it cannot be combined with --force, --no-review, or --interview." | `/tdk-epic-prd` hoặc `/tdk-epic-hld` nhận `--review` cùng một cờ mode khác | Chạy từng cờ một |
| "--review needs the complete epic PRD set" hoặc "--review needs the complete HLD set" | Chạy `--review` trên epic có bộ file PRD hoặc HLD chưa đủ | Tạo chúng trước bằng `/tdk-epic-prd <id>` hoặc `/tdk-epic-hld <id>` |
| `## Readiness Gate` của HLD ghi `Verdict: FAIL` | Review panel tìm thấy một mục chặn cho một slice; HLD không bao giờ sửa epic PRD | Chạy `/tdk-epic-prd <id> --interview`, lượt này hỏi các dòng chặn ngay trong tin nhắn đầu, rồi chạy lại `/tdk-epic-hld <id>` |
| "--interview needs the complete HLD set or none of it." | `/tdk-epic-hld <id> --interview` chỉ tìm thấy một phần các file HLD | Generate lại cả bộ bằng `/tdk-epic-hld <id> --force --interview` |
| "Spec replay interview requires existing `spec.md`" | Chạy `/tdk-specify <id> --interview` trước spec creation | Create spec trước bằng `/tdk-specify <id> <description> --interview` |
| "Did you mean `--interview`?" | Dùng positional `interview` như mode | Thay `interview` bằng flag `--interview` |
| "No UT skill found" | Chạy UT commands khi chưa có consumer UT skill | Tạo skill trong `.claude/skills/{name}/SKILL.md` với UT conventions |
| Script execution fails | Windows không có Git Bash | Cài Git for Windows, có Git Bash |
| "Feature not found" | Sai task ID hoặc folder | Check `.specify/specs/` để xem existing features; verify prefix trong `.specify.env` |
| "archive target already exists" | Cùng id đã được archive trước đó | Chọn id khác cho công việc mới, hoặc tự di chuyển archive cũ đi chỗ khác |
| Command từ chối folder `archive` | `archive` là tên folder được reserve | Dùng tên folder khác; để đọc spec đã archive dùng `/tdk-status archive/<folder>/<id>` hoặc command retro |
| `tracker config invalid: <reason>` | `tracker` trong `.specify/.specify.json` không phải một chuỗi khác rỗng, ví dụ block object của 1.x | Viết lại thành một chuỗi; xem [Setup Guide](setup/setup-guide.md#đồng-bộ-issue-tracker-tùy-chọn) |
| `tracker: <name> is not available in this session` | Skill, MCP server hoặc CLI mà khai báo nêu tên chưa được load, kết nối hoặc đăng nhập | Cài hoặc kết nối đúng tên đó; sync không bao giờ thay bằng cái khác |
| `Error: --judge and --no-judge are mutually exclusive.` | Đưa cả hai cờ judge | Chỉ giữ một cờ |
| `Error: --loop and --no-judge are mutually exclusive.` | Vòng lặp cần judge | Bỏ một trong hai cờ |
| `Error: --loop and --phase are mutually exclusive.` | `/tdk-implement --loop` review cả task | Bỏ `--phase`, hoặc chạy phase đó mà không có `--loop` |
| `Error: --loop needs --red-team or --validate.` | `/tdk-plan --loop` mà không có action review | Thêm `--red-team` hoặc `--validate` |
| `Error: --judge and --no-judge need a red-team or validation step; --fast skips both.` | Cờ judge đi cùng `/tdk-plan --fast` mà không có `--red-team` hay `--validate` | Bỏ cờ judge, hoặc thêm `--red-team` hay `--validate` |
| `--judge and --no-judge need --interview.` | Cờ judge trên `/tdk-discovery` hoặc `/tdk-specify` mà không có `--interview` | Bỏ cờ judge, hoặc thêm `--interview` |
| `--judge and --no-judge need --interview or the review panel.` | Cờ judge trên `/tdk-epic-prd` hoặc `/tdk-epic-hld` khi có `--no-review` mà không có `--interview` | Bỏ cờ judge, bỏ `--no-review`, hoặc thêm `--interview` |
| `judge unavailable — existing recommendation unchanged` | Chưa khai báo judge (và gate không cần khai báo cũng không tìm thấy đúng một tool cấp user), không transport đã khai báo nào gọi được (role chưa đặt hoặc chưa được xác nhận, skill của provider chưa load, biến key chưa set), hoặc không câu nào được trả lời | Khuyến nghị giữ nguyên. Dòng record bên dưới, nếu có, nêu lý do không có gì trả về; nếu không có, chạy `/tdk-judge setup` để xem còn thiếu gì; xem [Decision Judge](#decision-judge) |

### Thứ Tự Command Nhanh

Nếu một command báo thiếu prerequisite, dùng [Workflow Map](workflow-map.md) để xem file inputs/outputs và dùng [Scenario Catalog](scenarios/scenario-catalog.md) để chọn đúng runnable workflow. Short path cho feature-sized work là:

```text
specify [--fast] -> clarify -> plan -> implement -> status -> archive
```

Với broad epic, bắt đầu bằng [Epic Start Guide](scenarios/00-epic-start-guide.md) thay vì plan parent epic trực tiếp.

Khi dùng plugin opt-in `tdk-tracker`, `/tdk-tracker-sync <id>` có thể chạy sau bất kỳ bước nào in dòng `Tracker:`; nó không bao giờ là điều kiện của bước tiếp theo.

Với plugin opt-in `tdk-test-e2e`, test E2E UI chạy sau khi feature đã implement (ít nhất một phase `done`); `/tdk-test-e2e-a2z <id> [--priority P1|P2|P3]` chạy cả chuỗi:

```text
tdk-test-e2e-viewpoint -> tdk-test-e2e-testcase -> tdk-test-e2e-run [--codegen [--priority P1|P2|P3] | --regression]
```

---

*¹ Thuật ngữ "skill" đến từ kiến trúc nội bộ của Claude Code, nơi commands được define bằng skill files. Trong thực tế, "command" và "skill" có thể dùng thay thế nhau khi nói về các item `/tdk-*`.*
