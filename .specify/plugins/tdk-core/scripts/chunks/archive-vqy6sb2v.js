import {
  parsePhasesTable,
  renderPhaseStatuses
} from "./archive-qz17esa4.js";
import {
  readFrontmatterBlock,
  replaceFrontmatterStatusLine
} from "./archive-n9neeh70.js";

// .specify/scripts/ts/src/commands/util/plan-root-status.ts
var LIFECYCLE_STATUSES = [
  "draft",
  "ready",
  "planned",
  "in_progress",
  "blocked",
  "done",
  "cancelled",
  "archived"
];
var LIFECYCLE_SET = new Set(LIFECYCLE_STATUSES);
var PLAN_ROOT_ALIASES = {
  todo: "planned",
  skipped: "cancelled"
};
function normalizeLifecycleStatus(raw, source) {
  const value = raw.trim().replace(/^(["'])(.*)\1$/, "$2").trim().toLowerCase();
  const status = LIFECYCLE_SET.has(value) ? value : source === "plan" ? PLAN_ROOT_ALIASES[value] : undefined;
  if (!status)
    return { status: "draft", legacy: true, unknown: true };
  return { status, legacy: raw !== status, unknown: false };
}
var STATUS_VALUE_RE = /^status:[^\S\r\n]*([^\s#]\S*)/m;
function readFrontmatterStatus(content) {
  const block = readFrontmatterBlock(content);
  if (block === null)
    return null;
  return STATUS_VALUE_RE.exec(block)?.[1] ?? null;
}
function derivePlanRootStatus(rows, stored) {
  if (stored === "archived")
    return "archived";
  if (rows.length === 0)
    return "planned";
  const has = (status) => rows.some((row) => row.status === status);
  const all = (set) => rows.every((row) => set.includes(row.status));
  if (has("in_progress"))
    return "in_progress";
  if (all(["done", "skipped", "cancelled"]) && has("done"))
    return "done";
  if (all(["skipped", "cancelled"]))
    return "cancelled";
  if (has("done") && (has("todo") || has("blocked")))
    return "in_progress";
  if (!has("todo") && has("blocked"))
    return "blocked";
  return "planned";
}
function renderPlanStatuses(md, updates) {
  const rowsMd = updates.size > 0 ? renderPhaseStatuses(md, updates) : md;
  const parsed = parsePhasesTable(rowsMd);
  if (parsed.errors.length > 0)
    throw new Error(parsed.errors.map((error) => error.message).join("; "));
  const raw = readFrontmatterStatus(md);
  const stored = raw === null ? null : normalizeLifecycleStatus(raw, "plan");
  const status = derivePlanRootStatus(parsed.phases, stored?.status ?? null);
  if (!stored || stored.status === status && !stored.legacy) {
    return { planMd: rowsMd, status, changed: false };
  }
  const planMd = replaceFrontmatterStatusLine(rowsMd, status);
  return { planMd, status, changed: planMd !== rowsMd };
}
function renderSpecLifecycleStatus(specMd, status) {
  if (readFrontmatterStatus(specMd) === null)
    return { specMd, hasStatusKey: false };
  return { specMd: replaceFrontmatterStatusLine(specMd, status), hasStatusKey: true };
}

export { normalizeLifecycleStatus, readFrontmatterStatus, derivePlanRootStatus, renderPlanStatuses, renderSpecLifecycleStatus };
