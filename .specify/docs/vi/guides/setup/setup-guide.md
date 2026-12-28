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

Plugin tùy chọn `tdk-tracker` đưa epic, seed và spec lên issue tracker bằng
`/tdk-tracker-sync`, và tạo spec từ một issue bằng `/tdk-tracker-pull`. Plugin
không làm gì cho tới khi `.specify/.specify.json` có khai báo `tracker`; không có
khai báo thì mọi skill TDK chạy như cũ.

### Khai Báo

Cài `tdk-tracker` (ví dụ `--plugins tdk-epic,tdk-tracker`), rồi viết một chuỗi
nêu tích hợp mà agent sẽ dùng:

```json
{ "tracker": "use skill gh-community:gh-cli — repo sample-org/sample-repo, board project 1; sync automatically" }
```

Các dạng khác: `use skill gh-official:gh-cli`, `use mcp github — repo sample-org/sample-repo`,
`use glab CLI — project sample-group/sample-repo, labels: tdk`.

- Tên skill phải khớp nguyên văn với live skill catalog, kể cả phần plugin
  trước dấu `:`. Sync không bao giờ tự đổi sang skill, MCP server hay CLI khác.
- Ghi thêm bằng lời những gì cần: target, label, file template, cập nhật
  status, và sync được phép close gì. Chưa có khai báo thì sync hỏi một lần.

### Sync Làm Gì

- Epic thành issue cha, mỗi seed trong manifest `tasks-breakdown.md` thành issue
  con. Issue epic có thêm sơ đồ phụ thuộc của manifest. Child spec cập nhật issue của seed; spec độc lập có issue riêng.
- Link được ghi vào `tracker-links.md` trong thư mục epic và vào `tracker_issue`
  trong frontmatter của spec. Body mỗi issue kết thúc bằng `tdk-ref: <key>`, nên
  chạy lại sẽ tìm thấy issue cũ thay vì tạo trùng. Commit các file này cùng công
  việc: file chưa commit sẽ chặn `/tdk-archive`.
- Mọi thao tác ghi được preview và xác nhận một lần cho cả batch, trừ khi khai
  báo yêu cầu sync tự động. Ranh giới quyền thật là scope của token.

### Pull Làm Gì

- Pull đọc issue cùng comment, issue cha, epic, các task anh em (với epic là các
  task con), issue và pull request liên kết, và file. Link sang nền tảng khác và
  link tới các trang như wiki chỉ được ghi lại, không bao giờ được mở. Pull không bao giờ ghi lên tracker.
- Sau một lần xác nhận, pull lưu ngữ cảnh đó vào thư mục task hoặc epic:
  `tracker-snapshot.md` chứa bản tóm tắt, kể cả của comment, còn `tracker-files/`
  chứa các file tải về, tối đa 10 MB mỗi file và 50 MB mỗi lần pull. File vượt
  giới hạn, hoặc có tên như file credential, được liệt kê nhưng không tải về.
- Commit cả hai cùng công việc: file chưa commit sẽ chặn `/tdk-archive`. Khi đó
  nội dung tracker và các file tải về nằm lại trong git history của repo, nên hãy
  kiểm tra ai đọc được repo trước khi pull từ một tracker riêng tư.
- Pull lại cùng issue để xem những gì đã đổi so với snapshot. Spec không bao giờ
  bị sửa; bạn chọn làm mới snapshot hay giữ nguyên.

### Sync Tự Động

`/tdk-task-breakdown`, `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`,
`/tdk-implement`, `/tdk-review` và `/tdk-archive` kết thúc bằng
`Tracker: /tdk-tracker-sync <id>` khi đã có khai báo và đã cài plugin. Khi khai
báo nói rõ "sync automatically", skill tự chạy sync sau đó. Report của skill được
in trước khi sync bắt đầu; thứ tự này là best-effort, nên khi
cần đọc đủ report trước, hãy tự chạy sync.

### Chuyển Từ 1.x

- Viết lại block object của 1.x (`provider`, `access`, `target`, `auto`, ...)
  thành một chuỗi. Trước khi sửa, `/tdk-tracker-sync` báo `tracker config invalid`.
- `tracker-sync.json` không còn được đọc; issue do 1.x tạo được tìm lại qua dòng
  `tdk-ref:`. Commit hoặc xóa `tracker-sync.json` còn sót: giờ nó chặn
  `/tdk-archive` như mọi file chưa commit khác.
- Gỡ hook `PreToolUse` của 1.x (`tdk-tracker/hooks/hook-gateway.cjs`) theo đúng
  thứ tự. Trước hết chạy lại cài đặt Claude (`install --harness claude`) để gỡ
  hook. Sau đó làm mới Codex: chạy `convert-flat --harness codex`, hoặc xóa
  `.specify/codex-plugins/` trước khi chạy `convert --all-plugins` và
  `install --harness codex`. Chạy bước Codex trước khi cài lại Claude sẽ chép
  hook cũ sang. Nếu `install` dừng với `Unmanaged duplicate hook exists for <event>`,
  nghĩa là một hook chép tay trùng với hook mà plugin đang khai báo: xóa mục đó
  dưới `<event>` trong `.claude/settings.json` rồi chạy lại `install`.

## Test E2E UI (Tùy Chọn, Beta)

Plugin tùy chọn `tdk-test-e2e` (Beta) viết viewpoint và test case E2E UI cho một
feature đã implement, chạy chúng trên browser, và có thể ghi lại thành test. Cài
bằng `--plugins tdk-test-e2e`, riêng lẻ hoặc cùng các plugin tùy chọn khác. Cần
một feature có ít nhất một phase `done`; file của nó nằm trong
`<specsRoot>/e2e/<ticket>/`.

Bản thân plugin không cài gì. Cần browser driver nào, cách thiết lập, và việc ghi
cũng như chạy lại test đòi hỏi gì đều nằm trong
[driver-setup.md](../../../../plugins/tdk-test-e2e/skills/tdk-test-e2e-run/references/driver-setup.md).
`--codegen` cần các năng lực của evidence mode, với accessibility snapshot hiện
role và tên, cộng khả năng đọc một thuộc tính của phần tử theo reference của nó
trong snapshot (để đọc test id) và tự mở một session riêng nạp storage state
được chỉ định, và `@playwright/test` cùng các browser của nó
đã cài trong `e2e_root`. Không có luật version Playwright nào áp cho driver.
Khi thiếu thứ gì, các skill in ra việc cần cài từ doc đó rồi dừng. Evidence mode
mở một browser trống cho mỗi test case, trừ khi bạn chỉ định browser hay profile.
Các skill không bao giờ tự đoán URL thuộc môi trường nào: hãy kiểm base URL và
nguồn của nó mà lần chạy hiện ra. Command và luồng chạy: [Skills Guide](../skills-guide.md#e2e-ui-tests-opt-in-beta).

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
| `tracker config invalid: <reason>` | `tracker` phải là một chuỗi khác rỗng; viết lại block object của 1.x như trong [Đồng Bộ Issue Tracker](#đồng-bộ-issue-tracker-tùy-chọn). |
| `tracker: <name> is not available in this session` | Cài hoặc kết nối đúng skill, MCP server hay CLI mà khai báo nêu tên, đúng tên chính xác. |
| Không có dòng `Tracker:` sau một skill | `.specify/.specify.json` chưa có `tracker`, hoặc chưa cài `tdk-tracker`. |
