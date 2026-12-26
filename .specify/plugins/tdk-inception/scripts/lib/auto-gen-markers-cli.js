import {
  __require,
  writeAgentJson
} from "../chunks/diff-hsqbzzbj.js";
import"../chunks/diff-43z4hs84.js";

// .specify/scripts/ts/src/lib/auto-gen-markers-cli.ts
import { readFileSync } from "node:fs";

// .specify/scripts/ts/src/lib/auto-gen-markers.ts
var RE_START = /^<!-- AUTO-GEN-START:\s+([\w-]+)\s*$/;
var RE_HEADER_END = /^-->\s*$/;
var RE_END = /^<!-- AUTO-GEN-END -->\s*$/;
var RE_SOURCES = /^SOURCES:\s*(.*)$/;
var RE_INSTRUCTION = /^INSTRUCTION:\s*(.*)$/;
function parseAutoGenSections(content) {
  const lines = content.split(/\r?\n/);
  const sections = [];
  const seenIds = new Set;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const startMatch = line.match(RE_START);
    if (!startMatch) {
      i++;
      continue;
    }
    const id = startMatch[1];
    const startLine = i + 1;
    if (seenIds.has(id)) {
      throw new Error(`Duplicate AUTO-GEN section id "${id}" at line ${startLine}`);
    }
    seenIds.add(id);
    let j = i + 1;
    const headerLines = [];
    while (j < lines.length && !RE_HEADER_END.test(lines[j] ?? "")) {
      const hl = lines[j] ?? "";
      if (RE_START.test(hl)) {
        throw new Error(`Nested AUTO-GEN-START inside header at line ${j + 1}`);
      }
      if (RE_END.test(hl)) {
        throw new Error(`AUTO-GEN-END before header ` + `closed for "${id}" at line ${j + 1}`);
      }
      headerLines.push(hl);
      j++;
    }
    if (j >= lines.length) {
      throw new Error(`Unclosed AUTO-GEN-START header for "${id}" at line ${startLine}`);
    }
    let k = j + 1;
    while (k < lines.length && !RE_END.test(lines[k] ?? "")) {
      const bl = lines[k] ?? "";
      if (RE_START.test(bl)) {
        throw new Error(`Nested AUTO-GEN-START inside body of "${id}" at line ${k + 1}`);
      }
      k++;
    }
    if (k >= lines.length) {
      throw new Error(`Missing AUTO-GEN-END for "${id}" started at line ${startLine}`);
    }
    const sourcesLine = headerLines.find((l) => RE_SOURCES.test(l));
    const instructionLine = headerLines.find((l) => RE_INSTRUCTION.test(l));
    const sources = sourcesLine ? (sourcesLine.match(RE_SOURCES)?.[1] ?? "").split(",").map((s) => s.trim()).filter(Boolean) : [];
    const instruction = instructionLine ? (instructionLine.match(RE_INSTRUCTION)?.[1] ?? "").trim() : "";
    const bodyStartLineIdx = j + 1;
    const bodyEndLineIdx = k - 1;
    const bodyLines = lines.slice(bodyStartLineIdx, k);
    sections.push({
      id,
      sources,
      instruction,
      body: bodyLines.join(`
`),
      startLine,
      endLine: k + 1,
      bodyStartLineIdx,
      bodyEndLineIdx
    });
    i = k + 1;
  }
  return sections;
}
function spliceAutoGenSections(original, replacements) {
  const eol = original.includes(`\r
`) ? `\r
` : `
`;
  const lines = original.split(/\r?\n/);
  const sections = parseAutoGenSections(original);
  const warnings = [];
  const sectionIds = new Set(sections.map((s) => s.id));
  for (const id of replacements.keys()) {
    if (!sectionIds.has(id)) {
      warnings.push(`Replacement for unknown section id "${id}" (no marker in original)`);
    }
  }
  for (const sec of sections) {
    if (!replacements.has(sec.id)) {
      warnings.push(`No replacement for section "${sec.id}" — body kept as-is`);
    }
  }
  for (let s = sections.length - 1;s >= 0; s--) {
    const sec = sections[s];
    if (!replacements.has(sec.id))
      continue;
    const newBody = replacements.get(sec.id);
    if (sec.body.length > 0 && sec.body !== newBody) {
      warnings.push(`Replacing non-empty body for "${sec.id}" (potential user content loss)`);
    }
    const newBodyLines = newBody.length === 0 ? [] : newBody.split(/\r?\n/);
    const oldCount = Math.max(0, sec.bodyEndLineIdx - sec.bodyStartLineIdx + 1);
    lines.splice(sec.bodyStartLineIdx, oldCount, ...newBodyLines);
  }
  return { content: lines.join(eol), warnings };
}

// .specify/scripts/ts/src/lib/auto-gen-markers-cli.ts
function fail(msg) {
  process.stderr.write(`auto-gen-markers-cli: ${msg}
`);
  process.exit(1);
}
function main(argv) {
  const [, , cmd, ...rest] = argv;
  if (cmd === "parse") {
    const file = rest[0];
    if (!file)
      fail("parse: <file> argument required");
    const content = readFileSync(file, "utf-8");
    const sections = parseAutoGenSections(content).map((s) => ({
      id: s.id,
      sources: s.sources,
      instruction: s.instruction,
      body: s.body,
      startLine: s.startLine,
      endLine: s.endLine
    }));
    writeAgentJson(sections);
    return;
  }
  if (cmd === "splice") {
    const [file, replacementsPath] = rest;
    if (!file || !replacementsPath) {
      fail("splice: <file> <replacements.json> arguments required");
    }
    const content = readFileSync(file, "utf-8");
    const raw = readFileSync(replacementsPath, "utf-8");
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      fail(`splice: replacements file is not valid JSON (${replacementsPath})`);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      fail("splice: replacements must be a JSON object { id: body, ... }");
    }
    const map = new Map;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v !== "string")
        fail(`splice: replacement for "${k}" must be a string`);
      map.set(k, v);
    }
    const result = spliceAutoGenSections(content, map);
    writeAgentJson(result);
    return;
  }
  fail(`unknown command "${cmd ?? ""}". Use: parse | splice`);
}
if (__require.main == __require.module)
  main(process.argv);
