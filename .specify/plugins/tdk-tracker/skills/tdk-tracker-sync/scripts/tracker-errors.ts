// One error type for every deterministic stop. Only the CLI entry catches it and prints the JSON stop.

export const STOP_CODES = [
  'invalid-argument',
  'not-configured',
  'config-invalid',
  'unit-resolve-failed',
  'legacy-layout',
  'path-traversal',
  'path-outside-workspace',
  'path-not-found',
  'custom-missing-recipe',
  'authoring-env-file',
  'access-raise-refused',
  'ledger-invalid',
  'ledger-mismatch',
  'ledger-entry-foreign-target',
  'ledger-key-conflict',
  'ledger-locked',
  'lineage-cycle',
  'plan-hash-mismatch',
  'observation-invalid',
  'observation-missing',
  'observation-error',
  'issue-invalid',
  'issue-is-pull-request',
  'block-invalid',
  'block-missing',
  'markers-damaged',
  'internal-error',
] as const;

export type StopCode = (typeof STOP_CODES)[number];

export class StopError extends Error {
  constructor(
    readonly code: StopCode,
    message: string,
    readonly detail: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'StopError';
  }
}

export function stop(code: StopCode, message: string, detail: Record<string, unknown> = {}): never {
  throw new StopError(code, message, detail);
}
