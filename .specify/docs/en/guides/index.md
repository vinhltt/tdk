# TDK Guides

> Pick the guide that matches your situation.
> `/tdk-*` commands run in the Claude Code chat, not in a terminal.

## Start Here

| Situation | Open | Why |
|---|---|---|
| New machine or freshly cloned repo | [Setup Guide](setup/setup-guide.md) | Install TDK and confirm `/tdk-*` commands appear |
| Existing repo with TDK installed but no project setup yet | [Brownfield Project Bootstrap](scenarios/11-brownfield-project-bootstrap.md) | Run `/tdk-project-bootstrap` once, then review its report |
| New project, broad feature, or vague idea | [Epic Start Guide](scenarios/00-epic-start-guide.md) | Turn an epic into child feature specs |
| One clear child feature or seed to build | [Child Feature Implementation](scenarios/01-child-feature-implementation.md) | Go straight to spec, plan, implement |
| Not sure which workflow fits | [Scenario Catalog](scenarios/scenario-catalog.md) | Compare common scenarios before choosing |
| New to TDK terminology | [Glossary](concepts/glossary.md) | Understand terms used across guides |
| Looking up one command | [Skills Guide](skills-guide.md) | Syntax, modes, inputs, and outputs |

## Default Project Flow

```text
/tdk-discovery
-> /tdk-epic-prd
-> /tdk-epic-hld
-> /tdk-task-breakdown
-> child /tdk-specify
-> /tdk-clarify
-> /tdk-plan
-> /tdk-implement
```

If the work is already one small clear feature, skip the epic commands and start at `/tdk-specify`.

When a feature is `done` or `cancelled`, close it out with `/tdk-archive`. See [Close-out And Archive](skills-guide.md#close-out-and-archive).

## Choose Your Path

| I need to... | Go to |
|---|---|
| Install and verify TDK | [Setup Guide](setup/setup-guide.md) |
| Set up an existing repository with `/tdk-project-bootstrap` | [Brownfield Project Bootstrap](scenarios/11-brownfield-project-bootstrap.md) |
| Start an epic and break it into child work | [Epic Start Guide](scenarios/00-epic-start-guide.md) |
| Implement one child feature | [Child Feature Implementation](scenarios/01-child-feature-implementation.md) |
| Follow a real-world recipe | [Scenario Catalog](scenarios/scenario-catalog.md) |
| Understand when a child seed becomes a spec | [Promote Convention](concepts/promote-convention.md) |
| Sync epics and specs with an issue tracker (opt-in) | [Issue Tracker Sync](setup/setup-guide.md#issue-tracker-sync-optional) |
| Add E2E UI tests for an implemented feature (opt-in, Beta) | [E2E UI Tests](setup/setup-guide.md#e2e-ui-tests-optional-beta) |
| Look up TDK terminology | [Glossary](concepts/glossary.md) |
| Look up commands, modes, and options | [Skills Guide](skills-guide.md) |
| See what each command reads and writes | [Workflow Map](workflow-map.md) |
