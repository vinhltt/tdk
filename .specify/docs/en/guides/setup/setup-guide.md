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

The optional `tdk-tracker` plugin pushes epics, seeds and specs to your issue
tracker with `/tdk-tracker-sync`, and starts a spec from one tracker issue with
`/tdk-tracker-pull`. Nothing happens until `.specify/.specify.json` has a
`tracker` block. Without the block, every TDK skill behaves as before and the
plugin's hook does nothing.

### Enable It

1. Add `tdk-tracker` to the optional plugins you install, for example
   `--plugins tdk-epic,tdk-tracker`. It depends only on `tdk-utils`, which the
   coupled base already includes.

   ```bash
   bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-epic,tdk-tracker --dry-run
   bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-epic,tdk-tracker --yes
   ```

2. Add a `tracker` block to `.specify/.specify.json` by hand.
   `.specify/.specify.json.example` has no `tracker` block on purpose; start
   from the example below.
3. Make a tracker transport available in the Claude Code session: the
   provider's MCP server or its CLI (see [Targets](#targets)). Sign in through
   that MCP server or CLI. TDK never reads, stores or prints a token.
4. Preview before the first write: `/tdk-tracker-sync <task-id> --dry-run`.

Example for GitHub, with status on a Projects board:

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

### Fields

| Field | Required | Default | Meaning |
|---|---|---|---|
| `provider` | yes | | `github`, `gitlab`, `jira`, `backlog` or `custom`. |
| `access` | yes | | Highest level TDK may use on the tracker: `readonly`, `comment` or `write`. See [Access Levels](#access-levels). |
| `target` | yes | | Where the issues live. The shape depends on `provider`; see [Targets](#targets). |
| `auto` | no | `false` | `true`: right after a skill prints `Tracker: /tdk-tracker-sync <id>`, sync runs without asking. Adopt proposals that need approval are skipped and listed in the summary. |
| `createAt` | no | `specify` | `specify`: a spec can get its issue at the first sync after `/tdk-specify`; open questions show in the issue until clarify resolves them. `clarify`: a spec gets its issue only after `/tdk-clarify`, or once it is `planned` or later. Epics and seeds are created at sync time either way. |
| `statusMap` | no | none | Maps a lifecycle status (`draft`, `ready`, `planned`, `in_progress`, `blocked`, `done`, `cancelled`, `archived`) to a board status name. Without it, sync never touches status. A status with no key is not moved. |
| `closeOn` | no | `[]` | Lifecycle statuses that close the issue. GitHub and GitLab only, and only at `write`. Sync never reopens an issue. |
| `ticketIsIssueKey` | no | `false` | Jira and Backlog only: GitHub and GitLab issue keys are numbers, which a task id never is. `true`: a task id equal to an existing issue key, for example `SAMPLE-123`, proposes adopting that issue instead of creating one. `/tdk-tracker-pull` then also uses the issue key as the task id when you give none. |
| `authoring` | no | none | `{ "epic": "...", "seed": "...", "spec": "..." }`: paths inside the project to your own issue templates. Without them, the default templates of the skill apply. |
| `recipe` | no | `null` | Path inside the project to a recipe that replaces the bundled one. Required for `custom`. See [Recipe Override: Copy And Own](#recipe-override-copy-and-own). |

The block holds no secret. A block that fails validation stops
`/tdk-tracker-sync` and `/tdk-tracker-pull` with
`tracker config invalid: <reason>`. The write guard checks less: while
`.specify/.specify.json` is not valid JSON, or the block's `provider`,
`access` or `target` is invalid, it blocks every tracker write and comment it
recognizes, for any provider, until the file is fixed. When only other fields
are invalid, the guard keeps enforcing `access` as usual.

### Targets

| Provider | `target` | Example | Transports, in order | Recipe |
|---|---|---|---|---|
| `github` | `repo`, optional `project` (`owner`, `number`) | `{ "repo": "sample-org/sample-repo" }` | A GitHub MCP server, then `gh` 2.46 or newer | Bundled |
| `gitlab` | `project`, optional `host` (default `gitlab.com`) | `{ "project": "sample-group/sample-project" }` | The official GitLab MCP server (GitLab 19.5 or newer), a community GitLab MCP server, then `glab` | Bundled, experimental |
| `jira` | `projectKey`, optional `site` | `{ "projectKey": "SAMPLE", "site": "sample.atlassian.net" }` | The Atlassian Rovo MCP server, `mcp-atlassian`, then `jira-cli`, which cannot create issues | Bundled, experimental |
| `backlog` | `space`, `projectKey` | `{ "space": "sample", "projectKey": "SAMPLE" }` | The Backlog MCP server only | Bundled, experimental |
| `custom` | any object | `{ "board": "sample" }` | Whatever your recipe says | Yours, through `recipe` |

The `gh`, `glab` and `jira-cli` transports also need `jq` on `PATH`: pull and
the managed block update save what they read through it, never retyped. A sync
at `write` access needs `jq` 1.6 or newer on every transport, MCP included: the
managed block update of every bundled recipe but Jira compares the description
it reads back with the one it wrote through `jq`, and one floor holds for every
recipe. Without it, a sync at `write` access, a dry run excepted, stops in
Preflight, before any write.

Through an MCP transport, titles, bodies and comments travel as tool
parameters that the agent copies from the redacted files and from the update's
`body.md`. What the tracker returns reaches a file the same way: a pull writes
`issue.json` from its read, and an update writes the description it reads to
`body.md` and the one it reads back to `after.md`. The bundled `splice` and a
`jq` comparison then work on those files, but no mechanical check makes the
copies match what the tracker sent byte for byte, as the redirects of a CLI
do, so on MCP that match depends on the agent. A pull through MCP and a later
re-pull through a CLI can therefore see the same issue as changed. The MCP
path is not yet verified against a live tracker. When the session has both,
the recipe still uses MCP first.

On GitHub, `statusMap` needs `target.project`, because status is the `Status`
field of the Projects board. Loading the config does not catch a missing one:
the recipe's Preflight stops every sync with
`statusMap needs tracker.target.project for github`, so add both together.

On Jira, set `site` before the first sync: it is part of the ledger identity,
so adding it once a ledger exists stops sync with `ledger-mismatch`.

### Minimum Permissions

The permission of the tracker account or token is the real limit. Grant only
what the access level needs:

- **GitHub:** `write` needs permission to create labels in the repository:
  `viewerPermission` `MODERATE`, `WRITE`, `MAINTAIN` or `ADMIN`. `TRIAGE` can
  apply labels but not create them. With `target.project`, add the project
  scope (`gh auth refresh -s project`): adding an issue to the board and
  setting its status both need it. `comment` and `readonly` need no more than
  reading the repository, and commenting on its issues for `comment`.
- **GitLab:** `write` needs the Planner role or higher in the project and a
  token with the `api` scope; `read_api` can only read.
- **Jira:** `write` needs the *Browse projects*, *Create issues* and *Edit
  issues* project permissions.
- **Backlog:** a role that can add issues and categories in the project. The
  recipe stops at the first permission error.

### Access Levels

| `access` | What sync may do |
|---|---|
| `readonly` | Nothing on the tracker. The preview still shows the plan, with each blocked action as `blocked: access readonly`. |
| `comment` | Comment on issues that already exist: adopted issues, issues matched through `ticketIsIssueKey`, and issues a pull started from. No create, no body edit, no status change, no close. A spec without an issue is reported `unlinked`. A content or status change becomes one comment, posted once. |
| `write` | Create issues, link parent and child, rewrite the managed block, set status (with `statusMap`), close (with `closeOn`) and comment. |

`/tdk-tracker-pull` works at every level, because it only reads the tracker.
`--access <level>` lowers the level for one run and refuses a raise.

### What Sync Does

- **Preview, then one confirmation.** A run you start yourself previews every
  action with its exact command or MCP tool call, then asks once for the whole
  batch. `--dry-run` stops after the preview and writes nothing.
- **Redaction.** Every title, managed block and comment is written to a
  temporary file first, in the provider's format, and the plugin's bundled
  `redact` command rewrites it before the preview. `redact` replaces
  credentials only: private key blocks, recognizable tokens (such as `ghp_…`),
  URLs that carry a password or a signature, and secret-named assignments
  whose value is a single credential-like token. It leaves paths, routes and
  hosts unchanged, so keep local machine paths out of composed text yourself.
  It runs only on text the skill composed (titles, managed blocks and
  comments), never on a body read from the tracker. The preview shows each
  file with its redaction count, and the summary gives the total, also on an
  auto run. The preview is what the tracker gets; at write time a recipe adds
  only its link lines, such as the checklist of child issues in a GitLab
  parent. Text outside the managed block is kept, with line endings folded to
  LF.
- **Code fences next to the managed block.** When sync cannot tell its block
  from text a person wrote, it skips the issue and reports
  `skipped: managed block markers are damaged` with the reason. A code fence
  that never closes, or one after a list item line or under raw HTML, can
  cause this. Fix the fence, then sync again:
  - close it, and indent its lines at least as far as the fence, the closing
    line included but no deeper;
  - put a blank line between a raw HTML line such as `<details>` and the
    fence;
  - move a fence that follows a list marker other than `1.` onto a line of
    its own;
  - take a fence out of an HTML comment or a `<pre>`, `<script>` or
    `<style>` block.

  The same rules hold for the spec text that sync puts inside its own block:
  a fence there that breaks them, or a marker line on GitHub or GitLab, skips
  the unit before anything is written. At `comment` access the text is posted
  as a comment and not checked.
- **Issues and links.** An epic gets one issue and each seed of its
  `tasks-breakdown.md` gets a child issue. A child spec promoted from a seed
  updates that seed's issue instead of creating one. A spec with
  `parent_spec` gets a child issue under its parent spec's issue. A spec
  started by `/tdk-tracker-pull` is linked to its source issue and never gets
  a new one.
- **Managed block.** TDK writes only the region between `<!-- tdk:begin -->`
  and `<!-- tdk:end -->` (Jira and Backlog use plain `tdk:begin` and
  `tdk:end` lines). Text outside the block stays yours. Edits inside the block
  are replaced at the next sync. Sync never changes an issue title after
  creating it.
- **Adopt.** An existing issue found by its `tdk:<ref>` label, by issue key, by
  a marker someone else wrote, or proposed by its title is adopted only after
  you approve it. A match by title (`match.by: title`) always needs approval.
  When you reject a title match, the preview shows the new issue sync would
  create for that unit instead, and asks one follow-up question about that
  create only. With `auto: true`, these adopts are skipped and listed.
- **Backfill.** `/tdk-tracker-sync --all` plans every epic and spec under the
  specs root, skips `archive/`, and stops on a legacy
  `tasks-breakdown/index.md`. It always previews first and asks once. When the
  tracker answers with a rate limit, the batch stops; rerun it later, and it
  continues from what was recorded.
- **Epic status.** With `statusMap`, an epic's status rolls up from its seeds.
  A seed without a child spec counts as not started, so the epic is `done` only
  when every seed has a child spec and every child is done, cancelled or
  archived. Until then the epic is `in_progress` once one child has started.
  A child whose `promoted_from` has the older form, without `#<slice_key>`,
  counts as started but fills no seed, so it keeps the epic `in_progress`
  until its `promoted_from` names `<epic-task-id>#<slice_key>`. A bare epic
  ticket there, such as `epic-001#avatar-upload-validation`, names the epic in
  the default folder.
- **Drift.** When someone moved a card on the board, sync reports `drift` and
  does not overwrite it. `--accept-drift` overwrites the card with the
  lifecycle status in that run.
- **Orphans.** A seed removed from `tasks-breakdown.md` is reported as
  `orphan`. Sync never closes or deletes it.
- **Legacy lineage.** A child spec with an older `promoted_from` value and no
  `parent_spec` stays `unlinked`; the preview suggests the
  `<epic-task-id>#<slice_key>` value to write. See
  [Promote Convention](../concepts/promote-convention.md).

### Ledger: `tracker-sync.json`

- Each synced feature directory holds `tracker-sync.json`: the provider, the
  target, and one entry per unit (`epic`, `seed:<slice_key>`, `spec`). A child
  spec promoted from a seed records in the epic's ledger, under its
  `seed:<slice_key>` entry.
- Commit the ledger with the spec, like `git-map.md`. Reruns find the issue
  through it instead of creating another one.
- Two branches that both synced may conflict in it. Resolve the conflict with
  an ordinary git merge that keeps the entries of both sides. Outside a merge,
  only the sync and pull skills write it.
- The ledger is bound to the provider and the place its issue numbers live in:
  the GitHub repository, the GitLab host and project, the Jira site and
  project key, or the Backlog space and project key. A ledger bound elsewhere
  stops sync before the preview; switching provider or that place for existing
  specs is not supported. The board is not part of it: adding
  `target.project` later, or changing the letter case of the GitHub
  repository, keeps every ledger valid.
- An uncommitted `tracker-sync.json` does not block `/tdk-archive`; it moves
  with the feature directory.

### Skills That Offer Sync

`/tdk-task-breakdown`, `/tdk-specify`, `/tdk-clarify`, `/tdk-plan`,
`/tdk-implement`, `/tdk-review` and `/tdk-archive` end with
`Tracker: /tdk-tracker-sync <id>` after their report, only when the `tracker`
block is valid with access `comment` or `write` and `tdk-tracker-sync` is
installed. `/tdk-archive` prints the archived id, `archive/<folder>/<id>`. With
`auto: true`, the skill then runs `/tdk-tracker-sync` as a separate skill.

Known limitation: with `auto: true` a skill can start the sync before its own
report reaches you, so the reply may lack the archived path, the git lines or
the `Next:` block. Headless `claude -p` runs showed this. When you need the
full report, keep `auto: false` and run `/tdk-tracker-sync <id>` yourself after
the skill ends.

With `auto: true` and an invalid block, these skills print no `Tracker:` line,
so automatic sync silently does not run. Run `/tdk-tracker-sync <id>` yourself
to see the error.

### Write Guard And Its Limits

The plugin adds a `PreToolUse` hook, `tracker-write-guard`. While a valid
`tracker` block exists, it blocks, for the whole session:

- tracker writes and comments above `access` made through the CLI or MCP
  server of the configured provider, including writes you ask the agent for
  directly. The CLI is `gh` for `github`, `glab` for `gitlab` and `jira` for
  `jira`; `backlog` has none, and `custom` covers all three. An MCP server
  counts when its name, split at every character that is not a letter or
  digit, has the provider's word as one of its parts, in any letter case:
  `github`, `gitlab`, `atlassian` or `jira` for `jira`, `backlog`, and any of
  them under `custom`. So `github-mcp` and `claude_ai_GitHub` count, while
  `githubmcp` and `JiraCloud` do not. With `github` at `comment`,
  `gh issue create` is blocked and `gh issue comment` passes;
- at `comment` or `write` on GitHub, a `gh` write or comment that names
  another repository through `-R`, a `GH_REPO` assignment in the command, a
  `github.com` URL or a `repos/<owner>/<repo>` API path;
- Edit, Write and MultiEdit calls on `.specify/.specify.json` that raise
  `access`, remove the `tracker` block, change `provider`, `target`, `recipe`,
  `authoring` or `auto`, or add `tracker-write-guard` to `hooks.disabled`.
  Lowering `access` and editing `statusMap`, `closeOn`, `createAt` or
  `ticketIsIssueKey` pass. Adding a first `tracker` block passes. An edit that
  would leave the file unparsable is blocked too, so make each change in one
  edit;
- Edit, Write and MultiEdit calls on files under `.claude/hooks/tdk-tracker/`,
  and on the project's `.claude/settings*.json` when they remove or change a
  guard hook entry or set `disableAllHooks` to `true`.

A block over `access` names the current level and how to change it.

Limits (the list is not complete):

- **`tracker.access` is not a security boundary.** The guard prevents
  accidental writes. The permission of the tracker account or token is the
  real limit.
- **Claude Code only.** Under Codex and OMP the hook is installed but does
  nothing, because their hook wrapper sets `TDK_HARNESS`.
- **Shell edits are not detected.** Changing `.specify/.specify.json`,
  `.claude/settings*.json` or files under `.claude/hooks/tdk-tracker/` through
  `sed`, `jq`, `rm` or any other shell command passes.
- **Only the project's settings are checked.** Settings files outside
  `<project root>/.claude/`, such as user settings, are not checked.
- **Plugin installs from the marketplace.** The hook file protection and the
  check of the guard's settings entries cover the `tdk-setup install` route,
  which copies the hook into `.claude/hooks/tdk-tracker/` and adds its entry to
  `.claude/settings.json`. When `tdk-tracker` is installed as a Claude Code
  plugin from the marketplace instead, neither applies. An edit that sets
  `disableAllHooks` to `true` is still blocked, but turning the plugin off
  through `enabledPlugins` removes the guard silently.
- **One config file.** The guard reads only
  `<project root>/.specify/.specify.json`, where the root is
  `CLAUDE_PROJECT_DIR` or else the working directory. It never searches parent
  directories; with no file there, it allows everything.
- **Repository confinement is narrow.** Only GitHub `gh` writes and comments
  that name a repository in one of the ways above are checked against
  `target.repo`. `GH_REPO` set in the session environment, a repository given
  as a plain argument (such as the destination of `gh issue transfer`),
  GraphQL mutations through `gh api graphql`, MCP tool calls, and commands that
  rely on the current checkout are not confined. GitLab, Jira and Backlog
  writes are not checked against the target.
- **Recognized commands only.** The guard knows `gh`, `glab` and `jira`, and
  MCP servers by the names above. Under `custom`, the CLI or MCP server of any
  other tracker is not guarded, and neither is a tracker MCP server registered
  under another name. A script or `curl` call to a tracker API passes, and so
  do some shell forms, such as a command inside `env -S '...'`, a command that
  `watch`, `find -exec` or `parallel` runs, a `gh` alias, a command name held
  in a variable, a one-line `function f { ...; }` body, and a shell that runs
  the output of another command (`echo '...' | sh`, `bash <(echo ...)`,
  `bash <<< "$(echo ...)"`).
- **Fail-open gateway.** When the hook files are missing or the hook gateway
  itself crashes, calls pass. Once a call is recognized as a tracker write, an
  error while reading the config blocks it.
- **Turning it off.** Add `"tracker-write-guard"` to `hooks.disabled` in
  `.specify/.specify.json` by hand. The guard then enforces nothing, including
  the protected edits above.

Other limits:

- **Pull an issue into one task only.** `/tdk-tracker-pull` reads the TDK
  managed block an issue already holds before it asks for a task id. For a
  seed issue that sync created, it stops and tells you to start from that seed
  (its `Seed ref:` line) instead. For an issue that sync manages from a task,
  it uses that task when you give no task id and prints
  `tracker: using task id <task> from the issue's TDK block`, so a re-pull
  needs no task id; a different task id you give stops it and tells you to
  open the managed task instead. It trusts the block only when that task's
  ledger links the issue. A block it does not link, such as one a clone copied
  from another issue, makes it print
  `tracker: <issue-ref> carries a TDK block for <task> that this project does not link to this issue; treating the issue as untracked`
  and pull the issue as one without a block. An epic's task is never pulled into. Before
  sync writes a block to a pulled issue, nothing detects the same issue
  pulled into two task ids; both specs would then update the same managed
  block.
- **Temporary files.** Sync and pull keep their temporary files (lookups,
  ledger entries, issue content) in a run directory made with `mktemp -d`,
  outside the project. When Claude Code is not in auto mode, it may ask
  permission to write there.

### Experimental Providers

The GitLab, Jira and Nulab Backlog recipes are experimental: they ship with
contract tests but are not verified against a live tracker. Preflight and
every preview line print `experimental`. Known gaps:

- **GitLab:** every tier uses the Free model. Parent and child are both
  issues, joined by a `relates_to` link, a `tdk-parent:<ref>` label and a
  checklist line in the parent's managed block. Group epics are not used.
  Status is a set of labels named by `statusMap`, not the native work-item
  status.
- **Jira:** the hierarchy is the `parent` field and status moves through one
  workflow transition; a target that needs more than one transition is
  reported, never chained. Every update rewrites the whole description, so
  rich content outside the managed block makes sync skip that issue.
- **Backlog:** MCP only, with no CLI fallback. The MCP server may not list
  statuses; a `statusMap` name it cannot resolve prints
  `status unsupported via MCP: <name>` and the rest still syncs.

### Recipe Override: Copy And Own

`tracker.recipe` replaces the bundled recipe of any provider and is required
for `custom`. To adapt a bundled recipe, copy it from
`.specify/plugins/tdk-tracker/skills/tdk-tracker-sync/references/providers/<provider>.md`
to a path inside the project, edit the copy, and point `tracker.recipe` at it.

This is copy and own: TDK updates never touch your copy, and fixes to the
bundled recipe do not reach it. Review your copy after each TDK update. Keep
the section headings the sync skill reads (`## Preflight`, `## Lookup`,
`## Capture ref`, `## Create`, `## Link parent and child`, `## Read issue`,
`## Update managed block`, `## Status`, `## Comment`, `## Close`), and keep its
safety rules: content travels in files or structured MCP parameters, never on
a command line. The same applies to your own `authoring` templates.

A recipe and an `authoring` template are instructions the agent carries out, so
review every change to them as you review code. The write guard protects the
paths in `.specify/.specify.json`, not the content of the files they name.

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
| `tracker: not configured` | Add a `tracker` block to `.specify/.specify.json`; see [Issue Tracker Sync](#issue-tracker-sync-optional). |
| `tracker config invalid: <reason>` | Fix the `tracker` block by hand. Until then the `Tracker:` line does not appear. When the file is not valid JSON, or the block's `provider`, `access` or `target` is invalid, the write guard also blocks tracker writes and comments; its own block message names the reason. |
| `Blocked tracker write` or `Blocked tracker comment` | The call needs more than `tracker.access` allows. Lower what you ask for, or raise `access` in `.specify/.specify.json` by hand. With `outside tracker target`, the command names a repository other than `target.repo`; with `tracker config invalid`, fix the block first. |
| No `Tracker:` line after a skill | The `tracker` block is missing or invalid, `access` is `readonly`, or `tdk-tracker` is not installed. |
