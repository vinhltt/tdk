// Pass 2: turn ledger state plus observations into actions. Pure decisions; matching by title is the agent's job.

import { ACTION_KINDS, makeAction, type Action, type ActionKind } from './tracker-action-types';
import type { TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { filterByAccess } from './tracker-access-filter';
import type { AccessLevel } from './tracker-config';
import { stop } from './tracker-errors';
import { findLookupId, needsFind, type Ledgers, type UnitState } from './tracker-lookups';
import type { Match, Observed } from './tracker-observations';
import { lifecycleActions, type Lifecycles } from './tracker-status';
import type { UnitPlan } from './tracker-unit-types';

export { ACTION_KINDS, type Action, type ActionKind };

interface Issue {
  id: string;
  url: string;
  by: Set<Match['by']>;
  self: boolean;
}

const STRENGTH: Array<Match['by']> = ['label', 'key', 'marker', 'title'];

function groupIssues(matches: Match[]): Issue[] {
  const issues = new Map<string, Issue>();
  for (const match of matches) {
    const issue = issues.get(match.id) ?? { id: match.id, url: match.url, by: new Set(), self: false };
    issue.by.add(match.by);
    if (match.by === 'marker' && match.author_is_self === true) issue.self = true;
    issues.set(match.id, issue);
  }
  return [...issues.values()];
}

function bestBy(issue: Issue): Match['by'] {
  return STRENGTH.find((by) => issue.by.has(by)) ?? 'marker';
}

function linkedAction(state: UnitState, force: boolean, ledgers: Ledgers): Action {
  const entry = state.entry!;
  if (entry.parent_id && !entry.linked_at) return makeAction(state, 'link', `issue ${entry.id} has a parent that is not linked yet`, ledgers);
  if (force) return makeAction(state, 'update', 'forced regeneration of a linked unit', ledgers);
  if (state.unit.kind === 'seed' && !state.unit.specDir && entry.child_spec) {
    return makeAction(state, 'skip', `child-owned: ${entry.child_spec} pushes this issue`, ledgers);
  }
  if (entry.last_push_hash !== state.unit.sourceHash) return makeAction(state, 'update', 'source content changed since the last push', ledgers);
  return makeAction(state, 'skip', 'unchanged', ledgers);
}

function unlinkedAction(state: UnitState, ledgers: Ledgers): Action | undefined {
  const { unit } = state;
  if (unit.unlinked) return makeAction(state, 'unlinked', 'lineage cannot be resolved', ledgers, { guidance: unit.unlinked });
  if (unit.sourceIssueUrl) {
    return makeAction(state, 'link-source', 'spec was seeded from a tracker issue; record that issue instead of creating one', ledgers, { source_issue_url: unit.sourceIssueUrl });
  }
  return undefined;
}

function unlinkedUnitAction(state: UnitState, observed: Observed, ledgers: Ledgers): Action {
  const result = observed.lookups[findLookupId(state.unit)]!;
  const issues = groupIssues(result.matches ?? []);
  if (result.state === 'found' && issues.length > 0) {
    const sole = issues[0]!;
    if (issues.length === 1 && sole.self && sole.by.has('marker')) {
      return makeAction(state, 'relink', `issue ${sole.id} carries this unit's marker and was authored by the current identity`, ledgers, { match: { by: 'marker', id: sole.id, url: sole.url } });
    }
    const ranked = [...issues].sort((a, b) => STRENGTH.indexOf(bestBy(a)) - STRENGTH.indexOf(bestBy(b)));
    const chosen = ranked[0]!;
    const view = (issue: Issue) => ({ by: bestBy(issue), id: issue.id, url: issue.url });
    return makeAction(state, 'adopt', `existing issue ${chosen.id} matches by ${bestBy(chosen)}; approve before linking it`, ledgers, {
      match: view(chosen),
      needs_approval: true,
      ...(ranked.length > 1 ? { candidates: ranked.map(view) } : {}),
    });
  }
  if (!state.createAllowed) return makeAction(state, 'skip', 'create-at: the spec is not clarified or planned yet', ledgers);
  return makeAction(state, 'create', 'no ledger entry and no matching issue found', ledgers);
}

/** Every lookup an action depends on must be present and successful before any action is emitted. */
export function assertObservations(states: UnitState[], observed: Observed): void {
  for (const state of states.filter(needsFind)) {
    const id = findLookupId(state.unit);
    const result = observed.lookups[id];
    if (!result) stop('observation-missing', `no observation for lookup ${id}`, { lookup: id });
    if (result.state === 'error') stop('observation-error', `lookup ${id} failed: ${result.error ?? 'no detail'}`, { lookup: id });
  }
}

export interface DeriveOptions {
  force: boolean;
  acceptDrift: boolean;
  access: AccessLevel;
  tracker: TrackerConfig;
  lifecycles: Lifecycles;
}

/** Every rule runs as if the access were `write`; the access filter is the last, separate pass. */
export function deriveActions(
  plan: UnitPlan,
  states: UnitState[],
  ledgers: Ledgers,
  observed: Observed,
  opts: DeriveOptions,
): Action[] {
  assertObservations(states, observed);
  const actions = states.flatMap((state) => {
    const content = state.entry
      ? linkedAction(state, opts.force, ledgers)
      : unlinkedAction(state, ledgers) ?? unlinkedUnitAction(state, observed, ledgers);
    return [content, ...lifecycleActions({ state, ledgers, observed, tracker: opts.tracker, lifecycle: opts.lifecycles.get(state.unit.unit), acceptDrift: opts.acceptDrift })];
  });
  for (const manifest of plan.manifests ?? []) {
    const known = new Set(manifest.keys);
    for (const [key, entry] of Object.entries(ledgers.get(manifest.ledgerDir)?.entries ?? {})) {
      if (!key.startsWith('seed:') || known.has(key)) continue;
      actions.push({
        kind: 'orphan',
        unit: `${manifest.ledgerDir}:${key}`,
        ref: key,
        key,
        ledger_dir: manifest.ledgerDir,
        reason: `ledger entry ${entry.id} is not a row of the current manifest`,
        source_hash: entry.last_push_hash ?? '',
        needs_approval: false,
      });
    }
  }
  return filterByAccess(actions, opts.access, ledgers);
}
