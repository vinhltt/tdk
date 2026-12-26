import {
  normalizeLifecycleStatus,
  readFrontmatterStatus,
  derivePlanRootStatus
} from "./archive-vqy6sb2v.js";
import {
  validateSpecificationQualityGate
} from "./archive-t5qksaf6.js";

// .specify/scripts/ts/src/commands/feature/feature-lifecycle-status.ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
function readOptionalFile(path) {
  try {
    return readFileSync(path, "utf-8");
  } catch {
    return null;
  }
}
function readStoredStatuses(specMd, planMd) {
  return {
    spec: specMd === null ? null : readFrontmatterStatus(specMd),
    plan: planMd === null ? null : readFrontmatterStatus(planMd)
  };
}
function isStoredStatusMismatch(raw, source, derived) {
  if (raw === null)
    return false;
  const normalized = normalizeLifecycleStatus(raw, source);
  return normalized.unknown || normalized.status !== derived;
}
function normalizedOrNull(raw, source) {
  return raw === null ? null : normalizeLifecycleStatus(raw, source).status;
}
function derivePrePlanStatus(featureDir, specMd) {
  try {
    const verdict = validateSpecificationQualityGate(specMd, {
      legacyChecklistExists: existsSync(join(featureDir, "checklists/requirements.md"))
    });
    return { status: verdict.allowed ? "ready" : "draft", warnings: [] };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return { status: "draft", warnings: [`Specification quality gate could not be evaluated: ${reason}`] };
  }
}
function deriveFeatureLifecycleStatus(input) {
  const { featureDir, specMd, planMd, phases, phasesParseOk } = input;
  if (specMd === null)
    return { status: "empty", warnings: [] };
  const stored = readStoredStatuses(specMd, planMd);
  const storedPlan = normalizedOrNull(stored.plan, "plan");
  const storedSpec = normalizedOrNull(stored.spec, "spec");
  if (storedPlan === "archived" || storedSpec === "archived")
    return { status: "archived", warnings: [] };
  if (planMd === null)
    return derivePrePlanStatus(featureDir, specMd);
  if (!phasesParseOk) {
    return {
      status: storedSpec ?? "draft",
      warnings: ["plan.md has no parseable `## Phases` table; feature_status falls back to the stored spec.md status"]
    };
  }
  return { status: derivePlanRootStatus(phases, storedPlan), warnings: [] };
}
function statusMismatchWarnings(args) {
  const { featureId, planPath, stored, derived, hasPlan, phasesParseOk } = args;
  if (derived === "empty" || hasPlan && !phasesParseOk)
    return [];
  const prePlanStored = stored.spec !== null && ["draft", "ready"].includes(normalizeLifecycleStatus(stored.spec, "spec").status);
  const fix = hasPlan ? `run the update-phase-status script with --reconcile-root "${planPath}"` : prePlanStored ? `re-run /tdk-clarify ${featureId}` : `set spec.md status: to ${derived}`;
  const candidates = [
    { file: "spec.md", raw: stored.spec, source: "spec" },
    ...hasPlan ? [{ file: "plan.md", raw: stored.plan, source: "plan" }] : []
  ];
  return candidates.flatMap(({ file, raw, source }) => raw !== null && isStoredStatusMismatch(raw, source, derived) ? [{
    file,
    level: "status_mismatch",
    stored: raw,
    derived,
    message: `${file} status '${raw}' does not match derived feature_status '${derived}'`,
    fix
  }] : []);
}

export { readOptionalFile, readStoredStatuses, isStoredStatusMismatch, deriveFeatureLifecycleStatus, statusMismatchWarnings };
