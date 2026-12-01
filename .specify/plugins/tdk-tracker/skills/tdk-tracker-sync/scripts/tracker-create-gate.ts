// `createAt: clarify` gate: a spec gets its issue once it was clarified or has already moved past planning.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateSpecificationQualityGate } from '../../../../../scripts/ts/src/commands/util/specification-quality-gate';
import { TRACKER_LIFECYCLE_STATUSES, type TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { featureLifecycle } from './tracker-status';
import type { Unit } from './tracker-unit-types';

function readOptional(path: string): string | null {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

/** The gate source is a table row of `## Specification Quality Gate`; a missing or broken gate counts as not clarified. */
function clarified(specMd: string): boolean {
  try {
    return validateSpecificationQualityGate(specMd).gate?.source === 'tdk-clarify';
  } catch {
    return false;
  }
}

function plannedOrLater(featureDir: string, specMd: string): boolean {
  const status = featureLifecycle(featureDir, specMd);
  return status !== undefined && TRACKER_LIFECYCLE_STATUSES.indexOf(status) >= TRACKER_LIFECYCLE_STATUSES.indexOf('planned');
}

/** Epic and seed units are created at sync time regardless of `createAt`. */
export function createAllowed(tracker: TrackerConfig, unit: Unit): boolean {
  if (tracker.createAt === 'specify' || unit.kind !== 'spec' || !unit.specDir) return true;
  const specMd = readOptional(join(unit.specDir, 'spec.md'));
  if (specMd === null) return false;
  return clarified(specMd) || plannedOrLater(unit.specDir, specMd);
}
