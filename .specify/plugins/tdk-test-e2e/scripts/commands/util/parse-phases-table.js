import {
  writeAgentJson
} from "../../chunks/check-prerequisites-q7r5hen3.js";

// .specify/scripts/ts/src/commands/util/parse-phases-table.ts
import { readFileSync } from "node:fs";

// .specify/scripts/ts/src/commands/util/phases-table-parser.ts
var VALID_STATUSES = new Set([
  "todo",
  "in_progress",
  "done",
  "skipped",
  "blocked",
  "cancelled"
]);
var LEGACY_STATUS_ALIASES = {
  pending: "todo",
  "in-progress": "in_progress",
  completed: "done"
};
function isEmptyCell(cell) {
  return /^[—–-]$/.test(cell);
}
function tokenizeDependencyCell(cell) {
  if (!cell || isEmptyCell(cell))
    return { values: [], issues: [] };
  const tokens = cell.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
  const values = [];
  const issues = [];
  for (const token of tokens) {
    const parsed = parseInt(token, 10);
    if (!isNaN(parsed))
      values.push(parsed);
    if (!/^\d+$/.test(token)) {
      issues.push({ token, reason: isNaN(parsed) ? "non-numeric-token" : "partial-numeric-token" });
    }
  }
  return { values, issues };
}
function isValidPath(path) {
  return /^(phases\/)?[a-z0-9-]+\.md$/.test(path);
}
function parsePhasesTable(md) {
  const lines = md.split(`
`);
  const errors = [];
  const phases = [];
  const sectionLines = [];
  for (let i = 0;i < lines.length; i++) {
    if ((lines[i] ?? "").trim() === "## Phases") {
      sectionLines.push(i + 1);
    }
  }
  if (sectionLines.length === 0) {
    errors.push({ line: 0, message: "## Phases section not found" });
    return { phases, errors };
  }
  if (sectionLines.length > 1) {
    errors.push({
      line: 0,
      message: `ambiguous: multiple ## Phases sections found (lines ${sectionLines.join(", ")})`
    });
    return { phases, errors };
  }
  const sectionLine = sectionLines[0];
  let headerLineIdx = -1;
  for (let i = sectionLine;i < lines.length; i++) {
    const trimmed = (lines[i] ?? "").trim();
    if (trimmed.startsWith("|")) {
      headerLineIdx = i;
      break;
    }
  }
  if (headerLineIdx === -1) {
    return { phases, errors };
  }
  const headerCells = splitRow(lines[headerLineIdx] ?? "");
  const expectedHeader = ["#", "File", "Status", "Blocks", "BlockedBy"];
  if (headerCells.length !== expectedHeader.length) {
    errors.push({
      line: headerLineIdx + 1,
      message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got ${headerCells.length}`
    });
  } else {
    for (let col = 0;col < expectedHeader.length; col++) {
      if ((headerCells[col] ?? "").trim() !== expectedHeader[col]) {
        errors.push({
          line: headerLineIdx + 1,
          message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got column ${col + 1} = '${(headerCells[col] ?? "").trim()}'`
        });
      }
    }
  }
  const separatorLineIdx = headerLineIdx + 1;
  if (separatorLineIdx >= lines.length) {
    return { phases, errors };
  }
  const sepLine = (lines[separatorLineIdx] ?? "").trim();
  if (!sepLine.startsWith("|") || !/^[\s|:-]+$/.test(sepLine)) {
    errors.push({
      line: separatorLineIdx + 1,
      message: `expected table separator row at line ${separatorLineIdx + 1}`
    });
    return { phases, errors };
  }
  let dataStart = separatorLineIdx + 1;
  for (let i = dataStart;i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#"))
      break;
    if (!trimmed.startsWith("|"))
      break;
    const lineNum = i + 1;
    const cells = splitRow(line);
    if (cells.length !== 5) {
      errors.push({
        line: lineNum,
        message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got ${cells.length}`
      });
      continue;
    }
    const numStr = (cells[0] ?? "").trim();
    const num = parseInt(numStr, 10);
    if (isNaN(num)) {
      errors.push({ line: lineNum, message: `invalid phase number '${numStr}'` });
      continue;
    }
    const fileCell = (cells[1] ?? "").trim();
    const linkMatch = fileCell.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!linkMatch) {
      errors.push({ line: lineNum, message: `File column must be a markdown link [label](path), got '${fileCell}'` });
      continue;
    }
    const fileLabel = linkMatch[1];
    const filePath = linkMatch[2];
    if (!isValidPath(filePath)) {
      errors.push({
        line: lineNum,
        message: `path '${filePath}' must be lowercase kebab-case (e.g., 'phases/phase-02-x.md')`
      });
    }
    const statusRaw = (cells[2] ?? "").trim();
    const statusNormalized = LEGACY_STATUS_ALIASES[statusRaw] ?? statusRaw;
    let status;
    if (VALID_STATUSES.has(statusNormalized)) {
      status = statusNormalized;
    } else {
      errors.push({
        line: lineNum,
        message: `unknown status '${statusRaw}' (did you mean 'done'? legacy vocab — re-run /tdk-plan option (a) để migrate)`
      });
      status = "todo";
    }
    const blocksRaw = (cells[3] ?? "").trim();
    const blocks = tokenizeDependencyCell(blocksRaw).values;
    const blockedByRaw = (cells[4] ?? "").trim();
    const blockedBy = tokenizeDependencyCell(blockedByRaw).values;
    phases.push({
      number: num,
      file: filePath,
      fileLabel,
      status,
      blocks,
      blockedBy,
      rowLineNumber: lineNum
    });
  }
  return { phases, errors };
}
function splitRow(line) {
  const parts = line.split("|");
  const inner = parts.slice(1, parts.length - 1);
  return inner.map((s) => s.trim());
}
function validateDependencies(phases) {
  const errors = [];
  for (const row of phases) {
    for (const dep of row.blockedBy) {
      if (dep >= row.number) {
        const rowNum = String(row.number).padStart(2, "0");
        const depNum = String(dep).padStart(2, "0");
        errors.push({
          line: row.rowLineNumber,
          message: `row ${rowNum} BlockedBy references row ${depNum} (must reference earlier row)`
        });
      }
    }
  }
  return errors;
}

// .specify/scripts/ts/src/commands/util/parse-phases-table.ts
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
