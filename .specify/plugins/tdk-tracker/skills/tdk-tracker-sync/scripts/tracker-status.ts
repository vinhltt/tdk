// Lifecycle status of each unit, and the status, drift and close actions that follow from it.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deriveFeatureLifecycleStatus } from '../../../../../scripts/ts/src/commands/feature/feature-lifecycle-status';
import { parsePhasesTable, type PhaseRow } from '../../../../../scripts/ts/src/commands/util/phases-table-parser';
import { TRACKER_LIFECYCLE_STATUSES, type TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { makeAction, type Action } from './tracker-action-types';
import { childrenOfEpic, childrenOfSeed, promotedSpecs, rollupStatus, type ChildSpec, type EpicResolver } from './tracker-epic-rollup';
import { stop } from './tracker-errors';
import { statusLookupId, type Ledgers, type UnitState } from './tracker-lookups';
import { resolveId } from './tracker-units';
import type { Observed } from './tracker-observations';
import type { Unit, UnitContext } from './tracker-unit-types';

export type LifecycleStatus = (typeof TRACKER_LIFECYCLE_STATUSES)[number];
export type Lifecycles = Map<string, LifecycleStatus>;

const isLifecycle = (value: string): value is LifecycleStatus => (TRACKER_LIFECYCLE_STATUSES as readonly string[]).includes(value);

function readOptional(path: string): string | null {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

/** Lifecycle of a spec directory as `tdk-status` derives it; undefined when there is no `spec.md`. */
export function featureLifecycle(featureDir: string, specMd: string | null = readOptional(join(featureDir, 'spec.md'))): LifecycleStatus | undefined {
  if (specMd === null) return undefined;
  const planMd = readOptional(join(featureDir, 'plan.md'));
  let phases: PhaseRow[] = [];
  let phasesParseOk = false;
  if (planMd !== null) {
    const parsed = parsePhasesTable(planMd);
    const fatal = parsed.errors.some((error) => error.message.includes('## Phases section not found') || error.message.includes('ambiguous: multiple ## Phases'));
    if (!fatal) { phases = parsed.phases; phasesParseOk = true; }
  }
  const { status } = deriveFeatureLifecycleStatus({ featureDir, specMd, planMd, phases, phasesParseOk });
  return isLifecycle(status) ? status : undefined;
}

function childLifecycles(children: ChildSpec[]): LifecycleStatus[] {
  return children.flatMap((child) => featureLifecycle(child.dir) ?? []);
}

/**
 * Lifecycle per unit. A spec and a promoted seed take the spec's own; an epic rolls up its children and counts a manifest row with no child as unstarted; a seed with no spec
 * of its own takes its sole promoted child's, and keeps its initial status while it has none.
 */
export function unitLifecycles(ctx: UnitContext, units: Unit[], manifests: Array<{ ledgerDir: string; keys: string[] }> = []): Lifecycles {
  const specsDir = join(ctx.projectRoot, ctx.loaded.specsRoot);
  const result: Lifecycles = new Map();
  const names = new Map<string, string | undefined>();
  // The epic a `promoted_from` names is the one lineage resolves it to: a bare ticket is the epic in the default folder.
  const resolveEpic: EpicResolver = (name) => {
    if (!names.has(name)) {
      try {
        const resolved = resolveId(ctx, name);
        names.set(name, 'error' in resolved ? undefined : resolved.taskId);
      } catch {
        names.set(name, undefined);
      }
    }
    return names.get(name);
  };
  let promoted: ChildSpec[] | undefined;
  const children = (): ChildSpec[] => (promoted ??= promotedSpecs(specsDir));
  for (const unit of units) {
    let status: LifecycleStatus | undefined;
    if (unit.specDir) status = featureLifecycle(unit.specDir);
    else if (unit.kind === 'epic') {
      const rows = manifests.find((manifest) => manifest.ledgerDir === unit.ledgerDir)?.keys ?? [];
      const unstarted = rows.filter((key) => childrenOfSeed(children(), `${unit.taskId}#${key.replace(/^seed:/, '')}`, resolveEpic).length === 0).length;
      status = rollupStatus(childLifecycles(childrenOfEpic(children(), unit.taskId, resolveEpic)), unstarted);
    }
    else if (unit.kind === 'seed') {
      const sole = childLifecycles(childrenOfSeed(children(), unit.ref, resolveEpic));
      status = sole.length === 1 ? sole[0] : undefined;
    }
    if (status) result.set(unit.unit, status);
  }
  return result;
}

export interface LifecycleInput {
  state: UnitState;
  ledgers: Ledgers;
  observed: Observed;
  tracker: TrackerConfig;
  lifecycle: LifecycleStatus | undefined;
  acceptDrift: boolean;
}

function statusAction({ state, ledgers, observed, tracker, lifecycle, acceptDrift }: LifecycleInput): Action | undefined {
  const entry = state.entry!;
  const name = lifecycle ? tracker.statusMap?.[lifecycle] : undefined;
  if (!lifecycle || !name) return undefined;
  const lookupId = statusLookupId(state.unit);
  const result = observed.lookups[lookupId];
  if (!result) return stop('observation-missing', `no observation for lookup ${lookupId}`, { lookup: lookupId });
  if (result.state === 'error') {
    return makeAction(state, 'skip', `status lookup ${lookupId} failed: ${result.error ?? 'no detail'}`, ledgers);
  }
  const seen = result.state === 'found' ? result.status : undefined;
  const common = { lifecycle, status_name: name, ...(seen !== undefined ? { observed_status: seen } : {}) };
  if (seen === name) {
    if (entry.last_status_set === seen) return undefined;
    return makeAction(state, 'status', `the board already shows '${name}'; record it`, ledgers, { ...common, record_only: true, record_field: 'last_status_set', record_value: seen });
  }
  const last = acceptDrift && seen !== undefined ? seen : entry.last_status_set;
  if (seen !== undefined && last !== undefined && seen !== last) {
    return makeAction(state, 'drift', `the board shows '${seen}' but TDK last set '${last}'; not overwritten`, ledgers, {
      ...common,
      last_status_set: last,
      guidance: `Someone moved the issue on the board. Rerun with --accept-drift to overwrite it with '${name}', or leave it.`,
    });
  }
  return makeAction(state, 'status', `lifecycle '${lifecycle}' maps to board status '${name}'`, ledgers, { ...common, record_field: 'last_status_set' });
}

/** Status or drift, then close, for a linked unit. Access is applied later by the access filter. */
export function lifecycleActions(input: LifecycleInput): Action[] {
  const { state, ledgers, tracker, lifecycle } = input;
  if (!state.entry || !lifecycle) return [];
  const actions: Action[] = [];
  const status = statusAction(input);
  if (status) actions.push(status);
  if (tracker.closeOn.includes(lifecycle) && (tracker.provider === 'github' || tracker.provider === 'gitlab') && !state.entry.closed_at) {
    actions.push(makeAction(state, 'close', `lifecycle '${lifecycle}' is in closeOn`, ledgers, { lifecycle, record_field: 'closed_at' }));
  }
  return actions;
}
