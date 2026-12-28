# Data Flow

## Key Entities

The entities named in `prd.md`.

## Cross-Slice Flows

Each slice reads what the slices it depends on have written.

## External Dependencies

- SSO rollout: the identity team provides member sign-in; `member-sign-in` waits for it.

## State & Lifecycle

Left to the child specs.
