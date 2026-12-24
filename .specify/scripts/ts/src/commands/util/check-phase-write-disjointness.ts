/**
 * check-phase-write-disjointness.ts
 *
 * CLI entry plus the pure pipeline. The host adapters live in
 * `check-phase-write-disjointness-host-adapters.ts` (re-exported here); the access
 * data model, path policy, `extractPhaseAccess` grammar parser and `resolvePhaseAccess`
 * live in `check-phase-write-disjointness-core.ts`. Other modules must import from the
 * core, never from this entry: its `import.meta.main` guard must not reach a shared bundle chunk.
 *
 * CLI input is exactly one shape: a JSON array of
 * `{phase, read[], modify[], create[], delete[]}` on stdin, built by the calling
 * agent from each phase's `## Related Code Files` bullets. The CLI never parses
 * markdown; `extractPhaseAccess` is a library export only, used by
 * `resolvePhaseAccess` for `validate-phase-file --mode parallel`, unreachable
 * from any flag here.
 *
 * Pipeline: 1 validate input (glob/placeholder/directory-target/duplicate/
 * cross-action) -> 2 canonicalize (root-escape, symlink-component) -> 3 case-fold
 * [host, schedule only] -> 4 mount capability [host, schedule only] -> 5 prefix
 * containment (the comparison primitive step 7 uses) -> 6 deny class (migration/
 * lockfile/generated/gitignored) -> 7 pairwise intersect (write/write +
 * write/declared-read, both modes).
 *
 * `--validate-only` runs 1,2,5,6,7 and MUST NOT invoke the case-probe or
 * mount-capability adapters — this is what makes native-Windows `/tdk-plan` work.
 * Deliberate consequence: under `--validate-only`, two paths differing only by
 * case are NOT flagged — plan time has no target filesystem to probe, so
 * case-fold defers to scheduling time on the real host. Do not "fix" this into
 * a host call.
 */

import { readFileSync, realpathSync } from 'node:fs';
import { Command } from 'commander';
import { formatAgentJson, writeAgentJson } from '../../utils';
import {
  checkWriteAuthorization,
  findNearestExistingAncestor,
  validateOneAccessPath,
  type AccessAction,
} from './check-phase-write-disjointness-core';
import {
  probeProjectCaseSensitivity,
  resolveProjectFilesystemCapability,
  type CaseProbeResult,
  type FilesystemCapabilityOptions,
  type FilesystemCapabilityResult,
} from './check-phase-write-disjointness-host-adapters';

export {
  parseMountInfo,
  probeProjectCaseSensitivity,
  resolveProjectFilesystemCapability,
  type CaseProbeOptions,
  type CaseProbeResult,
  type FilesystemCapabilityOptions,
  type FilesystemCapabilityResult,
  type MountRecord,
} from './check-phase-write-disjointness-host-adapters';

// CLI pipeline: JSON access-set array -> {safe, conflicts, rejected}.

export interface PhaseAccessDeclaration { phase: number; read: string[]; modify: string[]; create: string[]; delete: string[] }
export interface DisjointnessConflict { a: number; b: number; paths: string[] }
export interface DisjointnessRejection { phase: number; code: string; message: string; path?: string }
export interface DisjointnessResult { safe: number[]; conflicts: DisjointnessConflict[]; rejected: DisjointnessRejection[] }
export type DisjointnessMode = 'schedule' | 'validate-only';

export interface DisjointnessHostDeps {
  /** Test seam only. Defaults to the real `probeProjectCaseSensitivity`. */
  probeCaseSensitivity?: (projectRoot: string) => CaseProbeResult;
  /** Test seam only. Defaults to the real `resolveProjectFilesystemCapability`. */
  resolveCapability?: (
    realProjectRoot: string,
    accessPaths: readonly string[],
    options?: FilesystemCapabilityOptions
  ) => FilesystemCapabilityResult;
}

interface ValidPhaseAccess { phase: number; reads: string[]; writes: string[] }

/** Step 5's comparison primitive: same path, or one is an ancestor directory of the other. */
function overlapsPath(a: string, b: string): boolean {
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}

function collectPhaseAccess(decl: PhaseAccessDeclaration, realRoot: string, rejected: DisjointnessRejection[]): ValidPhaseAccess | null {
  const seenPaths = new Map<string, AccessAction>();
  const reads: string[] = [];
  const writes: string[] = [];
  let ok = true;

  const record = (action: AccessAction, rawPaths: readonly string[]): void => {
    for (const rawPath of rawPaths) {
      const result = validateOneAccessPath(realRoot, action, rawPath, seenPaths);
      if (!result.ok) {
        rejected.push({ phase: decl.phase, ...result.diagnostic });
        ok = false;
        continue;
      }
      if (action === 'Read') reads.push(result.canonicalPath);
      else writes.push(result.canonicalPath);
    }
  };
  record('Read', decl.read);
  record('Modify', decl.modify);
  record('Create', decl.create);
  record('Delete', decl.delete);
  if (!ok) return null;

  // Step 6: deny class + git-ignore, per declared write.
  for (const path of writes) {
    const diagnostics = checkWriteAuthorization(path, realRoot);
    if (diagnostics.length > 0) {
      for (const d of diagnostics) rejected.push({ phase: decl.phase, ...d });
      ok = false;
    }
  }
  return ok ? { phase: decl.phase, reads, writes } : null;
}

/**
 * Deterministic write-disjointness check over an agent-built JSON access-set
 * array. `mode: 'schedule'` (default) invokes the case-probe and mount-capability
 * host adapters; `mode: 'validate-only'` never does (see module header).
 */
export function checkPhaseWriteDisjointness(
  declarations: readonly PhaseAccessDeclaration[],
  projectRoot: string,
  mode: DisjointnessMode,
  deps: DisjointnessHostDeps = {}
): DisjointnessResult {
  const realRoot = realpathSync.native(projectRoot);
  const rejected: DisjointnessRejection[] = [];
  let validPhases: ValidPhaseAccess[] = [];
  for (const decl of declarations) {
    const access = collectPhaseAccess(decl, realRoot, rejected);
    if (access) validPhases.push(access);
  }

  // Steps 3-4: host adapters, scheduling mode only. A probe failure other than
  // 'case-insensitive-root' (mkdir/cleanup error, unreadable root) means case
  // sensitivity is genuinely unknown, not merely insensitive — reject the batch,
  // matching the old wave-operation's CASE_SENSITIVITY_PROBE_FAILED strictness,
  // same as an unsupported mount capability below.
  let caseFold = false;
  if (mode === 'schedule' && validPhases.length > 0) {
    const probeCaseSensitivity = deps.probeCaseSensitivity ?? probeProjectCaseSensitivity;
    const caseProbe = probeCaseSensitivity(realRoot);
    if (!caseProbe.ok && caseProbe.reason !== 'case-insensitive-root') {
      for (const p of validPhases) {
        rejected.push({ phase: p.phase, code: 'CASE_SENSITIVITY_PROBE_FAILED', message: caseProbe.reason ?? 'case sensitivity probe failed' });
      }
      validPhases = [];
    } else {
      caseFold = !caseProbe.ok;
    }
  }
  if (mode === 'schedule' && validPhases.length > 0) {
    const resolveCapability = deps.resolveCapability ?? resolveProjectFilesystemCapability;
    const accessPaths = validPhases.flatMap((p) => [...p.reads, ...p.writes].map((rel) => findNearestExistingAncestor(realRoot, rel)));
    const capability = resolveCapability(realRoot, accessPaths, {});
    if (!capability.ok) {
      for (const p of validPhases) {
        rejected.push({ phase: p.phase, code: 'FILESYSTEM_CAPABILITY_UNSUPPORTED', message: capability.reason ?? 'filesystem capability check failed' });
      }
      validPhases = [];
    }
  }

  // Step 7 (using step 5's primitive): pairwise write/write + write/declared-read, both modes.
  const fold = (p: string): string => (caseFold ? p.toLowerCase() : p);
  const conflicts: DisjointnessConflict[] = [];
  const conflictingPhases = new Set<number>();
  for (let i = 0; i < validPhases.length; i++) {
    for (let j = i + 1; j < validPhases.length; j++) {
      const a = validPhases[i]!;
      const b = validPhases[j]!;
      const paths = new Set<string>();
      for (const w of a.writes) {
        for (const other of [...b.writes, ...b.reads]) {
          if (overlapsPath(fold(w), fold(other))) { paths.add(w); paths.add(other); }
        }
      }
      for (const r of a.reads) {
        for (const w of b.writes) {
          if (overlapsPath(fold(r), fold(w))) { paths.add(r); paths.add(w); }
        }
      }
      if (paths.size > 0) {
        conflicts.push({ a: a.phase, b: b.phase, paths: [...paths].sort() });
        conflictingPhases.add(a.phase);
        conflictingPhases.add(b.phase);
      }
    }
  }

  const safe = validPhases.map((p) => p.phase).filter((phase) => !conflictingPhases.has(phase)).sort((x, y) => x - y);
  return { safe, conflicts, rejected };
}

// CLI edge

const program = new Command()
  .name('check-phase-write-disjointness')
  .description('Deterministic write-disjointness check over a JSON access-set array read from stdin')
  .requiredOption('--project-root <path>', 'Project root')
  .option('--validate-only', 'Host-independent plan-time gate: never invokes case-probe or mount-capability adapters')
  .action((options: { projectRoot: string; validateOnly?: boolean }) => {
    try {
      const declarations = JSON.parse(readFileSync(0, 'utf8')) as PhaseAccessDeclaration[];
      const result = checkPhaseWriteDisjointness(declarations, options.projectRoot, options.validateOnly ? 'validate-only' : 'schedule');
      writeAgentJson(result);
      // Exit 0 on conflicts alone (a valid, deferrable state the caller reads
      // from `conflicts`); exit 2 only for a policy rejection.
      process.exitCode = result.rejected.length > 0 ? 2 : 0;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      process.stdout.write(formatAgentJson({ error: message }));
      process.exitCode = 1;
    }
  });

if (import.meta.main) program.parse();
