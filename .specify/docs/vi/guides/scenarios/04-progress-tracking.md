# Scenario: Progress Tracking

> **Dùng khi**: Bạn muốn kiểm tra trạng thái hiện tại của một feature — phần nào đã xong, phần nào còn lại, và bước tiếp theo là gì.

## Chuỗi Command

```text
/tdk-status
```

## Từng Bước

### 1. Check feature status

```text
/tdk-status feat-001
```

**Điều xảy ra**: Claude chạy read-only status check và hiển thị:

- **Artifact checklist** — file nào đang tồn tại, ví dụ `spec.md`, `plan.md`, kèm last modified dates
- **Progress bar** — thanh 22 ký tự thể hiện completion percentage, derive từ `plan.md ## Phases`
- **Phase breakdown** — completed vs. remaining phases từ `plan.md ## Phases` table
- **Recommendations** — command nên chạy tiếp dựa trên current state
- **Warnings** — stale artifacts, trên 7 ngày không đổi, hoặc outdated artifacts, trên 14 ngày

### 2. Interpret the output

Example output:

```text
Feature: feat-001
Status: In Progress

Artifacts:
  ✓ spec.md      (2026-02-10)
  ✓ plan.md      (2026-02-10)

Progress: [████████████░░░░░░░░░░] 55% (19/35 items)

Phases (from plan.md ## Phases):
  ✓ Phase 1: Setup (3/3)
  ✓ Phase 2: Core Models (8/8)
  → Phase 3: API Endpoints (8/12)    ← current
  · Phase 4: Integration (0/7)
  · Phase 5: Polish (0/5)

Next: Continue with /tdk-implement feat-001
```

### 3. Check epic progress

```text
/tdk-status epic-001
```

**Điều xảy ra**: với epic id, report nói về các child spec của epic, mỗi child một dòng, và thêm một dòng cho mỗi seed
của `tasks-breakdown.md` chưa có child. Khi chưa có `tasks-breakdown.md`, nó in command tiếp theo của epic.

Example output:

```text
Epic: epic-001    Progress: 1/7 seeds finished

001 sample-core    feat-011  finished (archived)
002 sample-store   feat-012  in progress, 1/2 phases
003 sample-api     feat-013  done, not reviewed
004 sample-ui      -         not started
005 sample-report  feat-015  draft
006 sample-export  -         not started
007 sample-login   -         not started

Ready to start: 004, 007 (check: SSO rollout)
Waiting: 005 (002 in progress), 006 (003 needs review, 004 not started)

Do next: /tdk-implement feat-012 --phase 02
Also possible:
- /tdk-review feat-013
- 004 sample-ui: run the Suggested Child Spec Command in tasks-breakdown/task-004-sample-ui.md
- 007 sample-login: run the Suggested Child Spec Command in tasks-breakdown/task-007-sample-login.md (check: SSO rollout)

A child spec created without its "Seed ref:" line is not linked and shows as not started.
```

Cách đọc:

- **Progress** đếm số seed đã finished. Một seed chỉ finished sau khi child của nó pass review; child đã implement
  nhưng chưa pass review thì không được tính. Ngoại lệ là child được archive từ `done`: nó vẫn được tính, và hiện
  `finished (archived without review)` khi chưa từng có full review.
- **Ready to start** liệt kê các seed chưa bắt đầu mà mọi dependency vào seed khác đã finished. `(check: ...)` nêu một
  external dependency chỉ bạn mới xác nhận được.
- **Waiting** liệt kê các seed đang bị một seed chưa finished chặn, kèm state của seed đó.
- **Do next** là việc nên làm trước; **Also possible** liệt kê các việc khác làm được ngay.
- Report được tính lại ở mỗi lần gọi và không bao giờ được lưu.
- Child spec tạo mà thiếu dòng `Seed ref:` thì không được link, nên seed của nó hiện là not started.

`/tdk-status` trên một child của epic cũng in thêm dòng `Epic: /tdk-status <epic-id>` sau recommendation.

## Gợi Ý

- `status` là read-only — an toàn để chạy bất cứ lúc nào và không có side effect.
- Chạy sau khi nghỉ hoặc đổi context để nhanh chóng nhớ bạn đã dừng ở đâu.
- Stale warnings trên 7 ngày gợi ý feature có thể cần attention hoặc cleanup.
- Không có task ID? Claude sẽ thử infer từ conversation context.
- Feature `done` được gợi ý bước close-out đầu tiên chưa xong: test (`/tdk-plan <id> --ut-backfill`), rồi `/tdk-review <id>`, rồi `/tdk-archive <id>` khi review pass. Feature `cancelled` được gợi ý thẳng `/tdk-archive <id>`. Spec đã archive của default folder vẫn nằm trong danh sách (gắn cờ `archived`) và đọc được bằng `/tdk-status archive/<folder>/<id>`; report cũng hiển thị retro status (`none`, `collected`, `proposed`, `done`).
