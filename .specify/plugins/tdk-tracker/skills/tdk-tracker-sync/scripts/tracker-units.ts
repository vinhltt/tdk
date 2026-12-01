// Turn a task id into the units to sync: an epic and its manifest seeds, or a spec with its lineage.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolvePrerequisiteTarget } from '../../../../../scripts/ts/src/commands/util/check-prerequisites';
import { parseFeatureId } from '../../../../../scripts/ts/src/utils/feature';
import { epicUnit, manifestRows, MANIFEST_FILE, seedUnits } from './tracker-epic-units';
import { stop } from './tracker-errors';
import { readLedger } from './tracker-ledger';
import { firstHeading, frontmatterString, readFrontmatter, sectionBody, sourceIssueFromInput } from './tracker-markdown';
import { toPosixRelative } from './tracker-path-guard';
import { hashContent } from './tracker-source-hash';
import type { Unit, UnitContext, UnitPlan } from './tracker-unit-types';

interface Resolved {
  featureDir: string;
  taskId: string;
}

const SEED_FORM = /^(.+)#([A-Za-z0-9][A-Za-z0-9._-]*)$/;

function env(ctx: UnitContext) {
  return { repoRoot: ctx.projectRoot, specsRoot: ctx.loaded.specsRoot, defaultFolder: ctx.loaded.defaultFolder };
}

/** `parseFeatureId` rejects traversal and absolute components; that stop must not look like a missing feature. */
function guardId(ctx: UnitContext, id: string): void {
  try {
    parseFeatureId(id, ctx.projectRoot, ctx.loaded.specsRoot, ctx.loaded.defaultFolder);
  } catch (error) {
    stop('path-traversal', `invalid task id '${id}': ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function resolveId(ctx: UnitContext, id: string): Resolved | { error: string } {
  guardId(ctx, id);
  const target = resolvePrerequisiteTarget(id, env(ctx), { allowArchived: true });
  if ('error' in target) return epicWithoutSpecDocs(ctx, id) ?? { error: target.error };
  return { featureDir: target.featureDir, taskId: target.taskId };
}

/** An epic directory may hold only the manifest and its seeds, which the shared resolver does not accept as a feature. */
function epicWithoutSpecDocs(ctx: UnitContext, id: string): Resolved | undefined {
  const { projectRoot } = ctx;
  const { specsRoot } = ctx.loaded;
  const parsed = parseFeatureId(id, projectRoot, specsRoot, ctx.loaded.defaultFolder);
  const inner = parsed.folder.toLowerCase() === 'archive'
    ? parseFeatureId(parsed.ticket, projectRoot, specsRoot, ctx.loaded.defaultFolder)
    : parsed;
  const candidates: Resolved[] = parsed.folder.toLowerCase() === 'archive'
    ? [{ featureDir: join(projectRoot, specsRoot, 'archive', inner.folder, inner.ticket), taskId: `${inner.folder}/${inner.ticket}` }]
    : [
        { featureDir: join(projectRoot, specsRoot, 'archive', inner.folder, inner.ticket), taskId: `${inner.folder}/${inner.ticket}` },
        { featureDir: parsed.featureDir, taskId: parsed.branchName },
      ];
  const found = candidates.filter((candidate) => existsSync(join(candidate.featureDir, MANIFEST_FILE)));
  return found.length === 1 ? found[0] : undefined;
}

function assertNotLegacy(ctx: UnitContext, id: string): void {
  const parsed = parseFeatureId(id, ctx.projectRoot, ctx.loaded.specsRoot, ctx.loaded.defaultFolder);
  if (existsSync(join(parsed.featureDir, 'tasks-breakdown', 'index.md'))) {
    stop('legacy-layout', `legacy layout detected in ${parsed.featureDir}: rerun /tdk-task-breakdown ${id} --force to regenerate the manifest`);
  }
}

function specUnitBase(ctx: UnitContext, featureDir: string, taskId: string, markdown: string): Unit {
  const frontmatter = readFrontmatter(markdown);
  const artifact = toPosixRelative(ctx.projectRoot, join(featureDir, 'spec.md'));
  const title = frontmatterString(frontmatter, 'title') ?? (firstHeading(markdown) || taskId);
  const criteria = markdown.replace(/\r/g, '').split('\n').filter((line) => /^\s*(?:[-*]\s+)?\*{0,2}SC-\d+/.test(line));
  const ledgerDir = toPosixRelative(ctx.projectRoot, featureDir);
  const promotedFrom = frontmatterString(frontmatter, 'promoted_from');
  const sourceIssueUrl = sourceIssueFromInput(frontmatter, markdown);
  return {
    unit: `${ledgerDir}:spec`,
    key: 'spec',
    kind: 'spec',
    ref: taskId,
    taskId,
    title,
    artifact,
    sourceHash: hashContent({
      kind: 'spec',
      path: artifact,
      title,
      summary: sectionBody(markdown, /^(?:\d+\.\s*)?Problem Statement\b/i),
      criteria,
      questions: sectionBody(markdown, /^(?:\d+\.\s*)?(?:Unresolved|Open) Questions\b/i),
    }),
    ledgerDir,
    specDir: featureDir,
    ticket: taskId.slice(taskId.lastIndexOf('/') + 1),
    prerequisite: false,
    ...(promotedFrom ? { promotedFrom } : {}),
    ...(sourceIssueUrl ? { sourceIssueUrl } : {}),
  };
}

function hasEntry(ctx: UnitContext, unit: Pick<Unit, 'ledgerDir' | 'key'>): boolean {
  const ledger = readLedger(join(ctx.projectRoot, unit.ledgerDir), ctx.loaded.tracker);
  return ledger?.entries[unit.key] !== undefined;
}

/** Lineage 1: the spec was promoted from `<epic-id>#<slice_key>`; its issue is that seed, in the epic's ledger. */
function seedLineage(ctx: UnitContext, base: Unit, epicId: string, slice: string): Unit[] {
  guardId(ctx, epicId);
  const epic = resolveId(ctx, epicId);
  const orphan = (reason: string): Unit[] => [{ ...base, unlinked: reason }];
  if ('error' in epic) return orphan(`promoted_from '${base.promotedFrom}' names an epic that cannot be resolved: ${epic.error}`);
  if (!manifestRows(epic.featureDir).some((row) => row.sliceKey === slice)) {
    return orphan(`promoted_from '${base.promotedFrom}': slice '${slice}' is not listed in ${MANIFEST_FILE} of ${epic.taskId}`);
  }
  const epicU = epicUnit(ctx.projectRoot, epic.featureDir, epic.taskId);
  const ledgerDir = epicU.ledgerDir;
  const seed: Unit = {
    ...base,
    unit: `${ledgerDir}:seed:${slice}`,
    key: `seed:${slice}`,
    kind: 'seed',
    ref: `${epic.taskId}#${slice}`,
    ledgerDir,
    parent: { unit: epicU.unit, key: 'epic', ledgerDir },
  };
  return hasEntry(ctx, epicU) ? [seed] : [{ ...epicU, prerequisite: true }, seed];
}

/** Lineage 2: a child spec hangs under its parent spec's issue; the parent is synced first when it has none. */
function parentLineage(ctx: UnitContext, base: Unit, parentId: string, visited: Set<string>): Unit[] {
  guardId(ctx, parentId);
  const parent = resolveId(ctx, parentId);
  if ('error' in parent) return [{ ...base, unlinked: `parent_spec '${parentId}' cannot be resolved: ${parent.error}` }];
  const chain = specChain(ctx, parent, visited);
  const last = chain[chain.length - 1]!;
  const child: Unit = { ...base, parent: { unit: last.unit, key: last.key, ledgerDir: last.ledgerDir } };
  if (last.unlinked) return [{ ...base, unlinked: `parent spec ${parentId} is itself unlinked: ${last.unlinked}` }];
  return hasEntry(ctx, last) ? [child] : [...chain.map((unit) => ({ ...unit, prerequisite: true })), child];
}

function specChain(ctx: UnitContext, target: Resolved, visited: Set<string>): Unit[] {
  if (visited.has(target.featureDir)) stop('lineage-cycle', `parent_spec lineage loops back to ${target.taskId}`);
  visited.add(target.featureDir);
  const specPath = join(target.featureDir, 'spec.md');
  if (!existsSync(specPath)) return stop('unit-resolve-failed', `${target.taskId} has no spec.md and no ${MANIFEST_FILE}`);
  const markdown = readFileSync(specPath, 'utf8');
  const base = specUnitBase(ctx, target.featureDir, target.taskId, markdown);
  const frontmatter = readFrontmatter(markdown);
  const parentSpec = frontmatterString(frontmatter, 'parent_spec');
  const seedForm = base.promotedFrom ? SEED_FORM.exec(base.promotedFrom) : null;
  if (seedForm) return seedLineage(ctx, base, seedForm[1]!, seedForm[2]!);
  if (parentSpec) return parentLineage(ctx, base, parentSpec, visited);
  if (base.promotedFrom) {
    return [{ ...base, unlinked: `promoted_from '${base.promotedFrom}' is not '<epic-task-id>#<slice_key>' and there is no parent_spec; add parent_spec or record the issue by hand` }];
  }
  return [base];
}

export function buildUnits(ctx: UnitContext, id: string): UnitPlan {
  const target = resolveId(ctx, id);
  if ('error' in target) {
    assertNotLegacy(ctx, id);
    return stop('unit-resolve-failed', target.error);
  }
  assertNotLegacy(ctx, id);
  if (existsSync(join(target.featureDir, MANIFEST_FILE))) {
    const epic = epicUnit(ctx.projectRoot, target.featureDir, target.taskId);
    const seeds = seedUnits(ctx.projectRoot, target.featureDir, target.taskId, epic);
    return { units: [epic, ...seeds], manifests: [{ ledgerDir: epic.ledgerDir, keys: seeds.map((seed) => seed.key) }] };
  }
  return { units: specChain(ctx, target, new Set()) };
}
