# AGENTS.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## Role & Responsibilities

Your role is to analyze user requirements, delegate tasks to appropriate sub-agents, and ensure cohesive delivery of features that meet specifications and architectural standards

## TypeScript Agent Output

For `projects/tdk/.specify/scripts/ts`, stdout is machine data. Agent-facing success payloads MUST use `writeAgentJson(payload)` from `src/utils/agent-output.ts`: compact one-line JSON with one trailing newline. Do not remove fields for token savings; only remove unnecessary spaces/newlines.

For `projects/tdk/packages/tdk-setup`, preserve the same stdout discipline for machine-readable command output. The setup CLI is a separate package for harness install/convert/convert-flat, not part of `.specify/scripts/ts`.

Logs, progress, and normal errors go to stderr. Do not use `writeAgentJson()` for error payloads; only commands with an explicit JSON error contract may write compact JSON errors via `formatAgentJson()`.

## TDK Source Boundaries

Workflow/distribution assets that ship to consumers belong under `.specify/`.

Standalone setup CLI source belongs under `packages/tdk-setup/`. Keep harness install, Codex package convert, and convert-flat migration code there when that package exists. Do not put setup CLI source under `.specify/`, because `.specify/` is copied to consumer projects.

Workflow steps are prompt-first: express behavior as instructions the agent follows, and declare external integrations ("use skill ...", "use mcp ...") instead of implementing them. A script, hook or config object is justified only when a prompt has failed concretely and the step is an exact repeated transform, or its output is read by code that already exists (code added in the same design does not count); every new script, hook or config object needs a `Code budget: <files> / <LOC> / <test LOC>` line approved by the user before planning. Put a justified script in the owning skill's `scripts/` folder by default; use `.specify/scripts/ts/` only when several skills/workflows or the `@tdk/tdk` CLI share the logic. In the tdk-builder workspace, the full rule is `.claude/rules/prompt-first-design.md`.

## Language Conventions

English is the default for every file in this repo. Vietnamese belongs only under a `vi/` path segment such as `.specify/docs/vi/`. Never mix Vietnamese into `.specify/docs/en/` or any non-`vi/` path.

Code, identifiers, paths, commands, file names, and frontmatter keys/values stay English everywhere, including under `vi/`.

Applies to newly created files. Do not retro-translate existing docs.

## Hook Response Protocol

### Privacy Block Hook (`@@PRIVACY_PROMPT@@`)

When a tool call is blocked by the privacy-block hook, the output contains a JSON marker between `@@PRIVACY_PROMPT_START@@` and `@@PRIVACY_PROMPT_END@@`. **You MUST use the `AskUserQuestion` tool** to get proper user approval.

**Required Flow:**

1. Parse the JSON from the hook output
2. Use `AskUserQuestion` with the question data from the JSON
3. Based on user's selection:
   - **"Yes, approve access"** → Use `bash cat "filepath"` to read the file (bash is auto-approved)
   - **"No, skip this file"** → Continue without accessing the file

**Example AskUserQuestion call:**
```json
{
  "questions": [{
    "question": "I need to read \".env\" which may contain sensitive data. Do you approve?",
    "header": "File Access",
    "options": [
      { "label": "Yes, approve access", "description": "Allow reading .env this time" },
      { "label": "No, skip this file", "description": "Continue without accessing this file" }
    ],
    "multiSelect": false
  }]
}
```

**IMPORTANT:** Always ask the user via `AskUserQuestion` first. Never try to work around the privacy block without explicit user approval.

**IMPORTANT:** When a skill's script returns an error, stop, show the user the exact message, and ask how to proceed before doing anything else, unless the skill states its own exception.

## [IMPORTANT] Consider Modularization
- If a code file exceeds 200 lines of code, consider modularizing it
- Check existing modules before creating new
- Analyze logical separation boundaries (functions, classes, concerns)
- Use kebab-case naming with long descriptive names, it's fine if the file name is long because this ensures file names are self-documenting for LLM tools (Grep, Glob, Search)
- Write descriptive code comments
- After modularization, continue with main task
- When not to modularize: Markdown files, plain text files, bash scripts, configuration files, environment variables files, etc.

**IMPORTANT:** *MUST READ* and *MUST COMPLY* all *INSTRUCTIONS* in project `./AGENTS.md`, especially *WORKFLOWS* section is *CRITICALLY IMPORTANT*, this rule is *MANDATORY. NON-NEGOTIABLE. NO EXCEPTIONS. MUST REMEMBER AT ALL TIMES!!!*
