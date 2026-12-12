# Glossary

Dùng glossary này khi TDK docs hoặc generated files có thuật ngữ mới với bạn.

| Term | Meaning |
|---|---|
| TDK | Prefix của workflow toolkit cho Claude Code. |
| Slash command | Command `/tdk-*` được gõ trong Claude Code chat. Bên trong, command là plugin skill. |
| Spec file | `.specify/specs/<id>/spec.md`, source of truth cho một feature hoặc child slice. |
| Requirement authority | File sở hữu accepted requirements. Với feature work, file này là `spec.md`. |
| Clarify | Bước hỏi và ghi lại các decision còn thiếu vào `spec.md`. |
| Plan file | `.specify/specs/<id>/plan.md`, implementation sequence cho accepted spec. |
| Phase | Một implementation chunk được liệt kê trong `plan.md`. |
| Implement | Bước execute một hoặc nhiều phase từ `plan.md`. |
| Artifact | File được generate hoặc maintain trong TDK workflow. |
| Gate | Check cần pass trước khi đi sang command tiếp theo. |
| Epic | Một nhóm công việc lớn nên được chia thành các child spec nhỏ hơn. |
| Child spec | Feature spec được tạo từ một slice của epic lớn. |
| Discovery | Context tùy chọn cho epic lớn. Discovery không sở hữu requirements. |
| Epic PRD | Product alignment và slice-map context cho epic. |
| HLD | High-level design context, thường dùng cho parent epic decomposition. |
| Task breakdown | Các child spec seed file được tạo từ epic PRD và HLD context. |
| Seed ref | `<epic-task-id>#<slice_key>`, dòng cuối của lệnh `/tdk-specify` gợi ý cho một seed. Child spec lưu giá trị này thành `promoted_from`. |
| Tracker sync | Plugin opt-in `tdk-tracker`, đưa epic, seed và spec lên issue tracker qua tích hợp mà khai báo `tracker` nêu tên, và ghi link của từng issue vào `tracker-links.md` hoặc `tracker_issue` của spec. |
| Viewpoint | Một hành vi quan sát được cần test, do `/tdk-test-e2e-viewpoint` ghi trong `viewpoints.md` kèm level, priority và nguồn trong spec. |
| Test case (TC) | Một test từng bước, `TC-NNN`, do `/tdk-test-e2e-testcase` ghi trong `testcases.md`; mỗi expected result trích một nguồn trong spec. Priority của nó là mức cao nhất trong các viewpoint nó phủ. |

## Short Mental Model

```text
epic -> discovery -> epic-prd -> epic-hld -> task-breakdown -> child specs
```

Cho mỗi child feature:

```text
specify -> clarify -> plan -> implement -> verify
```

## Source Of Truth Rules

- `spec.md` sở hữu feature requirements.
- `plan.md` sở hữu implementation order.
- Discovery và epic PRD cung cấp context, không phải final requirements.
- HLD hướng dẫn design và decomposition, không tự nó tạo implementation tasks.
- Generated files nên được đọc thông qua manifest hoặc index của chúng trước.
