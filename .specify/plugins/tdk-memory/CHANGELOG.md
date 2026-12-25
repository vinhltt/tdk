# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [4.5.4] - 2026-12-25

### Fixed
- On macOS, a memory root spelled through the `/var` link to `/private/var`, as in every path under the temporary directory, counted as outside the workspace whose real path is the `/private` one: `hash`, `validate`, and `rank` failed with `memory root path escapes containment`, and `resolve` reported such an absolute `memory.path` or `--memory-root` as external. A path is now lexically inside the workspace when the path itself or one of its ancestors resolves to the workspace's real path. This also covers the Windows 8.3 short name that 4.5.3 accepted through the working directory. A link from outside to a directory below the workspace still counts as outside, and the real-path containment checks are unchanged.

### Notes
- The contract tests run on macOS: the Obsidian CLI probe snippet runs without `timeout` where it is missing, as the reader instructs, and the Windows-shaped probe payload gets a directory of that name, because a BSD `realpath` prints nothing for a path that does not exist.

## [4.5.3] - 2026-12-25

### Fixed
- On Windows, a memory root spelled like the working directory, such as through an 8.3 short name (`C:\Users\RUNNER~1`) that `realpath` expands, counted as outside the workspace: `hash`, `validate`, and `rank` failed with `memory root path escapes containment`, and `resolve` reported an absolute `memory.path` or `--memory-root` inside the workspace as external. A path is now lexically inside the workspace when it is inside the workspace's real path or inside the directory the process started in, provided that directory resolves to the same workspace. POSIX reports the working directory physically, so nothing changes there.
- `resolve` now refuses every filesystem root with `containment`, as documented, even with `--allow-external-root`. Before, it refused only a root that held the workspace, so on Windows the root of another drive, such as `D:\` for a workspace on `C:`, was accepted.

### Notes
- The contract tests run on Windows under Git Bash: expected roots use the native real path, an absolute `memory.path` is written with `/`, and a name Windows cannot hold reaches `validate` through a manifest receipt instead of a file.

## [4.5.2] - 2026-12-22

### Changed
- `/tdk-memory-checksum` and `/tdk-memory-changelog` state their error rule in plain sentences. The behavior is unchanged: on an error the run stops, shows the exact message, and waits for the user; `--fix` keeps its own recovery contract.

## [4.5.1] - 2026-11-27

### Fixed
- A preconfirmed block domain whose overview exists but that the Domain Map does not list, such as an overview an interrupted run left behind, is now indexed on the next run: its overview stays byte-identical and it gets its Domain Map row, Files by Domain section, canvas node, and manifest receipt, still with `Result: already present <domain>`. Before, it stayed unindexed on every rerun, because the root was `ready` with no domains and the domain counted as present. On the re-run path the Domain Map row of such a domain takes its scope summary from the overview's Description paragraph, and `{N}` in `memory-index.md: {N} rows added` counts every row added.

## [4.5.0] - 2026-11-27

### Added
- `/tdk-memory-init` accepts one or more complete `===TDK-MEMORY-DOMAIN===` blocks (`domain`, `provenance: inferred|confirmed`, `sourceFiles`, `evidence`) and scaffolds those domains with no question: no Domains exist guard, no Domain Source Files prompt, no confirmation. It ends with one `Result: written <domain>`, `Result: already present <domain>`, or `Result: error: <domain>: <reason>` line per domain; a failure that stops the whole run prints one `Result: error: <reason>` line. An incomplete block runs the interactive flow unchanged, and no flag enables the mode.
- `domain-overview.md` records provenance in its generated-by line: `confirmed` for a domain the user confirmed, or the block's value. `authority`, `binding`, and `status` are unchanged.

### Changed
- In this mode the path follows the `resolve` status, read before any write, not `domains/`: `uninitialized` takes the fresh-init steps, `ready` takes the re-run steps, and `memory-incomplete` ends the run with an error. On the re-run path the index only gains rows for the new domains; every other line, including arc42 and typed rows, stays byte-identical, and only the `Binding coverage:` line is recounted. `memory-map.canvas` is regenerated from every domain in Domain Map order and its receipt recorded, so a root first created by `--ensure-templates` also gets a canvas.
- A block domain counts as present when its overview exists or the Domain Map already lists it. When no block domain is left to write, nothing is written after template materialization. An existing index without `## Domain Map` or `## Files by Domain` ends the run before any write with `Result: error: memory-index-sections-missing`.
- Block `evidence` goes through the same snippet redaction as interactive extraction before it is written. A value that matches ends that domain with `error: <domain>: evidence redacted`. A `sourceFiles` path that fails the path guard, including any absolute path, ends that domain with `error: <domain>: invalid path <path>`.
- The external-root write consent is the only question the mode may ask. Declining it ends the run with `Result: error: external-root-consent-required`.

### Notes
- The interactive flow is unchanged, including its full index rebuild on re-run.

## [4.4.0] - 2026-11-15

### Added
- `rank "<memoryRoot>" [--scope <prefix>]... [--allow-external-root]` reads `{"terms":[...],"candidates":[...]}` from stdin, never from argv, and owns free-text tokenizing, scoring, sorting, and selection. It prints `total`, `selected`, `omitted`, `rejected_candidates`, and `unsafe_paths`: paths and integers, never note contents. `--scope` takes a literal path prefix matched by whole segments and refuses a pattern. `rank --print-term` prints a normalized term that a search tool can take inside double quotes, or `null`. A symlink in the scanned tree is fatal, as in `validate`.
- `validate` lists `legacy_receipts`: a receipt recorded from the raw or CRLF form of the same content still verifies and counts in `verified_count`. It is not an integrity difference.
- `hash --raw` prints the digest of the exact bytes on disk.
- Normal-mode query results end with `Integrity:` and `Coverage:` lines read from the preflight JSON, and a natural-language query prints `Candidates: N of M`. `Integrity: clean` needs every count at 0 and the index ok; a root without a manifest prints `Integrity: no manifest`.
- `/tdk-memory-checksum` shows the number of legacy receipts without counting them as issues. `--fix` can re-baseline them after explicit approval; it runs `validate` again and records only paths still listed as legacy, so a file edited while approval waited is not marked verified.

### Changed
- **`hash` and `validate` fold CRLF to LF for `.md`, `.md.tpl`, and `.canvas`.** The digest of LF content is unchanged, so no migration is needed. Other files keep their byte-exact digest. The changelog's `Verified` column records the folded value and therefore differs from `sha256sum` on a CRLF file.
- **Free-text results come from `rank` for the query flow, `tdk-memory-agent`, and the Obsidian CLI reader.** A note matches a term when it holds every token of it, so `Foo Bar`, `FooBar`, and `foo-bar` find the same notes with either reader; the CLI only nominates candidates. A match on a note's id or file name outranks title, alias, path, and body. The first five results always stay; past them, a tie at the top score stays only when that score is a path match or better, a matching `constitution.md` or `domains/*/domain-overview.md` stays, and `omitted` counts the rest. This replaces the stable byte-order ranking that never cut a top tie, so a query whose notes match only in their bodies now returns five plus the pinned notes.
- `tdk-memory-agent` ranks free-text evidence with `rank --scope` instead of a literal Grep, exact-reads every `selected` note without trimming, and adds `--allow-external-root` to `rank` only when its own `resolve` reports an external root. A failed `rank` shows the runtime's error line, which never repeats the query.
- The template flow hashes a trusted seed through the runtime, so a destination that differs only in line endings is a no-op and an upgrade cannot overwrite it. Index edit detection reads `index_mismatch` from `validate`. `--finalize-written` accepts a raw or a normalized handoff digest and records the value `hash` prints.
- A term the search tool cannot take, or a CLI ranking with `total: 0`, falls back to file nomination under any `onUnavailable`, because no search failed.

### Fixed
- A clone with converted line endings, such as Git for Windows with `core.autocrlf=true`, reported every note as changed.
- Free-text results depended on how a term was spelled and on which reader nominated the notes.
- The vault probe compared path strings, so two spellings of one directory, such as a drive path and its Git Bash form, reported `vault-mismatch`. It now compares the directories with `-ef` in one snippet.

### Notes
- A receipt hashed from mixed line endings still mismatches on a normalized disk; `/tdk-memory-checksum --fix` reconciles it.

## [4.3.0] - 2026-11-04

### Added
- Opt-in Obsidian CLI reader: `memory.reader` accepts `{ "backend": "obsidian-cli", "vault": "<id>", "onUnavailable": "ask|fallback|fail" }`. The CLI only nominates paths for natural-language queries and free-text agent evidence; `references/obsidian-cli-reader.md` in `tdk-memory-query` owns the procedure. Writes, checksum, changelog, exact identities, typed data-model resolution, and evidence checks stay file-based.
- `--status` probes the CLI when selected and reports `not-installed`, `not-running`, or `vault-mismatch` through `reader_fallback`, with warning or error codes `reader-not-installed`, `reader-not-running`, `reader-vault-mismatch`. The probe can launch the Obsidian app.
- `resolve` reports `reader_cli` (`vault`, `on_unavailable`, `workspace`) when the CLI reader is selected. A file reader's JSON is unchanged.
- `tdk-memory-agent` accepts `reader: obsidian-cli` in the control block and echoes `reader: obsidian-cli` or `reader: obsidian-cli (file nomination)`.

### Changed
- **`unsupported-reader` is gone.** A malformed `memory.reader`, including an unknown backend, no longer blocks memory: `resolve` reports `status` normally with `reader: file`, `reader_fallback: config-invalid`, and the warning `reader-config-invalid`.
- `.obsidian/` and `.trash/` at any depth are excluded from the manifest inventory, template inventory, query nomination, index and coverage counts, and changelog staged paths for every reader, even when the directory itself is a symlink. A receipt already recorded under them is still checked: if `validate` reports one after you empty the trash, run `/tdk-memory-checksum --fix` to reconcile it.
- Removed the note telling TDK consumers not to set `memory.path`; TDK routes through `--status` now.

### Fixed
- A note name such as `$(cmd).md` could run a command, because the root contract said double quotes were enough. Skills now check every note path before a shell command and STOP with `unsafe-note-path`. The characters are `$`, `` ` ``, `"`, a backslash, a control character, U+2028, and U+2029.
- `validate` reports a path holding one of those characters under the new `unsafe_paths` list, masked, and leaves it out of every other list. `/tdk-memory-checksum` shows it as an error until the note is renamed. Reads, and writes that do not touch that note, keep working.
- `tdk-memory-agent` now cites the lowercase heading slug, so a capitalized anchor such as `#Rounding` no longer turns a real conflict into an unverifiable citation.

## [4.2.0] - 2026-10-27

### Added
- `tdk-memory-query --status`: prints one `===TDK-MEMORY-STATUS===` block (state, root, `memory_path`, external flag, Binding coverage, domains, constitution, warnings, error) without writing or spawning an agent, so callers learn the memory root and state from one place instead of re-deriving it. The block is defined in `skills/tdk-memory-query/references/status-handshake.md`.
- `memory-manifest.cjs resolve [--memory-root <path>] [--allow-external-root]`: read-only subcommand that applies root precedence, worktree base, path validation, containment, external-root permission, and state classification, and reports them as JSON. `hash` and `validate` are unchanged.
- `memory.allowExternal` (boolean) in `.specify/.specify.json`, bound to `memory.path`.
- `tdk-memory-agent` accepts an optional `reader: file` control field (absent means `file`; any other value is a configuration error) and echoes it in its output only when supplied.

### Changed
- **External-root permission can now come from configuration.** A root outside the workspace is allowed by `--allow-external-root` in the invocation, or by `memory.allowExternal: true` when the root is the one `memory.path` names. An explicit `--memory-root` that points elsewhere outside the workspace still needs the flag. This reverses the earlier rule that only the invocation could grant permission. Every runtime call within an operation forwards the flag when permission exists; `tdk-memory-agent` refuses an external root that exists only because of a caller flag.
- The first write to an external root in a session (initialization, `--ensure-templates`, update, `--finalize-written`, `checksum --fix`, changelog) is confirmed once; sessions that cannot ask stop without writing. `--ensure-templates` on an uninitialized external root is treated as initialization.
- Evidence and query paths for an external root are relative to the memory root (never absolute or `..`-prefixed); internal roots keep workspace-relative paths.
- `resolve` is the single source for the root and permission in every skill: it returns the session `root` (also for a permitted root that does not exist yet, and for `memory-incomplete`), `external` (true for `external-not-allowed` too), and a `hint` that tells `enable-allow-external` from `explicit-root-differs`. A forwarded `--allow-external-root` is permission only, never write consent. Roots equal to, or above, the workspace are `containment`, as are resolved locations containing control characters, `` ` ``, `$`, `"` (or a backslash off Windows); `&`, `'`, `;` stay fine in a location such as `R&D/`; blank explicit roots and malformed `memory` blocks (including `null`) are `config-invalid`.
- A relative `memory.path` that leaves the repository resolves from the main worktree of a linked worktree, so all worktrees reach one root. `memory.path` and `allowExternal` values containing control characters (C0, C1, U+2028/U+2029), backslash or shell metacharacters, or of the wrong type, are `config-invalid`.
- Changelog on an external root runs git inside the memory root's repository (`git -C`); a memory root that is not its own repository warns and keeps the workspace-relative commands.
- The `Binding coverage` label is `X of N typed files` everywhere (index regeneration previously wrote `N/M`); readers still accept the older form.

### Notes
- TDK consumers keep using `.specify/memory` until a TDK release that routes through `--status`; the README and root contract still say so.
- Harness permission for directories outside the workspace (Claude `additionalDirectories`, Codex `--add-dir`/writable roots) is the user's setup; the Codex side has not been verified.

## [4.1.1] - 2026-10-21

### Fixed
- `tdk-memory-update` preconfirmed candidate mode now runs Step 5.1 enrichment (block IDs, wikilinks) when it creates a new file, matching the new-file branch of Step 5. Step 5.1 runs without any prompt; no other behaviour changes.

## [4.1.0] - 2026-10-21

### Added
- `tdk-memory-update` preconfirmed candidate mode: a complete `===TDK-MEMORY-CANDIDATE===` block (`type`, `domain`, `action`, `sourceFiles`, `content`) is auto-detected in the skill input and written with no prompts. `action` (`merge` or `replace`) replaces the Merge vs Replace question; Domain Source Files and domain confirm/mismatch prompts are skipped. An identical entry is a no-op (`already present`); unknown domain or uninitialised memory returns `error: <reason>`. Any missing field falls back to the unchanged interactive flow. Routing, index regeneration and `memory.yaml` checksums are unchanged. No flag, no default change.

## [4.0.0] - 2026-10-04

### Changed
- Vendored Obsidian Markdown and JSON Canvas references with the upstream MIT notice; removed the runtime dependency on `tdk-utils`.
- **BREAKING** Memory operations are file-only. Removed external transport discovery, transport-specific flows, and availability fallback.
- **BREAKING** Agent invocations require a leading caller-owned control header instead of payload-scanned mode flags.
- Bundled a Node.js >=18 checksum runtime and its YAML parser/license. Consumers need no Python, Bun, or dependency installation; `memory.yaml` remains version `"2"`.
- Moved all twenty templates into the initialization skill; materialize-only initialization tracks additive `templates[]` receipts and preserves edited templates unless refresh is explicitly requested.
- Added explicit root resolution, two containment boundaries, malformed-manifest preflight, approval-gated repair, and deterministic free-text ranking without truncating highest-rank ties.
- Added a standalone marketplace, MIT license, reproducible maintainer build, and Node-only local tests; TDK synchronization uses a one-way subtree with commit-derived drift checks.
- TDK release packaging excludes runtime `.logs/`, maintainer dependencies, and plugin-local tests; directory-glob exclusions are now honored by release inventory generation.
- Kept the maintainer package and lock beside the TypeScript source, not at plugin root, so marketplace installation does not auto-install build dependencies.

## [3.0.3] - 2026-08-17

### Added
- `Binding coverage: {n} of {N} typed files` summary line plus a per-file `Binding` column in the `memory-index.md` template

### Changed
- guardian `CONFLICT` now requires a resolvable `Evidence: <memory-path>#<anchor>` citation to a typed `binding: true` file, and the agent must not read application source to raise one — source-only claims become `NOT CHECKED` and defer to `/tdk-consistency-check --deep` Pass K
- index regeneration writes the `Binding` column and recomputes `Binding coverage:` without inferring a default; fresh init computes both counts from the files it actually wrote

## [3.0.2] - 2026-07-27

### Changed
- tdk-memory-agent model upgraded from sonnet to opus

## [3.0.1] - 2026-07-20

### Changed
- tdk-memory-query: add deterministic, bounded data-model resolution across file and MCP transports with canonical result envelopes and reversible marker escaping
- tdk-memory-agent: use one entity-result cache, preserve resolver outcomes, and require binding evidence before reporting conflicts
- tdk-memory-init/tdk-memory-update/tdk-memory-changelog: align guidance with Memory v3 paths and binding frontmatter

## [3.0.0] - 2026-06-28

### Changed
- Memory: Upgraded memory agent and skills to support v3 memory claim extraction, binding checks, and schema layout.
- Configurations: Updated existing templates with v3 metadata fields.

## [2.1.0] - 2026-06-28

### Added
- Added obsidian-mcp-action-contract.md defining the new Obsidian MCP action contract.

### Changed
- Update tool discovery and availability checks to target the Obsidian vault action contract.
- Update update and patch flows to use the Obsidian vault/edit contract.
- Align tdk-memory-agent.md instructions with the Obsidian action contract.

## [2.0.0] - 2026-06-17

### Added
- Added new tdk-memory-agent agent to handle unified memory validation and loading

### Changed
- Updated tdk-memory-update requirements to remove the deleted preload skill

### Removed
- Removed legacy memory components: memory-guardian agent (was 0.1.2) and tdk-memory-preload skill (was 0.0.8)

## [1.0.0] - 2026-06-15

### Added
- Add .claude-plugin/interface.json interface definition

### Removed
- Move .codex-plugin/plugin.json to codex-plugins registry

## [0.3.3] - 2026-06-07

### Changed
- tdk-memory-changelog: replaced hardcoded plugin script path with ${CLAUDE_PLUGIN_ROOT}
- tdk-memory-checksum: replaced hardcoded skill script path with ${CLAUDE_SKILL_DIR}
- tdk-memory-init: replaced hardcoded plugin script path with ${CLAUDE_PLUGIN_ROOT} in SKILL.md and fresh-init-flow reference
- tdk-memory-update: replaced hardcoded plugin script path with ${CLAUDE_PLUGIN_ROOT} in SKILL.md and flow-update reference files

## [0.3.2] - 2026-05-29

### Changed
- tdk-memory-init: correct checksum helper command paths for installed plugins directory
- tdk-memory-update: correct checksum helper command paths for installed plugins directory

## [0.3.1] - 2026-05-21

### Changed
- tdk-memory-init: update memory-index template to reference renamed .md.tpl template files
- tdk-memory-update: update routing tables and template read paths to reference renamed .md.tpl template files (both normal and MCP flows)
