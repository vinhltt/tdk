import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  VALID_STATUSES,
  parsePhasesTable
} from "../../chunks/archive-qz17esa4.js";
import {
  normalizeLifecycleStatus,
  derivePlanRootStatus
} from "../../chunks/archive-vqy6sb2v.js";
import {
  readOptionalFile,
  readStoredStatuses,
  isStoredStatusMismatch
} from "../../chunks/archive-0a99nvzv.js";
import"../../chunks/archive-n9neeh70.js";
import"../../chunks/archive-h02zt37q.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/util/plan-status-validator.ts
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
var args = process.argv.slice(2);
var jsonFlag = args.includes("--json");
var filePath = args.find((a) => a !== "--json");
var expected = [...VALID_STATUSES];
if (!filePath) {
  console.error("Usage: bun plan-status-validator.ts <plan-path> [--json]");
  process.exit(2);
}
var md;
try {
  md = readFileSync(filePath, "utf-8");
} catch {
  console.error(`cannot read '${filePath}'`);
  process.exit(2);
}
var result = parsePhasesTable(md);
var lines = md.split(`
`);
var invalidStatuses = result.phases.flatMap((row) => {
  const rawCells = (lines[row.rowLineNumber - 1] ?? "").split("|").slice(1, -1).map((s) => s.trim());
  const raw = rawCells[2] ?? "";
  return VALID_STATUSES.has(raw) ? [] : [{ phaseNumber: row.number, line: row.rowLineNumber, raw, expected }];
});
var stored = readStoredStatuses(readOptionalFile(join(dirname(filePath), "spec.md")), md);
var derived = result.errors.length > 0 ? null : derivePlanRootStatus(result.phases, stored.plan === null ? null : normalizeLifecycleStatus(stored.plan, "plan").status);
var lifecycle = {
  plan: stored.plan,
  spec: stored.spec,
  derived,
  mismatch: derived !== null && (isStoredStatusMismatch(stored.plan, "plan", derived) || isStoredStatusMismatch(stored.spec, "spec", derived))
};
var output = {
  ok: result.errors.length === 0 && invalidStatuses.length === 0,
  errors: result.errors,
  invalidStatuses,
  lifecycle
};
if (jsonFlag) {
  writeAgentJson(output);
} else {
  for (const err of output.errors) {
    console.error(`error line ${err.line}: ${err.message}`);
  }
  for (const invalid of output.invalidStatuses) {
    const phase = String(invalid.phaseNumber).padStart(2, "0");
    console.error(`invalid status line ${invalid.line} phase ${phase}: '${invalid.raw}'`);
  }
  if (lifecycle.mismatch) {
    process.stderr.write(`warning: lifecycle mismatch: plan status '${lifecycle.plan ?? "-"}', spec status '${lifecycle.spec ?? "-"}', ` + `derived '${lifecycle.derived}'; fix: run the update-phase-status script with --reconcile-root "${filePath}"
`);
  }
}
process.exit(output.ok ? 0 : 1);
