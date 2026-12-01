# Tracker action plan contract

`scripts/tracker-action-plan.js` is the deterministic core of tracker sync. It reads the repository, never the tracker:
the agent runs the tracker lookups and writes, and passes what it saw back through files. The bundle needs only `bun`
(`bun --no-install <skill-root>/scripts/tracker-action-plan.js <command> ...`); the TypeScript sources next to it are
the reviewable form.

Stdout is always one JSON document with `"schema": 1`, except for `--help` (see below). A deterministic stop prints
`{"schema":1,"stop":{"code","message",...}}` and exits 1. Flags are strict: an unknown flag, or a flag that does not
belong to the command, is an `invalid-argument` stop. The tracker config comes from the `tracker` block of
`<project-root>/.specify/.specify.json`; the script never reads credentials and never prints a token.

## Commands

### `plan --project-root <dir> (--id <task-id> | --all) [--access <level>] [--observed <file> --expect-hash <h>] [--accept-drift] [--force]`

Two passes over the same inputs. `--all` replaces `--id` (the two cannot be combined; one is required) and plans every
epic and spec under the specs root in one plan, with one `plan_hash`.

- **Scan.** Every `<specs-root>/<folder>/<ticket>` that holds `tasks-breakdown.md` (an epic), `spec.md`, or a legacy
  `tasks-breakdown/index.md`, in sorted order. `archive/` is skipped, at the top and as a ticket name; names starting
  with `.` are skipped. Each directory goes through the same resolution as `--id`, so a legacy layout stops the run with
  `legacy-layout` and a path that resolves outside the project root (a symlink) stops it with `path-outside-workspace`.
- **Merge.** A unit that several tasks yield (a prerequisite epic, a parent spec, a seed that a child spec was promoted
  from) appears once: the spec-backed unit beats the manifest seed, and a real unit beats a prerequisite copy.
- **Order.** Epics, then seeds without a spec, then specs and spec-backed seeds; a unit always follows the unit it hangs
  under (its `parent`). Orphan actions of every epic come last.
- An empty workspace plans nothing: `units: []`, then `actions: []`.

**Pass 1** (no `--observed`) returns `phase: "lookup"`:

```json
{
  "schema": 1, "phase": "lookup", "plan_hash": "<sha256>", "access": "write",
  "accept_drift": false, "force": false,
  "recipe": { "path": "<abs>", "experimental": false, "source": "provider" },
  "authoring": { "epic": "<abs>" },
  "units": [ { "unit": ".specify/feature/x:spec", "key": "spec", "kind": "spec", "ref": "feature/x", "taskId": "feature/x",
               "title": "...", "artifact": ".specify/feature/x/spec.md", "sourceHash": "<sha256>",
               "ledgerDir": ".specify/feature/x", "parent": { "unit": "...", "key": "epic", "ledgerDir": "..." },
               "prerequisite": false, "unlinked": "<guidance, only when set>" } ],
  "lookups": [ { "id": "find:<unit>", "unit": "<unit>", "kind": "find",
                 "by": [ { "by": "label", "value": "tdk:<ref>" }, { "by": "marker", "value": "tdk-ref: <ref>" },
                         { "by": "key", "value": "<ticket>" } ] },
               { "id": "status:<unit>", "unit": "<unit>", "kind": "status", "by": [ { "by": "id", "value": "<issue id>" } ] } ]
}
```

- A `find` lookup exists for every unit that has no ledger entry and whose action is not already decided from files
  (`unlinked` and `link-source` units need no tracker search). Criteria: the label `tdk:<ref>`, one `tdk-ref:` marker
  per distinct value of `ref` and of the raw `promoted_from`, and the ticket as issue key when `ticketIsIssueKey`.
- `title_candidates` (pass 1 only, not part of `plan_hash`) lists `unit` and `title` of every unit that has a `find`
  lookup. The script never matches by title: for a unit whose `find` lookup is `not-found`, the agent may search the
  tracker by that title, and report one issue it judges the same work as a match `by: title`.
- A `status` lookup exists for every linked unit when `statusMap` is configured. Pass 2 requires it for a unit whose
  lifecycle status has a `statusMap` key; see Status, drift and close.
- `ref` is `<task-id>` for epics and specs, and `<epic-task-id>#<slice_key>` for seeds.
- `ledgerDir` is the project-relative feature directory whose ledger holds the unit's entry. It is the value to pass
  as `record --feature-dir`. A child spec promoted from an epic seed records into the epic's directory.
- `plan_hash` is the sha256 of the canonical JSON (sorted keys) of: the config fields that decide actions, every unit
  with its source hash, the ledger entries of every involved ledger, the lookups, the lifecycle status of every unit
  (an epic's rolled-up one included), the effective access, `--force` and `--accept-drift`. It contains no timestamps and does not include `--observed` or `--expect-hash`.

**Pass 2** (`--observed <file> --expect-hash <plan_hash>`, both required together) recomputes everything and returns
`phase: "actions"`:

```json
{
  "schema": 1, "phase": "actions", "plan_hash": "<sha256>", "access": "write", "recipe": {}, "authoring": {},
  "actions": [ { "kind": "create", "unit": "...", "ref": "...", "key": "spec", "ledger_dir": ".specify/feature/x",
                 "reason": "...", "source_hash": "<sha256>", "needs_approval": false,
                 "match": { "by": "label", "id": "...", "url": "..." }, "candidates": [],
                 "parent": { "unit": "...", "key": "epic", "ledger_dir": "...", "id": "<only when already linked>" },
                 "source_issue_url": "<link-source only>", "guidance": "<unlinked and drift only>",
                 "lifecycle": "<status, comment, drift, close>", "status_name": "<board status the lifecycle maps to>",
                 "observed_status": "<status the lookup saw>", "last_status_set": "<drift only>", "record_only": true,
                 "comment_for": "update | status", "comment_body": "<status comment only>",
                 "record_field": "<ledger field to set>", "record_value": "<its value, when the plan knows it>",
                 "marker_via": "comment", "blocked_kind": "<kind the access level replaced>" } ]
}
```

Actions come in unit order: epic before its seeds and children, a parent spec before its child, orphans last. A linked
unit's content action (`update`, `link`, `skip`) is followed by its `status` or `drift` action, then its `close` action.

Field spelling differs by pass: pass-1 units use camelCase (`taskId`, `sourceHash`, `ledgerDir`), pass-2 actions use
snake_case (`ledger_dir`, `source_hash`, `needs_approval`). Join an action to its unit by `unit`, and read each field
in the spelling of the document it comes from.

#### Observation file

```json
{ "lookups": { "<lookup id>": { "state": "found | not-found | error",
  "matches": [ { "id": "...", "url": "...", "by": "label | marker | key | title", "author_is_self": true } ],
  "status": "<current status name>", "error": "<detail>" } } }
```

`author_is_self` is true only when the matching issue was authored by the identity the agent is using. Every match
`id` and `url` must belong to the configured target. A `status` lookup is `found` with `status` when the issue is on the
board, `not-found` when it is not, and `error` on any failure.

#### Action kinds

| Kind | When |
|---|---|
| `create` | No ledger entry, the lookup is `not-found`, and `createAt` allows it. |
| `relink` | No ledger entry and exactly one issue found, by `marker`, with `author_is_self: true`: recovers a crash between create and record. No approval. |
| `adopt` | No ledger entry and any other match (label, key, title, or a marker not authored by self). `needs_approval: true`, always; `match` is the strongest match (label, then key, then marker, then title) and a match `by: title` is the agent's proposal, never a `relink`; `candidates` lists all issues when more than one. Adopt writes only the marker and the ledger. |
| `link` | Ledger entry has `parent_id` but no `linked_at`. |
| `link-source` | No ledger entry and the spec `input:` has a `Source issue: <url>` line: record that issue, never create one. |
| `unlinked` | `promoted_from` that is not `<epic-task-id>#<slice_key>` and no `parent_spec`, or a lineage that cannot be resolved; also a `create` at `comment` access. `guidance` says what to fix. Never `create`. |
| `update` | Linked and `source_hash` differs from `last_push_hash`. `--force` emits `update` for every linked unit and never `create` for a unit that has an entry. |
| `skip` | `unchanged`; `create-at` (spec not clarified or planned yet); `child-owned` (the seed has a `child_spec`, so the child spec pushes its issue); `access comment` or `access readonly` (the action needs more access; `blocked_kind` names it); a failed status lookup. |
| `orphan` | The ledger has a `seed:<slice_key>` key that is no longer a row of the manifest. Epic plans only. |
| `status` | A linked unit's lifecycle status maps through `statusMap` to a board status that differs from the one seen. `record_field` is `last_status_set`; the value is the status read back after the set. With `record_only: true` the board already shows the target: write nothing and record `record_value` as `last_status_set`. |
| `drift` | The board status differs from both `last_status_set` and the target. Nothing is overwritten; `guidance` names `--accept-drift`. |
| `close` | The lifecycle status is in `closeOn`, the provider is github or gitlab, and the entry has no `closed_at`. Emitted at `write` access only; never reopens. `record_field` is `closed_at`. |
| `comment` | Only at `comment` access: an `update` or `status` turned into a comment. `comment_for` is `update` (the changed content) or `status` (post `comment_body`). `record_field` and `record_value` give the ledger field and value to record, so a rerun with no change emits nothing. |

An entry with `direction: pull` follows the normal linked rules: a spec created by pull never yields `create`, but
`update` is emitted when `source_hash` differs from `last_push_hash` (absent counts as different), because sync updates
the managed block of the source issue at write access.

`child_spec` is informational and can be stale after a child is archived; lineage and rollup resolve children by
`promoted_from`, not by `child_spec`.

#### Status, drift and close

Only linked units (a ledger entry exists) get these actions.

- **Lifecycle status of a unit.** A spec, and a seed promoted to a spec, take the status `tdk-status` derives for that
  spec (archived specs included). An epic rolls up its children and its manifest: a manifest row with no promoted child counts as not started. The
  epic is `done` only when no row is unstarted, it has at least one child and every child is `done`, `archived` or
  `cancelled` (so an epic whose children are all `cancelled` is `done`); otherwise `in_progress` when a child is
  `planned`, `in_progress`, `blocked`, `done` or `archived`; otherwise no status. A seed without a spec of its own takes
  the status of its sole promoted child and has none until then. Children are the specs, active or under `archive/`,
  whose `promoted_from` names the epic (`<epic task id or ticket>#<slice_key>`, or the bare epic id of the older form).
  The epic part is resolved the way lineage resolves it, so a bare ticket is the epic in the default folder and a
  foldered value is the epic of that folder. A child of the older form (no `#<slice_key>`) counts as started and as
  finished or not by its own lifecycle, but it fills no manifest row: while a row has no `#<slice_key>` child the epic
  stays `in_progress`, until that child's `promoted_from` is changed to `<epic task id>#<slice_key>`.
- **Target.** Without `statusMap`, or without a key for the unit's lifecycle status, no status action exists. Otherwise
  the target is the mapped board status name.
- **Observation.** The unit's `status` lookup must be present (a missing one is `observation-missing`). `error`: no
  status action, a `skip` carries the failure. `not-found`, or `found` without `status`: the board status is unknown, so
  no drift is possible.
- **Rules.** Board status equal to the target: no action when `last_status_set` already equals it, else `status` with
  `record_only`. Board status different from the target and from `last_status_set` (which must exist): `drift`.
  Otherwise `status`. `--accept-drift` treats the board status seen as `last_status_set`.
- **Comment access.** `status` becomes a `comment` with `comment_body`
  ``TDK: `<ref>` moved to `<lifecycle>`; suggested board status '<name>'.``, posted once per lifecycle status
  (`last_status_commented`); `update` becomes a `comment` once per `source_hash` (`last_comment_hash`).

#### Access filtering

Pass 2 derives every action as if access were `write`, then filters by the effective access.

| Action | `write` | `comment` | `readonly` |
|---|---|---|---|
| `create` | kept | `unlinked` | `skip` |
| `update` | kept | `comment`, or `skip` when already posted | `skip` |
| `status` | kept | `comment`, or `skip` when already posted | `skip` |
| `status` with `record_only` | kept | kept | kept |
| `link`, `close` | kept | `skip` | `skip` |
| `adopt` | kept | kept with `marker_via: comment` | `skip` |
| `relink` | kept | kept | kept |
| `link-source`, `drift`, `unlinked`, `skip`, `orphan` | kept | kept | kept |

A `skip` made by the filter has reason `access comment` or `access readonly` and `blocked_kind` set. A `skip` whose
reason starts with `unchanged` (a comment already posted) is not an error. `relink`, `link-source` and a `record_only`
status write only the ledger, so they pass at every level.

#### `--help`

`plan --help`, `record --help`, `pull-seed --help`, `redact --help` and `splice --help` (and `--help` alone) print the usage as plain text and exit 0;
nothing else is read or run.

#### Lineage (spec units, first match wins)

1. `promoted_from` is `<epic-task-id>#<slice_key>`: the unit is `seed:<slice_key>` in the epic's ledger; the epic is
   included as a prerequisite unit when it has no entry. If the epic or slice cannot be resolved, the action is `unlinked`.
2. `parent_spec` present: unit `spec` in its own ledger, child of the parent spec's issue. A legacy `promoted_from`
   beside it is ignored. A parent with no entry is included as a prerequisite unit, with its own lineage.
3. `promoted_from` present and neither of the above: `unlinked`.
4. Otherwise a standalone `spec`.

An epic directory (one with `tasks-breakdown.md`) yields an `epic` unit and one `seed:<slice_key>` unit per row of its
`## Child Spec Seeds` table; files not in the table are ignored. A row whose seed file cell is empty is still a seed unit; its source hash comes from the row alone. A `tasks-breakdown/index.md` is the legacy layout.

#### Source hash

sha256 of the canonical JSON of the extracted parts, each with CRLF folded to LF and every line trimmed. HTML comments
are dropped from sections.

- spec: `path` (project-relative POSIX path of `spec.md`), `title` (frontmatter `title`, else the H1), `summary` (body of
  the `Problem Statement` section), `criteria` (every line that defines an `SC-<n>` criterion), `questions` (body of
  the `Unresolved Questions` section).
- seed: `row` (the manifest table row, cells joined) and `summary` (the seed file H1 plus its `## Boundary` section).
- epic: `path`, `title` and `summary`, taken from the first existing of `epic-prd/prd.md`, `epic-prd.md`,
  `tasks-breakdown.md`: the H1 and the text between it and the first `##` heading.

The path stays in the hash on purpose: archiving moves a feature directory, the artifact link in the issue changes,
and one `update` is the correct result.

The bundle inlines shared TDK modules (including commander, whose parser never runs) and zod and yaml at pinned
versions; it needs only `bun` at runtime.

#### `createAt: "specify"` (default)

Every unit is created at sync time, whatever its quality gate.

#### `createAt: "clarify"`

A spec unit is created only when the quality gate source is `tdk-clarify` (the `Source` row of
`## Specification Quality Gate`; a missing or broken gate counts as not clarified) or the derived lifecycle status is
`planned` or later. Otherwise the action is `skip` with reason `create-at`. Epic and seed units are created at sync time.

#### Recipe and authoring paths

`tracker.recipe` must resolve inside the project root after realpath and overrides every provider; `custom` without it
stops. Otherwise `recipe.path` is `<skill-root>/references/providers/<provider>.md`, with `experimental: true` for
gitlab, jira and backlog. `tracker.authoring.*` follow the same inside-project rule and may not name a dotenv file.

### `record --project-root <dir> --feature-dir <rel> --key <key> --entry <file> [--replace]`

Writes one entry of `<feature-dir>/tracker-sync.json`. Order: acquire the ledger lock, re-read the ledger,
compare-and-set, merge exactly that key, write atomically. A key that exists with a different `id` stops with
`ledger-key-conflict` unless `--replace`. A missing ledger is created with mode 0644 from the configured provider and
target. `--entry` is a JSON file holding one ledger entry (below). Keys are `epic`, `spec` or `seed:<slice_key>`.

```json
{ "schema": 1, "recorded": { "key": "spec", "id": "...", "replaced": false }, "ledger": ".specify/feature/x/tracker-sync.json" }
```

Internal detail, not used by `/tdk-tracker-sync`: the lock is a directory under the OS temp dir named from the sha256 of
the ledger's real path, with `metadata.json` (pid, host, start time, nonce). Waiters poll for up to 15 seconds; a lock
is stale, and broken, when its owner pid is dead on this host or it is older than 30 seconds. It is never inside the
feature directory. A stale lock that cannot be removed (another user owns it, or the platform refuses the rename) does not
spin: the wait ends at the deadline with `ledger-locked`. A lock is released only when its metadata still carries the
releasing process's nonce. `--feature-dir` must resolve inside the specs root. A `tracker-sync.json.tmp-*` file older
than 60 seconds, left by a writer that died before the rename, is removed under the lock.

### `pull-seed --project-root <dir> --issue <file> [--with-comments] [--diff-against <task-id>]`

Used by `/tdk-tracker-pull`, not by `/tdk-tracker-sync`. The pull skill calls this bundle from its sibling skill folder.

`--issue` is `{ "url", "id", "title", "body", "labels"?, "type"?, "is_pr"?, "comments"?: [ { "author", "body" } ] }`;
`id` and `url` must belong to the target. `body` and `type` may be `null` (`body` then reads as an empty string).
`is_pr: true` stops with `issue-is-pull-request`. Output:

```json
{ "schema": 1, "seed": "...", "source_issue_url": "...", "last_pull_hash": "<sha256 of seed>", "epic_like": false,
  "managed_ref": null, "diff": ["  same", "- old", "+ new"], "changed": true }
```

`managed_ref` is the value of the `tdk-ref: <ref>` line inside a TDK managed block of the raw body, read before the block
is stripped; the block is found as `splice` finds it (see its marker rules), and the first block wins. A plain marker line
is matched with whitespace and the characters `\`, `[`, `]`, `*` and `_` removed, ignoring case (a tracker may escape
or wrap them); the value of the `tdk-ref:` line has its `\` escapes removed before the `:` is located, and emphasis around it is stripped (`*` at either end; `_` only when it wraps both ends, so a ref such as `feature/sample_` keeps its `_`; when the whole line opens with `_`, as in `_tdk-ref: feature/sample-1_`, the closing `_` is dropped; emphasis on the label alone, as in `_tdk-ref:_ feature/sample_`, closes before the value, which keeps its `_`). It is `null` when the body has no managed block or the block has no such line, and a `tdk-ref:` line
outside a block does not count. A non-null value means TDK created or syncs that issue from `<ref>`. `url` must be a
single-line `http://` or `https://` URL.

`diff` and `changed` appear only with `--diff-against`, compared with the spec's frontmatter `input:`: the
`User description: "…"` wrapper that `/tdk-specify` adds is removed, and `changed` compares both sides after every
whitespace run is collapsed to one space (YAML folding changes newlines). `diff` is for display; when `changed` is
false it shows no difference. A caller that holds a stored `last_pull_hash` decides "changed" by comparing it with this
run's `last_pull_hash`. `epic_like` is
true when `type` or a label equals `epic`, case-insensitively. The seed is the title, the body, and (with
`--with-comments`) the comments, then one final line `Source issue: <url>`. In order: fold CRLF, strip HTML comments
(repeatedly until the text stops changing: closed comments, then a `<!--` that never closes together with everything after it, then any stray `-->`) and invisible characters (soft hyphen, zero-width and
bidi controls U+200B-U+200F, U+202A-U+202E, U+2060-U+2064, U+2066-U+2069, U+FEFF, and the Unicode tag block
U+E0000-U+E007F); redact with the handoff detectors; wrap every whitespace-delimited token that
starts with `-` and a letter in backticks, so `/tdk-specify` finds no standalone `--fast` or `--interview`; wrap every
line that starts with `Source issue:` or `Seed ref:` in backticks, so the appended source line is the only one; append
the source line. Readers of a spec's `input:` take the last `Source issue:` line.

### `redact --project-root <dir> --file <path>`

Used by `/tdk-tracker-sync` on each title, managed block or comment file the skill composed, before the preview; never
on a body read from the tracker, because the user's own text outside the managed block is not rewritten. `<path>`
must resolve under the OS temp directory (the file the agent made with `mktemp`); a path outside it, or a missing path,
is refused with `path-outside-workspace` or `path-not-found`. The file is overwritten in place, so a file of the project
is rewritten only when the project root itself is under the OS temp directory. The command prints the number of
replacements. Text with nothing to redact is left byte for byte.

`redact` replaces credentials only: private key blocks, recognizable tokens (such as `ghp_…`), URLs that carry a password or a signature, and secret-named assignments whose value is a single credential-like token. It leaves paths, routes and hosts unchanged, so keep local machine paths out of composed text yourself. It runs only on text the skill composed (titles, managed blocks and comments), never on a body read from the tracker.

It has its own short list of credential patterns and never restores anything: each rule replaces the credential and
nothing around it. A token is replaced wherever it stands, also inside a code span, a quoted string, a path or a URL. A
secret-named assignment is one whose key ends in a secret word (`password`, `passwd`, `secret`, `token`, `credential`,
`credentials`, `authorization`, `api_key`, `api-key`, `apikey`, `…_key`, `…-key`, `….key`, camelCase `…Key`, or `key`
after `api`, `access`, `secret` or `private`); `_` or `**` around the key is ignored. Its value never extends past its
line, past the closing backtick, `"` or `'` of the quoted span the key sits in (a `'` between two letters is an
apostrophe, not a quote), or, in a table row, past the next `|`. After a single `=` (not `==`, `=>` or `=~`), the first
token, which ends at a space, a quote, `;`, `&` or `,`, is replaced when it has a digit or a symbol other than `-`, `_`
and `.`. After `:`, an unquoted value is replaced only when it is the single token left on the line (or alone on the next
line), is at least 8 characters, and has both a letter and a digit; a quoted value is replaced when it has a letter and
a digit or symbol, whatever follows it. Placeholders (`<…>`, `$VAR`, `{…}`, `${…}`), paths, URLs, index expressions
(`process.env[name]`) and values that open a bracket without closing it are never assignment values. The separator is
`=`, `:=` (Makefile) or `:`, and the quotes around the key or the value may be escaped (`\"password\":\"…\"` or
`API_KEY=\"…\"` inside a shell string or a JSON string): an escaped quote never ends the string around it. A key
inside a string nested with escaped quotes (`'echo \"password: …\"'`, `sh -c "curl -H \"…\""`) sits in that inner
string: its value ends where the run of `\` before the next escaped quote of that kind starts, so those backslashes stay as
written. After an
`authorization` key the first word may be a scheme, `Bearer`, `Basic` or `Token`; it is
read after the opening quote of a quoted value (`"Bearer abc123def456ghi"`, `'Bearer …'`, a backtick value) and kept
as written, and the token after it is the value. After `Basic`, a base64 token of at least 8 characters
(`[A-Za-z0-9+/]`, up to two `=`) is a credential even with no digit. After `Bearer` or `Token`, the ordinary value rule
applies, so a token of letters only stays (`YOUR_TOKEN`), and `<token>`, `${TOKEN}` and `token` stay too. A URL is
replaced when a pair of its query or of its fragment (`#access_token=…&token_type=bearer`) has a secret name and a
value that passes the `:` rule. A query name is secret by the same suffix rule as a key (`…_token`, `…_secret`,
`…_key`, `password`, `credential`, `authorization`, `api_key`), plus `sig`, `signature` and `auth`. `pull-seed`
keeps every category. A `[REDACTED:<kind>]` marker the author wrote is kept as written and is not counted. The private
key blocks it replaces include the PGP form, which the shared detector does not.

Accepted residue, on purpose. The run report counts replacements, so the second list is visible and the first is not.

Kept, though it may be a secret:

- `Password: hunter2sample (staging)`, `set password: hunter2sample then login`, `api_key: "abc 123"`,
  `password: hunter2sample # staging`: an unquoted value after `:` must be the only token on the line.
- `password: correcthorsebattery`, `password=changeme`, `Password: 12345678`: letters only, or digits only.
- `token: abc-123`, `api_key: tiny-fake`, `export DATABASE_PASSWORD=another-fake-value`, `token: 123456`,
  `password: P@ss!word#x`: too short or too plain after `:`; only `-`, `_`, `.` as symbols after `=`.
- `| password | hunter2sample |`, `--password hunter2sample`, `token:abc12345xyz`, `` `DB_PASSWORD`: Sup3rS3cret9 ``: no
  separator and key the rule reads.
- `token:` then a blank line, then the value: the value is read only on the line right after.
- `Authorization: Bearer abcdefghijklmnopqrst`, `Authorization: Token abcdefghijklmnopqrst`,
  `Authorization: Bearer abc123def456ghi (staging)`: a token of letters only after `Bearer` or `Token`, or a scheme
  value followed by more words.

The tests generate every combination of key quoting (none, `"`, `'`, escaped `\"`), separator, value quoting (none, `"`,
`'`, backtick, escaped `\"` and `\'`), scheme, value class, key name and carrier (bare line, code span, table cell, JSON
object, JS headers object, `curl -H` with either outer quote, `curl -d`, a `curl -H` string with escaped quotes inside
inline code or `sh -c`, URL query and fragment, prose, CRLF lines,
quote and emphasis markup, and lines that hold a second secret). Every case ends with the value gone, a
placeholder or a non-secret key left as written, or one of these four accepted classes, each kept as written and not
counted:

- `letters-only`: a value of letters only reads as a word or a placeholder (`YOUR_TOKEN`); only a base64 token of 8 or
  more characters after `Basic` is a credential.
- `colon-without-space`: `key:value` with no space and no quote has no separator the rule reads.
- `colon-then-prose`: after `: ` an unquoted value must be the only token left on its line, or more words after it make
  the line prose.
- `carrier-quote-reuse`: a key or value quoted with the quote of the string around it, so the carrier quote closes the
  span.

Replaced, though it is not a secret:

- `Secret: AES-256-GCM`, `Token: JWT-RS256`, `sort_key=created_at2`, `token=v2`: a secret-named key with a value that
  has a letter and a digit (or a digit after `=`).
- `"token": "opaque/JWT"`, `token: "v2"`: a quoted JSON value with a letter and a symbol or a digit.
- `const token = getToken();`, `secret = secrets.token_hex(32)`: a function call after `=` counts as a value with a
  symbol.
- `https://sample.com/x?next_token=abc123def456`: a pagination cursor, because a query name ending in `_token` is secret.
- `Authorization: Basic PLACEHOLDER`, `Authorization: Basic username`, `Authorization: Basic CREDENTIALS`: a word of 8
  or more characters after `Basic` is read as a base64 credential.
- A private key header with no end line: the block runs to the end of the text, like the shared detector.

```json
{ "schema": 1, "redactions": 2 }
```

Stop codes are the existing ones: `not-configured` and `config-invalid` (the tracker config is loaded before any
command runs), `invalid-argument` (missing `--file`, or a flag that does not belong to `redact`),
`path-outside-workspace`, `path-not-found`.

### `splice --project-root <dir> --body <path> (--block <path> [--keep-checklist] | --checklist-item <#n>)`

Puts the managed block into an issue body without the agent editing the body by hand. `--body` and `--block` use the
same path guard as `redact --file`: they must resolve under the OS temp directory. `--body` is read with CRLF and lone CR
folded to LF and rewritten only when the result differs from what it holds; `--block` is only read, never written, so
the file that `redact` rewrote and the preview showed is the text that is sent. The text outside the block is kept, with
line endings folded to LF.

Marker rules, shared by `splice`, `managed_ref` and the seed that `pull-seed` builds:

- A marker counts only alone on its line, indented at most 3 spaces and not with a tab (a deeper indent is an indented
  code block, which is text). An HTML marker (`<!-- tdk:begin -->`, `<!-- tdk:end -->`) may have spaces or tabs after
  it, and one `\` right before `<!--`, which a replace removes with the line. A marker that shares its line with other
  text (a sentence that quotes it in a code span), `&lt;!-- tdk:begin --&gt;` and a list item `- tdk:begin` are text,
  not damage.
- A marker inside fenced code is text, and so are the fence lines. Leading tabs count as indent up to the next multiple
  of 4 columns, one BOM at the start of the body is ignored, and a blank line holds only spaces and tabs (a line of
  only a no-break space, a form feed or another space character is not blank).
  - Before the first list item line of the body (a line shaped as a bullet `-`, `*`, `+` or an ordered marker such as
    `1.` or `1)`, at any indent, followed by a space, a tab or the line end, inside fenced code or not), a fence opens
    on a line of at least 3 backticks or 3 tildes indented at most 3 columns (a backtick fence's info string holds no
    backtick). It closes on a line that holds only the same character, at least as many times as the opener, and
    optional trailing whitespace, indented at most 3 columns. An unclosed fence runs to the end of the body.
  - From the first list item line on, a fence line at any indent opens a fence, also after list item markers on the
    same line, and the next closing line at any indent closes it. Such a fence is confirmed only when no non-blank line
    after its opener, its closer included, is indented less than its fence column (the column where the backticks or
    tildes start), the closer is indented at most that column or 3 columns, whichever is more, and every ordered
    marker before the fence on its line is `1`.
  - A fence cannot be trusted when, after a list item line, it is not confirmed or never closes, or when it opens where
    a raw HTML block may hold the line. That is after a line whose first character, past any spaces and any `>`, `-`,
    `+`, `*` or ordered markers, is `<`, up to the next blank line, or inside a comment, `<pre>`, `<script>`, `<style>`,
    `<textarea>`, `<?` or `<!` block that has not ended yet. Such a block that ends on the line it starts on holds
    nothing after it; a marker line is one. List items and raw HTML change where a fence ends in ways a line-by-line
    reader cannot follow. Every marker line after the opener of such a fence counts, so `splice` stops with
    `markers-damaged` and writes nothing, while `pull-seed` and `managed_ref` read those lines as markers.
- The marker form follows `tracker.provider`. `github` and `gitlab`: the HTML-comment form only. `jira` and `backlog`:
  the plain lines `tdk:begin` and `tdk:end` only, matched with whitespace and `\`, `[`, `]`, `*`, `_` removed and case
  ignored. `custom`: both forms. A marker line of the other form is text.
- The body has no block (`none`) when no marker counts. It has one block when exactly one begin line is followed by
  exactly one end line of the same form and no other marker counts: the block runs from the start of the begin line to
  the end of the end line. Anything else is `damaged`: a begin without an end, an end before a begin, more than one
  block, markers of both forms (`custom`), or a counted marker after a fence that cannot be trusted. A body that is
  `damaged` stops with `markers-damaged`.

- `--block <path>`: the file must be exactly one block in the form of the provider, from its begin marker line to its end
  marker line. Only whitespace (spaces, tabs, newlines, a leading BOM) may stand outside the markers and it is not
  inserted. A file that, read alone, is `damaged` under the marker rules stops with `markers-damaged`, checked first
  and before the body is read: for example a marker line outside fenced code between the markers, a code fence that
  never closes, or a code fence that cannot be trusted. So an empty `--body` checks a block before a create. Otherwise
  any other text outside the markers, or a file with no marker, is `block-invalid`.
  - No old block: the block is appended. An empty body becomes the block; otherwise the body is kept, then a newline when
    it does not end with one, a blank line, and the block.
  - One old block: the lines from the begin marker line through the end marker line are replaced as whole lines by the
    block.
  - Markers that do not make exactly one block: `markers-damaged`, nothing is written. So is a result that would not hold
    exactly one block equal to the one put in (an unclosed code fence before an appended block swallows its markers):
    after every splice the body is read again, and a body that fails that check is not written.
  - `--keep-checklist`: every line of the old block that is exactly a checklist line, `<bullet> [<mark>] #<n>` with a
    bullet of `-`, `*` or `+` and a mark of space, `x`, `X` or `~` (`/^[-*+] \[[ xX~]\] #[0-9]+[ \t]*$/`, trailing spaces and tabs allowed), is copied into
    the new block as written, in order. When the new block already has a checklist line for the same `#<n>` (matched
    after trimming), the carried line replaces it, so the old mark wins; a ref the new block lacks is added to the group.
    When the old block lists one `#<n>` on several lines, one line is carried for it: the first with a mark `x`, `X`
    or `~`, else the first.
    Every other edit inside the old block is dropped.
- Checklist lines form one group right before the last `Source:` line above the `tdk-ref:` line (before the `tdk-ref:`
  line when there is no such `Source:` line, else before the last line), with exactly one blank line between the group and that line: CommonMark would read a
  `Source:` line straight after a list item as part of the item. New items go to the end of the group; when the block has
  no group, one is inserted with a blank line after it. A ref the block already lists is not added again.
- `--checklist-item <#n>`: `<#n>` must look like `#12`, else `invalid-argument`. `- [ ] #<n>` is added to the end of the group
  of the block the body already has (see above), unless the block already has a checklist line (the pattern above, any bullet and mark, trailing spaces and tabs allowed) for that `#<n>`. No block: `block-missing`.
  Damaged markers: `markers-damaged`.
- The flags are exactly one of `--block` and `--checklist-item`; `--keep-checklist` needs `--block`.

```json
{ "schema": 1, "mode": "append", "changed": true, "checklist_kept": 0 }
```

`mode` is `append`, `replace` or `checklist`. `checklist_kept` is the number of old checklist lines carried into the new
block (`0` unless `--keep-checklist`). Running it again with the same input changes nothing (`changed: false`). New stop
codes: `block-invalid`, `block-missing`, `markers-damaged`; the others are the existing ones.

## Ledger `<FEATURE_DIR>/tracker-sync.json`

```json
{ "schema": 1, "provider": "github", "target": { "repo": "sample-org/sample-repo" },
  "entries": { "epic": { "id": "sample-org/sample-repo#1", "url": "https://github.com/sample-org/sample-repo/issues/1",
                         "synced_at": "<time>", "direction": "push" } } }
```

Entry fields: `id`, `url`, `synced_at`, `direction` (`push` or `pull`) are required; optional: `child_spec`
(the child's canonical task id, such as `feature/sample-1`: a relative path with no `..`), `parent_id`, `linked_at`, `fetched_at`, `last_pull_hash`, `last_status_set`,
`last_status_commented`, `last_comment_hash`, `last_push_hash`, `closed_at`. The ledger is read as untrusted input:
the ledger's `provider` and issue namespace must equal the config's, and every entry `id` must belong to the target and its `url` must be a single-line `http://` or `https://` URL for every
provider, and for github and gitlab it must belong to the target too. The namespace (the identity) is the part that issue numbers live in; the board is not part of it, so adding
`target.project` later keeps the ledger valid:

| Provider | Identity |
|---|---|
| github | `repo`, lower case |
| gitlab | host (`gitlab.com` when absent) and project path, lower case |
| jira | site and `projectKey` (case-insensitive key) |
| backlog | space and `projectKey` |
| custom | the whole `target`, as canonical JSON |

A different identity stops with `ledger-mismatch`. GitHub: `url` is `https://github.com/<repo>/issues/<n>` and `id` is
`<repo>#<n>` (owner and repo compared case-insensitively). GitLab: the URL starts with `https://<host>/<project>/-/`, compared case-insensitively, where `host` is the configured
`host` (`gitlab.com` when absent) and may carry a relative URL root such as `sample.com/gitlab`. Jira: set `site` before
the first sync; adding it later changes the identity and stops with `ledger-mismatch`. Jira and Backlog: `id` starts with `<projectKey>-`. Custom: unchecked.

## Stop codes

| Code | Meaning |
|---|---|
| `invalid-argument` | Unknown command or flag, missing flag, bad key or entry file. |
| `not-configured` | No `tracker` block in `.specify/.specify.json`. |
| `config-invalid` | The block fails validation; the message starts with `tracker config invalid`. |
| `unit-resolve-failed` | The task id has no spec, manifest or readable parent, or `--diff-against` names a task without `spec.md`. `plan --all` prefixes the message with the task id and adds `id` to the stop. |
| `legacy-layout` | `tasks-breakdown/index.md` found: legacy layout detected. |
| `path-traversal` | A task id taken from `promoted_from`, `parent_spec` or `--id` contains traversal. |
| `path-outside-workspace` | A path flag, recipe or authoring template resolves outside the project root; a seed link leaves its feature directory; `--feature-dir` is outside the specs root; `redact --file` or a `splice` file is not under the OS temp directory; or the ledger is a symlink. |
| `path-not-found` | A path flag or the project root does not exist, or the file named by `tracker.recipe` or a `tracker.authoring.*` path does not exist. |
| `custom-missing-recipe` | Provider `custom` without `tracker.recipe`. |
| `authoring-env-file` | An authoring template names a dotenv file. |
| `access-raise-refused` | `--access` is higher than the configured level. |
| `ledger-invalid` | The ledger is not valid JSON or fails the schema (including unsafe `child_spec`). |
| `ledger-mismatch` | The ledger's provider or issue namespace (see Identity above) differs from the config. |
| `ledger-entry-foreign-target` | A ledger entry, observation match or pulled issue is outside the target. |
| `ledger-key-conflict` | `record` would change the issue of an existing key without `--replace`. |
| `ledger-locked` | The ledger lock stayed held for the whole wait, or its stale lock could not be removed. |
| `lineage-cycle` | `parent_spec` links loop. |
| `plan-hash-mismatch` | `--expect-hash` differs from the recomputed hash. |
| `observation-invalid` | The observed file is not valid. |
| `observation-missing` | A lookup that an action needs has no observation. |
| `observation-error` | A lookup that an action needs has state `error`. |
| `issue-invalid` | The `--issue` file is not valid. |
| `issue-is-pull-request` | The `--issue` file has `is_pr: true`: the item is a pull request. |
| `block-invalid` | The `splice --block` file has no managed block marker, or text other than whitespace outside its markers. |
| `block-missing` | `splice --checklist-item` finds no managed block in the body. |
| `markers-damaged` | `splice` finds managed block markers that do not make exactly one block: a begin without an end, an end before a begin, more than one block, or both forms; or a marker line after a code fence it cannot trust (the marker rules); or the `--block` file, read alone, is `damaged`; or the body would not hold exactly one block after the splice. |
| `internal-error` | Unexpected failure; the message carries the cause. |
