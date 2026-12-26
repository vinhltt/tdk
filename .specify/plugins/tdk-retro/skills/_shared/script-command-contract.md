# Script Command Contract

Retro skills may call existing TDK TypeScript scripts. They must be safe from any current working directory.

## Root Resolver

Always pass the agent-resolved project root as the first shell argument before direct script calls:

```bash
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -f "$PROJECT_DIR/.specify/.specify.json" ]; then
  echo "Invalid project root: $PROJECT_DIR"
  echo 'Ask the user for the project root and re-run with: -- "<agent-resolved-project-root>"'
  exit 1
fi
```

## TDK Script Calls

Run bundled scripts with Node from `PROJECT_DIR` in a subshell. The script path is the `tdk-script` placeholder that the consuming `SKILL.md` maps in its Scripts and templates table; a `SKILL.md` writes it as `${CLAUDE_PLUGIN_ROOT}/scripts/<path>.js` directly:

```bash
(cd "$PROJECT_DIR" && node "<script path from the SKILL.md table>" ...)
```

## Langfuse Calls

Langfuse uses project `.env`, so run from `PROJECT_DIR`:

```bash
(cd "$PROJECT_DIR" && langfuse --env .env api traces list --session-id "{session-id}")
```

## Rules

- Do not `cd` into the script directory.
- Do not discover project root from shell environment variables or git state.
- Do not mutate the parent terminal working directory.
- If a script exits non-zero, stop the current skill step and report the exact error.
