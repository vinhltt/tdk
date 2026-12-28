# Decisions And Risks

## Slice Boundary Decisions

- `hold-request` and `hold-queue` cannot be specified independently: a request exists only as a place in the queue. Task breakdown groups both rows into one child spec seed, cited by `hold-request`.

## Alternatives Rejected

None.

## Risks & Mitigations

- Staff keep using spreadsheets; each slice replaces one spreadsheet completely.

## Assumptions to Validate

- One database for all slices.

## Non-Blocking Follow-Ups

None.
