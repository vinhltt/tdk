import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  parsePhasesTable
} from "../../chunks/archive-qz17esa4.js";
import"../../chunks/archive-h02zt37q.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";
import {
  __require
} from "../../chunks/archive-trqrc1pr.js";

// .specify/scripts/ts/src/commands/util/spec-plan-drift.ts
import { existsSync, readFileSync as readFileSync2 } from "node:fs";

// .specify/scripts/ts/src/commands/util/spec-plan-drift-markdown.ts
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
var STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "must",
  "shall",
  "will",
  "should",
  "phase",
  "implement",
  "support",
  "create",
  "update",
  "add",
  "new",
  "file",
  "files",
  "plan",
  "spec",
  "requirement",
  "requirements",
  "success",
  "criteria"
]);
function parseSpec(md) {
  const scope = extractNumberedSection(md, 2);
  const impact = extractNumberedSection(md, 3);
  const functional = extractNumberedSection(md, 6);
  const success = extractNumberedSection(md, 7);
  return {
    requirements: extractRequirements(functional.text, functional.startLine),
    outOfScopeItems: extractOutOfScope(scope.text, scope.startLine),
    impactTags: new Set(extractTags(impact.text)),
    successText: success.text,
    normalizedText: normalizeText(md)
  };
}
function alignPlanPhases(planMd, phases) {
  const parsed = parsePhasesTable(planMd);
  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors.map((error) => `line ${error.line}: ${error.message}`).join("; "));
  }
  const byPath = new Map(phases.map((phase) => [phase.path, phase.content]));
  const canonicalRows = parsed.phases.filter((row) => /^phases\/phase-\d{2}-[a-z0-9-]+\.md$/.test(row.file));
  const missing = canonicalRows.find((row) => !byPath.has(row.file));
  if (missing) {
    throw new Error(`missing phase artifact '${missing.file}'`);
  }
  return canonicalRows.map((row) => ({
    path: row.file,
    content: byPath.get(row.file),
    line: row.rowLineNumber
  }));
}
function loadPhases(root) {
  const phaseDir = readdirSync(root, { withFileTypes: true }).some((entry) => /^phase-\d{2}-.*\.md$/.test(entry.name)) ? root : join(root, "phases");
  return readdirSync(phaseDir).filter((file) => /^phase-\d{2}-[a-z0-9-]+\.md$/.test(file)).sort().map((file) => ({
    path: `phases/${file}`,
    content: readFileSync(join(phaseDir, file), "utf-8")
  }));
}
function matchesRequirement(req, content) {
  const lower = content.toLowerCase();
  if (lower.includes(req.id.toLowerCase()))
    return true;
  if (req.tags.some((tag) => lower.includes(`[${tag}]`) || lower.includes(tag)))
    return true;
  return tokenOverlap(req.text, content) >= 2 || phraseContainment(req.text, content);
}
function matchesSpecSuccess(successText, content) {
  return tokenOverlap(successText, content) >= 3;
}
function strongTextMatch(needle, haystack) {
  return phraseContainment(needle, haystack) || tokenOverlap(needle, haystack) >= 3;
}
function extractEntityTerms(text) {
  return Array.from(text.matchAll(/\b([A-Z][A-Za-z0-9]+(?:Entity|Contract|DTO|Schema|Table|Model))\b/g), (match) => match[1] ?? "").filter((term) => term.length > 0);
}
function extractNumberedSection(md, number) {
  const lines = md.split(`
`);
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${number}\\.\\s+`).test(line));
  if (start === -1)
    return { text: "", startLine: 1 };
  let end = lines.length;
  for (let i = start + 1;i < lines.length; i++) {
    if (/^##\s+/.test(lines[i] ?? "")) {
      end = i;
      break;
    }
  }
  return { text: lines.slice(start + 1, end).join(`
`), startLine: start + 2 };
}
function extractRequirements(text, startLine) {
  return text.split(`
`).flatMap((line, index) => {
    const match = line.match(/\b(FR-\d+)\b[:\]\s-]*(.+)$/i);
    if (!match || !match[1] || !match[2])
      return [];
    return [{ id: match[1].toUpperCase(), text: match[2], tags: extractTags(line), line: startLine + index }];
  });
}
function extractOutOfScope(text, startLine) {
  return text.split(`
`).flatMap((line, index) => {
    if (!/out[- ]of[- ]scope|excluded|do not|not include/i.test(line))
      return [];
    const cleaned = line.replace(/^[-*]\s*/, "").replace(/.*?(out[- ]of[- ]scope|excluded|do not|not include)[:\s-]*/i, "").trim();
    return cleaned.length > 0 ? [{ text: cleaned, line: startLine + index }] : [];
  });
}
function phraseContainment(a, b) {
  const left = normalizeText(a);
  const right = normalizeText(b);
  return left.length >= 8 && right.includes(left);
}
function tokenOverlap(a, b) {
  const right = new Set(tokens(b));
  return tokens(a).filter((token) => right.has(token)).length;
}
function tokens(text) {
  return normalizeText(text).split(/\s+/).filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}
function normalizeText(text) {
  return text.replace(/```[\s\S]*?```/g, " ").replace(/\[[^\]]+\]\(([^)]+)\)/g, " $1 ").replace(/[^a-zA-Z0-9_/-]+/g, " ").toLowerCase().replace(/\s+/g, " ").trim();
}
function extractTags(text) {
  return Array.from(text.matchAll(/\[([a-z0-9_/-]+)\]/gi), (match) => (match[1] ?? "").toLowerCase()).filter((tag) => tag.length > 0);
}

// .specify/scripts/ts/src/commands/util/spec-plan-drift-model.ts
var TYPE_RANK = {
  "missing-fr-coverage": 1,
  "plan-only-phase": 2,
  "out-of-scope-contradiction": 3,
  "impact-mismatch": 4,
  "new-entity-or-contract": 5
};
var SEVERITY_RANK = {
  critical: 1,
  high: 2,
  medium: 3,
  low: 4
};
var QUESTION_IDS = {
  "missing-fr-coverage": "speckit.missing_fr_coverage",
  "plan-only-phase": "speckit.plan_only_phase",
  "out-of-scope-contradiction": "speckit.scope_drift",
  "impact-mismatch": "speckit.impact_surface_drift",
  "new-entity-or-contract": "speckit.new_entity_contract"
};
var ACTION_OPTIONS = {
  "missing-fr-coverage": ["spec-update-needed", "revise", "no-op"],
  "plan-only-phase": ["spec-update-needed", "revise", "no-op"],
  "out-of-scope-contradiction": ["revise", "spec-update-needed", "no-op"],
  "impact-mismatch": ["spec-update-needed", "revise", "no-op"],
  "new-entity-or-contract": ["spec-update-needed", "revise", "no-op"]
};
function finding(severity, type, specLine, planAnchor, summary, suggestedAction) {
  return {
    severity,
    type,
    specAnchor: specLine ? `spec.md:${specLine}` : undefined,
    planAnchor,
    summary,
    suggestedAction,
    questionId: QUESTION_IDS[type],
    order: (specLine ?? 0) * 1e4 + anchorOrder(planAnchor)
  };
}
function anchorOrder(anchor) {
  const match = anchor?.match(/phase-(\d+)/);
  return match?.[1] ? Number.parseInt(match[1], 10) : 0;
}
function numberFindings(candidates) {
  return candidates.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || TYPE_RANK[a.type] - TYPE_RANK[b.type] || a.order - b.order).map((candidate, index) => {
    const { order: _order, ...rest } = candidate;
    return { ...rest, id: `D${index + 1}` };
  });
}
function countByType(findings) {
  const counts = {
    "missing-fr-coverage": 0,
    "plan-only-phase": 0,
    "out-of-scope-contradiction": 0,
    "impact-mismatch": 0,
    "new-entity-or-contract": 0
  };
  for (const result of findings)
    counts[result.type] += 1;
  return counts;
}
function buildQuestionGroups(findings) {
  const groups = new Map;
  for (const result of findings) {
    groups.set(result.questionId, [...groups.get(result.questionId) ?? [], result]);
  }
  return Array.from(groups.entries()).map(([questionId, groupFindings]) => ({
    questionId,
    findingIds: groupFindings.map((result) => result.id),
    actionOptions: ACTION_OPTIONS[groupFindings[0].type]
  }));
}

// .specify/scripts/ts/src/commands/util/spec-plan-drift.ts
function analyzeSpecPlanDrift(input) {
  const spec = parseSpec(input.specMd);
  const phases = alignPlanPhases(input.planMd, input.phases);
  const candidates = [];
  for (const req of spec.requirements) {
    const coveringPhase = phases.find((phase) => matchesRequirement(req, phase.content));
    if (!coveringPhase) {
      candidates.push(finding("high", "missing-fr-coverage", req.line, undefined, `Requirement ${req.id} has no matching phase coverage`, "spec-update-needed"));
      continue;
    }
    for (const tag of req.tags) {
      if (!spec.impactTags.has(tag)) {
        candidates.push(finding("medium", "impact-mismatch", req.line, phaseAnchor(coveringPhase.path), `Requirement ${req.id} uses impact tag [${tag}] missing from spec impact surface`, "spec-update-needed"));
      }
    }
  }
  for (const phase of phases) {
    const matchingReq = spec.requirements.find((req) => matchesRequirement(req, phase.content));
    if (!matchingReq && !matchesSpecSuccess(spec.successText, phase.content)) {
      candidates.push(finding("medium", "plan-only-phase", undefined, phaseAnchor(phase.path), `${phase.path} has no matching spec requirement or success criterion`, "revise"));
    }
    for (const item of spec.outOfScopeItems) {
      if (strongTextMatch(item.text, phase.content)) {
        candidates.push(finding("critical", "out-of-scope-contradiction", item.line, phaseAnchor(phase.path), `${phase.path} appears to implement out-of-scope item: ${item.text}`, "revise"));
      }
    }
    for (const term of extractEntityTerms(phase.content)) {
      if (!spec.normalizedText.includes(term.toLowerCase())) {
        candidates.push(finding("medium", "new-entity-or-contract", undefined, phaseAnchor(phase.path), `${phase.path} introduces ${term} not present in spec`, "spec-update-needed"));
        break;
      }
    }
  }
  const findings = numberFindings(candidates);
  return {
    ok: true,
    summary: { total: findings.length, byType: countByType(findings) },
    findings,
    questionGroups: buildQuestionGroups(findings)
  };
}
function phaseAnchor(path) {
  return `${path}:1`;
}
function readRequired(path) {
  if (!existsSync(path))
    throw new Error(`cannot read '${path}'`);
  return readFileSync2(path, "utf-8");
}
function argValue(args, flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}
function main() {
  const args = process.argv.slice(2);
  const specPath = argValue(args, "--spec");
  const planPath = argValue(args, "--plan");
  const phasesRoot = argValue(args, "--phases-root");
  const json = args.includes("--json");
  if (!specPath || !planPath || !phasesRoot) {
    console.error("Usage: bun spec-plan-drift.ts --spec <spec.md> --plan <plan.md> --phases-root <dir> [--json]");
    process.exit(1);
  }
  try {
    const result = analyzeSpecPlanDrift({
      specMd: readRequired(specPath),
      planMd: readRequired(planPath),
      phases: loadPhases(phasesRoot)
    });
    if (json) {
      writeAgentJson(result);
    } else {
      console.log(`${result.summary.total} spec-plan drift finding(s)`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
if (__require.main == __require.module)
  main();
export {
  analyzeSpecPlanDrift
};
