# Setup Guide

Use this when TDK commands are not visible yet, dependencies are missing, or a newly cloned consumer project needs local setup.

## Prerequisites

`repomix` is required by three workflows:

- `/tdk-scout --scope`
- `/tdk-sub-workspace-docs`
- `/tdk-sub-workspace-bootstrap`, which stops before any write when `repomix` is
  not on `PATH`

It is **not** required for `/tdk-scout --from-pack`, which reads an existing pack.

Install it globally:

```bash
npm install -g repomix
```

Setup does not fail when `repomix` is missing. It reports the gap as a manual
step and continues, so the rest of the install still completes.

Setup also registers the official repomix marketplace when the `claude` CLI is
available and `--skip-plugins` was not passed. The matching `claude plugin
install` commands and `.claude/settings.json` entries are printed in the manual
steps at the end of the run — see the After Setup section below.

### Python 3.8+ (optional)

Python is optional. These skills need it, and they call the bare `python`
command: `brainstorming`, `shard-doc`, `context-engineering`, and
`tdk-test-api-plan`, which also needs PyYAML.

When setup finds no usable Python 3.8+:

- In an interactive terminal, it prints the exact install it would run, then asks
  `Run the install above? [y/N]`. Nothing is installed unless you answer `y`.
- When input or output is not a terminal (CI, piped input, output redirected to
  a file or `tee`), it never asks and never installs. It warns and lists what is
  missing in the manual steps.
- Either way setup continues. Python problems are warnings, so setup exits 1 only
  when another step fails.
- `--skip-venv` skips the venv, not this check.

What answering `y` runs:

| OS | Install |
|---|---|
| Windows (Git Bash) | `winget install --id Python.Python.3.14 --scope user` (silent). Without winget, the pinned python.org installer, run only after its SHA-256 matches. Both install for the current user only, add Python to the user PATH, and skip the `py` launcher. If winget fails, setup does not try the other installer: it prints how to install Python yourself. |
| macOS | `brew install python`. Without Homebrew, setup prints the python.org link instead. |
| Debian/Ubuntu | `sudo apt-get update`, then `sudo apt-get install python3 python3-venv python3-pip`, plus `python-is-python3` when the package exists. `python-is-python3` changes the `python` command for every user on the machine. |
| Fedora/RHEL | `sudo dnf install python3 python3-pip` |
| Other Linux | Setup prints what to install. |

On Windows, open a new terminal after the install so that other sessions see the
new PATH. The setup run that installed Python already uses it.

To remove what setup installed:

| Installed | How to remove |
|---|---|
| Windows: per-user Python and its user PATH entry | Uninstall it from "Apps & features", or run `winget uninstall Python.Python.3.14`. The uninstaller also removes the PATH entry it added. |
| Debian/Ubuntu packages | `sudo apt-get remove python-is-python3 python3-venv python3-pip`. Keep `python3`: the system may depend on it. |
| Fedora/RHEL packages | `sudo dnf remove python3-pip`. Keep `python3` for the same reason. |
| macOS | `brew uninstall python` |

## Fast Path

Run from the consumer project root:

```bash
bash .specify/setup.sh
```

The script checks prerequisites, installs Bun when missing, installs TypeScript setup dependencies, offers to install the optional Python when it is missing, creates or verifies the Python venv when Python is available, checks config detection, and registers available command metadata. A venv problem is reported as a warning with its reason and does not fail setup.

## Options

```bash
bash .specify/setup.sh --help
bash .specify/setup.sh --force
bash .specify/setup.sh --skip-venv
bash .specify/setup.sh --skip-config
```

## Install Harness Plugins

After the `.specify/` payload exists, run the harness installer from the TDK
source checkout under `packages/tdk-setup`:

```bash
cd /path/to/tdk/packages/tdk-setup
CONSUMER_ROOT=/path/to/consumer-project
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-core --dry-run
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-core --yes
```

Use `--harness codex` for a separate Codex install after materializing packages
in the consumer. From the consumer root, run `convert --all-plugins`, then
manifest compute with `--write` and `--check`; the consumer-local
`.specify/codex-plugins/` packages and manifest must exist before installation.
`convert --check` also requires that materialized output. A combined Claude+Codex
install is unsupported.

Every selection resolves the coupled base `tdk-core`, `tdk-inception`,
`tdk-memory`, and `tdk-utils`. `--plugins` requests optional workflows;
`--plugins tdk-core` remains accepted as base-only compatibility syntax. Use
`--all-plugins` to request every optional plugin.

In a TTY, omit both selectors to choose optional plugins interactively; an empty
choice installs only the base. Non-TTY runs must pass
`--plugins <name[,name]>` or `--all-plugins`. The preview reports
`Requested optional plugins` separately from the complete `Resolved plugins`
set.

`.specify/install-settings.json` stores the latest requested optional set
globally. Claude and Codex ownership manifests independently record the resolved
plugins actually installed for each harness.

For consumers installed before the `tdk-inception` ownership split, back up the
consumer, refresh the distributed payload, then run `--all-plugins --dry-run`
and `--all-plugins --yes` separately for each installed harness. There is no
saved-selection migration; review conflicts instead of deleting or overwriting
user-modified targets.

## After Setup

Follow the manual steps printed by the script. At minimum:

- Install Claude Code if the script reports that it is missing.
- Enable Context7 integration when docs-seeker support is needed.
- Open Claude Code at the consumer project root.
- Verify `/tdk-` commands are visible in Claude Code chat.

For selective harness installs, choose optional plugins matching the workflow
you need: child feature, parent epic, or both. The coupled base is always
installed. After install, verify the `/tdk-` commands for that workflow are
visible in Claude Code chat.

Then set up the project from Claude Code chat:

- Run `/tdk-project-bootstrap` at the project root to set up project knowledge
  in one command; see
  [Brownfield Project Bootstrap](../scenarios/11-brownfield-project-bootstrap.md).
  For a new repository without code, pass a brief:
  `/tdk-project-bootstrap "Project brief..."`.
- You do not need to copy `.specify/.specify.json.example` when setup reports
  that no `.specify/.specify.json` was found: when neither a JSON nor a YAML
  config exists, `/tdk-project-bootstrap` seeds a minimal
  `.specify/.specify.json`. The example carries sample sub-workspaces.
- Installing `--plugins tdk-scaffold` is recommended: with it, the bootstrap
  sub-workspace step runs `/tdk-sub-workspace-bootstrap`; without it, that step
  writes only sub-workspace docs.

## Issue Tracker Sync (Optional)

The optional `tdk-tracker` plugin mirrors epics, seeds and specs onto your issue
tracker with `/tdk-tracker-sync`, and starts a spec from one issue with
`/tdk-tracker-pull`. Nothing happens until `.specify/.specify.json` has a
`tracker` declaration; without it every TDK skill behaves as before.

### Declare It

Install `tdk-tracker` (for example `--plugins tdk-epic,tdk-tracker`), then write
one string that names the integration the agent should use:

```json
{ "tracker": "use skill gh-community:gh-cli — repo sample-org/sample-repo, board project 1; sync automatically" }
```

Other forms: `use skill gh-official:gh-cli`, `use mcp github — repo sample-org/sample-repo`,
`use glab CLI — project sample-group/sample-repo, labels: tdk`.

- A skill name must match the live skill catalog verbatim, plugin prefix before
  `:` included. The sync never swaps in another skill, MCP server or CLI.
- Add in words what else matters: target, labels, a template file, status
  updates, and what the sync may close. Without a declaration, the sync asks once.

### What Sync Does

- An epic becomes a parent issue and each seed in the `tasks-breakdown.md`
  manifest a child issue. The epic issue also carries the manifest's dependency
  graph. A child spec updates its seed's issue; a standalone
  spec gets its own issue.
- Links go to `tracker-links.md` in the epic folder and to `tracker_issue` in the
  spec frontmatter. Each issue body ends with `tdk-ref: <key>`, so a rerun finds
  the issue again instead of creating a duplicate. Commit these files with your
  work: uncommitted files block `/tdk-archive`.
- Every write is previewed and confirmed once per batch, unless the declaration
  asks to sync automatically. The real permission boundary is your token's scope.

### What Pull Does

- It reads the issue with its comments, parent, epic, sibling tasks (child tasks
  for an epic), linked issues and pull requests, and files. Links to other
  platforms and to pages such as a wiki are only recorded, never opened. It never writes to the tracker.
- After one confirmation it stores that context in the task or epic folder:
  `tracker-snapshot.md` holds summaries, comments included, and `tracker-files/`
  holds the downloaded files, at most 10 MB per file and 50 MB per pull. Files
  over a limit, or named like a credential file, are listed but not downloaded.
- Commit both with your work: uncommitted files block `/tdk-archive`. Tracker
  content and downloaded files then stay in your repo's git history, so check who
  can read the repo before you pull from a private tracker.
- Pull the same issue again to see what changed since the snapshot. The spec is
  never edited; you choose whether to refresh the snapshot or keep it.

### Automatic Sync

`/tdk-task-breakdown`, `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`,
`/tdk-implement`, `/tdk-review` and `/tdk-archive` end with
`Tracker: /tdk-tracker-sync <id>` when a declaration exists and the plugin is
installed. When the declaration clearly says "sync automatically", the skill
then runs the sync itself. Its report is written before the sync starts; this
ordering is best-effort, so run the sync yourself when you
need the full report first.

### Migrating From 1.x

- Rewrite the 1.x object block (`provider`, `access`, `target`, `auto`, ...) as
  one string. Until then `/tdk-tracker-sync` reports `tracker config invalid`.
- `tracker-sync.json` is no longer read; issues created by 1.x are found again
  by their `tdk-ref:` line. Commit or delete a leftover `tracker-sync.json`: it
  now blocks `/tdk-archive` like any other uncommitted file.
- Remove the 1.x `PreToolUse` hook (`tdk-tracker/hooks/hook-gateway.cjs`) in this
  order. First rerun the Claude install (`install --harness claude`), which drops
  it. Then refresh Codex: run `convert-flat --harness codex`, or delete
  `.specify/codex-plugins/` before `convert --all-plugins` and
  `install --harness codex`. Codex steps run before the Claude reinstall copy the
  old hook. If `install` stops with `Unmanaged duplicate hook exists for <event>`,
  a hand-copied hook duplicates one a plugin now declares: delete that entry under
  `<event>` in `.claude/settings.json` and rerun `install`.

## E2E UI Tests (Optional, Beta)

The optional `tdk-test-e2e` plugin (Beta) writes E2E UI viewpoints and test cases
for an implemented feature, runs them in a browser, and can record them as
tests. Install it with `--plugins tdk-test-e2e`, alone or with other optional
plugins. It needs a feature with at least one `done` phase; its files go to
`<specsRoot>/e2e/<ticket>/`.

The plugin installs nothing itself. Which browser driver it needs, how to set it
up, and what recording and re-running tests require are all in
[driver-setup.md](../../../../plugins/tdk-test-e2e/skills/tdk-test-e2e-run/references/driver-setup.md).
`--codegen` needs the evidence capabilities with an accessibility snapshot that
shows roles and names, plus reading an element's attribute by its snapshot
reference (to read test ids) and opening a session of its own that loads a
given storage state, and `@playwright/test` with its browsers installed
in `e2e_root`. No Playwright version rule applies to the driver.
When something is missing, the skills print what to install from that doc and
stop. Evidence mode opens a blank browser for each test case unless you name a
browser or profile. The skills never decide from a URL which environment it is:
check the base URL and its source that the run shows. Commands and flow: [Skills Guide](../skills-guide.md#e2e-ui-tests-opt-in-beta).

## Troubleshooting

| Problem | What to do |
|---|---|
| Bun install failed | Re-run `bash .specify/setup.sh`; if it still fails, install Bun manually from `https://bun.sh`. |
| Python not found | Re-run `bash .specify/setup.sh` in an interactive terminal to be offered an install, or install Python 3.8+ yourself and open a new terminal. |
| Python found but venv/ensurepip missing | Install `python3-venv` (Debian/Ubuntu) or your platform's equivalent, then re-run setup. |
| venv setup failed (exit N) | The reason is printed above the step results and can be mixed with output from other steps. Any previous `.venv` was kept, also when the run was interrupted: it is restored, or, when a locked file blocks that, left in `.venv.tdk-bak` for the next run to restore. Fix the error (often no access to PyPI) and re-run setup. |
| `python` command not found but `python3` or `py` works | The skills call `python`. Debian/Ubuntu: `sudo apt install python-is-python3`. Fedora: `sudo dnf install python-unversioned-command`. macOS: add `$(brew --prefix python)/libexec/bin` to PATH. Windows: re-run the installer with "Add python.exe to PATH", then open a new terminal. |
| PyYAML missing for `python` | Run `python -m pip install --user pyyaml`, or `sudo apt install python3-yaml`. `tdk-test-api-plan` needs it. |
| Command registration failed | Install Claude Code, then re-run setup. |
| `/tdk-` commands are not visible | Restart Claude Code from the project root after setup completes. |
| `tracker config invalid: <reason>` | `tracker` must be one non-empty string; rewrite a 1.x object block as shown in [Issue Tracker Sync](#issue-tracker-sync-optional). |
| `tracker: <name> is not available in this session` | Install or connect the skill, MCP server or CLI the declaration names, with its exact name. |
| No `Tracker:` line after a skill | `tracker` is missing from `.specify/.specify.json`, or `tdk-tracker` is not installed. |
