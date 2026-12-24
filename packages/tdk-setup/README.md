# @tihon/tdk-setup

Standalone TDK harness setup CLI.

This package manages harness install, Codex package conversion, and flat `.claude/` migration. It lives outside `.specify/` because `.specify/` is the consumer payload, while this package is a TDK source-checkout tool.

## Usage

Run from the TDK source checkout:

```bash
cd packages/tdk-setup
CONSUMER_ROOT=/path/to/consumer-project
```

Install Claude harness artifacts:

```bash
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-core --dry-run
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-core --yes
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --plugins tdk-epic --dry-run
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --all-plugins --dry-run
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --all-plugins --prefix sample --yes
```

Check whether the installed Claude projection matches the distributed payload:

```bash
bun src/index.ts install "$CONSUMER_ROOT" --harness claude --check
```

`install --check` is read-only and never prompts. Without `--plugins` or
`--all-plugins`, it reuses the resolved selection from Claude ownership state,
falling back to `.specify/install-settings.json`'s requested optional plugins
when ownership state is absent. Saved prefix and rewrite settings still apply.
An explicit selector is required if neither saved selection exists.

Exit codes are **0** for a current projection, **1** for confirmed stale
targets, removals, hook/settings drift, a managed `skillOverrides` key that was
edited or removed, or structural collisions, and **2** for
an operational or invalid-input error. Each stale item is printed. A managed
target edited locally while its payload is unchanged is reported as
`modified (informational)` and does not make the projection stale; a payload
change still does. A locally edited file removed from the selected payload is
stale because its active projection cannot be removed automatically; duplicate
projected targets are also stale. The check does not refresh files, settings, or ownership
state. It is Claude-only and rejects `--yes`, `--dry-run`, and
`--harness codex`.

Materialize and install Codex artifacts in the consumer context:

```bash
cd "$CONSUMER_ROOT"

# Generate ignored Codex packages from the consumer's distributed source plugins.
bun /path/to/tdk/packages/tdk-setup/src/index.ts convert --all-plugins

# Write and verify the consumer-local source and Codex package manifests.
bun /path/to/tdk/.specify/scripts/ts/src/commands/manifest/compute.ts --project-root "$CONSUMER_ROOT" --write
bun /path/to/tdk/.specify/scripts/ts/src/commands/manifest/compute.ts --project-root "$CONSUMER_ROOT" --check

# This freshness check requires materialized output.
bun /path/to/tdk/packages/tdk-setup/src/index.ts convert --all-plugins --check

bun /path/to/tdk/packages/tdk-setup/src/index.ts install "$CONSUMER_ROOT" --harness codex --plugins tdk-core --dry-run
bun /path/to/tdk/packages/tdk-setup/src/index.ts install "$CONSUMER_ROOT" --harness codex --plugins tdk-core --yes
bun /path/to/tdk/packages/tdk-setup/src/index.ts install "$CONSUMER_ROOT" --harness codex --plugins tdk-epic --dry-run
bun /path/to/tdk/packages/tdk-setup/src/index.ts install "$CONSUMER_ROOT" --harness codex --all-plugins --dry-run
```

Migrate an existing flat `.claude/` tree to an explicit target harness:

```bash
bun src/index.ts convert-flat "$CONSUMER_ROOT" --harness codex --dry-run
bun src/index.ts convert-flat "$CONSUMER_ROOT" --harness codex --yes
bun src/index.ts convert-flat "$CONSUMER_ROOT" --harness omp --parts agents,rules,settings,hooks,skills,context --dry-run
bun src/index.ts convert-flat "$CONSUMER_ROOT" --harness omp --parts agents,rules,settings,hooks,skills,context --yes
```

Every selection resolves the coupled base `tdk-core`, `tdk-inception`,
`tdk-memory`, and `tdk-utils`. `--plugins` therefore requests optional workflows;
`--plugins tdk-core` is accepted as base-only compatibility syntax, while
`--plugins tdk-epic` installs the base plus the parent-epic workflow.

In a TTY, omit `--plugins` and `--all-plugins` to select optional plugins with
Space and Enter; an empty selection installs only the base. In non-TTY runs,
provide either `--plugins <name[,name]>` or `--all-plugins` explicitly. Dry-run
output distinguishes `Requested optional plugins` from the complete
`Resolved plugins` set.

If `.specify/` was distributed with `bash distribute.sh <consumer-root> --prefix sample`, use the same `--prefix sample` here. `distribute.sh --prefix` brands safe `.specify/` payload text; `tdk-setup install --prefix` brands installed `.claude/`, `.codex/`, and `.agents/skills/` harness artifacts.

Keep canonical external identities in opaque `.txt` resources rather than
brandable skill prose. Claude and Codex leave those bytes unchanged, and OMP
preserves them during flat conversion; a consumer prefix must not rename an
upstream project or tracker.

## Commands

| Command | Purpose |
| --- | --- |
| `install [root]` | Install selected TDK plugin artifacts into `.claude/` or materialized `.codex/` + `.agents/skills/` targets. |
| `convert` | Maintainer-only command that emits generated Codex packages under `.specify/codex-plugins/<plugin>/`. |
| `convert-flat [root] --harness <codex|omp>` | Convert an existing flat `.claude/` tree into harness-native artifacts. Codex is all-at-once; OMP supports additive/explicit-removal conversion for `agents`, `rules`, `settings`, `hooks`, `skills`, and `context`. |

## Install Notes

`install --harness codex` reads materialized packages from the consumer project's `.specify/codex-plugins/` directory and verifies them against the consumer-local `.specify/codex-plugins/manifest.json`. Both must exist before installation.

Codex install writes skills to `.agents/skills/`, hooks and lib files to `.codex/`, generates `.codex/agents/*.toml` and `.codex/config.toml` at install time from plugin source agents, merges `.codex/hooks.json`, and writes ownership state to `.specify/state/harness-install/codex.json`.

Claude install writes managed artifacts to `.claude/`, copies `.specify/claude-rules/*.md` to `.claude/rules/` with the same prefix transform, merges hook runtime entries and managed `skillOverrides` into `.claude/settings.json`, and writes ownership state to `.specify/state/harness-install/claude.json`.

Runtime asset references are resolved against the selected plugin inventory before
installation. Skill directory references ending in `/` (for example, template
directories) resolve only when shipped files exist beneath them, including under
a custom skill prefix. Missing directories, traversal, and file paths used as
directories are rejected rather than guessed from the source filesystem.

Memory install regressions exercise the installed Node CJS `hash` and YAML
`validate` commands after removing source plugins and unsetting Claude root
variables, for both default and custom prefixes. Run this package's `bun test`
and `bun run typecheck` separately from the `.specify/scripts/ts` suite.

Existing unmanaged `.claude/` files require explicit interactive overwrite approval. `--yes` only approves clean writes, clean updates, and clean removals.

Claude and Codex harness installs are separate runs. A combined Claude+Codex install is unsupported.

OMP and flat Codex are derived from `.claude/` by `convert-flat`, so
`install --harness claude` ends with a read-only advisory listing the exact
`convert-flat` commands to run next: `After applying this install:` on
`--dry-run`, `Next steps (other harnesses):` after apply. When the Claude
projection changed, managed OMP gets `--dry-run` and `--yes` lines that reuse
the saved `--parts`, plus a note that `--yes` stops on conflicts and `--force`
overwrites `.omp` edits; an unchanged projection gets a single `--check` line.
Convert-flat-owned Codex gets `--dry-run`/`--yes` lines only when the projection
changed. An unmanaged `.omp/` or `.codex/` (no ownership manifest) gets a
`--dry-run` line only. OMP is skipped when disabled in install settings or
converted with no parts. The section never appears on `--check` or on a dry-run
with blocking collisions, and it never changes the exit code; if detection
fails it prints `Next steps unavailable: <reason>`. Package-installed Codex
(`install --harness codex`) is never suggested, because it reads
`.specify/codex-plugins/`, not `.claude/`; its staleness is not detected, so
rerun `install --harness codex` yourself after refreshing the TDK payload.

`.specify/install-settings.json` stores the most recently requested optional
set globally. Each harness ownership manifest under
`.specify/state/harness-install/` independently records the resolved plugins
actually installed for that harness, so a later Claude run does not rewrite
Codex ownership state (or vice versa).

### Skill visibility overrides

The source of truth is `harnesses.claude.skillOverrides` in
`.specify/plugins/tdk-settings.json` (see
[maintainer distribution notes](../../docs/maintainer-distribution.md)).

- Every install, Claude or Codex, copies the values unchanged (source `tdk-*` names) into
  `harnesses.claude.skillOverrides` of `.specify/install-settings.json`. Editing that copy by hand
  changes nothing, because every install re-copies it from `tdk-settings.json`; a value outside
  `on`, `name-only`, `user-invocable-only` and `off` makes `install` and `convert-flat` fail until
  it is fixed. To change visibility for yourself only, use `/skills`, which writes
  `.claude/settings.local.json`.
- A Claude install also writes the values other than `on` into `skillOverrides` of
  `.claude/settings.json`, for skills of the resolved plugins only. The key is the effective skill
  name (the frontmatter `name`), so it carries the target prefix when `rewrite.textFiles` is on.
- `managedSkillOverrides` in `claude.json` lists the keys the installer owns. It overwrites them on
  every install and removes them when the source drops the key or sets it to `on`, the plugin is
  deselected, or `--migrate-prefix` renames the skill. The installer takes ownership of every key it writes, even
  when the consumer had already set that exact value, so the key is removed if the source later
  drops it. Keys outside the source set, such as a skill outside TDK or a skill the source leaves
  `on`, are never touched.
- Review the change with `--dry-run` or `git diff`.
- An override-only change counts as a Claude projection change: it prints the `convert-flat`
  recommendation for OMP and Codex, and `install --check` reports an older consumer as stale after
  `distribute.sh` until it is reinstalled.

### Version stamps in ownership state

Each ownership manifest records which TDK release it reflects. The fields are
optional. A missing field means "unknown", and old state files still load.

| Field | Written to | Written by | Meaning |
| --- | --- | --- | --- |
| `tdkVersion` | `claude.json`, `codex.json` | `install` | `tdkVersion` of the consumer's `.specify/release-manifest.json` at the last apply, i.e. the payload that was installed |
| `pluginVersions` | `claude.json`, `codex.json` | `install` | Version of each installed plugin, taken from `.specify/plugins/manifest.json` (Claude) or `.specify/codex-plugins/manifest.json` (Codex) |
| `sourceTdkVersion` | `omp.json`, `codex.json` | `convert-flat` | `claude.json.tdkVersion` at the last conversion, i.e. the `.claude/` projection that was converted |
| `installerVersion` | all three | every apply | TDK version of the source checkout running `tdk-setup` (`.claude-plugin/marketplace.json`), or `unknown` |

- `codex.json` has two writers. `install --harness codex` and
  `convert-flat --harness codex` each keep the other's fields.
- Codex install preflight rejects generated packages whose plugin versions
  differ from the distributed payload. The `tdkVersion` it records therefore
  matches the content it installs.
- `tdk-setup --version` prints the source checkout's TDK version.
- A source checkout newer than the distributed payload records an older
  `tdkVersion` and a newer `installerVersion`. That is expected: the installed
  content comes from the payload.
- When the recorded version differs from the current one, `install --check` and
  `convert-flat --harness omp --check` print one
  `version (informational): ...` line. The exit code depends only on file
  drift. A version change with no file change is not stale.
- The first successful Claude apply deletes the legacy
  `.specify/state/harness-install.json`. `--check` and `--dry-run` leave it in
  place. If the file cannot be removed safely (for example, it is a symlink),
  the install warns and continues.
- Release-side stamps are documented in
  [maintainer distribution notes](../../docs/maintainer-distribution.md#release-version-stamps).

Consumers installed before the `tdk-inception` ownership split have no saved
selection migration. Back up the consumer, refresh the distributed payload,
then explicitly run `--all-plugins --dry-run` and `--all-plugins --yes` for each
installed harness. Review conflicts instead of deleting or overwriting
user-modified targets; never use `distribute.sh --yes-delete` on a real consumer
as a migration shortcut.

## Convert Notes

`convert` is source-tree and maintainer-only. Run it in the consumer context to materialize ignored Codex packages at `.specify/codex-plugins/<plugin>/` from distributed source plugins, following the official Codex plugin layout:

```text
.codex-plugin/plugin.json
skills/
hooks/
lib/
```

Only `.codex-plugin/plugin.json` lives under `.codex-plugin/`; skills, hooks, and lib assets live at the package root. `convert --check` re-emits in memory and fails if materialized packages drift from source, so it requires existing materialized output.

Underscore-prefixed shared skill directories such as `_shared` are copied as reference assets, but their `SKILL.md` entrypoint is not installed as a loadable Codex skill.

### Codex harness label and preflight

A generated Codex wrapper exports `TDK_HARNESS=codex` to the hook it runs, so an installed hook
reports the harness it actually ran under instead of defaulting to `claude`. Both generation paths
(`convert` and `convert-flat --harness codex`) therefore run a capability preflight **before the
first filesystem write**: they read the installed `lib/harness-payload.cjs` and refuse the whole
conversion when it has no `codex` dispatch, leaving the target tree byte-unchanged.

This is a behaviour change for consumers on an older plugin: a conversion that previously
"succeeded" now exits non-zero with `Codex harness preflight failed: …`. The refusal is deliberate —
a codex-labelled wrapper against a lib that cannot dispatch it makes `loadPayloadHarness` throw,
which `destructive-command-block` catches and answers with exit 0, i.e. **allow**. Upgrade the
installed `tdk-core` plugin and re-run; there is no bypass flag.

### Session provenance in the consumer repository

Installed hooks record one JSON provenance line per `(session, ticket)` first association in
`.specify/specs/<ticket>/sessions.jsonl`. By default that record includes the OS hostname and
username (`host`, `user`) alongside `machineId`, `harness`, `os`, and `branch`. `tdk-setup` writes
no `.gitignore` for `.specify/specs/**`, so those records are commit-eligible and can reach a
public diff.

Set `TDK_SESSION_IDENTITY=hashed` to drop the `host` and `user` keys and keep only `machineId`
(a `sha256(hostname \0 username \0 platform)` prefix). The opt-out is forward-only: it changes what
future records contain and never rewrites history that is already committed.

## Convert-Flat Notes

`convert-flat` requires `--harness codex` or `--harness omp` and leaves the source `.claude/` tree
untouched. Codex writes ownership state to `.specify/state/harness-install/codex.json`. OMP writes
state to `.specify/state/harness-install/omp.json`; its first non-TTY run requires `--parts`
with one or more available parts (`agents,rules,settings,hooks,skills,context`), later runs reuse active
manifest parts, and removal is explicit through `--remove-parts`.

`convert-flat` prints progress by default while it resolves parts, scans `.claude/`, validates and
renders targets, builds the reconcile plan, and applies changes. The final report lists every planned
install, update, skip, deletion, and conflict; `--dry-run` ends with an explicit no-mutation message.
Transient `.claude/worktrees/**` snapshots are excluded from the source inventory. Claude-generated
single-line `description` scalars containing unquoted colons are recovered without weakening
validation for other malformed YAML frontmatter.

OMP agent conversion requires explicit source `name` and `description`, maps
tool/model names to OMP frontmatter, and emits a minimal string `output` schema so delegated `yield`
calls return valid data. OMP rule conversion translates `paths`/`inject` to native rule buckets,
regenerates Claude-managed rules from manifest-owned `.specify/claude-rules/` sources, and rejects
reserved or duplicate logical names before writing. Mechanically extracted descriptions are reported
as placeholders. OMP settings conversion adopts a regular handwritten `.omp/config.yml` through a
byte-preserving sentinel merge, records a managed-region checksum, and creates a durable pre-write
backup of the existing `.omp/` tree. Unsupported or local-only settings are reported without copying
their values; scoped permissions are never broadened into global approvals.

User-owned `modelRoles` outside the TDK sentinels takes precedence over the
Claude `model` mapping. Conversion preserves that entire root byte-for-byte
and reports the skipped mapping; converter-owned model roles still update
normally. Other duplicate ownership roots remain blocking conflicts.

### OMP hooks

OMP hook conversion preserves the eight supported event mappings and their existing matcher, session, and output-control contract in the [generated bridge](src/lib/harness-transform/claude-hook-bridge.ts). `Stop` runs only for terminal main-session `agent_end` events; `SubagentStart` and `SubagentStop` run only for detected child sessions. When topology metadata is unavailable, the conservative fallback runs `Stop` and skips `Subagent*`. `SessionStart` and `PreCompact` matchers degrade to match-all when OMP does not expose matcher data.

The [command classifier](src/lib/harness-transform/hook-command.ts) translates its bounded portable subset—a literal `node` invocation with a safe relative hook script, literal/project-root arguments, and optionally the exact `cd "$CLAUDE_PROJECT_DIR" &&` prefix—into a shell-free Node descriptor. The OMP runtime must have the `node` CLI on `PATH`. Other parseable commands remain POSIX-shell commands and use `/bin/sh` only for Linux or macOS; malformed commands are rejected. The native Windows compatibility claim is deliberately limited to the direct Node-descriptor lane, not an all-shell launch guarantee.

`--target-platform <win32|linux|darwin>` is available only for an OMP conversion that selects `hooks` in `--parts`. Its resolution is explicit flag > saved OMP ownership-manifest target > conversion host. Use an explicit Windows target when generating from WSL:

```bash
bun src/index.ts convert-flat "$CONSUMER_ROOT" --harness omp --parts hooks --target-platform win32 --dry-run
bun src/index.ts convert-flat "$CONSUMER_ROOT" --harness omp --parts hooks --target-platform win32 --yes
```

A `win32` target rejects shell-dependent hooks while the conversion plan is built, before any writes. The selected target is persisted in the OMP ownership manifest; later partial conversions that do not select hooks retain it, while removing hooks clears it.

Launch failures fail open with bounded, redacted diagnostics: generated bridges cap stdout and stderr independently at 1 MiB and do not log commands, argv, environment, payload, or raw stderr. Timeout and output-limit handling makes a bounded attempt to clean up the owned child tree; it does not promise cleanup for arbitrary self-daemonized processes. `PreToolUse.additionalContext` is not model-visible context in OMP and remains out of scope (#162).

OMP skill conversion copies `.claude/skills/<name>/**` byte-for-byte into `.omp/skills/`, skips
internal `_*/SKILL.md` entrypoints, validates descriptions and effective-name uniqueness before any
write, and disables only the Claude user/project skill sources. Because OMP merges project
`.claude/settings.json` after `.omp/config.yml`, top-level `skills` or `disabledProviders` settings
block skill takeover rather than producing an ineffective toggle.

OMP context conversion writes `.omp/AGENTS.md` as an import of the root instruction file, keeping that
file authoritative instead of copying it: `@../CLAUDE.md` when the root has a `CLAUDE.md`, or
`@../AGENTS.md` when it has an `AGENTS.md` and neither `CLAUDE.md` nor `.claude/CLAUDE.md`. After you
delete or add a root `CLAUDE.md`, rerun the conversion: OMP reads `.omp/AGENTS.md` instead of the root
file, so an import of a deleted file loads no rules. Without a source, the report has a Layer 1 note and
no target is written, and an existing unowned `.omp/AGENTS.md` remains a collision unless `--force` is used.

### OMP drift gate

After an OMP conversion has written its ownership manifest, use this read-only checksum gate in CI:

```bash
bun src/index.ts convert-flat "$CONSUMER_ROOT" --harness omp --check
```

`--check` is available only with `--harness omp` and cannot be combined with conversion options. It
exits 0 when no drift is detected, 1 for detected drift, and 2 for an invalid invocation or
unavailable/incompatible ownership data. The command reads `.specify/state/harness-install/omp.json` and reports changed managed
sources, edited managed targets, and missing managed targets as `source-changed`,
`target-modified`, and `target-missing`. For `.omp/config.yml`, only the payload between the TDK
sentinels is checked; user-owned YAML outside that region may change without causing drift. The
check never writes, removes, backs up, or regenerates files. Run the relevant conversion part again
to refresh a changed source; review target-side edits before deciding whether to port them back to
`.claude/` or reconvert.

Use `--force` to overwrite conflicts on ordinary unowned or user-edited managed targets. A regular,
non-conflicting `.omp/config.yml` is adopted by `settings` through sentinel merge without `--force`.
Edits inside its TDK-managed region block conversion by default; `--force` replaces that region with
the converted Claude settings and active-part configuration, preserves user-owned YAML outside the
sentinels byte-for-byte, and backs up the existing `.omp/` tree before writing. Malformed YAML,
duplicate ownership roots, unsafe paths, and files owned by another manifest entry remain blockers.
