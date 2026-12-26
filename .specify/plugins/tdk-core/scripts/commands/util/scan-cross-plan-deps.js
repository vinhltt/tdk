import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import {
  findConfigFile
} from "../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  extractFrontmatter
} from "../../chunks/archive-f7h76mtf.js";
import"../../chunks/archive-xgrrnbgp.js";
import {
  formatAgentJson,
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import {
  loadFeatureEnv,
  getRepoRoot
} from "../../chunks/archive-g3aphvrc.js";

// .specify/scripts/ts/src/commands/util/scan-cross-plan-deps.ts
import { readFileSync as readFileSync2, writeFileSync as writeFileSync2, renameSync, existsSync, statSync, readdirSync, mkdirSync } from "node:fs";
import { join, dirname, basename } from "node:path";

// .specify/scripts/ts/src/commands/util/cross-plan-deps-detectors.ts
import { readFileSync, writeFileSync } from "node:fs";
function detectAll(index, currentId) {
  const out = [];
  let nextId = 1;
  const push = (f) => out.push({ id: nextId++, ...f });
  for (const [id, plan] of index) {
    for (const ref of [...plan.blocks, ...plan.blockedBy]) {
      if (ref === id)
        push({ type: "D3", severity: "warn", detail: `${id} references itself`, fixable: false });
    }
    for (const ref of plan.blocks) {
      if (ref !== currentId && !index.has(ref)) {
        push({ type: "D4", severity: "warn", detail: `${id} blocks: [${ref}] — ${ref} not found`, fixable: false });
      }
    }
    for (const ref of plan.blockedBy) {
      if (ref !== currentId && !index.has(ref)) {
        push({ type: "D4", severity: "warn", detail: `${id} blockedBy: [${ref}] — ${ref} not found`, fixable: false });
      }
    }
  }
  for (const [a, planA] of index) {
    for (const b of planA.blocks) {
      const planB = index.get(b);
      if (!planB)
        continue;
      if (!planB.blockedBy.includes(a)) {
        push({
          type: "D1",
          severity: "warn",
          detail: `${a} blocks ${b} but ${b} missing blockedBy: [${a}]`,
          fixable: true,
          fix: { target_plan_path: planB.filePath, target_task_id: b, add_blocked_by: a }
        });
      }
      if (planB.blocks.includes(a)) {
        push({ type: "D2", severity: "warn", detail: `circular: ${a} ↔ ${b}`, fixable: false });
      }
    }
  }
  return out;
}
function applyD1Fix(target) {
  if ((target.plan.schema_version ?? 0) < 2) {
    return { ok: false, reason: `schema_version <2 — migrate manually` };
  }
  const content = readFileSync(target.plan.filePath, "utf8");
  const inlineRe = /^(blockedBy:\s*\[)([^\]]*)(\])\s*$/m;
  const blockRe = /^blockedBy:\s*$/m;
  if (inlineRe.test(content)) {
    const updated = content.replace(inlineRe, (_, open, body, close) => {
      const items = body.split(",").map((s) => s.trim()).filter(Boolean);
      if (items.includes(target.addId))
        return `${open}${body}${close}`;
      const rebuilt = items.length === 0 ? target.addId : `${items.join(", ")}, ${target.addId}`;
      return `${open}${rebuilt}${close}`;
    });
    writeFileSync(target.plan.filePath, updated);
    return { ok: true };
  }
  if (blockRe.test(content))
    return { ok: false, reason: "block-style YAML array — fix manually" };
  return { ok: false, reason: "no blockedBy line — add manually" };
}

// .specify/scripts/ts/src/commands/util/scan-cross-plan-deps.ts
var ARCHIVE_DIR = "archive";
var CACHE_FILENAME = ".deps-cache.json";
function findPlanFiles(specsRoot) {
  if (!existsSync(specsRoot))
    return [];
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 3)
      return;
    let entries;
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of entries) {
      if (name.startsWith(".") || name === ARCHIVE_DIR || name === "node_modules")
        continue;
      const full = join(dir, name);
      let stat;
      try {
        stat = statSync(full);
      } catch {
        continue;
      }
      if (stat.isDirectory())
        walk(full, depth + 1);
      else if (name === "plan.md")
        out.push(full);
    }
  };
  walk(specsRoot, 0);
  return out;
}
function loadCache(cachePath) {
  if (!existsSync(cachePath))
    return { scanned_at: "", plans: {} };
  try {
    const parsed = JSON.parse(readFileSync2(cachePath, "utf8"));
    if (parsed && typeof parsed === "object" && parsed.plans)
      return parsed;
  } catch {}
  return { scanned_at: "", plans: {} };
}
function writeCacheAtomic(cachePath, data) {
  mkdirSync(dirname(cachePath), { recursive: true });
  const tmp = cachePath + ".tmp";
  writeFileSync2(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, cachePath);
}
function buildIndex(planFiles, cache) {
  const index = new Map;
  let hits = 0;
  for (const file of planFiles) {
    const fallbackId = basename(dirname(file));
    const fr = extractFrontmatter(file, fallbackId);
    if (!fr || !fr.canonical.task_id)
      continue;
    const id = fr.canonical.task_id;
    const cached = cache.plans[id];
    if (cached && cached.content_hash === fr.contentHash)
      hits++;
    cache.plans[id] = {
      content_hash: fr.contentHash,
      blocks: fr.canonical.blocks,
      blockedBy: fr.canonical.blockedBy,
      status: fr.canonical.status ?? "",
      mode: fr.canonical.mode ?? ""
    };
    index.set(id, {
      task_id: id,
      filePath: file,
      blocks: fr.canonical.blocks,
      blockedBy: fr.canonical.blockedBy,
      schema_version: fr.canonical.schema_version,
      status: fr.canonical.status,
      mode: fr.canonical.mode
    });
  }
  return { index, hits };
}
function main() {
  const program = new Command().name("scan-cross-plan-deps").description("Detect cross-plan dependency issues across .specify/specs/**/plan.md").option("--current <task_id>", "TASK_ID currently being planned (excluded from D4)").option("--fix-d1 <ids>", "Comma-separated finding ids (from prior --json scan) to apply D1 auto-fix").option("--verify", "Re-scan; exit 1 if any findings remain", false).option("--json", "Output JSON (default)", true).parse();
  const opts = program.opts();
  const repoRoot = getRepoRoot();
  const env = loadFeatureEnv(findConfigFile(repoRoot));
  const specsRoot = join(repoRoot, env.specsRoot);
  const cachePath = join(specsRoot, env.defaultFolder, CACHE_FILENAME);
  const startedAt = Date.now();
  const cache = loadCache(cachePath);
  const planFiles = findPlanFiles(specsRoot);
  const { index, hits } = buildIndex(planFiles, cache);
  const findings = detectAll(index, opts.current ?? "");
  const fixResults = [];
  if (opts.fixD1) {
    const wanted = new Set(opts.fixD1.split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n)));
    for (const f of findings) {
      if (!wanted.has(f.id) || !f.fixable || !f.fix)
        continue;
      const target = index.get(f.fix.target_task_id);
      if (!target) {
        fixResults.push({ finding_id: f.id, ok: false, reason: "target plan disappeared" });
        continue;
      }
      fixResults.push({ finding_id: f.id, ...applyD1Fix({ plan: target, addId: f.fix.add_blocked_by }) });
    }
  }
  const scanned_at = new Date().toISOString();
  cache.scanned_at = scanned_at;
  writeCacheAtomic(cachePath, cache);
  const output = {
    current_task_id: opts.current ?? null,
    scanned_at,
    scan_duration_ms: Date.now() - startedAt,
    cache_hit_ratio: planFiles.length === 0 ? 1 : Number((hits / planFiles.length).toFixed(2)),
    plans_found: planFiles.length,
    findings,
    fix_results: fixResults
  };
  if (opts.verify && findings.length > 0) {
    process.stdout.write(formatAgentJson(output));
    process.exit(1);
  }
  writeAgentJson(output);
}
main();
