// `plan` command: pass 1 (lookups) and pass 2 (actions) over the same inputs, tied together by plan_hash.

import { join } from 'node:path';
import type { TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { deriveActions } from './tracker-actions';
import { resolveAccess, type LoadedConfig } from './tracker-config';
import { stop } from './tracker-errors';
import { buildLookups, loadLedgers, needsFind, unitStates, type Ledgers, type UnitState } from './tracker-lookups';
import { readObserved } from './tracker-observations';
import { resolveInside } from './tracker-path-guard';
import { unitLifecycles, type Lifecycles } from './tracker-status';
import { resolveAuthoring, resolveRecipe } from './tracker-recipe-path';
import { canonicalJson, sha256 } from './tracker-source-hash';
import { buildUnits } from './tracker-units';
import { scanAllUnits } from './tracker-backfill-scan';

export interface PlanOptions {
  projectRoot: string;
  loaded: LoadedConfig;
  skillRoot: string;
  /** A task id, or undefined for `--all`. */
  id: string | undefined;
  access?: string;
  observed?: string;
  expectHash?: string;
  acceptDrift: boolean;
  force: boolean;
}

function hashInputs(tracker: TrackerConfig, states: UnitState[], ledgers: Ledgers, lookups: unknown, lifecycles: Lifecycles, opts: PlanOptions, access: string): string {
  const { provider, target, createAt, ticketIsIssueKey, statusMap, closeOn, auto, recipe, authoring } = tracker;
  return sha256(canonicalJson({
    config: { provider, target, createAt, ticketIsIssueKey, statusMap, closeOn, auto, recipe, authoring },
    units: states.map(({ unit, createAllowed }) => ({ ...unit, specDir: undefined, createAllowed })),
    ledgers: Object.fromEntries([...ledgers].map(([dir, ledger]) => [dir, ledger?.entries ?? null])),
    lookups,
    lifecycles: Object.fromEntries(lifecycles),
    access,
    force: opts.force,
    acceptDrift: opts.acceptDrift,
  }));
}

export function runPlan(opts: PlanOptions): Record<string, unknown> {
  const { tracker } = opts.loaded;
  if ((opts.observed === undefined) !== (opts.expectHash === undefined)) {
    stop('invalid-argument', '--observed and --expect-hash must be passed together');
  }
  const access = resolveAccess(tracker, opts.access);
  const recipe = resolveRecipe(tracker, opts.projectRoot, opts.skillRoot);
  const authoring = resolveAuthoring(tracker, opts.projectRoot);
  const ctx = { projectRoot: opts.projectRoot, loaded: opts.loaded };
  const unitPlan = opts.id === undefined ? scanAllUnits(ctx) : buildUnits(ctx, opts.id);
  const ledgers = loadLedgers(opts.projectRoot, tracker, unitPlan);
  const states = unitStates(tracker, unitPlan.units, ledgers);
  const lookups = buildLookups(tracker, states);
  const lifecycles = unitLifecycles(ctx, unitPlan.units, unitPlan.manifests);
  const planHash = hashInputs(tracker, states, ledgers, lookups, lifecycles, opts, access);
  const units = unitPlan.units.map(({ specDir: _specDir, ...unit }) => unit);
  const common = { schema: 1, plan_hash: planHash, access, accept_drift: opts.acceptDrift, force: opts.force };

  if (opts.observed === undefined) {
    // Units the agent may still try to match by title once their `find` lookup comes back `not-found`.
    const titleCandidates = states.filter(needsFind).map(({ unit }) => ({ unit: unit.unit, title: unit.title }));
    return { ...common, phase: 'lookup', recipe, authoring, units, lookups, title_candidates: titleCandidates };
  }

  if (opts.expectHash !== planHash) {
    stop('plan-hash-mismatch', 'the plan inputs changed since the lookups were issued; rerun pass 1', { expected: opts.expectHash, actual: planHash });
  }
  const observedPath = resolveInside(opts.projectRoot, opts.observed, { allowTmp: true, label: '--observed' });
  const actions = deriveActions(unitPlan, states, ledgers, readObserved(observedPath, tracker), {
    force: opts.force, acceptDrift: opts.acceptDrift, access, tracker, lifecycles,
  });
  return { ...common, phase: 'actions', recipe, authoring, actions };
}
