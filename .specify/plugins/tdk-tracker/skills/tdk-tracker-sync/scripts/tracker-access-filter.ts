// The last step of pass 2: cut the actions down to what the effective access allows. Pure over (actions, access, ledgers).
// `comment` turns content and status changes into comments that are posted once; `readonly` writes nothing.

import type { Action } from './tracker-action-types';
import type { AccessLevel } from './tracker-config';
import type { Ledgers } from './tracker-lookups';

const entryOf = (action: Action, ledgers: Ledgers) => ledgers.get(action.ledger_dir)?.entries[action.key];

function blocked(action: Action, access: AccessLevel): Action {
  return { ...action, kind: 'skip', reason: `access ${access}`, blocked_kind: action.kind, needs_approval: false };
}

function updateComment(action: Action, ledgers: Ledgers): Action {
  if (entryOf(action, ledgers)?.last_comment_hash === action.source_hash) {
    return { ...action, kind: 'skip', reason: 'unchanged: the comment for this content is already posted' };
  }
  return {
    ...action, kind: 'comment', comment_for: 'update', reason: 'access comment: the changed content is posted as a comment',
    record_field: 'last_comment_hash', record_value: action.source_hash, blocked_kind: action.kind,
  };
}

function statusComment(action: Action, ledgers: Ledgers): Action {
  const lifecycle = action.lifecycle ?? '';
  if (entryOf(action, ledgers)?.last_status_commented === lifecycle) {
    return { ...action, kind: 'skip', reason: `unchanged: the comment for '${lifecycle}' is already posted` };
  }
  return {
    ...action, kind: 'comment', comment_for: 'status', reason: 'access comment: the status change is posted as a comment',
    comment_body: `TDK: \`${action.ref}\` moved to \`${lifecycle}\`; suggested board status '${action.status_name ?? ''}'.`,
    record_field: 'last_status_commented', record_value: lifecycle, blocked_kind: action.kind,
  };
}

function atComment(action: Action, ledgers: Ledgers): Action {
  switch (action.kind) {
    case 'create':
      return { ...action, kind: 'unlinked', blocked_kind: 'create', reason: 'access comment: no issue exists for this unit and comment access cannot create one', guidance: 'Link an existing issue with adopt or a pull, or raise access to write.' };
    case 'update': return updateComment(action, ledgers);
    case 'status': return action.record_only ? action : statusComment(action, ledgers);
    case 'link': case 'close': return blocked(action, 'comment');
    case 'adopt': return { ...action, marker_via: 'comment' };
    default: return action;
  }
}

function atReadonly(action: Action): Action {
  switch (action.kind) {
    case 'create': case 'update': case 'link': case 'adopt': case 'close': case 'comment': return blocked(action, 'readonly');
    case 'status': return action.record_only ? action : blocked(action, 'readonly');
    default: return action;
  }
}

export function filterByAccess(actions: Action[], access: AccessLevel, ledgers: Ledgers): Action[] {
  if (access === 'write') return actions;
  return actions.map((action) => (access === 'comment' ? atComment(action, ledgers) : atReadonly(action)));
}
