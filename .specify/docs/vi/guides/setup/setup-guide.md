# Setup Guide

Dùng guide này khi command TDK chưa hiển thị, dependency bị thiếu, hoặc consumer project vừa clone cần setup local.

## Prerequisites

`repomix` là bắt buộc với ba workflow:

- `/tdk-scout --scope`
- `/tdk-sub-workspace-docs`
- `/tdk-sub-workspace-bootstrap`, lệnh này dừng trước mọi thao tác ghi khi không
  tìm thấy `repomix` trên `PATH`

**Không** cần `repomix` cho `/tdk-scout --from-pack`, vì lệnh này đọc pack có sẵn.

Cài global:

```bash
npm install -g repomix
```

Setup không fail khi thiếu `repomix`. Script báo đây là manual step rồi chạy
tiếp, nên phần cài đặt còn lại vẫn hoàn tất.

Setup cũng đăng ký marketplace repomix chính thức khi có `claude` CLI và không
truyền `--skip-plugins`. Các lệnh `claude plugin install` tương ứng và entry
trong `.claude/settings.json` được in ra ở phần manual step cuối lần chạy — xem
mục Sau Khi Setup bên dưới.

### Python 3.8+ (tuỳ chọn)

Python là tuỳ chọn. Các skill sau cần Python và gọi thẳng lệnh `python`:
`brainstorming`, `shard-doc`, `context-engineering` và `tdk-test-api-plan`
(skill này cần thêm PyYAML).

Khi không tìm thấy Python 3.8+ dùng được:

- Trong terminal tương tác, setup in đúng lệnh cài sẽ chạy, rồi hỏi
  `Run the install above? [y/N]`. Không có gì được cài nếu bạn không trả lời `y`.
- Khi input hoặc output không phải terminal (CI, input qua pipe, output chuyển
  vào file hoặc `tee`), setup không hỏi và không cài. Setup cảnh báo và liệt kê
  phần còn thiếu trong manual step.
- Trong cả hai trường hợp, setup vẫn chạy tiếp. Lỗi Python chỉ là cảnh báo, nên
  setup chỉ exit 1 khi một step khác fail.
- `--skip-venv` chỉ bỏ qua venv, không bỏ qua bước kiểm Python này.

Khi trả lời `y`, setup chạy:

| OS | Cách cài |
|---|---|
| Windows (Git Bash) | `winget install --id Python.Python.3.14 --scope user` (im lặng). Không có winget thì dùng bộ cài python.org đã pin, chỉ chạy sau khi SHA-256 khớp. Cả hai cách đều cài cho user hiện tại, thêm Python vào PATH của user và không cài launcher `py`. Nếu winget cài lỗi, setup không thử bộ cài còn lại mà in hướng dẫn để bạn tự cài Python. |
| macOS | `brew install python`. Không có Homebrew thì setup in link python.org. |
| Debian/Ubuntu | `sudo apt-get update`, rồi `sudo apt-get install python3 python3-venv python3-pip`, thêm `python-is-python3` nếu có package này. `python-is-python3` đổi lệnh `python` cho mọi user trên máy. |
| Fedora/RHEL | `sudo dnf install python3 python3-pip` |
| Linux khác | Setup in ra những gì cần cài. |

Trên Windows, mở terminal mới sau khi cài để các phiên khác thấy PATH mới. Chính
lần chạy setup vừa cài Python thì đã dùng được Python ngay.

Gỡ những gì setup đã cài:

| Đã cài | Cách gỡ |
|---|---|
| Windows: Python per-user và entry PATH của user | Gỡ trong "Apps & features", hoặc chạy `winget uninstall Python.Python.3.14`. Bộ gỡ cài đặt cũng xoá entry PATH đã thêm. |
| Package trên Debian/Ubuntu | `sudo apt-get remove python-is-python3 python3-venv python3-pip`. Giữ `python3`, vì hệ thống có thể cần nó. |
| Package trên Fedora/RHEL | `sudo dnf remove python3-pip`. Giữ `python3` vì cùng lý do. |
| macOS | `brew uninstall python` |

## Fast Path

Chạy từ consumer project root:

```bash
bash .specify/setup.sh
```

Script sẽ kiểm tra prerequisite, cài Bun nếu thiếu, cài dependency TypeScript setup, đề nghị cài Python (tuỳ chọn) nếu thiếu, tạo hoặc verify Python venv khi có Python, kiểm tra config detection, và đăng ký command metadata có sẵn. Lỗi venv được báo là cảnh báo kèm lý do, không làm setup fail.

## Options

```bash
bash .specify/setup.sh --help
bash .specify/setup.sh --force
bash .specify/setup.sh --skip-venv
bash .specify/setup.sh --skip-config
```

## Cài Plugin Cho Harness

Sau khi payload `.specify/` đã tồn tại, chạy trình cài harness từ mã nguồn TDK
tại `packages/tdk-setup`:

```bash
cd /path/to/tdk/packages/tdk-setup
CONSUMER_ROOT=/path/to/consumer-project
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-core --dry-run
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-core --yes
```

Dùng `--harness codex` để cài Codex riêng sau khi materialize các gói trong
consumer. Tại consumer root, chạy `convert --all-plugins`, rồi manifest compute
với `--write` và `--check`; các gói cùng manifest tại
`.specify/codex-plugins/` cục bộ của consumer phải tồn tại trước khi cài.
`convert --check` cũng yêu cầu output đã được materialize. Không hỗ trợ cài
Claude và Codex trong cùng một lần chạy.

Mọi lựa chọn đều được phân giải thành bộ base gắn kết gồm `tdk-core`,
`tdk-inception`, `tdk-memory`, và `tdk-utils`. `--plugins` dùng để yêu cầu các
workflow tùy chọn; `--plugins tdk-core` vẫn là cú pháp tương thích để chỉ cài
base. Dùng `--all-plugins` để yêu cầu toàn bộ plugin tùy chọn.

Trong môi trường TTY, bỏ cả hai bộ chọn để chọn plugin tùy chọn theo chế độ
tương tác; lựa chọn trống nghĩa là chỉ cài base. Khi chạy không có TTY, phải
truyền `--plugins <name[,name]>` hoặc `--all-plugins`. Bản xem trước hiển thị
riêng `Requested optional plugins` và tập đầy đủ `Resolved plugins`.

`.specify/install-settings.json` lưu tập plugin tùy chọn được yêu cầu gần nhất ở
phạm vi toàn cục. Ownership manifest của Claude và Codex lưu độc lập các plugin
đã phân giải và thực sự được cài cho từng harness.

Với consumer đã được cài trước khi tách ownership sang `tdk-inception`, hãy sao
lưu consumer, cập nhật lại payload đã phân phối, rồi chạy riêng
`--all-plugins --dry-run` và `--all-plugins --yes` cho từng harness đã cài.
Không có cơ chế migration cho lựa chọn đã lưu; cần xem xét xung đột thay vì xóa
hoặc ghi đè target do người dùng sửa.

## Sau Khi Setup

Làm theo các manual step mà script in ra. Tối thiểu:

- Cài Claude Code nếu script báo đang thiếu.
- Enable Context7 integration khi cần docs-seeker support.
- Mở Claude Code tại consumer project root.
- Verify command `/tdk-` hiển thị trong Claude Code chat.

Khi cài harness theo cách chọn lọc, hãy chọn plugin tùy chọn phù hợp với
workflow cần dùng: child feature, parent epic, hoặc cả hai. Bộ base gắn kết luôn
được cài. Sau đó, xác nhận các command `/tdk-` của workflow đó hiển thị trong
Claude Code chat.

Sau đó setup project từ Claude Code chat:

- Chạy `/tdk-project-bootstrap` tại project root để setup project knowledge
  bằng một lệnh; xem
  [Brownfield Project Bootstrap](../scenarios/11-brownfield-project-bootstrap.md).
  Với repository mới chưa có code, truyền thêm brief:
  `/tdk-project-bootstrap "Project brief..."`.
- Không cần copy `.specify/.specify.json.example` khi setup báo không tìm thấy
  `.specify/.specify.json`: nếu chưa có config JSON hay YAML nào,
  `/tdk-project-bootstrap` tự tạo một `.specify/.specify.json` tối thiểu. File
  example chứa các sub-workspace mẫu.
- Nên cài thêm `--plugins tdk-scaffold`: khi có plugin này, bước sub-workspace
  của bootstrap chạy `/tdk-sub-workspace-bootstrap`; nếu không có, bước đó chỉ
  ghi sub-workspace docs.

## Đồng Bộ Issue Tracker (Tùy Chọn)

Plugin tùy chọn `tdk-tracker` đẩy epic, seed và spec lên issue tracker của bạn
bằng `/tdk-tracker-sync`, và tạo spec từ một issue trên tracker bằng
`/tdk-tracker-pull`. Chưa có block `tracker` trong `.specify/.specify.json` thì
không có gì xảy ra: mọi skill TDK chạy như cũ và hook của plugin không làm gì.

### Bật Plugin

1. Thêm `tdk-tracker` vào danh sách plugin tùy chọn khi cài, ví dụ
   `--plugins tdk-epic,tdk-tracker`. Plugin này chỉ phụ thuộc `tdk-utils`, vốn
   đã có trong bộ base gắn kết.

   ```bash
   bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-epic,tdk-tracker --dry-run
   bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-epic,tdk-tracker --yes
   ```

2. Tự thêm block `tracker` vào `.specify/.specify.json`.
   `.specify/.specify.json.example` cố ý không có block `tracker`; hãy bắt đầu
   từ ví dụ bên dưới.
3. Chuẩn bị transport cho tracker trong session Claude Code: MCP server hoặc CLI
   của provider (xem [Target](#target)). Đăng nhập qua chính MCP server hoặc CLI
   đó. TDK không bao giờ đọc, lưu hay in token.
4. Xem trước khi ghi lần đầu: `/tdk-tracker-sync <task-id> --dry-run`.

Ví dụ cho GitHub, có status trên board Projects:

```json
{
  "tracker": {
    "provider": "github",
    "access": "write",
    "target": {
      "repo": "sample-org/sample-repo",
      "project": { "owner": "sample-org", "number": 1 }
    },
    "auto": false,
    "createAt": "specify",
    "statusMap": { "planned": "Planning", "in_progress": "In Progress", "done": "Done" },
    "closeOn": []
  }
}
```

### Các Field

| Field | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `provider` | có | | `github`, `gitlab`, `jira`, `backlog` hoặc `custom`. |
| `access` | có | | Mức cao nhất TDK được dùng trên tracker: `readonly`, `comment` hoặc `write`. Xem [Mức Access](#mức-access). |
| `target` | có | | Nơi chứa issue. Shape tùy theo `provider`; xem [Target](#target). |
| `auto` | không | `false` | `true`: ngay sau khi một skill in `Tracker: /tdk-tracker-sync <id>`, sync tự chạy mà không hỏi. Các đề xuất adopt cần duyệt sẽ bị bỏ qua và được liệt kê trong phần tóm tắt. |
| `createAt` | không | `specify` | `specify`: spec có thể có issue ngay từ lần sync đầu tiên sau `/tdk-specify`; câu hỏi mở hiện trong issue cho tới khi clarify xử lý xong. `clarify`: spec chỉ có issue sau `/tdk-clarify`, hoặc khi đã ở `planned` trở lên. Epic và seed thì luôn được tạo lúc sync. |
| `statusMap` | không | không có | Map một lifecycle status (`draft`, `ready`, `planned`, `in_progress`, `blocked`, `done`, `cancelled`, `archived`) sang tên status trên board. Không có field này thì sync không bao giờ đụng tới status. Status nào không có key thì không được chuyển. |
| `closeOn` | không | `[]` | Các lifecycle status khiến issue bị close. Chỉ áp dụng cho GitHub và GitLab, và chỉ ở mức `write`. Sync không bao giờ reopen issue. |
| `ticketIsIssueKey` | không | `false` | Chỉ cho Jira và Backlog: key của issue trên GitHub và GitLab là số, mà task id thì không bao giờ là số. `true`: task id trùng với key của một issue có sẵn, ví dụ `SAMPLE-123`, thì sync đề xuất adopt issue đó thay vì tạo mới. Khi đó `/tdk-tracker-pull` cũng dùng key của issue làm task id nếu bạn không truyền task id. |
| `authoring` | không | không có | `{ "epic": "...", "seed": "...", "spec": "..." }`: đường dẫn, nằm trong project, tới template issue của riêng bạn. Không có thì dùng template mặc định của skill. |
| `recipe` | không | `null` | Đường dẫn, nằm trong project, tới recipe thay cho recipe đi kèm. Bắt buộc với `custom`. Xem [Override Recipe: Copy And Own](#override-recipe-copy-and-own). |

Block này không chứa secret. Block sai schema thì `/tdk-tracker-sync` và
`/tdk-tracker-pull` dừng với `tracker config invalid: <reason>`. Write guard
kiểm ít hơn: khi `.specify/.specify.json` không phải JSON hợp lệ, hoặc
`provider`, `access` hay `target` của block sai, guard chặn mọi lệnh ghi và
comment lên tracker mà nó nhận ra, với mọi provider, cho tới khi file được sửa.
Nếu chỉ các field khác sai, guard vẫn áp `access` như bình thường.

### Target

| Provider | `target` | Ví dụ | Transport, theo thứ tự | Recipe |
|---|---|---|---|---|
| `github` | `repo`, `project` tùy chọn (`owner`, `number`) | `{ "repo": "sample-org/sample-repo" }` | GitHub MCP server, rồi `gh` từ 2.46 trở lên | Đi kèm |
| `gitlab` | `project`, `host` tùy chọn (mặc định `gitlab.com`) | `{ "project": "sample-group/sample-project" }` | GitLab MCP server chính thức (GitLab từ 19.5), GitLab MCP server của cộng đồng, rồi `glab` | Đi kèm, experimental |
| `jira` | `projectKey`, `site` tùy chọn | `{ "projectKey": "SAMPLE", "site": "sample.atlassian.net" }` | Atlassian Rovo MCP server, `mcp-atlassian`, rồi `jira-cli` (không tạo được issue) | Đi kèm, experimental |
| `backlog` | `space`, `projectKey` | `{ "space": "sample", "projectKey": "SAMPLE" }` | Chỉ Backlog MCP server | Đi kèm, experimental |
| `custom` | object bất kỳ | `{ "board": "sample" }` | Theo recipe của bạn | Của bạn, qua `recipe` |

Transport `gh`, `glab` và `jira-cli` còn cần `jq` trên `PATH`: pull và bước
cập nhật managed block lưu những gì đọc được qua `jq`, không gõ lại. Lần sync ở
mức `write` cần `jq` 1.6 trở lên trên mọi transport, kể cả MCP: bước cập nhật
managed block của mọi recipe đi kèm, trừ Jira, dùng `jq` để so description đọc
lại với description đã ghi, và một mức tối thiểu áp cho mọi recipe. Không có
`jq` 1.6 trở lên, lần sync ở mức `write`, trừ dry run, dừng ngay ở Preflight,
trước mọi lần ghi.

Qua transport MCP, title, body và comment đi dưới dạng tham số của tool, do
agent chép từ các file đã redact và từ `body.md` của bước cập nhật. Dữ liệu
tracker trả về cũng vào file theo cách đó: pull ghi `issue.json` từ lần đọc,
còn bước cập nhật ghi description đọc được vào `body.md` và description đọc
lại vào `after.md`. Sau đó `splice` đi kèm và một phép so bằng `jq` làm việc
trên các file này, nhưng không có bước kiểm cơ học nào bảo đảm các bản chép
khớp từng byte với dữ liệu tracker đã gửi như redirect của CLI, nên trên MCP
việc khớp này phụ thuộc vào agent. Vì vậy một lần pull qua MCP rồi pull lại
qua CLI có thể thấy cùng một issue là đã đổi. Đường MCP chưa được verify với
tracker thật. Khi session có cả hai, recipe vẫn dùng MCP trước.

Trên GitHub, `statusMap` cần `target.project`, vì status là field `Status` của
board Projects. Bước đọc config không phát hiện việc thiếu `target.project`:
Preflight của recipe sẽ dừng mọi lần sync với
`statusMap needs tracker.target.project for github`, nên hãy thêm cả hai cùng lúc.

Trên Jira, hãy đặt `site` trước lần sync đầu tiên: `site` là một phần định danh
của ledger, nên thêm nó khi ledger đã có sẽ khiến sync dừng với
`ledger-mismatch`.

### Quyền Tối Thiểu

Quyền của tài khoản hoặc token trên tracker mới là giới hạn thật. Chỉ cấp đúng
những gì mức access cần:

- **GitHub:** `write` cần quyền tạo label trong repository: `viewerPermission`
  là `MODERATE`, `WRITE`, `MAINTAIN` hoặc `ADMIN`. `TRIAGE` gắn được label
  nhưng không tạo được. Có `target.project` thì thêm scope project
  (`gh auth refresh -s project`): thêm issue vào board và đặt status đều cần
  scope này. `comment` và `readonly` chỉ cần đọc được
  repository, và với `comment` thì cần comment được lên issue.
- **GitLab:** `write` cần role Planner trở lên trong project và token có scope
  `api`; `read_api` chỉ đọc được.
- **Jira:** `write` cần các project permission *Browse projects*, *Create
  issues* và *Edit issues*.
- **Backlog:** role thêm được issue và category trong project. Recipe dừng ngay
  ở lỗi quyền đầu tiên.

### Mức Access

| `access` | Sync được làm gì |
|---|---|
| `readonly` | Không ghi gì lên tracker. Preview vẫn hiện plan, mỗi action bị chặn hiện là `blocked: access readonly`. |
| `comment` | Chỉ comment lên issue đã có: issue đã adopt, issue khớp qua `ticketIsIssueKey`, và issue mà một lần pull đã lấy về. Không tạo, không sửa body, không đổi status, không close. Spec chưa có issue thì báo `unlinked`. Mỗi thay đổi nội dung hoặc status thành một comment, chỉ đăng một lần. |
| `write` | Tạo issue, link cha con, ghi lại managed block, đổi status (khi có `statusMap`), close (khi có `closeOn`) và comment. |

`/tdk-tracker-pull` chạy được ở mọi mức, vì nó chỉ đọc tracker. `--access <level>`
hạ mức cho một lần chạy và từ chối nâng mức.

### Sync Làm Gì

- **Xem trước, rồi xác nhận một lần.** Lần chạy do bạn tự gọi sẽ hiện từng
  action kèm đúng lệnh hoặc MCP tool call, rồi hỏi một lần cho cả batch.
  `--dry-run` dừng sau preview và không ghi gì.
- **Redact.** Mọi title, managed block và comment đều được ghi ra một file tạm
  trước, theo định dạng của provider, rồi lệnh `redact` đi kèm plugin viết lại
  file đó trước khi preview. `redact` chỉ thay credential: block private key,
  token có dạng nhận ra được (như `ghp_…`), URL có mật khẩu hoặc chữ ký, và
  assignment có tên giống secret mà value là một token liền trông như
  credential. Lệnh không đổi path, route hay host, nên bạn tự giữ path trên
  máy mình ngoài text được soạn. Lệnh chỉ chạy trên text do skill soạn (title,
  managed block, comment), không bao giờ chạy trên body đọc từ tracker.
  Preview hiện từng file kèm số lần redact, và phần tóm tắt nêu tổng số, kể cả
  khi auto run. Preview là nội dung gửi lên tracker; lúc ghi, recipe chỉ thêm
  các dòng liên kết của nó, như checklist các child issue trong issue cha trên
  GitLab. Nội dung ngoài managed block được giữ nguyên, chỉ có xuống dòng được
  gập về LF.
- **Code fence cạnh managed block.** Khi không phân biệt được block của sync
  với text do người viết, sync bỏ qua issue đó và báo
  `skipped: managed block markers are damaged` kèm lý do. Một code fence
  không bao giờ đóng, hoặc nằm sau một dòng list item hay dưới HTML thô, có
  thể gây ra chuyện này. Sửa fence rồi sync lại:
  - đóng fence, và thụt các dòng của nó ít nhất bằng fence, kể cả dòng đóng
    fence nhưng không sâu hơn;
  - thêm một dòng trống giữa dòng HTML thô như `<details>` và fence;
  - đưa fence đứng sau một list marker khác `1.` xuống một dòng riêng;
  - đưa fence ra khỏi comment HTML hoặc khối `<pre>`, `<script>`, `<style>`.

  Luật này cũng áp cho text của spec mà sync đặt trong block của nó: một
  fence ở đó vi phạm luật, hay một dòng marker trên GitHub hoặc GitLab, khiến
  unit bị bỏ qua trước khi ghi bất cứ thứ gì. Ở access `comment`, text được
  đăng thành comment và không bị kiểm.
- **Issue và liên kết.** Epic có một issue, mỗi seed trong `tasks-breakdown.md`
  có một child issue. Child spec promote từ seed cập nhật issue của seed đó
  thay vì tạo issue mới. Spec có `parent_spec` có child issue nằm dưới issue của
  spec cha. Spec tạo bằng `/tdk-tracker-pull` được link với issue nguồn và
  không bao giờ có issue mới.
- **Managed block.** TDK chỉ ghi vùng giữa `<!-- tdk:begin -->` và
  `<!-- tdk:end -->` (Jira và Backlog dùng dòng trần `tdk:begin` và `tdk:end`).
  Nội dung ngoài block vẫn thuộc về bạn. Sửa bên trong block trên tracker sẽ bị
  ghi đè ở lần sync sau. Sau khi tạo issue, sync không bao giờ đổi title.
- **Adopt.** Issue có sẵn tìm thấy qua label `tdk:<ref>`, qua issue key, qua
  marker do người khác viết, hoặc được đề xuất theo title chỉ được adopt sau khi
  bạn duyệt. Khớp theo title (`match.by: title`) luôn phải duyệt. Khi bạn từ
  chối một khớp theo title, preview hiện issue mới mà sync sẽ tạo cho unit đó,
  rồi hỏi thêm một câu riêng, chỉ cho create đó. Với `auto: true`, các adopt
  này bị bỏ qua và được liệt kê.
- **Backfill.** `/tdk-tracker-sync --all` lập plan cho mọi epic và spec trong
  specs root, bỏ qua `archive/`, và dừng khi gặp layout cũ
  `tasks-breakdown/index.md`. Lệnh này luôn preview trước và hỏi một lần. Khi
  tracker trả về rate limit, batch dừng lại; hãy chạy lại sau, lần chạy mới sẽ
  tiếp tục từ những gì đã được ghi vào ledger.
- **Status của epic.** Khi có `statusMap`, status của epic được tổng hợp từ
  các seed. Seed chưa có child spec được tính là chưa bắt đầu, nên epic chỉ
  `done` khi mọi seed đều có child spec và mọi child đều đã done, cancelled
  hoặc archived. Trước đó, epic là `in_progress` khi đã có một child bắt đầu.
  Child có `promoted_from` dạng cũ, không có `#<slice_key>`, được tính là đã
  bắt đầu nhưng không lấp seed nào, nên epic ở `in_progress` cho tới khi
  `promoted_from` của child đó ghi `<epic-task-id>#<slice_key>`. Ticket epic
  không kèm folder ở đó, như `epic-001#avatar-upload-validation`, chỉ epic
  nằm trong default folder.
- **Drift.** Khi có người tự kéo card trên board, sync báo `drift` và không ghi
  đè. `--accept-drift` ghi đè card bằng lifecycle status trong lần chạy đó.
- **Orphan.** Seed bị bỏ khỏi `tasks-breakdown.md` được báo là `orphan`. Sync
  không bao giờ close hay xóa nó.
- **Lineage cũ.** Child spec có `promoted_from` dạng cũ và không có
  `parent_spec` vẫn ở trạng thái `unlinked`; preview gợi ý giá trị
  `<epic-task-id>#<slice_key>` cần ghi. Xem
  [Promote Convention](../concepts/promote-convention.md).

### Ledger: `tracker-sync.json`

- Mỗi feature directory đã sync có file `tracker-sync.json`: provider, target và
  một entry cho mỗi unit (`epic`, `seed:<slice_key>`, `spec`). Child spec
  promote từ seed ghi vào ledger của epic, ở entry `seed:<slice_key>`.
- Commit ledger cùng spec, giống `git-map.md`. Các lần chạy sau tìm issue qua
  ledger thay vì tạo issue khác.
- Hai branch cùng sync có thể conflict ở file này. Xử lý bằng git merge thông
  thường, giữ entry của cả hai phía. Ngoài lúc merge, chỉ skill sync và pull
  được ghi file này.
- Ledger gắn với provider và nơi chứa số issue: repository GitHub, host và
  project GitLab, site và project key Jira, hoặc space và project key Backlog.
  Ledger gắn với nơi khác thì sync dừng trước preview; không hỗ trợ đổi
  provider hay nơi đó cho spec đã có. Board không thuộc phần này: thêm
  `target.project` về sau, hoặc đổi chữ hoa chữ thường của repository GitHub,
  vẫn giữ mọi ledger hợp lệ.
- `tracker-sync.json` chưa commit không chặn `/tdk-archive`; file đi theo
  feature directory.

### Skill Gợi Ý Sync

`/tdk-task-breakdown`, `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`,
`/tdk-implement`, `/tdk-review` và `/tdk-archive` in thêm dòng
`Tracker: /tdk-tracker-sync <id>` sau report, chỉ khi block `tracker` hợp lệ với
access `comment` hoặc `write` và đã cài `tdk-tracker-sync`. `/tdk-archive` in id
đã archive, `archive/<folder>/<id>`. Với `auto: true`, skill sẽ chạy tiếp
`/tdk-tracker-sync` như một skill riêng.

Giới hạn đã biết: với `auto: true`, skill có thể bắt đầu sync trước khi report
của chính nó tới tay bạn, nên reply có thể thiếu path archive, các dòng git
hoặc block `Next:`. Các lần chạy headless bằng `claude -p` đã gặp điều này. Khi
cần report đầy đủ, hãy để `auto: false` và tự chạy `/tdk-tracker-sync <id>` sau
khi skill kết thúc.

Với `auto: true` mà block sai, các skill này không in dòng `Tracker:`, nên
auto-sync lặng lẽ không chạy. Hãy tự chạy `/tdk-tracker-sync <id>` để thấy lỗi.

### Write Guard Và Giới Hạn

Plugin thêm hook `PreToolUse` tên `tracker-write-guard`. Khi có block `tracker`
hợp lệ, hook chặn trong cả session:

- lệnh ghi hoặc comment lên tracker vượt quá `access`, đi qua CLI hoặc MCP
  server của provider đã cấu hình, kể cả khi chính bạn nhờ agent làm. CLI là
  `gh` với `github`, `glab` với `gitlab` và `jira` với `jira`; `backlog` không
  có CLI, còn `custom` gồm cả ba. Một MCP server được tính khi tên của nó, tách
  tại mọi ký tự không phải chữ hoặc số, có một phần đúng bằng từ của provider,
  không phân biệt hoa thường: `github`, `gitlab`, `atlassian` hoặc `jira` với
  `jira`, `backlog`, và từ nào trong số đó cũng được với `custom`. Vì vậy
  `github-mcp` và `claude_ai_GitHub` được tính, còn `githubmcp` và `JiraCloud`
  thì không. Với `github` ở mức `comment`, `gh issue create` bị chặn còn
  `gh issue comment` được qua;
- ở mức `comment` hoặc `write` trên GitHub, lệnh ghi hoặc comment bằng `gh` chỉ
  định repository khác qua `-R`, phép gán `GH_REPO` ngay trong lệnh, URL
  `github.com` hoặc API path `repos/<owner>/<repo>`;
- lệnh Edit, Write và MultiEdit lên `.specify/.specify.json` làm tăng `access`,
  xóa block `tracker`, đổi `provider`, `target`, `recipe`, `authoring` hoặc
  `auto`, hoặc thêm `tracker-write-guard` vào `hooks.disabled`. Hạ `access` và
  sửa `statusMap`, `closeOn`, `createAt` hoặc `ticketIsIssueKey` thì được qua.
  Thêm block `tracker` lần đầu cũng được qua. Lần sửa làm file không còn parse
  được cũng bị chặn, nên hãy sửa mỗi thay đổi trong một lần;
- lệnh Edit, Write và MultiEdit lên file trong `.claude/hooks/tdk-tracker/`, và
  lên `.claude/settings*.json` của project khi chúng làm mất hoặc thay đổi entry
  hook của guard, hoặc đặt `disableAllHooks` thành `true`.

Thông báo chặn vì vượt `access` nêu mức hiện tại và cách đổi.

Giới hạn (danh sách chưa đầy đủ):

- **`tracker.access` không phải ranh giới bảo mật.** Guard chỉ ngăn ghi nhầm.
  Quyền của tài khoản hoặc token trên tracker mới là giới hạn thật.
- **Chỉ Claude Code.** Dưới Codex và OMP, hook vẫn được cài nhưng không làm gì,
  vì hook wrapper của hai harness này đặt `TDK_HARNESS`.
- **Không bắt được việc sửa bằng shell.** Sửa `.specify/.specify.json`,
  `.claude/settings*.json` hoặc file trong `.claude/hooks/tdk-tracker/` qua
  `sed`, `jq`, `rm` hay lệnh shell khác vẫn được qua.
- **Chỉ kiểm settings của project.** File settings nằm ngoài
  `<project root>/.claude/`, như settings của user, không được kiểm.
- **Cài plugin từ marketplace.** Phần bảo vệ file hook và phần kiểm entry của
  guard trong settings áp cho đường `tdk-setup install`, vốn copy hook vào
  `.claude/hooks/tdk-tracker/` và thêm entry của nó vào `.claude/settings.json`.
  Khi `tdk-tracker` được cài như một plugin Claude Code từ marketplace, cả hai
  không áp dụng. Lần sửa đặt `disableAllHooks` thành `true` vẫn bị chặn, nhưng
  tắt plugin qua `enabledPlugins` làm guard mất đi mà không có cảnh báo.
- **Chỉ một file config.** Guard chỉ đọc
  `<project root>/.specify/.specify.json`, với root là `CLAUDE_PROJECT_DIR`,
  nếu không có thì là thư mục làm việc. Guard không tìm ngược lên thư mục cha;
  không có file ở đó thì cho qua mọi lệnh.
- **Giới hạn theo repository rất hẹp.** Chỉ lệnh ghi hoặc comment bằng `gh` trên
  GitHub có chỉ định repository theo một trong các cách ở trên mới được so với
  `target.repo`. `GH_REPO` đặt trong môi trường của session, repository truyền
  như một tham số thường (như đích của `gh issue transfer`), GraphQL mutation
  qua `gh api graphql`, MCP tool call, và lệnh dựa vào checkout hiện tại không
  bị giới hạn. Lệnh ghi lên GitLab, Jira và Backlog không được so với target.
- **Chỉ nhận ra lệnh quen.** Guard nhận ra `gh`, `glab`, `jira`, và MCP server
  theo các tên ở trên. Với `custom`, CLI hoặc MCP server của tracker khác không
  được bảo vệ, và MCP server của tracker đăng ký dưới tên khác cũng vậy. Script
  hoặc lệnh `curl` gọi thẳng API của tracker vẫn qua, và một số dạng shell cũng
  vậy, ví dụ lệnh nằm trong `env -S '...'`, lệnh do `watch`, `find -exec` hoặc
  `parallel` chạy, alias của `gh`, tên lệnh nằm trong một biến, thân
  `function f { ...; }` viết trên một dòng, và shell chạy output của một lệnh
  khác (`echo '...' | sh`, `bash <(echo ...)`, `bash <<< "$(echo ...)"`).
- **Gateway fail-open.** Khi thiếu file hook hoặc chính hook gateway bị crash,
  lệnh được qua. Khi một lệnh đã được nhận ra là ghi lên tracker, lỗi lúc đọc
  config sẽ chặn lệnh đó.
- **Tắt guard.** Tự thêm `"tracker-write-guard"` vào `hooks.disabled` trong
  `.specify/.specify.json`. Khi đó guard không chặn gì nữa, kể cả các lần sửa
  file được bảo vệ ở trên.

Giới hạn khác:

- **Mỗi issue chỉ pull vào một task.** `/tdk-tracker-pull` đọc managed block
  của TDK mà issue đang có trước khi hỏi task id. Với issue của seed do sync
  tạo, nó dừng và bảo bạn bắt đầu từ seed đó (dòng `Seed ref:` của seed). Với
  issue mà sync quản lý từ một task, nếu bạn không truyền task id thì nó dùng
  chính task đó và in `tracker: using task id <task> from the issue's TDK block`,
  nên pull lại không cần task id; nếu bạn truyền một task id khác, nó dừng và
  bảo bạn mở task đang quản lý issue đó. Nó chỉ tin block khi ledger của task
  đó link tới issue này. Gặp block không được link, ví dụ block mà thao tác
  clone chép từ issue khác, nó in
  `tracker: <issue-ref> carries a TDK block for <task> that this project does not link to this issue; treating the issue as untracked`
  rồi pull issue như một issue không có block. Task của một epic không bao giờ bị
  pull vào. Trước khi sync ghi block lên issue đã pull, không có gì phát hiện
  việc cùng một issue được pull vào hai task id; khi đó cả hai spec sẽ cùng
  cập nhật một managed block.
- **File tạm.** Sync và pull giữ file tạm (kết quả lookup, entry của ledger,
  nội dung issue) trong một run directory tạo bằng `mktemp -d`, nằm ngoài
  project. Khi Claude Code không chạy ở auto mode, nó có thể hỏi quyền ghi vào
  đó.

### Provider Experimental

Recipe cho GitLab, Jira và Nulab Backlog là experimental: có contract test
nhưng chưa được kiểm trên tracker thật. Preflight và mọi dòng preview đều in
`experimental`. Những điểm đã biết:

- **GitLab:** mọi tier đều dùng mô hình của bản Free. Cha và con đều là issue,
  nối với nhau bằng link `relates_to`, label `tdk-parent:<ref>` và một dòng
  checklist trong managed block của issue cha. Group epic không được dùng.
  Status là tập label đặt tên theo `statusMap`, không phải work-item status
  native.
- **Jira:** quan hệ cha con dùng field `parent`, và status đi qua đúng một
  workflow transition; status đích cần nhiều hơn một transition thì được báo
  lại, không bao giờ chạy nối tiếp. Mỗi lần update ghi lại toàn bộ description,
  nên nội dung phức tạp ngoài managed block khiến sync bỏ qua issue đó.
- **Backlog:** chỉ dùng MCP, không có CLI dự phòng. MCP server có thể không
  liệt kê được status; tên trong `statusMap` không đổi được sang ID sẽ in
  `status unsupported via MCP: <name>` và phần còn lại vẫn sync.

### Override Recipe: Copy And Own

`tracker.recipe` thay recipe đi kèm của bất kỳ provider nào, và bắt buộc với
`custom`. Muốn chỉnh recipe đi kèm, copy nó từ
`.specify/plugins/tdk-tracker/skills/tdk-tracker-sync/references/providers/<provider>.md`
vào một đường dẫn trong project, sửa bản copy, rồi trỏ `tracker.recipe` tới đó.

Đây là cách copy and own: bản cập nhật TDK không bao giờ đụng tới bản copy của
bạn, và các bản sửa của recipe đi kèm cũng không tự tới được bản copy. Hãy xem
lại bản copy sau mỗi lần cập nhật TDK. Giữ các heading mà skill sync đọc
(`## Preflight`, `## Lookup`, `## Capture ref`, `## Create`,
`## Link parent and child`, `## Read issue`, `## Update managed block`,
`## Status`, `## Comment`, `## Close`), và giữ các quy tắc an toàn: nội dung đi
qua file hoặc tham số có cấu trúc của MCP, không bao giờ nằm trên dòng lệnh.
Template `authoring` của riêng bạn cũng theo cùng nguyên tắc này.

Recipe và template `authoring` là chỉ dẫn mà agent sẽ thực thi, nên hãy review
mọi thay đổi của chúng như review code. Write guard chỉ bảo vệ các đường dẫn
trong `.specify/.specify.json`, không bảo vệ nội dung của file mà chúng trỏ
tới.

## Khắc Phục Sự Cố

| Vấn đề | Cách xử lý |
|---|---|
| Cài Bun fail | Chạy lại `bash .specify/setup.sh`; nếu vẫn fail, cài Bun thủ công từ `https://bun.sh`. |
| Không tìm thấy Python | Chạy lại `bash .specify/setup.sh` trong terminal tương tác để được đề nghị cài, hoặc tự cài Python 3.8+ rồi mở terminal mới. |
| Có Python nhưng thiếu venv/ensurepip | Cài `python3-venv` (Debian/Ubuntu) hoặc gói tương ứng trên nền tảng của bạn, rồi chạy lại setup. |
| venv setup failed (exit N) | Lý do được in phía trên danh sách kết quả các step, và có thể xen với output của step khác. Venv cũ, nếu có, vẫn được giữ, kể cả khi lần chạy bị ngắt: venv cũ được khôi phục, hoặc nằm lại ở `.venv.tdk-bak` khi có file bị khoá, và lần chạy sau sẽ khôi phục. Sửa lỗi (thường là không truy cập được PyPI) rồi chạy lại setup. |
| Không có lệnh `python` nhưng `python3` hoặc `py` chạy được | Các skill gọi `python`. Debian/Ubuntu: `sudo apt install python-is-python3`. Fedora: `sudo dnf install python-unversioned-command`. macOS: thêm `$(brew --prefix python)/libexec/bin` vào PATH. Windows: chạy lại bộ cài, bật "Add python.exe to PATH", rồi mở terminal mới. |
| `python` thiếu PyYAML | Chạy `python -m pip install --user pyyaml`, hoặc `sudo apt install python3-yaml`. `tdk-test-api-plan` cần package này. |
| Command registration fail | Cài Claude Code, rồi chạy lại setup. |
| Command `/tdk-` không hiển thị | Restart Claude Code từ project root sau khi setup xong. |
| `tracker: not configured` | Thêm block `tracker` vào `.specify/.specify.json`; xem [Đồng Bộ Issue Tracker](#đồng-bộ-issue-tracker-tùy-chọn). |
| `tracker config invalid: <reason>` | Tự sửa block `tracker`. Trước khi sửa xong, dòng `Tracker:` không xuất hiện. Khi file không phải JSON hợp lệ, hoặc `provider`, `access` hay `target` của block sai, write guard còn chặn lệnh ghi và comment lên tracker; thông báo chặn của guard nêu lý do. |
| `Blocked tracker write` hoặc `Blocked tracker comment` | Lệnh cần nhiều hơn mức `tracker.access` cho phép. Giảm yêu cầu, hoặc tự nâng `access` trong `.specify/.specify.json`. Nếu có `outside tracker target`, lệnh chỉ định repository khác `target.repo`; nếu có `tracker config invalid`, hãy sửa block trước. |
| Không có dòng `Tracker:` sau một skill | Block `tracker` thiếu hoặc sai, `access` là `readonly`, hoặc chưa cài `tdk-tracker`. |
