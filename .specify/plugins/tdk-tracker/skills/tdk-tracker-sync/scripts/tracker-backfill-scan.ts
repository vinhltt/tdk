// `plan --all`: every epic and spec under the specs root, merged into one unit plan. Archived work is not scanned.

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MANIFEST_FILE } from './tracker-epic-units';
import { StopError, stop } from './tracker-errors';
import { resolveInside } from './tracker-path-guard';
import { buildUnits } from './tracker-units';
import type { Unit, UnitContext, UnitPlan } from './tracker-unit-types';

const UNIT_MARKERS = [MANIFEST_FILE, 'spec.md', join('tasks-breakdown', 'index.md')];

/** Sorted child directories that are real or symlinked directories; a symlink must still resolve inside the project. */
function childDirs(ctx: UnitContext, dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && (entry.isDirectory() || entry.isSymbolicLink()))
    .map((entry) => entry.name)
    .sort()
    .filter((name) => {
      const real = resolveInside(ctx.projectRoot, join(dir, name), { label: `scanned directory ${name}` });
      return statSync(real).isDirectory();
    });
}

/** Task ids (`<folder>/<ticket>`) of every directory holding a spec, a manifest or a legacy index. */
export function scanTaskIds(ctx: UnitContext): string[] {
  const specsDir = join(ctx.projectRoot, ctx.loaded.specsRoot);
  if (!existsSync(specsDir)) return [];
  const ids: string[] = [];
  for (const folder of childDirs(ctx, specsDir)) {
    if (folder.toLowerCase() === 'archive') continue;
    for (const ticket of childDirs(ctx, join(specsDir, folder))) {
      if (ticket.toLowerCase() === 'archive') continue;
      if (UNIT_MARKERS.some((marker) => existsSync(join(specsDir, folder, ticket, marker)))) ids.push(`${folder}/${ticket}`);
    }
  }
  return ids;
}

/** The same unit can come from several plans: a spec-backed seed beats the manifest seed, a real unit beats a prerequisite. */
function better(a: Unit, b: Unit): Unit {
  const score = (unit: Unit) => (unit.specDir ? 2 : 0) + (unit.prerequisite ? 0 : 1);
  return score(b) > score(a) ? b : a;
}

const rank = (unit: Unit) => (unit.kind === 'epic' ? 0 : unit.kind === 'seed' && !unit.specDir ? 1 : 2);

/** Epics, then manifest seeds, then specs; whatever the rank, a unit follows the unit it hangs under. */
function ordered(units: Unit[]): Unit[] {
  const byUnit = new Map(units.map((unit) => [unit.unit, unit]));
  const sorted = [...units].sort((a, b) => rank(a) - rank(b));
  const out: Unit[] = [];
  const seen = new Set<string>();
  const visit = (unit: Unit): void => {
    if (seen.has(unit.unit)) return;
    seen.add(unit.unit);
    const parent = unit.parent ? byUnit.get(unit.parent.unit) : undefined;
    if (parent) visit(parent);
    out.push(unit);
  };
  sorted.forEach(visit);
  return out;
}

export function scanAllUnits(ctx: UnitContext): UnitPlan {
  const plans = scanTaskIds(ctx).map((id) => {
    try {
      return buildUnits(ctx, id);
    } catch (error) {
      if (!(error instanceof StopError)) throw error;
      return stop(error.code, `${id}: ${error.message}`, { ...error.detail, id });
    }
  });
  const merged = new Map<string, Unit>();
  for (const unit of plans.flatMap((plan) => plan.units)) {
    const known = merged.get(unit.unit);
    merged.set(unit.unit, known ? better(known, unit) : unit);
  }
  const manifests = plans.flatMap((plan) => plan.manifests ?? []);
  return { units: ordered([...merged.values()]), ...(manifests.length > 0 ? { manifests } : {}) };
}
