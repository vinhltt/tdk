// The action record every pass-2 rule produces, and the one constructor that fills its common fields.

import type { Ledgers, UnitState } from './tracker-lookups';
import type { Match } from './tracker-observations';

export const ACTION_KINDS = [
  'create', 'relink', 'adopt', 'link', 'link-source', 'unlinked', 'update', 'skip', 'orphan',
  'status', 'comment', 'close', 'drift',
] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

export interface Action {
  kind: ActionKind;
  unit: string;
  ref: string;
  key: string;
  ledger_dir: string;
  reason: string;
  source_hash: string;
  needs_approval: boolean;
  match?: { by: Match['by']; id: string; url: string };
  candidates?: Array<{ by: Match['by']; id: string; url: string }>;
  parent?: { unit: string; key: string; ledger_dir: string; id?: string };
  source_issue_url?: string;
  guidance?: string;
  /** Lifecycle status of the unit (status, comment, drift and close actions). */
  lifecycle?: string;
  /** Board status name the lifecycle maps to (status, drift, status comment). */
  status_name?: string;
  /** Board status the lookup saw, when it saw one. */
  observed_status?: string;
  /** Drift only: the status TDK set last. */
  last_status_set?: string;
  /** Status only: the board already shows the target; record the observed value and write nothing. */
  record_only?: boolean;
  /** Comment only: `update` mirrors the managed block, `status` posts `comment_body`. */
  comment_for?: 'update' | 'status';
  comment_body?: string;
  /** Ledger field the action sets once it ran, and its value when the plan already knows it. */
  record_field?: 'last_status_set' | 'last_comment_hash' | 'last_status_commented' | 'closed_at';
  record_value?: string;
  /** Adopt at `comment` access: the marker goes into a comment, not into the body. */
  marker_via?: 'comment';
  /** Skip or unlinked produced by the access level: the kind the plan would have emitted at `write`. */
  blocked_kind?: ActionKind;
}

function parentOf(state: UnitState, ledgers: Ledgers): Action['parent'] {
  const parent = state.unit.parent;
  if (!parent) return undefined;
  const id = ledgers.get(parent.ledgerDir)?.entries[parent.key]?.id;
  return { unit: parent.unit, key: parent.key, ledger_dir: parent.ledgerDir, ...(id ? { id } : {}) };
}

export function makeAction(state: UnitState, kind: ActionKind, reason: string, ledgers: Ledgers, extra: Partial<Action> = {}): Action {
  const { unit } = state;
  const parent = parentOf(state, ledgers);
  return {
    kind,
    unit: unit.unit,
    ref: unit.ref,
    key: unit.key,
    ledger_dir: unit.ledgerDir,
    reason,
    source_hash: unit.sourceHash,
    needs_approval: false,
    ...(parent ? { parent } : {}),
    ...extra,
  };
}
