---
name: tdk-skill-guide
description: "Interactive guide for TDK skills and commands. Shows usage, scenarios, tips, and skill discovery. Use when asking 'how to use /tdk-*', 'what skills are available', 'show scenario', 'find a skill for X', 'tdk guide', 'tdk help'."
metadata:
  version: 2.2.6
---

# TDK Skill Guide

Interactive guide for discovering and using TDK skills in the marketplace.

## Critical Constraint

**DO NOT hallucinate or invent information.** All responses MUST be sourced from:
- Skill info → the session's installed-skill catalog: each skill's name, description and argument hint as the runtime lists them
- Skill summaries and command details → the TDK skills guide, `https://vinhltt.github.io/tdk-docs/tdk-skills-guide/`
- Scenarios → the scenario pages of the public docs site, `https://vinhltt.github.io/tdk-docs/scenarios/<slug>/`
- Setup → `https://vinhltt.github.io/tdk-docs/setup/installation/`

If information is not found in these sources, respond: "No documentation found for this topic." Never fabricate usage examples, parameters, or workflows.

## Tool Strategy

TDK guides are not installed in the project; they live on the public docs site `https://vinhltt.github.io/tdk-docs/`. Never read skill files of other plugins from disk; take skill names and descriptions from the session's skill catalog.

| Task | Tool |
|------|------|
| List installed TDK skills | The session's skill catalog (names starting with `tdk-`, or plugin-qualified `tdk-<plugin>:<skill>`) |
| Read a guide or scenario page | `WebFetch` on the page URL |
| List scenarios | `WebFetch` `https://vinhltt.github.io/tdk-docs/` and read the Scenarios section of its navigation |
| Find a keyword in a page | `WebFetch` the page with a prompt that asks for the passages naming the keyword |

Known pages:

| Page | URL |
|------|-----|
| Overview and guide index | `https://vinhltt.github.io/tdk-docs/` |
| TDK skills guide | `https://vinhltt.github.io/tdk-docs/tdk-skills-guide/` |
| Epic start guide | `https://vinhltt.github.io/tdk-docs/epic-start-guide/` |
| Document flow | `https://vinhltt.github.io/tdk-docs/document-flow/` |
| Scenarios | `https://vinhltt.github.io/tdk-docs/scenarios/<NN-slug>/`, for example `https://vinhltt.github.io/tdk-docs/scenarios/01-full-feature-development/` |
| Setup | `https://vinhltt.github.io/tdk-docs/setup/installation/` |

### Site Availability Check

When the first page fetch fails, answer from the skill catalog alone for the rest of the session, say that the guides could not be fetched, and give the user the page URL to open. Do not retry the site after a failure.

### Preferred flow per mode

- **Overview**: fetch the overview page → fetch the skills guide → list skills from the skill catalog
- **Skill Detail**: find the skill in the skill catalog → fetch the skills guide for its section
- **Search**: match the keyword in the skill catalog → fetch the skills guide and the matching scenario pages
- **Tips**: fetch the skills guide for tips and gotchas of the skill
- **Scenario**: list scenarios from the site navigation → fetch the matched page

## Usage

```
/tdk-skill-guide                        # Overview + all skill categories
/tdk-skill-guide <skill-name>           # Detailed guide for a specific skill
/tdk-skill-guide scenario <number>      # Show a specific workflow scenario
/tdk-skill-guide search <keyword>       # Find skills by keyword
/tdk-skill-guide tips <skill-name>      # Best practices & gotchas for a skill
```

## Arguments

Parse `$ARGUMENTS` to determine mode:

| Pattern | Mode |
|---------|------|
| Empty / no args | **Overview** |
| `scenario <N>` or `scenario <keyword>` | **Scenario** |
| `search <keyword>` | **Search** |
| `tips <skill-name>` | **Tips** |
| Any other text | **Skill Detail** (treat as skill name) |

## Mode: Overview (no args)

1. Fetch `https://vinhltt.github.io/tdk-docs/` — display the quick start + guide index
2. Fetch `https://vinhltt.github.io/tdk-docs/tdk-skills-guide/` — display the skill directory summary and category groups
3. List TDK skills from the session's skill catalog with name + description
4. Group skills by user-facing workflow area, not by package id. Derive the
   area from the skill descriptions and the skills guide's categories, but do
   not display package ids as headings:

   ```markdown
   ## Available Skills

   ### Core Workflows
   | Skill | Description |
   |-------|-------------|
   | /tdk-specify | Create feature spec from natural language |
   | /tdk-plan | Generate implementation plan |
   | ... |

   ### Utilities And Setup
   | ... |
   ```

5. End with: "Use `/tdk-skill-guide <skill-name>` for detailed usage, `/tdk-skill-guide scenario <N>` for workflow examples, or read https://vinhltt.github.io/tdk-docs/tdk-skills-guide/ for contact-card summaries."

## Mode: Skill Detail (`<skill-name>`)

1. Find the skill in the session's skill catalog
   - Try exact match first, then fuzzy (e.g., "specify" matches "tdk-specify")
   - If multiple matches, list them and ask user to pick

2. Take its name, description and argument hint from the catalog

3. Fetch `https://vinhltt.github.io/tdk-docs/tdk-skills-guide/` — extract the skill's summary, modes, options, use case, and relevant usage section

4. List related scenarios: the scenario pages that name the skill (fetch the scenario list, then the pages that look related)

5. Present combined output:
   ```markdown
   ## /tdk-specify

   **Description:** Create feature specification from natural language

   ### Usage
   [from the skill catalog and the skills guide]

   ### Tips & Details
   [from skills guide sections]

   ### Related Scenarios
   - [01 - Full Feature Development](https://vinhltt.github.io/tdk-docs/scenarios/01-full-feature-development/)
   - [02 - Quick Specification](https://vinhltt.github.io/tdk-docs/scenarios/02-quick-specification/)
   ```

## Mode: Scenario (`scenario <N>` or `scenario <keyword>`)

1. Fetch `https://vinhltt.github.io/tdk-docs/` and read the Scenarios section of its navigation → find the matching page
   - If `<N>` is a number: match the page whose slug starts with `{N}-` (two digits, e.g. `01-`)
   - If `<keyword>`: match the scenario titles, then fetch candidate pages
2. Fetch the matched page — read scenario content
3. If no match: list all available scenarios
4. Display the scenario content with a header note:
   ```
   > Scenario from https://vinhltt.github.io/tdk-docs/scenarios/
   ```

## Mode: Search (`search <keyword>`)

Search across all sources:

1. **Skill names & descriptions**: matches in the session's skill catalog
2. **TDK skills guide**: passages in `https://vinhltt.github.io/tdk-docs/tdk-skills-guide/` that name the keyword
3. **Scenarios**: scenario pages whose title or content names the keyword

Present results grouped by source:

```markdown
## Search Results for "<keyword>"

### Skills
- **/tdk-specify** — Create feature spec from natural language

### TDK Skills Guide
- "Use /tdk-specify to kick off the workflow..."

### Skill Directory
- **/tdk-plan** — modes and use cases

### Scenarios
- **01-full-feature-development** — mentions keyword in step 3
- **02-quick-specification** — mentions keyword in overview
```

## Mode: Tips (`tips <skill-name>`)

Extract best practices and gotchas from existing docs only:

1. Find the skill in the skill catalog (same as Skill Detail mode)
2. Fetch `https://vinhltt.github.io/tdk-docs/tdk-skills-guide/` — extract tips, best practices and gotchas for the skill
3. Fetch the scenario pages that name the skill — extract usage patterns (what comes before/after)
4. Present:

```markdown
## Tips for /tdk-specify

### Best Practices
[extracted from skills guide tips section]

### Common Workflow Patterns
- Usually preceded by: feature description in natural language
- Usually followed by: `/tdk-clarify` → `/tdk-plan`
[extracted from scenarios]

### Gotchas
[extracted from the skills guide or the skill's catalog description]
```

**If no tips/gotchas found in docs:** respond "No specific tips documented for this skill yet. See `/tdk-skill-guide <skill-name>` for general usage."

## Error Handling

| Case | Action |
|------|--------|
| Site fetch fails | Answer from the skill catalog only, name the page URL for the user to open. No retry. |
| Skill not found | "Skill '<name>' not found. Did you mean: [list close matches]?" |
| Scenario number not found | "Scenarios available: [list from the site navigation]. Use `/tdk-skill-guide` for full list." |
| No search results | "No results for '<keyword>'. Try broader terms or `/tdk-skill-guide` for overview." |
| No TDK skills in the catalog | "No TDK skills are installed in this session. See https://vinhltt.github.io/tdk-docs/setup/installation/" |
