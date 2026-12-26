import {
  $parse
} from "./status-a1w6mfcr.js";

// .specify/scripts/ts/src/commands/util/parse-plan-frontmatter.ts
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
var FRONTMATTER_RE = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/;
function asArray(value) {
  if (Array.isArray(value))
    return value.map((v) => String(v));
  if (value == null || value === "")
    return [];
  return [String(value)];
}
function project(parsed, fallbackTaskId) {
  const schemaRaw = parsed["schema_version"];
  const schemaNum = typeof schemaRaw === "number" ? schemaRaw : Number(schemaRaw);
  return {
    task_id: typeof parsed["task_id"] === "string" ? parsed["task_id"] : fallbackTaskId,
    status: typeof parsed["status"] === "string" ? parsed["status"] : null,
    blocks: asArray(parsed["blocks"]),
    blockedBy: asArray(parsed["blockedBy"]),
    mode: typeof parsed["mode"] === "string" ? parsed["mode"] : null,
    schema_version: Number.isFinite(schemaNum) ? schemaNum : null
  };
}
function canonicalHash(canonical) {
  const sortable = {
    task_id: canonical.task_id ?? "",
    status: canonical.status ?? "",
    mode: canonical.mode ?? "",
    blocks: [...canonical.blocks].sort(),
    blockedBy: [...canonical.blockedBy].sort()
  };
  return "sha256:" + createHash("sha256").update(JSON.stringify(sortable)).digest("hex");
}
function extractFrontmatter(filePath, fallbackTaskId) {
  let content;
  try {
    content = readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
  const match = FRONTMATTER_RE.exec(content);
  if (!match)
    return null;
  const block = match[1] ?? "";
  let parsed;
  try {
    const yamlValue = $parse(block);
    parsed = yamlValue && typeof yamlValue === "object" ? yamlValue : {};
  } catch {
    return null;
  }
  const canonical = project(parsed, fallbackTaskId);
  return {
    filePath,
    raw: block,
    parsed,
    canonical,
    contentHash: canonicalHash(canonical)
  };
}

// .specify/scripts/ts/src/commands/feature/archive-incoming-references.ts
var ARCHIVE_DIR = "archive";

export { extractFrontmatter, ARCHIVE_DIR };
