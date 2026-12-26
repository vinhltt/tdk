import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  findNearestExistingAncestor,
  checkWriteAuthorization,
  validateOneAccessPath
} from "../../chunks/archive-qv0cgfkd.js";
import"../../chunks/archive-ypyrhsav.js";
import"../../chunks/archive-xgrrnbgp.js";
import {
  formatAgentJson,
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";
import {
  __require
} from "../../chunks/archive-trqrc1pr.js";

// .specify/scripts/ts/src/commands/util/check-phase-write-disjointness.ts
import { readFileSync as readFileSync2, realpathSync } from "node:fs";

// .specify/scripts/ts/src/commands/util/check-phase-write-disjointness-host-adapters.ts
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, lstatSync } from "node:fs";
import { join } from "node:path";
var SENTINEL_NAME = "CaseProbeSentinel.tmp";
function swapCase(value) {
  return [...value].map((ch) => ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()).join("");
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function probeProjectCaseSensitivity(projectRoot, options = {}) {
  const detectAlias = options.detectAlias ?? existsSync;
  const removeDir = options.removeDir ?? ((p) => rmSync(p, { recursive: true, force: true }));
  const probeDirName = `.tdk-write-disjointness-case-probe-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const probeDir = join(projectRoot, probeDirName);
  const sentinelPath = join(probeDir, SENTINEL_NAME);
  const swappedPath = join(probeDir, swapCase(SENTINEL_NAME));
  let result;
  try {
    mkdirSync(probeDir);
    writeFileSync(sentinelPath, "");
    result = detectAlias(swappedPath) ? { ok: false, reason: "case-insensitive-root" } : { ok: true };
  } catch (error) {
    result = { ok: false, reason: `case-probe-error: ${errorMessage(error)}` };
  } finally {
    try {
      removeDir(probeDir);
    } catch {
      result = { ok: false, reason: `case-probe-cleanup-failed: ${probeDir}` };
    }
  }
  return result;
}
function decodeMountInfoEscapes(value) {
  return value.replace(/\\([0-7]{3})/g, (_match, oct) => String.fromCharCode(parseInt(oct, 8)));
}
function parseMountInfoLine(line) {
  const fields = line.trim().split(" ");
  if (fields.length < 7)
    return null;
  const mountId = parseInt(fields[0], 10);
  const mountPointRaw = fields[4];
  if (Number.isNaN(mountId) || mountPointRaw === undefined)
    return null;
  let separatorIndex = -1;
  for (let i = 6;i < fields.length; i++) {
    if (fields[i] === "-") {
      separatorIndex = i;
      break;
    }
  }
  if (separatorIndex === -1)
    return null;
  const fsType = fields[separatorIndex + 1];
  if (!fsType)
    return null;
  return { mountId, mountPoint: decodeMountInfoEscapes(mountPointRaw), fsType };
}
function parseMountInfo(text) {
  const records = [];
  for (const line of text.split(`
`)) {
    if (line.trim().length === 0)
      continue;
    const record = parseMountInfoLine(line);
    if (!record)
      return null;
    records.push(record);
  }
  return records;
}
function isBoundaryMatch(absolutePath, mountPoint) {
  if (mountPoint === "/")
    return true;
  return absolutePath === mountPoint || absolutePath.startsWith(`${mountPoint}/`);
}
function selectLongestMatch(records, absolutePath) {
  let best;
  for (const record of records) {
    if (!isBoundaryMatch(absolutePath, record.mountPoint))
      continue;
    if (!best || record.mountPoint.length >= best.mountPoint.length)
      best = record;
  }
  return best;
}
function isDrvfs(fsType) {
  return fsType.toLowerCase() === "drvfs";
}
function resolveProjectFilesystemCapability(realProjectRoot, accessPaths, options = {}) {
  const platform = options.platform ?? process.platform;
  if (platform === "win32")
    return { ok: false, reason: "native-windows-unsupported" };
  if (platform === "linux") {
    const readMountInfoText = options.readMountInfoText ?? (() => readFileSync("/proc/self/mountinfo", "utf-8"));
    let text;
    try {
      text = readMountInfoText();
    } catch {
      return { ok: false, reason: "mountinfo-unreadable" };
    }
    const records = parseMountInfo(text);
    if (records === null)
      return { ok: false, reason: "mountinfo-malformed" };
    const rootRecord = selectLongestMatch(records, realProjectRoot);
    if (!rootRecord)
      return { ok: false, reason: "unknown-root" };
    if (isDrvfs(rootRecord.fsType))
      return { ok: false, reason: "drvfs-root" };
    for (const accessPath of accessPaths) {
      const record = selectLongestMatch(records, accessPath);
      if (!record)
        return { ok: false, reason: "unknown-access-path" };
      if (isDrvfs(record.fsType))
        return { ok: false, reason: "drvfs-access-path" };
      if (record.mountId !== rootRecord.mountId)
        return { ok: false, reason: "nested-mount" };
    }
    return { ok: true };
  }
  const lstatDev = options.lstatDev ?? ((p) => lstatSync(p).dev);
  let rootDev;
  try {
    rootDev = lstatDev(realProjectRoot);
  } catch {
    return { ok: false, reason: "root-stat-failed" };
  }
  for (const accessPath of accessPaths) {
    let dev;
    try {
      dev = lstatDev(accessPath);
    } catch {
      return { ok: false, reason: "access-path-stat-failed" };
    }
    if (dev !== rootDev)
      return { ok: false, reason: "device-boundary" };
  }
  return { ok: true };
}
// .specify/scripts/ts/src/commands/util/check-phase-write-disjointness.ts
function overlapsPath(a, b) {
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}
function collectPhaseAccess(decl, realRoot, rejected) {
  const seenPaths = new Map;
  const reads = [];
  const writes = [];
  let ok = true;
  const record = (action, rawPaths) => {
    for (const rawPath of rawPaths) {
      const result = validateOneAccessPath(realRoot, action, rawPath, seenPaths);
      if (!result.ok) {
        rejected.push({ phase: decl.phase, ...result.diagnostic });
        ok = false;
        continue;
      }
      if (action === "Read")
        reads.push(result.canonicalPath);
      else
        writes.push(result.canonicalPath);
    }
  };
  record("Read", decl.read);
  record("Modify", decl.modify);
  record("Create", decl.create);
  record("Delete", decl.delete);
  if (!ok)
    return null;
  for (const path of writes) {
    const diagnostics = checkWriteAuthorization(path, realRoot);
    if (diagnostics.length > 0) {
      for (const d of diagnostics)
        rejected.push({ phase: decl.phase, ...d });
      ok = false;
    }
  }
  return ok ? { phase: decl.phase, reads, writes } : null;
}
function checkPhaseWriteDisjointness(declarations, projectRoot, mode, deps = {}) {
  const realRoot = realpathSync.native(projectRoot);
  const rejected = [];
  let validPhases = [];
  for (const decl of declarations) {
    const access = collectPhaseAccess(decl, realRoot, rejected);
    if (access)
      validPhases.push(access);
  }
  let caseFold = false;
  if (mode === "schedule" && validPhases.length > 0) {
    const probeCaseSensitivity = deps.probeCaseSensitivity ?? probeProjectCaseSensitivity;
    const caseProbe = probeCaseSensitivity(realRoot);
    if (!caseProbe.ok && caseProbe.reason !== "case-insensitive-root") {
      for (const p of validPhases) {
        rejected.push({ phase: p.phase, code: "CASE_SENSITIVITY_PROBE_FAILED", message: caseProbe.reason ?? "case sensitivity probe failed" });
      }
      validPhases = [];
    } else {
      caseFold = !caseProbe.ok;
    }
  }
  if (mode === "schedule" && validPhases.length > 0) {
    const resolveCapability = deps.resolveCapability ?? resolveProjectFilesystemCapability;
    const accessPaths = validPhases.flatMap((p) => [...p.reads, ...p.writes].map((rel) => findNearestExistingAncestor(realRoot, rel)));
    const capability = resolveCapability(realRoot, accessPaths, {});
    if (!capability.ok) {
      for (const p of validPhases) {
        rejected.push({ phase: p.phase, code: "FILESYSTEM_CAPABILITY_UNSUPPORTED", message: capability.reason ?? "filesystem capability check failed" });
      }
      validPhases = [];
    }
  }
  const fold = (p) => caseFold ? p.toLowerCase() : p;
  const conflicts = [];
  const conflictingPhases = new Set;
  for (let i = 0;i < validPhases.length; i++) {
    for (let j = i + 1;j < validPhases.length; j++) {
      const a = validPhases[i];
      const b = validPhases[j];
      const paths = new Set;
      for (const w of a.writes) {
        for (const other of [...b.writes, ...b.reads]) {
          if (overlapsPath(fold(w), fold(other))) {
            paths.add(w);
            paths.add(other);
          }
        }
      }
      for (const r of a.reads) {
        for (const w of b.writes) {
          if (overlapsPath(fold(r), fold(w))) {
            paths.add(r);
            paths.add(w);
          }
        }
      }
      if (paths.size > 0) {
        conflicts.push({ a: a.phase, b: b.phase, paths: [...paths].sort() });
        conflictingPhases.add(a.phase);
        conflictingPhases.add(b.phase);
      }
    }
  }
  const safe = validPhases.map((p) => p.phase).filter((phase) => !conflictingPhases.has(phase)).sort((x, y) => x - y);
  return { safe, conflicts, rejected };
}
var program = new Command().name("check-phase-write-disjointness").description("Deterministic write-disjointness check over a JSON access-set array read from stdin").requiredOption("--project-root <path>", "Project root").option("--validate-only", "Host-independent plan-time gate: never invokes case-probe or mount-capability adapters").action((options) => {
  try {
    const declarations = JSON.parse(readFileSync2(0, "utf8"));
    const result = checkPhaseWriteDisjointness(declarations, options.projectRoot, options.validateOnly ? "validate-only" : "schedule");
    writeAgentJson(result);
    process.exitCode = result.rejected.length > 0 ? 2 : 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Error: ${message}
`);
    process.stdout.write(formatAgentJson({ error: message }));
    process.exitCode = 1;
  }
});
if (__require.main == __require.module)
  program.parse();
export {
  checkPhaseWriteDisjointness,
  parseMountInfo,
  probeProjectCaseSensitivity,
  resolveProjectFilesystemCapability
};
