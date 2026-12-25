import"../../chunks/archive-9yq52g7m.js";
import {
  VALID_STATUSES
} from "../../chunks/archive-pwm4dy5h.js";
import {
  normalizeLifecycleStatus,
  readFrontmatterStatus
} from "../../chunks/archive-3b8e74a8.js";
import {
  updatePhaseFrontmatterStatus
} from "../../chunks/archive-f4ey7ee6.js";
import"../../chunks/archive-7pr27nyj.js";

// .specify/scripts/ts/src/commands/util/update-phase-frontmatter-status.ts
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
var [filePath, status] = process.argv.slice(2);
if (!filePath || !status) {
  console.error("Usage: bun update-phase-frontmatter-status.ts <phase-file-path> <status>");
  console.error(`Valid statuses: ${[...VALID_STATUSES].join(", ")}`);
  process.exit(1);
}
var planPath = [join(dirname(filePath), "plan.md"), join(dirname(dirname(filePath)), "plan.md")].find((p) => existsSync(p));
var planRoot = planPath ? readFrontmatterStatus(readFileSync(planPath, "utf-8")) : null;
if (planRoot !== null && normalizeLifecycleStatus(planRoot, "plan").status === "archived") {
  console.error(`✗ plan is archived: ${planPath}`);
  process.exit(1);
}
try {
  updatePhaseFrontmatterStatus(filePath, status);
  console.log(`✓ ${filePath} → status: ${status}`);
} catch (err) {
  console.error(`✗ ${err.message}`);
  process.exit(1);
}
