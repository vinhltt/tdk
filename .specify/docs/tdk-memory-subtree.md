# Maintaining the tdk-memory subtree

The canonical source is the public MIT repository <https://github.com/vinhltt/tdk-memory>.
TDK embeds its regular files at `.specify/plugins/tdk-memory/` using Git subtree, not a
submodule. Consumers need Node.js >=18 for the shipped checksum bundle; Bun and package
installation are maintainer-only build requirements. The consumer manifest remains
`memory.yaml` version `"2"`. The file-only/control-header contract was released as
plugin version `4.0.0`; the current embedded version is `4.5.4`; `4.1.0` added the
preconfirmed structured-candidate input to `/tdk-memory-update`; `4.2.0` added the
read-only `resolve` runtime subcommand, `/tdk-memory-query --status`, and opt-in external
memory roots (`memory.allowExternal`); `4.3.0` added the opt-in Obsidian CLI reader
(`memory.reader`); `4.4.0` made checksums ignore CRLF versus LF in text notes and moved
free-text ranking into the shared `rank` runtime subcommand; `4.5.0` added complete
`===TDK-MEMORY-DOMAIN===` blocks to `/tdk-memory-init`, which scaffold preconfirmed
domains without prompts; `4.5.1` indexes a domain overview that an interrupted run left
out of the Domain Map; `4.5.2` states the error rule of two skills in plain sentences; `4.5.3` accepts a
Windows memory root spelled like the working directory, such as through an 8.3 short name,
and refuses every filesystem root, including another drive's; `4.5.4` accepts a memory root
spelled through a link to the workspace, such as the macOS `/var` link to `/private/var`.

## One-way synchronization: upstream to TDK

Run these steps from the TDK repository root (`projects/tdk` in tdk-builder), with a clean
working tree. Do not push the TDK repository's root history to the standalone repository.

1. Make and test plugin changes in a standalone clone, then push them to upstream `main`.
   If changes were accidentally made in the TDK prefix, commit only those intended changes,
   export them with `git subtree split --prefix .specify/plugins/tdk-memory -b memory-export`,
   and push `memory-export:main` to the upstream URL **before** synchronizing TDK. Resolve a
   rejected/non-fast-forward push in a standalone checkout; never force-push to bypass it.
2. Pull the published upstream revision into the existing prefix:

   ```sh
   git subtree pull --prefix .specify/plugins/tdk-memory https://github.com/vinhltt/tdk-memory main --squash
   upstream_commit="$(git rev-parse FETCH_HEAD)"
   ```

3. Record that fetched commit, without any locally calculated tree digest:

   ```sh
   printf 'repo: https://github.com/vinhltt/tdk-memory\ncommit: %s\n' "$upstream_commit" > .specify/plugins/tdk-memory.upstream-pin
   ```

4. Regenerate both inventories:

   ```sh
   bun .specify/scripts/ts/src/commands/manifest/compute.ts --project-root "$PWD" --write
   bun .claude/skills/tdk-bump/scripts/generate-release-manifest.ts --project-root "$PWD" --write
   ```

5. Check the pin, inventories, and integration tests before committing the synchronization. The
   changes are not committed yet, so stage the prefix and compare the staged tree with the pin:

   ```sh
   git add .specify/plugins/tdk-memory
   git diff --exit-code "$upstream_commit" "$(git write-tree --prefix=.specify/plugins/tdk-memory/)"
   bun .specify/scripts/ts/src/commands/manifest/compute.ts --project-root "$PWD" --check
   bun .claude/skills/tdk-bump/scripts/generate-release-manifest.ts --project-root "$PWD" --check
   (cd .specify/scripts/ts && bun run typecheck && bun test)
   (cd .specify/plugins/tdk-memory && node --test tests/*.test.mjs)
   ```

## What the comparison proves

`.specify/plugins/tdk-memory.upstream-pin` contains `repo` and a 40-character commit ID. CI
requires `repo` to be the public upstream URL, fetches that commit from it, and runs
`git diff --exit-code <commit> HEAD:.specify/plugins/tdk-memory`. The command fails when a
committed file in the prefix differs from the pinned commit in content or mode, is missing, or
is extra. Editing a plugin file and rewriting the same pin cannot make it pass. To list only the
differing paths, add `--name-status`.

The comparison reads Git trees, not the working directory. Before a commit, `git add` the prefix
and compare against `git write-tree --prefix` as in step 5; files that ignore rules hide are not
part of that tree unless they are already tracked. A fresh clone may not contain the pinned
object. Fetch it first with `git fetch https://github.com/vinhltt/tdk-memory <commit>`; a missing
object is a blocking failure, not permission to skip the comparison. Maintainers must pin the
actual published upstream revision, never a locally fabricated commit that blesses local drift.

Release rules exclude `.specify/plugins/tdk-memory/tests/`, its `node_modules/`, the retired
`.specify/templates/memory/` source, and all nested `.logs/` directories. Directory-glob
exclusions are compiled once by the release resolver and excluded directories are pruned
before traversal. The pin comparison runs in the CI workflow, `.github/workflows/ci.yml`.

## Standalone checks and installation

The upstream README documents marketplace and flat Agent Skills installation. Choose one
source for a given installation; do not install both the TDK and standalone marketplace
copies of the same plugin. The parser notice and vendored Obsidian MIT notice remain in
skills-owned paths so flat installations preserve them.

A clean maintainer checkout runs `bun install --frozen-lockfile` and
`bun run build:memory-manifest` from `skills/tdk-memory-checksum/scripts/`, then
`node --test tests/*.test.mjs` from the repository root. Build metadata must not
move to plugin root: Claude would automatically install it during marketplace
installation. The generated CJS artifact must match the checked-in artifact
byte-for-byte. Consumers never run that build. Codex
execution remains **NOT VERIFIED**; manifest presence is not an execution claim.

The #169 sync encountered a checkout with no `git-subtree-dir` history marker;
`subtree pull --squash` failed with “was never added”. The release was still
published upstream first. Its exact diff from pinned `ccb46d4` to published
`8bfe2d6` was applied to the prefix, then the pin and inventories were updated.
The `4.1.0`, `4.1.1` and `4.2.0` syncs hit the same condition and used the same path (exact
diffs `8bfe2d6..0345296`, `0345296..e9e4b25` and `e9e4b25..61efe1e` applied to the prefix); so did the `4.4.0` sync (`1b17495..57430fe`), the `4.5.0` sync (`57430fe..7978050`), the `4.5.1` sync (`7978050..8120876`) the `4.5.2` sync (`8120876..82b539c`), the `4.5.3` sync (`82b539c..44c96b9`, then `44c96b9..f9acc13` and `f9acc13..355fd17`) and the `4.5.4` sync (`355fd17..2bc6248`). The pin comparison described above
proves the imported files, not a successful subtree merge. Do not fabricate ancestry markers or bypass a failed comparison.
