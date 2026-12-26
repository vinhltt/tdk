import {
  VALID_STATUSES
} from "./archive-qz17esa4.js";

// .specify/scripts/ts/src/commands/util/phase-frontmatter.ts
import { readFileSync, writeFileSync } from "node:fs";
var BOM = "\uFEFF";
var FRONTMATTER_RE = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/;
var STATUS_LINE_RE = /^(status:[^\S\r\n]*)\S+((?:[^\S\r\n]+#[^\r\n]*)?)[^\S\r\n]*$/m;
var STATUS_VALUE_RE = /^status:[^\S\r\n]*(\S+)(?:[^\S\r\n]+#[^\r\n]*)?\s*$/m;
var PHASE_KEY_RE = /^phase:\s*\S+\s*$/m;
function splitBom(content) {
  return content.startsWith(BOM) ? { bom: BOM, body: content.slice(1) } : { bom: "", body: content };
}
function readFrontmatterBlock(content) {
  return FRONTMATTER_RE.exec(splitBom(content).body)?.[1] ?? null;
}
function replaceFrontmatterStatusLine(content, status) {
  const { bom, body } = splitBom(content);
  const fmMatch = FRONTMATTER_RE.exec(body);
  if (!fmMatch || !STATUS_LINE_RE.test(fmMatch[1]))
    return content;
  const newBlock = fmMatch[1].replace(STATUS_LINE_RE, (_line, key, comment) => `${key}${status}${comment}`);
  return bom + body.replace(fmMatch[1], () => newBlock);
}
function renderPhaseFrontmatterStatus(content, status, source = "phase content") {
  if (!VALID_STATUSES.has(status)) {
    throw new Error(`invalid status '${status}' — expected one of: ${[...VALID_STATUSES].join(", ")}`);
  }
  const { bom, body } = splitBom(content);
  const fmMatch = FRONTMATTER_RE.exec(body);
  if (!fmMatch) {
    throw new Error(`no YAML frontmatter block found in ${source}`);
  }
  const fmBlock = fmMatch[1];
  if (STATUS_LINE_RE.test(fmBlock))
    return replaceFrontmatterStatusLine(content, status);
  const newBlock = PHASE_KEY_RE.test(fmBlock) ? fmBlock.replace(PHASE_KEY_RE, (line) => `${line}
status: ${status}`) : fmBlock + `
status: ${status}`;
  return bom + body.replace(fmBlock, () => newBlock);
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
function updatePhaseFrontmatterStatus(filePath, status) {
  const content = readFileSync(filePath, "utf-8");
  const newContent = renderPhaseFrontmatterStatus(content, status, filePath);
  if (newContent === content)
    return;
  writeFileSync(filePath, newContent, "utf-8");
}

export { readFrontmatterBlock, replaceFrontmatterStatusLine, renderPhaseFrontmatterStatus, readPhaseFrontmatterStatus, updatePhaseFrontmatterStatus };
