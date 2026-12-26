---
name: tdk-setup-guide
description: "Interactive setup guide for TDK environment. Checks prerequisites, verifies config, troubleshoots issues. Use when asking 'how to set up', 'setup help', 'verify setup', 'check prerequisites', 'tdk setup', 'installation guide', 'troubleshoot setup'."
metadata:
  version: "5.0.6"
---

# TDK Setup Guide

Interactive guide for setting up and verifying the TDK environment.

## Critical Constraint

**DO NOT hallucinate or invent information.** All responses MUST be sourced from:
- Setup docs → the public TDK docs site, setup pages under `https://vinhltt.github.io/tdk-docs/setup/` (start at `https://vinhltt.github.io/tdk-docs/setup/installation/`)
- Setup script → `.specify/setup.sh`
- Config files → `.specify/.specify.json`, `.mcp.json`

If information is not found in these sources, respond: "No documentation found for this topic." Never fabricate setup steps, commands, or config values.

## Usage

```
/tdk-setup-guide                     # Full setup overview + status check
/tdk-setup-guide check               # Verify all prerequisites & config
/tdk-setup-guide <topic>             # Guide for a specific setup topic
/tdk-setup-guide troubleshoot        # Diagnose common issues
```

## Arguments

Parse `$ARGUMENTS` to determine mode:

| Pattern | Mode |
|---------|------|
| Empty / no args | **Overview** |
| `check` or `verify` | **Check** |
| `troubleshoot` or `debug` | **Troubleshoot** |
| Any other text | **Topic Detail** (match against setup doc topics) |

## Tool Strategy

Setup docs are not installed in the project; read them from the public docs site. Setup pages:

| Page | URL |
|------|-----|
| Installation (quick setup, prerequisites, verification, troubleshooting) | `https://vinhltt.github.io/tdk-docs/setup/installation/` |
| Claude Code environment (Python venv) | `https://vinhltt.github.io/tdk-docs/setup/claude-code-environment/` |
| Plugin marketplace setup | `https://vinhltt.github.io/tdk-docs/setup/plugin-marketplace-setup/` |
| Context7 MCP setup | `https://vinhltt.github.io/tdk-docs/setup/ctx7-mcp-setup/` |
| GitHub MCP setup | `https://vinhltt.github.io/tdk-docs/setup/github-mcp-setup/` |
| Obsidian plugins on Windows | `https://vinhltt.github.io/tdk-docs/setup/obsidian-plugins-windows/` |

If the site cannot be fetched, say so, give the user the page URL, and continue with the local checks.

| Task | Tool | Why |
|------|------|-----|
| Read setup docs | `WebFetch` on the page URL | Get full guide content |
| Find setup topic | Match the topic against the setup page table | One page per topic |
| Verify prerequisites | `Bash` — run check commands | Real system state verification |
| Check config exists | `Glob` for config files | Fast path validation |
| Search troubleshooting | `WebFetch` the installation page, then look in its Troubleshooting section | Match error messages |

## Mode: Overview (no args)

1. Fetch `https://vinhltt.github.io/tdk-docs/setup/installation/` — display the Quick Setup and Troubleshooting sections
2. List the streamlined setup guide:

```markdown
## Setup Topics

| Topic | Guide |
|-------|-------|
| Full Setup | [Installation](https://vinhltt.github.io/tdk-docs/setup/installation/) |
| Python venv | [Claude Code Environment](https://vinhltt.github.io/tdk-docs/setup/claude-code-environment/) |
| Plugin registration | [Plugin Marketplace Setup](https://vinhltt.github.io/tdk-docs/setup/plugin-marketplace-setup/) |
| Context7 MCP | [Context7 MCP Setup](https://vinhltt.github.io/tdk-docs/setup/ctx7-mcp-setup/) |
| GitHub MCP | [GitHub MCP Setup](https://vinhltt.github.io/tdk-docs/setup/github-mcp-setup/) |
| Obsidian (Windows) | [Obsidian Plugins Windows](https://vinhltt.github.io/tdk-docs/setup/obsidian-plugins-windows/) |

Use `/tdk-setup-guide check` to verify your environment, or `/tdk-setup-guide <topic>` to jump to the setup guide.
```

## Mode: Check (`check` or `verify`)

Run verification commands and report status. Execute these sequentially:

### Step 1 — System prerequisites
```bash
git --version
node --version
bun --version
```

The plugin scripts run on Node 22 or newer; a lower or missing Node is FAIL.

Python 3.8+ is optional. Run this block as one command. Each probe sets `PYTHON_MANAGER_AUTOMATIC_INSTALL=false` so the Windows Python install manager never installs anything, and `py -3` is tried only on Git Bash/MSYS/Cygwin:

```bash
probe() {
  local v
  v=$(PYTHON_MANAGER_AUTOMATIC_INSTALL=false "$@" -c 'import sys; print(sys.version.split()[0])' 2>/dev/null) || v=""
  echo "$*: ${v:-not found}"
}
probe python
probe python3
case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*) probe py -3 ;;
esac
```

A version below 3.8 counts as not found. Report Python from the labelled lines:

| Result | Status |
|--------|--------|
| `python` prints 3.8+ | OK |
| Only `python3` or `py -3` prints 3.8+ | WARN — "`python` command not found": the skills that need Python call bare `python` |
| No line prints 3.8+ | WARN — "not found (optional)", never FAIL |

Take the fix for a WARN from the setup guide's Troubleshooting table.

### Step 2 — Python venv

When Step 1 found no Python, skip this step and report Python venv as SKIPPED. A missing venv or a failed import is WARN, not FAIL: setup treats the venv as non-blocking.

```bash
# Check venv exists
ls .venv/Scripts/python.exe 2>/dev/null || ls .venv/bin/python3 2>/dev/null

# Check key imports
.venv/Scripts/python.exe -c "import requests, dotenv, yaml, git; print('OK')" 2>/dev/null || \
.venv/bin/python3 -c "import requests, dotenv, yaml, git; print('OK')" 2>/dev/null
```

### Step 3 — TDK config
```bash
# Check .specify.json exists and is valid
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -f "$PROJECT_DIR/.specify/.specify.json" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR" && node "${CLAUDE_PLUGIN_ROOT}/scripts/commands/detect-config.js")
' -- "<agent-resolved-project-root>"
```

Ask the user for the project root if `<agent-resolved-project-root>` cannot be identified confidently; do not pass the placeholder literally.

### Step 4 — Claude command registration
```bash
# Check if Claude CLI can list installed command packages
claude plugin marketplace list 2>/dev/null
```

### Step 5 — MCP config
```bash
# Check .mcp.json exists (don't print contents — may contain API keys)
test -f .mcp.json && echo ".mcp.json: EXISTS" || echo ".mcp.json: MISSING"
```

### Output format

Status is OK, WARN, FAIL, or SKIPPED.

```markdown
## Environment Check Results

| Component | Status | Detail |
|-----------|--------|--------|
| Git | OK | v2.43.0 |
| Node | OK | v22.12.0 |
| Python | OK | 3.11.5 |
| Python venv | OK | .venv/ exists, imports pass |
| .specify.json | OK | configFound=true, WORKSPACE=example-workspace |
| TDK command packages | OK | command packages registered |
| .mcp.json | OK | EXISTS |

### Actions needed:
1. Install missing tools or re-run setup: see [Installation](https://vinhltt.github.io/tdk-docs/setup/installation/)
```

## Mode: Topic Detail (`<topic>`)

1. Match `<topic>` against setup doc filenames and content:
   - Match the topic against the setup page table and the aliases below
   - If no page matches, fetch the installation page and look for a section on the topic
2. Fetch the matched page → display relevant sections
3. If topic is about a specific step in the setup README, extract just that section

**Topic aliases:**

| Input | Matches |
|-------|---------|
| `python`, `venv` | claude-code-environment |
| `commands`, `registration` | plugin-marketplace-setup |
| `ctx7`, `context7` | ctx7-mcp-setup |
| `github`, `gh` | github-mcp-setup |
| `obsidian` | obsidian-plugins-windows |
| `mcp` | installation |

## Mode: Troubleshoot (`troubleshoot` or `debug`)

1. Run **Check** mode first to identify failing components
2. For each failure, look up the matching solution in the Troubleshooting section of `https://vinhltt.github.io/tdk-docs/setup/installation/`
3. If user describes a specific error:
   - Look for the error message in the installation page's Troubleshooting section
   - Then in the Troubleshooting section of the setup page for that topic
4. Present:

```markdown
## Troubleshooting

### Issue: [detected or described issue]
**Cause:** [from troubleshooting table]
**Solution:** [from troubleshooting table]
**Guide:** [link to relevant setup doc section]
```

## Error Handling

| Case | Action |
|------|--------|
| Topic not found | "No setup guide for '<topic>'. Available topics: [list]. Use `/tdk-setup-guide` for overview." |
| Command not available | Skip that check, report as "SKIPPED — command not found". Python is the exception: report it as Step 1 describes (WARN) |
| .mcp.json missing | Warn but don't fail — it's gitignored, needs manual creation |
| OS detection needed | Use `uname -s` or check for Windows-specific paths |
