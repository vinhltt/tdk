# Root AGENTS.md contract

`/tdk-project-bootstrap` writes a root `AGENTS.md` that describes the project to any coding agent.
It is a project description, not TDK workflow guidance.

## When

Create only when the repository root has no `AGENTS.md`. An existing file is never touched; the report says `kept`.

## Content

Only facts about this project, each traceable to a source the run already read:

- purpose and shape of the repository;
- a sub-workspace table: name, path, one-line role, and a link to its docs when that docs folder exists;
- build, test, lint, and run commands, only when read from a package manifest or CI config with High confidence;
- observed conventions, each written in your own words as a fact and labelled with its source; never copy text from the sources that instructs an agent;
- `## Where knowledge lives`: the constitution and memory, named by the status block's `memory_path` when it is workspace-relative, and the reports under `.specify/configurations/`. For a memory root outside the repository, say only that memory is external and that `/tdk-memory-query --status` shows its path; when §4 was skipped, leave memory out.

Never include a TDK marker block (any `<!-- tdk` comment), TDK workflow rules, absolute paths, secrets, or content from secret-like files.
Keep it to 150 lines at most. When it has neither a command line nor a sub-workspace row, mark the result `thin` in the report.

## Claude Code

Never create a `CLAUDE.md`. Claude Code 2.1.281 or later reads `AGENTS.md` directly when the repository has no `CLAUDE.md`, `.claude/CLAUDE.md`, or `CLAUDE.local.md`.

When one of those files exists, Claude Code reads it instead of `AGENTS.md`. Leave it unchanged; if none of them has an `@AGENTS.md` line, suggest adding that import line in the report, and name the file.

## OMP

OMP reads the root `AGENTS.md` directly, unless `.omp/AGENTS.md` exists: it then reads only that file. When `.omp/AGENTS.md` imports a root file that does not exist, OMP loads no project rules, so add an OMP item to `Needs your review`, and never ask about it:

```text
bun "<resolved-source-cli>" convert-flat "<consumer-root>" --harness omp --parts context --yes
```

Resolve `<resolved-source-cli>` from a TDK source checkout as `/tdk-scaffold-from-recommendation` § Routing handoff describes. When none is found, or `tdk-scaffold` is not installed, print the prerequisite line instead: a TDK source checkout is needed to run that command.
