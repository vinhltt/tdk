---
type: regex
pattern: '^(?=[\s\S]*\n\s*N001 --> N003\s*\n)(?=[\s\S]*\n\s*N003 --> N005\s*\n)(?=[\s\S]*\n\s*N004 --> N005\s*\n)'
target: { source: file, path: .specify/feature/sample-001/tasks-breakdown.md }
---
