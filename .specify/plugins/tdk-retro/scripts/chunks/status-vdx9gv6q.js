import {
  VALID_STATUSES
} from "./status-6bpj2xdx.js";

// .specify/scripts/ts/src/commands/util/phase-frontmatter.ts
var BOM = "\uFEFF";
var FRONTMATTER_RE = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/;
var STATUS_VALUE_RE = /^status:[^\S\r\n]*(\S+)(?:[^\S\r\n]+#[^\r\n]*)?\s*$/m;
function splitBom(content) {
  return content.startsWith(BOM) ? { bom: BOM, body: content.slice(1) } : { bom: "", body: content };
}
function readFrontmatterBlock(content) {
  return FRONTMATTER_RE.exec(splitBom(content).body)?.[1] ?? null;
}
function readPhaseFrontmatterStatus(content, source = "phase content") {
  const fmBlock = readFrontmatterBlock(content);
  if (fmBlock === null)
    throw new Error(`no YAML frontmatter block found in ${source}`);
  const match = STATUS_VALUE_RE.exec(fmBlock);
  if (!match)
    return null;
  const status = match[1];
  if (!VALID_STATUSES.has(status))
    throw new Error(`invalid status '${status}' in ${source}`);
  return status;
}

export { readFrontmatterBlock, readPhaseFrontmatterStatus };
