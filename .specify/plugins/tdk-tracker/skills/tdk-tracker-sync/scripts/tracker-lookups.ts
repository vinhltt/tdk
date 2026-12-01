// Pass 1: which tracker lookups the agent must run, and the per-unit state the action rules read.

import { join } from 'node:path';
import type { TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { createAllowed } from './tracker-create-gate';
import { readLedger, type Ledger, type LedgerEntry } from './tracker-ledger';
import type { Unit, UnitPlan } from './tracker-unit-types';

export interface UnitState {
  unit: Unit;
  entry: LedgerEntry | undefined;
  createAllowed: boolean;
}

export interface Lookup {
  id: string;
  unit: string;
  kind: 'find' | 'status';
  by: Array<{ by: 'label' | 'marker' | 'key' | 'id'; value: string }>;
}

export type Ledgers = Map<string, Ledger | null>;

export function loadLedgers(projectRoot: string, tracker: TrackerConfig, plan: UnitPlan): Ledgers {
  const dirs = new Set(plan.units.flatMap((unit) => [unit.ledgerDir, ...(unit.parent ? [unit.parent.ledgerDir] : [])]));
  for (const manifest of plan.manifests ?? []) dirs.add(manifest.ledgerDir);
  return new Map([...dirs].map((dir) => [dir, readLedger(join(projectRoot, dir), tracker)]));
}

export function unitStates(tracker: TrackerConfig, units: Unit[], ledgers: Ledgers): UnitState[] {
  return units.map((unit) => ({
    unit,
    entry: ledgers.get(unit.ledgerDir)?.entries[unit.key],
    createAllowed: createAllowed(tracker, unit),
  }));
}

/** A unit needs a tracker search only when it has no entry and nothing else already decides its action. */
export function needsFind({ unit, entry }: UnitState): boolean {
  return !entry && !unit.unlinked && !unit.sourceIssueUrl;
}

export function findLookupId(unit: Unit): string {
  return `find:${unit.unit}`;
}

export function statusLookupId(unit: Unit): string {
  return `status:${unit.unit}`;
}

export function buildLookups(tracker: TrackerConfig, states: UnitState[]): Lookup[] {
  const lookups: Lookup[] = [];
  for (const state of states) {
    const { unit, entry } = state;
    if (needsFind(state)) {
      const markers = [...new Set([unit.ref, unit.promotedFrom].filter((value): value is string => !!value))];
      lookups.push({
        id: findLookupId(unit),
        unit: unit.unit,
        kind: 'find',
        by: [
          { by: 'label', value: `tdk:${unit.ref}` },
          ...markers.map((value) => ({ by: 'marker' as const, value: `tdk-ref: ${value}` })),
          ...(tracker.ticketIsIssueKey && unit.ticket ? [{ by: 'key' as const, value: unit.ticket }] : []),
        ],
      });
    } else if (entry && tracker.statusMap) {
      lookups.push({ id: statusLookupId(unit), unit: unit.unit, kind: 'status', by: [{ by: 'id', value: entry.id }] });
    }
  }
  return lookups;
}
