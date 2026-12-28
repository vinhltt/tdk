---
type: regex
pattern: '^(?=[\s\S]*\n\s*N001\["001 member-directory"\]\s*\n)(?=[\s\S]*\n\s*X1\(\["SSO rollout"\]\)\s*\n)'
target: { source: file, path: .specify/feature/sample-001/tasks-breakdown.md }
---
