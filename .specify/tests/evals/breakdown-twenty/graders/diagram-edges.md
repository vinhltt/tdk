---
type: regex
pattern: '^\s*N\d+ --> N\d+\s*$'
flags: m
match: "count:30"
target: { source: file, path: .specify/feature/sample-001/tasks-breakdown.md }
---
