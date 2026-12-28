---
type: regex
pattern: '^(?=[\s\S]*\n\s*N001 --> N002\s*\n)(?=[\s\S]*\n\s*N002 --> N003\s*\n)'
target: { source: file, path: .specify/feature/sample-001/tasks-breakdown.md }
---
