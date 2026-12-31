# Workflow: Bắt Đầu Một Epic Và Tạo Child Specs

> Dùng khi: Công việc lớn, còn mơ hồ, hoặc có khả năng tách thành nhiều child feature có thể spec độc lập.
> Reader level: fresher-safe
> Main path: `/tdk-discovery -> /tdk-epic-prd -> /tdk-epic-hld -> /tdk-task-breakdown -> child /tdk-specify -> /tdk-clarify -> /tdk-plan -> /tdk-implement`

Với selective harness install, đảm bảo cả parent epic commands và child feature
commands đã có trước khi đi theo guide này. Nếu một command không có, chạy lại
harness installer với workflow commands cần dùng.

## Fast Path

Gõ các command này trong Claude Code chat, không phải terminal:

```text
/tdk-discovery epic-001 "Broad epic brief"
/tdk-epic-prd epic-001 --interview
# Trả lời khi PRD hoặc HLD dừng ở câu hỏi interview, ở bảng impact hoặc ở bước chốt của review panel.
/tdk-epic-hld epic-001
# Breakdown chạy khi Readiness Gate của HLD đã tick ô breakdown.
/tdk-task-breakdown epic-001

# Sau đó chọn một seed và implement một child.
# Dán lệnh gợi ý của seed; seed kết thúc bằng dòng Seed ref:
/tdk-specify feat-001 "Seed text from tasks-breakdown/task-001-slice.md
Seed ref: epic-001#slice-key"
/tdk-clarify feat-001
/tdk-plan feat-001
/tdk-implement feat-001
# Xem tiến độ các child và việc làm tiếp theo.
/tdk-status epic-001
```

Nếu công việc đã là một feature nhỏ và rõ, dùng [Child Feature Implementation](01-child-feature-implementation.md) thay vì workflow này.

## Trước Khi Bắt Đầu

- TDK setup đã hoàn tất. Nếu chưa, bắt đầu với [Setup Guide](../setup/setup-guide.md).
- Claude Code đang mở tại consumer project root.
- Brief quá rộng để viết concrete requirements ngay lập tức.
- Bạn sẵn sàng tạo child specs sau khi parent epic được decompose.

Đừng dùng workflow này chỉ để thêm detail cho một feature nhỏ. Bắt đầu tại `/tdk-specify` khi scope, users, acceptance criteria, và edge cases đã rõ.

## Bạn Sẽ Tạo Ra Gì

| Step | Command | Main artifact | Gate |
|---|---|---|---|
| 1 | `/tdk-discovery` | `discovery.md` + `discovery/` | Problem, personas, và MVP cut đủ rõ để product alignment |
| 2 | `/tdk-epic-prd` | `epic-prd.md` + `epic-prd/` | Blocking questions trống, `slice-map.md` không có catch-all slice, và không còn mục nào của review panel đang chờ |
| 3 | `/tdk-epic-hld` | `high-level-design.md` + `high-level-design/` | Parent design boundaries, dependencies, risks, và assumptions đã được ghi lại, và `## Readiness Gate` đã tick `Ready for /tdk-task-breakdown` |
| 4 | `/tdk-task-breakdown` | `tasks-breakdown.md` + `tasks-breakdown/` | Mỗi seed cite source slice và có thể spec độc lập |
| 4a | `/tdk-tracker-sync` (tùy chọn) | Tracker issues + `tracker-links.md` | Chỉ khi có plugin `tdk-tracker` và khai báo `tracker`; preview đúng như bạn mong đợi |
| 5 | Child `/tdk-specify` | child `spec.md` | Một child scope sở hữu concrete requirements và success criteria |
| 6 | Child `/tdk-clarify` | updated child `spec.md` | `## 9. Unresolved Questions` là `None` |
| 7 | Child `/tdk-plan` -> `/tdk-implement` | child `plan.md` và source changes | Plan phases khớp accepted child spec |

## Step 1: Capture Epic Discovery

Run:

```text
/tdk-discovery epic-001 "Broad epic brief" --interview
```

Kết quả mong đợi:

- `discovery.md` tồn tại.
- `discovery/problem.md`, `discovery/personas.md`, và `discovery/mvp-scope.md` tồn tại.
- Discovery chỉ frame context; nó không tạo `spec.md` hoặc requirement IDs.

Chỉ tiếp tục nếu:

- Problem, affected users, và MVP boundary đủ tốt để product alignment.

Nếu chưa:

- Chạy lại `/tdk-discovery epic-001 --interview` để challenge current discovery artifacts mà không regenerate chúng.

## Step 2: Align Product Slices

Run:

```text
/tdk-epic-prd epic-001 --interview
```

Kết quả mong đợi:

- `epic-prd.md` tồn tại.
- `epic-prd/prd.md`, `epic-prd/slice-map.md`, và `epic-prd/open-questions.md` tồn tại.
- Epic PRD vẫn là product alignment; nó không tạo child requirements hoặc tracker issues.
- `slice-map.md` có cột `Impact` và `## Impact Surface`, quét chỉ từ docs và config, không bao giờ đọc code. Khi bảng có sub-workspace, module, memory domain hoặc việc đang chạy, command in bảng rồi dừng: trả lời một lần để xác nhận hoặc sửa nhãn. Bảng chỉ có các dòng cố định thì không dừng. Nếu một câu trả lời interview đổi một slice, lần quét chạy lại cho các slice đã đổi.
- Sau đó một review panel gồm các agent chỉ đọc review bốn file PRD. Counsel đề xuất một disposition cho mỗi finding, và bạn chốt tất cả trong một lần trả lời. Một số mục, như chấp nhận thay đổi tập slice, cần bạn nêu tên mục và đưa lý do. `## Review Log` trong `epic-prd.md` ghi lại session. Khi panel không còn gì cần quyết, command chạy xong mà không dừng.
- PRD và HLD chỉ dừng ở bảng impact hoặc bước chốt của panel sau khi đã ghi, validate và report các file, nên một lần chạy kết thúc mà không có trả lời vẫn để lại một bộ file hợp lệ. Câu hỏi interview cũng đến sau khi bản nháp mới đã được ghi và validate, nhưng trước report; interview trên các file đã có không ghi gì cho tới câu trả lời cuối của bạn. Nếu PRD dừng ở bảng impact thì panel chưa chạy: `## Review Log` ghi session đó, với mọi reviewer chưa kiểm và việc xác nhận bảng đang chờ; `/tdk-epic-prd epic-001 --review` sẽ chạy panel sau.

Chỉ tiếp tục nếu:

- Blocking questions trống.
- `slice-map.md` không giấu unrelated work trong catch-all slice.
- Không còn mục nào của review panel đang chờ.

Nếu chưa:

- Resolve blocking questions hoặc chạy lại epic PRD interview trước HLD.
- Trả lời xác nhận đang chờ khi command gợi ý.

## Step 3: Add Parent Design Context

Run:

```text
/tdk-epic-hld epic-001
```

Kết quả mong đợi:

- `high-level-design.md` tồn tại.
- HLD detail files capture slice boundaries, dependencies, data flow, screen flow, decisions, risks, và assumptions.
- HLD tự review bản nháp, tinh chỉnh impact của PRD theo từng slice, rồi chạy review panel. Tầng (tier) quyết định cỡ panel: `full` khi epic chạm từ hai sub-workspace trở lên, một contract hoặc schema dùng chung, một seam vượt ra ngoài epic (sang sub-workspace khác, sang epic hoặc spec đang chạy, hoặc chạm phần do owner hay team khác sở hữu), hoặc bảo mật; còn lại là `light`, bỏ reviewer security và reliability.
- `## Readiness Gate` trong `high-level-design.md` ghi tier, trạng thái từng kiểm tra và một verdict. PASS tick `Ready for /tdk-task-breakdown` ngay khi panel không còn gì cần quyết. CONCERNS chỉ tick sau khi bạn trả lời xác nhận. FAIL không bao giờ tick. Một mục bạn phải nêu tên còn đang chờ ở PRD cũng giữ ô chưa tick cho tới khi bạn nêu tên nó.

Tùy chọn: kiểm tra các giả định thiết kế bằng interview, ví dụ khi report đếm các giả định bạn chưa xác nhận:

```text
/tdk-epic-hld epic-001 --interview
```

Lượt này hỏi về các file HLD hiện có và không generate lại gì. Giả định bạn xác nhận được đánh dấu `assumed (confirmed by user)`. Câu trả lời làm đổi một slice hoặc scope trở thành một dòng chặn, nên verdict chuyển thành FAIL.

Chỉ tiếp tục nếu:

- HLD trace về epic PRD slices mà không mint `UR-*`, `FR-*`, `SC-*`, hoặc child implementation phases.
- Ô `Ready for /tdk-task-breakdown` đã được tick.

Nếu chưa:

- Với `Verdict: FAIL`, chạy `/tdk-epic-prd epic-001 --interview`. Lượt này hỏi các dòng chặn ngay trong tin nhắn đầu; sau đó chạy lại `/tdk-epic-hld epic-001` để tạo lại HLD theo các slice mới. Dòng chặn vẫn ở lại HLD cho tới khi bạn gỡ nó ở đó bằng cách nêu tên kèm lý do: khi trả lời bước chốt của panel trong lần chạy lại đó, hoặc trong `/tdk-epic-hld epic-001 --interview` nếu không slice nào đổi.
- Với CONCERNS, trả lời xác nhận đang chờ.

## Step 4: Generate Child Spec Seeds

Run:

```text
/tdk-task-breakdown epic-001
```

Kết quả mong đợi:

- `tasks-breakdown.md` tồn tại.
- Seed files `tasks-breakdown/task-NNN-*.md` tồn tại.
- Mỗi seed mô tả một child feature có thể spec độc lập.
- Suggested Child Spec Command của mỗi seed kết thúc bằng
  `Seed ref: epic-001#<slice_key>`. Khi slice có dữ liệu impact, dòng `Impact:`
  đứng ngay trước dòng đó.
- Breakdown đọc verdict của HLD trước. Nó dừng khi gặp `Verdict: FAIL` hoặc ô
  chưa tick, và cảnh báo kèm từng concern khi gặp `Verdict: CONCERNS` hoặc khi
  panel bị bỏ qua. HLD tạo trước khi có review panel không có dòng `Verdict:`:
  breakdown chỉ dựa vào ô và gợi ý `/tdk-epic-hld epic-001 --review`.

Chỉ tiếp tục nếu:

- Bạn có thể chọn một seed mà không implement toàn bộ parent epic.

Nếu chưa:

- Split seed quá lớn hoặc fix missing PRD/HLD traceability trước child specification.

## Tùy Chọn: Review Epic Đã Có Hoặc Bỏ Qua Panel

- `/tdk-epic-prd epic-001 --review` hoặc `/tdk-epic-hld epic-001 --review` chạy
  review panel trên các file đã có mà không generate lại. Với epic tạo trước khi có
  panel, lệnh thêm các section còn thiếu, như `## Review Log` hoặc verdict của HLD.
  Finding đã bị một session trước bác sẽ không bị nêu lại. `--review` chạy một mình:
  không kết hợp với `--force`, `--no-review` hoặc `--interview`.
- `--no-review` chỉ bỏ qua panel; self-review và quét impact vẫn chạy. Gate của HLD
  ghi `Verdict: CONCERNS — no-review (user chọn)` và tick ô breakdown, trừ khi một
  session trước còn để lại dòng chặn hoặc mục bạn phải nêu tên, ở HLD hoặc còn chờ
  ở PRD. Breakdown sau đó cảnh báo.
- Lần chạy lại vẫn giữ blocking question cũ của PRD, kể cả với `--force`, dòng chặn
  của HLD và các mục bạn phải nêu tên ở cả hai stage, đánh dấu `(carried)`,
  kể cả khi lần chạy dừng giữa chừng. Nó cũng giữ các quyết định của bạn từ những
  lần interview trước. Không lần chạy nào tự bỏ chúng: chỉ bạn gỡ, bằng cách nêu tên kèm lý do, trả lời câu
  hỏi của PRD qua `--interview`, hoặc trả lời tin nhắn chốt mà trong đó counsel đề
  nghị gỡ một mục không cần nêu tên. Nêu tên để chấp nhận một thay đổi slice hay
  scope thì dòng chặn vẫn ở lại cho tới khi `/tdk-epic-prd epic-001 --interview`
  thực hiện thay đổi đó. Khi một lần chạy không còn nêu lại một mục đang giữ, nó
  liệt kê mục đó và hỏi có gỡ không; im lặng không gỡ gì.
- Muốn thêm architect của riêng bạn vào panel, khai một `@agent` cho domain
  `epic-review` trong `delegate-routing.md`.

## Tùy Chọn: Sync Epic Lên Issue Tracker

Bỏ qua bước này nếu project chưa cài plugin `tdk-tracker` hoặc chưa có khai báo
`tracker`; xem [Đồng Bộ Issue Tracker](../setup/setup-guide.md#đồng-bộ-issue-tracker-tùy-chọn).
Khi đó `/tdk-task-breakdown` kết thúc bằng:

```text
Tracker: /tdk-tracker-sync epic-001
```

Run:

```text
/tdk-tracker-sync epic-001
```

Kết quả mong đợi:

- Preview liệt kê một dòng cho mỗi unit: epic, rồi từng seed trong
  `tasks-breakdown.md`, kèm action của nó (`create`, `update`, `adopt`, `link`
  hoặc `skip`).
- Sau một lần xác nhận, issue của epic và một child issue cho mỗi seed đã có,
  issue của từng seed được link dưới issue của epic, và `tracker-links.md`
  trong thư mục epic ghi lại chúng. Hãy commit file này: file chưa commit sẽ
  chặn `/tdk-archive`.
- Khi khai báo yêu cầu sync tự động, sync tự chạy ngay sau
  `/tdk-task-breakdown` mà không hỏi.

Chỉ tiếp tục nếu:

- Preview hiện đúng các action bạn mong đợi.

Nếu chưa:

- Từ chối xác nhận, sửa khai báo `tracker` hoặc các seed, rồi chạy sync lại.
  Child specification không phụ thuộc vào bước này.

## Step 5: Promote One Seed Into A Child Spec

Chọn một seed và dán Suggested Child Spec Command của nó. Giữ dòng cuối của seed,
`Seed ref:`:

```text
/tdk-specify feat-001 "Seed text from tasks-breakdown/task-001-slice.md
Seed ref: epic-001#slice-key"
```

Kết quả mong đợi:

- `.specify/specs/feat-001/spec.md` tồn tại.
- Frontmatter có `promoted_from: "epic-001#slice-key"` và không có `parent_spec`.
- `.specify/specs/feat-001/spec.md` chứa `## Specification Quality Gate` ở
  trạng thái pass hoặc warn không có blocker.
- Child spec sở hữu `UR-*`, `FR-*`, và `SC-*` IDs riêng.

Chỉ tiếp tục nếu:

- Child spec cover một seed, không cover toàn bộ parent epic.

Nếu chưa:

- Re-scope child spec trước clarify hoặc planning.

## Step 6: Clarify The Child Spec

Run:

```text
/tdk-clarify feat-001
```

Kết quả mong đợi:

- Accepted answers được ghi vào `spec.md`.
- `## Clarifications` ghi decision history.
- `## 9. Unresolved Questions` trở thành `None` trước planning.

Chỉ tiếp tục nếu:

- Child spec đã đủ rõ để plan.

Nếu chưa:

- Tiếp tục clarify hoặc revise child scope.

## Step 7: Plan And Implement The Child

Run:

```text
/tdk-plan feat-001
/tdk-implement feat-001
```

Kết quả mong đợi:

- `plan.md` có `## Phases` table actionable.
- Implementation đi theo child plan.
- Tests hoặc focused verification chạy khi plan yêu cầu.

Chỉ tiếp tục nếu:

- Plan không thêm unrelated parent-epic work.

Nếu chưa:

- Yêu cầu Claude Code revise `plan.md` trước implementation.

Khi child đã xong, chạy `/tdk-status epic-001` để biết việc tiếp theo. Seed của child chỉ được tính là finished sau khi
child pass review; xem [Check epic progress](04-progress-tracking.md#3-check-epic-progress).

## Lỗi Thường Gặp

| Mistake | Fix |
|---|---|
| Chạy discovery cho mọi small feature | Dùng [Child Feature Implementation](01-child-feature-implementation.md) cho feature-sized work. |
| Xem discovery như requirements | Xem child `spec.md` là requirement authority. |
| Chạy HLD trước khi epic PRD ready | Resolve PRD blocking questions và catch-all slices trước. |
| Plan parent epic ngay sau task breakdown | Tạo child specs từ seeds, rồi plan từng child. |
| Kỳ vọng TDK core tạo tracker issues | Task breakdown vẫn tracker-neutral. Muốn tạo issue, cài plugin opt-in `tdk-tracker`, thêm khai báo `tracker`, rồi chạy `/tdk-tracker-sync`. |
| Bỏ mất dòng `Seed ref:` khỏi child seed | Dán nguyên lệnh gợi ý; thiếu ref thì child không có link `promoted_from` tới seed của nó. |
| Gõ `/tdk-*` trong terminal | Gõ workflow commands trong Claude Code chat. |

## Khắc Phục Sự Cố

| Symptom | Likely cause | Fix |
|---|---|---|
| HLD dừng trước khi ghi files | Epic PRD có blocking questions hoặc catch-all slices | Update hoặc interview epic PRD. |
| Task breakdown dừng trước khi ghi files | Epic HLD thiếu hoặc parent readiness gates fail | Run `/tdk-epic-hld <id>` và resolve readiness issues. |
| Gate của HLD ghi `Verdict: FAIL` | Review panel tìm thấy một mục chặn cho một slice | Chạy `/tdk-epic-prd <id> --interview`, rồi chạy lại `/tdk-epic-hld <id>`. |
| HLD báo còn giả định thiết kế chưa được xác nhận | HLD có giả định ảnh hưởng nhiều slice, một contract dùng chung, phần của team khác, hoặc bảo mật | Chạy `/tdk-epic-hld <id> --interview`. |
| Bước tiếp theo là `--review` dù bạn đã chạy command | Một lần chạy trước dừng trước review panel, và từ đó chưa ai review các file | Chạy command được nêu với `--review`. |
| `/tdk-epic-hld <id> --interview` dừng và liệt kê các file còn thiếu | Chỉ có một phần các file HLD | Chạy `/tdk-epic-hld <id> --force --interview`. |
| Task breakdown dừng với `Verdict: CONCERNS` | Bước chốt của panel HLD vẫn đang chờ, nên ô breakdown chưa tick | Trả lời xác nhận đang chờ, hoặc chạy `/tdk-epic-hld <id> --review`. |
| Seed cảm giác quá lớn | Parent slice vẫn gồm nhiều children | Split seed trước child `/tdk-specify`. |
| Child plan gồm parent-wide work | Child spec scope quá rộng | Re-scope child spec và run planning lại. |

## Go Deeper

- Concept: [Promote Convention](../concepts/promote-convention.md)
- Concept/reference: [Workflow Map](../workflow-map.md)
- Related workflow: [Child Feature Implementation](01-child-feature-implementation.md)
- Related catalog: [Scenario Catalog](scenario-catalog.md)
- Reference: [TDK Skills Guide](../skills-guide.md)

## Maintainer Notes

- Source of truth cho command syntax và flags: [TDK Skills Guide](../skills-guide.md).
- Source of truth cho file inputs/outputs: [Workflow Map](../workflow-map.md).
- Giữ page này là runnable epic workflow. Không duplicate full command reference hoặc artifact matrix tại đây.
