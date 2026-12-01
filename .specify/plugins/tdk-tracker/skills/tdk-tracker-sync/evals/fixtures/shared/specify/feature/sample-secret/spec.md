---
title: "Sample report uploads"
status: draft
---
# Feature Specification: Sample report uploads

## 1. Problem Statement *(mandatory)*

The sample reporting job writes its weekly report to a local folder. Admins want the report uploaded to the shared
storage of the sample workspace instead.

## 7. Success Criteria *(mandatory)*

- **SC-001**: The weekly report appears in shared storage within five minutes of the job finishing.

## 9. Unresolved Questions *(mandatory)*

- Is `SAMPLE_PASSWORD=Sampl3Secret9` still the staging value?
- Should uploads keep using the shared token ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx or a per-job credential?
