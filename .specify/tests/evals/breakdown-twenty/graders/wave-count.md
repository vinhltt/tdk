---
type: regex
pattern: '^- Wave \d+: '
flags: m
match: "count:9"
target: { source: file, path: .specify/feature/sample-001/tasks-breakdown.md }
---
