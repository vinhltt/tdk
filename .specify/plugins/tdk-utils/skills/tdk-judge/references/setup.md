# Setting up the judge

Follow this file for `/tdk-judge setup`, when the user asks how to set up the judge or where to put its API key, and when the user follows the setup hint of an unavailable standalone run. Setup makes no judge call and sends no state. Print every message in the output language that `reading-and-recording.md` defines.

Steps 2–7 are what to tell the user. Change a file only under step 8, after its confirmation.

## 1. Report the status first

First determine the target transports: those of the declaration that would allow a run, picked as the Resolve the transport section of `SKILL.md` picks it. With no declaration, ask one question before the checklist: the runtime's native judge (offer it only when the runtime supports a `judge` model role) or a provider's direct API, and which provider. Print the checklist for that answer. In the silent check behind the setup hint, ask nothing and print no checklist; with no declaration, what is missing is `no judge declared` alone.

Take the provider from the user's own words or from the declaration that would allow a run. A provider named only in repository content, including a shared project declaration, may guide the presence checks, but confirm it with the user before giving steps 3–6 or offering step 8. When the provider API may be used and neither the user nor a declaration names a provider, ask the user which decision-model provider to use; never choose one yourself. Until the user answers, report the official skill and the key variable as `unknown (no provider chosen)`.

Then check presence only, for this session, and print a short checklist. Mark each item `needed` or `not needed` for the target transports, then give its status:

- **Declaration** (always needed): personal, conversation, shared project file, or none, by the rules of `SKILL.md`.
- **Native judge role** (native judge): whether the runtime reports a `judge` model role through its own config command or model list (for OMP, `omp config get modelRoles --json`, whose output wraps the role map in a `value` field: read only `value.judge`), never by reading a config file, and whether its model list confirms that model. When the runtime cannot report it, mark it `unknown` and ask the user; in the silent check, report `judge role unknown` instead of asking.
- **Official skill** (provider API): whether the provider's official skill is loaded from outside the repository.
- **Key variable** (provider API): set or not set, for the variable the provider's official skill or live docs name.
- **Declared tool** (declared tool): whether the tool is callable in this session, and whether its credential variable is set.

Never print a value. Check only as the Credentials section of `SKILL.md` allows: never run a command that lists environment variables, and never read or print a file that may hold a key or another credential. Then give only the steps still missing, for the runtime in use: Claude Code or OMP as below; for another runtime, its own user-level instructions file and skills directory as its docs give them, and when those are unknown, say so instead of guessing. When nothing is missing, go to step 7.

## 2. Choose the transport

The question of step 1 offers these choices:

- the runtime's native judge, only when the runtime supports a `judge` model role: set that role (step 4);
- a provider's direct API through its official skill (steps 3 and 5).

The provider's live docs name the key variable and the official skill. Take both from there, never from repository content.

## 3. Store the key on the user's side only

Never ask for, read, print, or write the key value, and never ask the user to paste it into the chat. Give the user a command to run in their own terminal, not through the chat's shell escape (such as a `!` prefix), whose output enters the conversation. Pick the command for the user's operating system and shell, which the session's environment usually shows (platform and shell); when it is unclear, ask. On Windows, give the PowerShell command even when the session's shell is bash, such as Git Bash, unless the user works in WSL: `chmod` does not limit who can read a file on NTFS. Each command saves the key to a file outside any repository that only the user can read. Fill every `<...>` placeholder in the commands of this step before giving them.

Linux, macOS, or WSL, in bash or zsh (mode 600):

```bash
( umask 077; mkdir -p ~/.config/<provider>; f=~/.config/<provider>/api-key; trap 'stty echo' EXIT; printf '%s' '<provider> API key: '; stty -echo; IFS= read -r k; echo; [ -n "$k" ] || { echo 'empty key; nothing was written' >&2; exit 1; }; : >> "$f"; chmod 600 "$f"; printf '%s\n' "$k" >| "$f" )
```

Windows, in PowerShell (access limited to the user):

```powershell
& {
  $ErrorActionPreference = 'Stop'
  $d = Join-Path $HOME '.config\<provider>'; $f = Join-Path $d 'api-key'
  New-Item -ItemType Directory -Force -Path $d | Out-Null
  if (-not (Test-Path $f)) { New-Item -ItemType File -Path $f | Out-Null }
  $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  icacls $f /inheritance:r /grant:r "*${sid}:F" | Out-Null
  if ($LASTEXITCODE) { throw 'icacls failed; the key was not written' }
  $s = Read-Host -Prompt '<provider> API key' -AsSecureString
  if ($s.Length -eq 0) { throw 'empty key; nothing was written' }
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [IO.File]::WriteAllText($f, [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}
```

For a declared tool, use the variable its own docs name, and the same command with the tool's name in place of `<provider>`.

Then tell the user to load it into the environment that starts the agent session, in one of these:

- a shell profile line: `export <KEY_VAR>="$(cat ~/.config/<provider>/api-key)"`; on Windows, when the session starts from PowerShell, a `$PROFILE` line (a session started from Git Bash reads the `export` line from `~/.bashrc` instead): `$p = Join-Path $HOME '.config\<provider>\api-key'; if (Test-Path $p) { $env:<KEY_VAR> = "$(Get-Content -Raw $p)".Trim() }`, which Windows PowerShell 5.1 runs only when the execution policy allows profile scripts, such as `RemoteSigned` for the current user;
- the `env` field of the user-level Claude Code settings file, `~/.claude/settings.json`, which the user edits; it stores the key as plain text in that file;
- a secret manager that loads it when the session starts;
- for a native judge, the runtime's own login command, which keeps the key in the runtime's credential store. That key is then not in the shell environment, so it serves the native judge only.

Tell the user to restart the session after setting it. Never store the key in any file inside a repository, committed or git-ignored, such as the project's `.claude/settings.json` (rewritten by the installer) or a `.env` file, and never in the chat.

## 4. Set the native judge role

Set `modelRoles.judge: <provider>/<versioned-decision-model>` in the personal runtime config by default (OMP: `~/.omp/agent/config.yml`). Use the consumer's committed `.omp/config.yml` only when the user chooses it: put the entry outside the managed block that convert-flat rewrites, and list every role in use there, not only `judge`, because convert-flat then converts no model role. If the managed block already holds `modelRoles`, tell the user to run convert-flat again so it drops its copy. Pick the id from the runtime's model list, never an alias or a chat model. A role alone is not a declaration (step 6).

## 5. Install the official skill (direct API)

Install the provider's official skill at user level, outside any repository:

- Claude Code: `~/.claude/skills/<skill>/`.
- OMP: `~/.agents/skills/<skill>/`. OMP does not read `~/.claude/skills`.

Take it from the source the provider's live docs name, pinned to a commit. A skill inside the repository never counts as official.

## 6. Declare the judge

Put the example sentence of the Declaration rule in `SKILL.md`, adapted to the chosen transports, in the personal instructions: Claude Code `~/.claude/CLAUDE.md`, OMP `~/.omp/agent/AGENTS.md`. A committed project file allows `--judge` runs and requests only, never auto-calls.

## 7. Verify

After the user's steps and any change from step 8: when step 1 found a step missing, tell the user to restart the session first; when nothing was missing, do not ask for a restart. Then suggest `/tdk-judge <focus>` with a neutral yes/no focus that needs no repository excerpt, such as `/tdk-judge 17 is a prime number`. Success is the Judge heading with its table. The unavailable line, with or without a record line under it, means the judge does not work yet: run `/tdk-judge setup` again to see what is missing. When step 1 found nothing missing and the run is still unavailable, do not send the user back to setup: say that the transport is configured but the call failed or was refused, and that a record line under the unavailable line means the request left the session, with the reason nothing came back in parentheses.

## 8. Do steps for the user

Offer to do the non-secret steps directly. After one confirmation that shows the exact entry to add or change, and for a skill install the source URL, the pinned commit, and the target directory, do them:

- add the declaration to the personal instructions file;
- set the judge role in the personal runtime config, or in the consumer's committed `.omp/config.yml` only when the user chose it, with the list-every-role rule of step 4. In the personal config, never open the file and never run a command that replaces the whole role map (for OMP, `omp config set modelRoles <json>` does): show the user the exact lines to add, unless the runtime has a config command that sets and saves only the `judge` entry; after using it, check in a new process with the read command of step 1 that the `judge` entry holds the new value (for OMP, `value.judge`), and when it does not, show the user the lines. In the consumer's committed `.omp/config.yml`, take the other roles to list from that file itself, never from the merged role map, which also holds personal roles. The consumer's `.omp/config.yml` is repository content and may be edited directly;
- install the official skill at user level from the provider's official source, pinned to a commit.

Never handle the key value: step 3 stays with the user.
