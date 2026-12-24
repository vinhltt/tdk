import"../../chunks/archive-2k52a43r.js";
import {
  VALID_STATUSES,
  parsePhasesTable
} from "../../chunks/archive-pwm4dy5h.js";
import {
  normalizeLifecycleStatus,
  readFrontmatterStatus,
  renderPlanStatuses,
  renderSpecLifecycleStatus
} from "../../chunks/archive-3b8e74a8.js";
import"../../chunks/archive-f4ey7ee6.js";
import"../../chunks/archive-qebgmd4t.js";

// .specify/scripts/ts/src/commands/util/update-phase-status.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
var args = process.argv.slice(2);
var reconcileRoot = args[0] === "--reconcile-root";
var [filePath, phaseNumStr, status] = reconcileRoot ? [args[1]] : args;
if (reconcileRoot ? args.length !== 2 || !filePath : !filePath || !phaseNumStr || !status || args.includes("--reconcile-root")) {
  console.error("Usage: bun update-phase-status.ts <plan-path> <phase-number> <status>");
  console.error("       bun update-phase-status.ts --reconcile-root <plan-path>");
  console.error(`Valid statuses: ${[...VALID_STATUSES].join(", ")}`);
  process.exit(1);
}
var phaseNumber = parseInt(phaseNumStr ?? "", 10);
if (!reconcileRoot && isNaN(phaseNumber)) {
  console.error(`✗ invalid phase number '${phaseNumStr}'`);
  process.exit(1);
}
if (!reconcileRoot && !VALID_STATUSES.has(status)) {
  console.error(`✗ invalid status '${status}'. Valid: ${[...VALID_STATUSES].join(", ")}`);
  process.exit(1);
}
var md;
try {
  md = readFileSync(filePath, "utf-8");
} catch {
  console.error(`✗ cannot read '${filePath}'`);
  process.exit(1);
}
var storedRoot = readFrontmatterStatus(md);
if (storedRoot !== null && normalizeLifecycleStatus(storedRoot, "plan").status === "archived") {
  console.error(`✗ plan is archived: ${filePath}`);
  process.exit(1);
}
var result = parsePhasesTable(md);
if (result.errors.length > 0) {
  for (const err of result.errors)
    console.error(`error line ${err.line}: ${err.message}`);
  process.exit(1);
}
function mirrorSpecStatus(lifecycle) {
  if (storedRoot === null) {
    console.error(`⚠ ${filePath} has no frontmatter status: key; spec status not mirrored`);
    return false;
  }
  const specPath = join(dirname(filePath), "spec.md");
  if (!existsSync(specPath)) {
    console.error(`⚠ spec.md not found next to ${filePath}; spec status not mirrored`);
    return false;
  }
  const before = readFileSync(specPath, "utf-8");
  const { specMd, hasStatusKey } = renderSpecLifecycleStatus(before, lifecycle);
  if (!hasStatusKey) {
    console.error(`⚠ ${specPath} has no frontmatter status: key; spec status not mirrored`);
    return false;
  }
  if (specMd === before)
    return false;
  writeFileSync(specPath, specMd, "utf-8");
  return true;
}
function writtenLabel(plan, spec) {
  return [plan ? "plan" : null, spec ? "spec" : null].filter(Boolean).join(", ");
}
if (reconcileRoot) {
  try {
    const rendered = renderPlanStatuses(md, new Map);
    if (rendered.changed)
      writeFileSync(filePath, rendered.planMd, "utf-8");
    const specWritten = mirrorSpecStatus(rendered.status);
    if (rendered.changed || specWritten) {
      console.log(`✓ status → ${rendered.status} (${writtenLabel(rendered.changed, specWritten)})`);
    } else {
      console.log(`— status already ${rendered.status}`);
    }
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
  process.exit(0);
}
var lines = md.split(`
`);
var legacyRows = [];
for (const row of result.phases) {
  const rawCells = (lines[row.rowLineNumber - 1] ?? "").split("|").slice(1, -1).map((s) => s.trim());
  const rawStatus = rawCells[2];
  if (rawStatus && rawStatus !== row.status) {
    legacyRows.push(`  line ${row.rowLineNumber}: '${rawStatus}' → should be '${row.status}'`);
  }
}
if (legacyRows.length > 0) {
  console.error(`Legacy format detected in ${filePath}. Fix manually before updating:
${legacyRows.join(`
`)}`);
  process.exit(1);
}
try {
  const label = String(phaseNumber).padStart(2, "0");
  const current = result.phases.find((row) => row.number === phaseNumber);
  if (current?.status === status) {
    console.log(`— phase ${label} already ${status}`);
  } else {
    const rendered = renderPlanStatuses(md, new Map([[phaseNumber, status]]));
    writeFileSync(filePath, rendered.planMd, "utf-8");
    console.log(`✓ phase ${label} → ${status}`);
    if (rendered.changed) {
      const specWritten = mirrorSpecStatus(rendered.status);
      console.log(`✓ status → ${rendered.status} (${writtenLabel(true, specWritten)})`);
    }
  }
} catch (err) {
  console.error(`✗ ${err.message}`);
  process.exit(1);
}
