---
name: tdk-load-project-context
description: "Load project configuration and resolve feature directory from validated TASK_ID.
  Called by: tdk-consistency-check, tdk-review, tdk-clarify,
  tdk-implement, tdk-plan, tdk-archive, tdk-task-breakdown, tdk-test-evidence,
  tdk-tracker-sync, tdk-tracker-pull,
  tdk-specify (supports --fast mode).
  NOT user-invocable."
user-invocable: false
metadata:
  version: "5.4.3"
  category: "Configuration"
  input_format: "Validated TASK_ID, require_feature_dir flag (default true), require_prefix_validation flag (default true)"
  output_format: "PROJECT_CONTEXT object, FEATURE_DIR path, TRACKER_CONFIG and TRACKER_CONFIG_ERROR"
---

## Load Project Context

Receive a validated `TASK_ID` from the calling skill (output of `tdk-validate-task-id`). Load project configuration and resolve the feature directory.

### 1. Run config detection

Execute from repo root:
```bash
bash -lc '
PROJECT_DIR="${1}"
if [ -z "$PROJECT_DIR" ] || [ ! -f "$PROJECT_DIR/.specify/.specify.json" ]; then
  echo "Invalid project root: $PROJECT_DIR" >&2
  exit 1
fi
(cd "$PROJECT_DIR" && node "${CLAUDE_PLUGIN_ROOT}/scripts/commands/detect-config.js")
' -- "<agent-resolved-project-root>"
```

The agent must resolve `<agent-resolved-project-root>` from the active coding harness/session before running the command. Ask the user for the project root if it is unclear; do not pass the placeholder literally.

Parse JSON output into `PROJECT_CONTEXT`.

### 2. Process config result

**If `PROJECT_CONTEXT.configFound` is `true`:**
- Store `PROJECT_NAME`, `PROJECT_PATH`, `METADATA` for context.
- Read each file in `RULES_FILES` array.
- Apply `INLINE_RULES` to generation guidelines.
- Use `METADATA` (language, framework) for tech-specific guidance.

**If `PROJECT_CONTEXT.configFound` is `false`:**
- Continue with defaults (backward compatible).

**If a rules file is not found:**
- Warning: `Rule file not found: {path}` — continue without it.

### 3. Validate prefix against config

> Skip this step if `require_prefix_validation` is `false`.

- Extract prefix from `TASK_ID` (part before the number).
- Check prefix is in `PROJECT_CONTEXT.featureEnv.prefixList` (from `.specify.json`).
- If prefix not found → WARNING (non-blocking), inform user.

### 4. Resolve feature directory

> Skip this step if `require_feature_dir` is `false`.

- Default folder from `PROJECT_CONTEXT.featureEnv.defaultFolder` (fallback: `feature`).
- Pattern: `.specify/{folder}/{task-id}/`
- If directory not found → ERROR, suggest running `/tdk-specify` first.

### Output Contract

Return these values to the calling skill:
- `PROJECT_CONTEXT` — full config object (PROJECT_NAME, METADATA, RULES_FILES, INLINE_RULES, FEATURE_ENV, TEST_CONFIG)
- `FEATURE_DIR` — resolved absolute path to the feature directory (when `require_feature_dir` is `true`)
- `TRACKER_CONFIG` — the free-text `tracker` declaration string (for example `use skill gh-community:gh-cli — repo sample-org/sample-repo`), taken from `trackerConfig` in the `detect-config` envelope; absent (`null`) when no `tracker` is configured or it is not a non-empty string
- `TRACKER_CONFIG_ERROR` — taken from `trackerConfigError` in the same envelope: set when `tracker` is present but is not a non-empty string (such as the object block of `tdk-tracker` 1.x), with how to rewrite it; `null` otherwise

### Project Context Reference

After loading, the calling skill has access to:
- Project: `{PROJECT_NAME}`
- Language: `{metadata.language}`
- Framework: `{metadata.framework}`
- Rules: Applied from `RULES_FILES` and `INLINE_RULES`
