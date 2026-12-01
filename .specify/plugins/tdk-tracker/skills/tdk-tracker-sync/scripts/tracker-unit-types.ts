import type { LoadedConfig } from './tracker-config';

export interface UnitParent {
  unit: string;
  key: string;
  /** Project-relative feature directory whose ledger holds the parent entry. */
  ledgerDir: string;
}

/** One thing that maps to one tracker issue: an epic, a seed of an epic, or a spec. */
export interface Unit {
  /** Stable id: `<ledgerDir>:<key>`. */
  unit: string;
  key: string;
  kind: 'epic' | 'seed' | 'spec';
  /** Value of the `tdk-ref:` marker and the `tdk:` label suffix. */
  ref: string;
  taskId: string;
  title: string;
  /** Project-relative POSIX path of the file the source hash is taken from. */
  artifact: string;
  sourceHash: string;
  ledgerDir: string;
  /** Absolute directory of the spec, set for spec-backed units (createAt gate and lifecycle read it). */
  specDir?: string;
  ticket?: string;
  parent?: UnitParent;
  /** Included only because a later unit needs its issue first. */
  prerequisite: boolean;
  promotedFrom?: string;
  sourceIssueUrl?: string;
  /** Set when lineage cannot be resolved; the unit is never created. */
  unlinked?: string;
}

export interface UnitPlan {
  units: Unit[];
  /** One per epic in the plan: its manifest decides which `seed:` ledger keys are still current. */
  manifests?: Array<{ ledgerDir: string; keys: string[] }>;
}

export interface UnitContext {
  projectRoot: string;
  loaded: LoadedConfig;
}
