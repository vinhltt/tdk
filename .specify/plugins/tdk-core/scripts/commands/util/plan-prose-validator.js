import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import"../../chunks/archive-h02zt37q.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";
import {
  __require
} from "../../chunks/archive-trqrc1pr.js";

// .specify/scripts/ts/src/commands/util/plan-prose-validator.ts
import { readFileSync } from "node:fs";
var GUARDED_SECTIONS = [
  "## Phases",
  "## Decisions Made",
  "## Success Metrics"
];
var SNIPPET_MAX = 80;
var ALLOWED_PATTERNS = [
  /^\s*$/,
  /^\s*\|/,
  /^\s*[-*+]\s/,
  /^\s*\d+\.\s/,
  /^#{3,}\s/
];
function validatePlanProse(planMd) {
  const normalized = planMd.replace(/\r\n/g, `
`);
  const lines = normalized.split(`
`);
  const violations = [];
  for (const section of GUARDED_SECTIONS) {
    const range = findSectionRange(lines, section);
    if (!range)
      continue;
    for (let i = range.start + 1;i < range.end; i++) {
      const line = lines[i] ?? "";
      if (isAllowedLine(line))
        continue;
      violations.push({
        section,
        line: i + 1,
        snippet: line.slice(0, SNIPPET_MAX)
      });
    }
  }
  return { ok: violations.length === 0, violations };
}
function findSectionRange(lines, heading) {
  let start = -1;
  for (let i = 0;i < lines.length; i++) {
    if ((lines[i] ?? "").trim() === heading) {
      start = i;
      break;
    }
  }
  if (start === -1)
    return null;
  let end = lines.length;
  for (let i = start + 1;i < lines.length; i++) {
    const trimmed = (lines[i] ?? "").trimStart();
    if (/^#{1,2}\s/.test(trimmed)) {
      end = i;
      break;
    }
  }
  return { start, end };
}
function isAllowedLine(line) {
  return ALLOWED_PATTERNS.some((re) => re.test(line));
}
function main() {
  const argv = process.argv.slice(2);
  const path = argv.find((a) => !a.startsWith("--"));
  const wantJson = argv.includes("--json");
  if (!path) {
    process.stderr.write(`usage: plan-prose-validator.ts <plan-md-path> [--json]
`);
    process.exit(2);
  }
  let content;
  try {
    content = readFileSync(path, "utf-8");
  } catch (e) {
    process.stderr.write(`error reading ${path}: ${e.message}
`);
    process.exit(2);
  }
  const result = validatePlanProse(content);
  if (wantJson) {
    writeAgentJson(result);
  } else {
    if (result.ok) {
      process.stdout.write(`ok: no prose violations in guarded sections
`);
    } else {
      process.stdout.write(`violations: ${result.violations.length}
`);
      for (const v of result.violations) {
        process.stdout.write(`  ${v.section} (line ${v.line}): ${v.snippet}
`);
      }
    }
  }
  process.exit(result.ok ? 0 : 1);
}
if (__require.main == __require.module)
  main();
export {
  validatePlanProse
};
