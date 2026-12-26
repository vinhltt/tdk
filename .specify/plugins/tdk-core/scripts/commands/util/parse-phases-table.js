import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  parsePhasesTable,
  validateDependencies
} from "../../chunks/archive-qz17esa4.js";
import"../../chunks/archive-h02zt37q.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/util/parse-phases-table.ts
import { readFileSync } from "node:fs";
var args = process.argv.slice(2);
var jsonFlag = args.includes("--json");
var validateDepsFlag = args.includes("--validate-deps");
var filePath = args.find((a) => a !== "--json" && a !== "--validate-deps");
if (!filePath) {
  console.error("Usage: bun parse-phases-table.ts <plan-path> [--json] [--validate-deps]");
  process.exit(1);
}
var md;
try {
  md = readFileSync(filePath, "utf-8");
} catch {
  console.error(`✗ cannot read '${filePath}'`);
  process.exit(1);
}
var result = parsePhasesTable(md);
if (validateDepsFlag) {
  result.errors.push(...validateDependencies(result.phases));
}
if (jsonFlag) {
  writeAgentJson(result);
} else {
  for (const row of result.phases) {
    const num = String(row.number).padStart(2, "0");
    console.log(`Phase ${num}: ${row.status} — ${row.fileLabel}`);
  }
  for (const err of result.errors) {
    console.error(`error line ${err.line}: ${err.message}`);
  }
}
process.exit(result.errors.length > 0 ? 1 : 0);
