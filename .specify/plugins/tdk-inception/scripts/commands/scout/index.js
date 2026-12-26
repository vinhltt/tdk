import {
  Command
} from "../../chunks/diff-1q4nf3wh.js";
import {
  __require,
  writeAgentJson
} from "../../chunks/diff-hsqbzzbj.js";
import"../../chunks/diff-43z4hs84.js";

// .specify/scripts/ts/src/commands/scout/index.ts
import { statSync as statSync3 } from "node:fs";
import { posix as posix2 } from "node:path";

// .specify/scripts/ts/src/commands/scout/args-validator.ts
import { existsSync } from "node:fs";
import { resolve, basename } from "node:path";
var DEFAULT_TASK_HINT = "general codebase navigation";
var DEFAULT_SAMPLE_BUDGET = 10;
var SAMPLE_BUDGET_MIN = 1;
var SAMPLE_BUDGET_MAX = 50;
function validateArgs(opts) {
  const hasScope = !!opts.scope;
  const hasFromPack = !!opts.fromPack;
  if (hasScope && hasFromPack) {
    throw new Error("--scope and --from-pack are mutually exclusive");
  }
  if (!hasScope && !hasFromPack) {
    throw new Error("exactly one of --scope or --from-pack is required");
  }
  if (hasFromPack && (opts.include !== undefined || opts.ignore !== undefined)) {
    throw new Error("--include/--ignore cannot be combined with --from-pack: the pack is already built, " + "so filtering it has no effect. Re-pack with --scope <dir> --include/--ignore, " + "or narrow the existing pack via --scope instead.");
  }
  const sampleBudget = parseSampleBudget(opts.sampleBudget);
  const taskHint = opts.taskHint?.trim() || DEFAULT_TASK_HINT;
  const forceRefresh = !!opts.forceRefresh;
  if (hasScope) {
    const scope = resolve(opts.scope);
    return {
      mode: "scope",
      scope,
      taskHint,
      sampleBudget,
      output: opts.output,
      forceRefresh,
      scopeKey: deriveScopeKey(scope),
      include: parsePatterns(opts.include),
      ignore: parsePatterns(opts.ignore)
    };
  }
  const packPath = resolve(opts.fromPack);
  if (!existsSync(packPath)) {
    throw new Error(`pack file not found: ${packPath}`);
  }
  return {
    mode: "from-pack",
    packPath,
    taskHint,
    sampleBudget,
    output: opts.output,
    forceRefresh,
    scopeKey: basename(packPath, ".md")
  };
}
function parseSampleBudget(raw) {
  if (raw === undefined || raw === "")
    return DEFAULT_SAMPLE_BUDGET;
  const n = typeof raw === "number" ? raw : Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) {
    throw new Error(`--sample-budget must be a number, got: ${String(raw)}`);
  }
  if (n < SAMPLE_BUDGET_MIN || n > SAMPLE_BUDGET_MAX) {
    throw new Error(`--sample-budget must be between ${SAMPLE_BUDGET_MIN} and ${SAMPLE_BUDGET_MAX}`);
  }
  return n;
}
function parsePatterns(raw) {
  if (raw === undefined)
    return;
  const patterns = raw.split(",").map((p) => p.trim()).filter((p) => p.length > 0);
  return patterns.length > 0 ? patterns : undefined;
}
function deriveScopeKey(scopePath) {
  const base = basename(scopePath);
  return base.replace(/[^\w.-]/g, "_") || "root";
}

// .specify/scripts/ts/src/commands/scout/cache-resolver.ts
import { existsSync as existsSync3, mkdirSync, readFileSync, statSync as statSync2 } from "node:fs";
import { join as join2, resolve as resolve2 } from "node:path";

// .specify/scripts/ts/src/commands/manifest/find-project-root.ts
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
function findProjectRoot(start) {
  try {
    const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
      encoding: "utf-8",
      cwd: start,
      stdio: ["pipe", "pipe", "pipe"]
    });
    if (result.status === 0 && result.stdout.trim()) {
      return result.stdout.trim();
    }
  } catch {}
  let current = fs.realpathSync(start);
  while (true) {
    const specifyPath = path.join(current, ".specify");
    if (fs.existsSync(specifyPath) && fs.statSync(specifyPath).isDirectory()) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current)
      break;
    current = parent;
  }
  return fs.realpathSync(start);
}

// .specify/scripts/ts/src/commands/scout/types.ts
var TIER1_VERSION = 2;
var MAX_SCOUT_FILES = 800;
var MAX_AGGREGATED_BYTES = 50000;

// .specify/scripts/ts/src/commands/scout/cache-resolver.ts
var CACHE_REL = ".specify/cache/tdk-scout";
function resolveCachePaths(opts) {
  const cwd = opts.cwd ?? process.cwd();
  let projectRoot;
  try {
    projectRoot = findProjectRoot(cwd);
  } catch {
    projectRoot = resolve2(cwd);
  }
  const cacheRoot = join2(projectRoot, CACHE_REL);
  mkdirSync(cacheRoot, { recursive: true });
  const packPath = opts.packPathOverride ? resolve2(opts.packPathOverride) : join2(cacheRoot, `${opts.scopeKey}.md`);
  const tier1JsonPath = join2(cacheRoot, `${opts.scopeKey}-tier1.json`);
  const outputPath = opts.outputPathOverride ? resolve2(opts.outputPathOverride) : join2(cacheRoot, `${opts.scopeKey}.md`);
  return { cacheRoot, packPath, tier1JsonPath, outputPath };
}
function readTier1Cache(tier1JsonPath, packPath) {
  if (!existsSync3(tier1JsonPath) || !existsSync3(packPath))
    return;
  const jsonStat = statSync2(tier1JsonPath);
  const packStat = statSync2(packPath);
  if (jsonStat.mtimeMs < packStat.mtimeMs)
    return;
  try {
    const cached = JSON.parse(readFileSync(tier1JsonPath, "utf-8"));
    return cached?.tier1Version === TIER1_VERSION ? cached : undefined;
  } catch {
    return;
  }
}

// .specify/scripts/ts/src/commands/scout/repomix-runner.ts
import { spawnSync as spawnSync2 } from "node:child_process";
import { mkdirSync as mkdirSync2 } from "node:fs";
import { dirname as dirname2 } from "node:path";
function buildRepomixArgs(opts) {
  const args = [opts.scope, "--style", "markdown", "-o", opts.outputPath];
  if (opts.include && opts.include.length > 0)
    args.push("--include", opts.include.join(","));
  if (opts.ignore && opts.ignore.length > 0)
    args.push("--ignore", opts.ignore.join(","));
  return args;
}
function ensureRepomixOnPath() {
  const probe = spawnSync2("repomix", ["--version"], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf-8"
  });
  if (probe.status !== 0) {
    throw new Error(`repomix binary not found on PATH.
` + "Install: npm install -g repomix (or brew install repomix)");
  }
}
function runRepomix(opts) {
  ensureRepomixOnPath();
  mkdirSync2(dirname2(opts.outputPath), { recursive: true });
  const result = spawnSync2("repomix", buildRepomixArgs(opts), { stdio: ["ignore", "pipe", "pipe"], encoding: "utf-8" });
  if (result.stdout)
    process.stderr.write(result.stdout);
  if (result.stderr)
    process.stderr.write(result.stderr);
  if (result.status !== 0) {
    throw new Error(`repomix exited with status ${result.status} (scope: ${opts.scope})`);
  }
  return opts.outputPath;
}

// .specify/scripts/ts/src/commands/scout/extract.ts
import { readFileSync as readFileSync2, writeFileSync, renameSync, mkdirSync as mkdirSync3 } from "node:fs";
import { dirname as dirname3, basename as basename2 } from "node:path";

// .specify/scripts/ts/src/commands/scout/pack-splitter.ts
var MD_HEADER_RE = /^## File: (.+)$/gm;
var EQ_HEADER_RE = /^={2,}\nFile: (.+?)\n={2,}\n?/gm;
function splitPack(content) {
  const headers = collectHeaders(content);
  if (headers.length === 0)
    return [];
  headers.sort((a, b) => a.headerStart - b.headerStart);
  const blocks = [];
  for (let i = 0;i < headers.length; i++) {
    const cur = headers[i];
    const next = headers[i + 1];
    if (!cur || !cur.path)
      continue;
    const end = next ? next.headerStart : content.length;
    const raw = content.slice(cur.bodyStart, end);
    blocks.push({ path: cur.path, body: stripFencedBody(raw) });
  }
  return blocks;
}
function collectHeaders(content) {
  const headers = [];
  for (const m of content.matchAll(MD_HEADER_RE)) {
    if (m.index === undefined)
      continue;
    headers.push({
      path: (m[1] ?? "").trim(),
      headerStart: m.index,
      bodyStart: m.index + m[0].length + 1
    });
  }
  for (const m of content.matchAll(EQ_HEADER_RE)) {
    if (m.index === undefined)
      continue;
    headers.push({
      path: (m[1] ?? "").trim(),
      headerStart: m.index,
      bodyStart: m.index + m[0].length
    });
  }
  return headers;
}
function stripFencedBody(raw) {
  const lines = raw.split(`
`);
  while (lines.length > 0 && lines[lines.length - 1] === "")
    lines.pop();
  if (lines.length >= 2) {
    const first = (lines[0] ?? "").trimStart();
    if (/^```[\w-]*$/.test(first)) {
      const last = lines[lines.length - 1] ?? "";
      if (last.trim() === "```") {
        return lines.slice(1, -1).join(`
`);
      }
      return lines.slice(1).join(`
`);
    }
  }
  return lines.join(`
`);
}

// .specify/scripts/ts/src/commands/scout/tree-builder.ts
var MAX_DEPTH = 8;
var MAX_SIBLINGS = 50;
function buildTree(paths) {
  const root = {};
  for (const p of paths) {
    if (!p)
      continue;
    const parts = p.split("/").filter(Boolean);
    insertPath(root, parts, 0);
  }
  return summarize(root);
}
function insertPath(node, parts, depth) {
  if (parts.length === 0)
    return;
  if (depth >= MAX_DEPTH) {
    const bucket = node["__truncated__"] ?? [];
    bucket.push(parts.join("/"));
    node["__truncated__"] = bucket;
    return;
  }
  const head = parts[0];
  if (head === undefined)
    return;
  if (parts.length === 1) {
    const files = node["__files__"] ?? [];
    files.push(head);
    node["__files__"] = files;
    return;
  }
  const existing = node[head];
  let child;
  if (existing && !Array.isArray(existing)) {
    child = existing;
  } else {
    child = {};
    node[head] = child;
  }
  insertPath(child, parts.slice(1), depth + 1);
}
function summarize(node) {
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === "__files__" && Array.isArray(v)) {
      out["__files__"] = v.length > MAX_SIBLINGS ? [...v.slice(0, MAX_SIBLINGS), `_more: ${v.length - MAX_SIBLINGS}`] : v;
    } else if (k === "__truncated__" && Array.isArray(v)) {
      out[k] = v;
    } else if (!Array.isArray(v)) {
      out[k] = summarize(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

// .specify/scripts/ts/src/commands/scout/tokens.ts
function estimateTokens(body) {
  return Math.ceil(body.length / 4);
}

// .specify/scripts/ts/src/commands/scout/language-parsers/ts-js.ts
var IMPORT_ESM_RE = /^\s*import\s+[\s\S]+?\s+from\s+['"]([^'"]+)['"]/gm;
var IMPORT_BARE_RE = /^\s*import\s+['"]([^'"]+)['"]/gm;
var REQUIRE_RE = /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g;
var EXPORT_NAMED_RE = /^\s*export\s+(?:default\s+)?(?:async\s+)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/gm;
var EXPORT_DEFAULT_NAMED_RE = /^\s*export\s+default\s+(?:async\s+)?(?:function|class)\s+(\w+)/gm;
var EXPORT_REEXPORT_RE = /^\s*export\s+\{\s*([^}]+)\}/gm;
var SYMBOL_RE = /^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/gm;
function uniq(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}
function collectGroup(re, body, group = 1) {
  return Array.from(body.matchAll(re), (m) => m[group] ?? "").filter(Boolean);
}
var tsJsParser = {
  extractImports(body) {
    const items = [];
    items.push(...collectGroup(IMPORT_ESM_RE, body));
    items.push(...collectGroup(IMPORT_BARE_RE, body));
    items.push(...collectGroup(REQUIRE_RE, body));
    return uniq(items);
  },
  extractExports(body) {
    const items = [];
    items.push(...collectGroup(EXPORT_NAMED_RE, body));
    items.push(...collectGroup(EXPORT_DEFAULT_NAMED_RE, body));
    for (const m of body.matchAll(EXPORT_REEXPORT_RE)) {
      const inner = (m[1] ?? "").split(",").map((s) => s.trim().split(/\s+as\s+/)[0]?.trim()).filter(Boolean);
      items.push(...inner);
    }
    return uniq(items);
  },
  extractSymbols(body) {
    return uniq(collectGroup(SYMBOL_RE, body));
  }
};

// .specify/scripts/ts/src/commands/scout/language-parsers/python.ts
var IMPORT_RE = /^\s*(?:from\s+([\w.]+)\s+)?import\s+([^\n#]+)/gm;
var DEF_RE = /^\s*(?:async\s+)?def\s+(\w+)/gm;
var CLASS_RE = /^\s*class\s+(\w+)/gm;
function uniq2(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}
var pythonParser = {
  extractImports(body) {
    const items = [];
    for (const m of body.matchAll(IMPORT_RE)) {
      const from = (m[1] ?? "").trim();
      const tail = (m[2] ?? "").trim();
      if (from) {
        items.push(from);
      } else {
        for (const part of tail.split(",")) {
          const name = part.trim().split(/\s+as\s+/)[0]?.trim();
          if (name)
            items.push(name);
        }
      }
    }
    return uniq2(items);
  },
  extractExports(body) {
    const items = [];
    for (const m of body.matchAll(DEF_RE)) {
      const name = m[1];
      if (name && !name.startsWith("_"))
        items.push(name);
    }
    for (const m of body.matchAll(CLASS_RE)) {
      const name = m[1];
      if (name && !name.startsWith("_"))
        items.push(name);
    }
    return uniq2(items);
  },
  extractSymbols(body) {
    const items = [];
    items.push(...Array.from(body.matchAll(DEF_RE), (m) => m[1] ?? ""));
    items.push(...Array.from(body.matchAll(CLASS_RE), (m) => m[1] ?? ""));
    return uniq2(items);
  }
};

// .specify/scripts/ts/src/commands/scout/language-parsers/go.ts
var IMPORT_SINGLE_RE = /^\s*import\s+(?:\w+\s+)?["']([^"']+)["']/gm;
var IMPORT_GROUP_RE = /^\s*import\s*\(([\s\S]*?)\)/gm;
var FUNC_RE = /^\s*func\s+(?:\([^)]+\)\s+)?(\w+)/gm;
var TYPE_RE = /^\s*type\s+(\w+)/gm;
var QUOTED_PATH_RE = /(?:\w+\s+)?["']([^"']+)["']/;
function uniq3(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}
var goParser = {
  extractImports(body) {
    const items = [];
    for (const m of body.matchAll(IMPORT_SINGLE_RE)) {
      if (m[1])
        items.push(m[1]);
    }
    for (const m of body.matchAll(IMPORT_GROUP_RE)) {
      const inner = m[1] ?? "";
      for (const line of inner.split(`
`)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("//"))
          continue;
        const match = QUOTED_PATH_RE.exec(trimmed);
        if (match && match[1])
          items.push(match[1]);
      }
    }
    return uniq3(items);
  },
  extractExports(body) {
    const items = [];
    for (const m of body.matchAll(FUNC_RE)) {
      const name = m[1];
      if (name && /^[A-Z]/.test(name))
        items.push(name);
    }
    for (const m of body.matchAll(TYPE_RE)) {
      const name = m[1];
      if (name && /^[A-Z]/.test(name))
        items.push(name);
    }
    return uniq3(items);
  },
  extractSymbols(body) {
    const items = [];
    items.push(...Array.from(body.matchAll(FUNC_RE), (m) => m[1] ?? ""));
    items.push(...Array.from(body.matchAll(TYPE_RE), (m) => m[1] ?? ""));
    return uniq3(items);
  }
};

// .specify/scripts/ts/src/commands/scout/language-parsers/index.ts
var EXT_MAP = {
  ".ts": tsJsParser,
  ".tsx": tsJsParser,
  ".js": tsJsParser,
  ".jsx": tsJsParser,
  ".mjs": tsJsParser,
  ".cjs": tsJsParser,
  ".py": pythonParser,
  ".go": goParser
};
function getParser(filePath) {
  const lower = filePath.toLowerCase();
  for (const [ext, parser] of Object.entries(EXT_MAP)) {
    if (lower.endsWith(ext))
      return parser;
  }
  return null;
}

// .specify/scripts/ts/src/commands/scout/dir-aggregator.ts
import { posix } from "node:path";
var MAX_REPRESENTATIVE_FILES = 50;
var MAX_ENTRY_POINTS = 3;
var JS_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"];
var ENTRY_POINT = /^(?:(?:index|main|app|server|cli|mod)\.(?:[cm]?[jt]sx?|py|go|rs)|__(?:init|main)__\.py)$/i;
function bytes(value) {
  return Buffer.byteLength(JSON.stringify(value), "utf-8");
}
function groupPath(directory, depth) {
  return depth === 0 || directory.parts.length === 0 ? "." : directory.parts.slice(0, depth).join("/");
}
function aggregateTier1(result, blocks) {
  const unparsed = new Set(result.unparsed);
  const directories = new Map;
  let maxDepth = 0;
  const entries = result.files.map((file) => {
    const path = posix.dirname(posix.normalize(file.path));
    let directory = directories.get(path);
    if (!directory) {
      directory = { path, parts: path === "." ? [] : path.split("/") };
      directories.set(path, directory);
      maxDepth = Math.max(maxDepth, directory.parts.length);
    }
    const fileBytes = bytes(file);
    const unparsedBytes = unparsed.has(file.path) ? bytes(file.path) : 0;
    return { file, directory, entryPoint: ENTRY_POINT.test(posix.basename(file.path)), fileBytes, unparsedBytes };
  });
  entries.sort((a, b) => Number(b.entryPoint) - Number(a.entryPoint) || comparePaths(a.file.path, b.file.path));
  const dependencies = resolveDependencies(entries, blocks);
  const atDepth = (depth) => {
    const groups = new Map;
    const directoryGroups = new Map;
    for (const directory of directories.values())
      directoryGroups.set(directory.path, groupPath(directory, depth));
    const candidates = new Map;
    for (const entry of entries) {
      const path = directoryGroups.get(entry.directory.path);
      let group = groups.get(path);
      if (!group) {
        group = { path, fileCount: 0, totalLoc: 0, totalTokens: 0, entryPoints: [], imports: [] };
        groups.set(path, group);
      }
      group.fileCount++;
      group.totalLoc += entry.file.loc;
      group.totalTokens += entry.file.tokens;
      let groupEntries = candidates.get(path);
      if (!groupEntries)
        candidates.set(path, groupEntries = []);
      groupEntries.push(entry);
    }
    if (groups.size > MAX_REPRESENTATIVE_FILES)
      return;
    const edges = new Map;
    for (const entry of entries) {
      const source = directoryGroups.get(entry.directory.path);
      const targets = new Set;
      for (const target of dependencies.get(entry) ?? []) {
        const group = directoryGroups.get(target);
        if (group !== source)
          targets.add(group);
      }
      if (targets.size === 0)
        continue;
      let imports = edges.get(source);
      if (!imports)
        edges.set(source, imports = new Map);
      for (const target of targets)
        imports.set(target, (imports.get(target) ?? 0) + 1);
    }
    for (const [source, imports] of edges) {
      groups.get(source).imports = [...imports].sort(([a], [b]) => comparePaths(a, b)).map(([path, fileCount]) => ({ path, fileCount }));
    }
    const bounded = {
      ...result,
      files: [],
      tree: {},
      unparsed: [],
      unparsedCount: result.unparsed.length,
      aggregated: [...groups.values()].sort((a, b) => comparePaths(a.path, b.path)),
      aggregationDepth: depth
    };
    for (const smallest of [false, true]) {
      bounded.files = [];
      bounded.unparsed = [];
      for (const [path, groupEntries] of candidates) {
        let representative = groupEntries[0];
        if (smallest) {
          let representativeBytes = representative.fileBytes + representative.unparsedBytes + bytes(representative.file.path) + bytes(buildTree([representative.file.path]));
          for (const entry of groupEntries) {
            const viewBytes = entry.fileBytes + entry.unparsedBytes + bytes(entry.file.path) + bytes(buildTree([entry.file.path]));
            if (viewBytes < representativeBytes) {
              representative = entry;
              representativeBytes = viewBytes;
            }
          }
        }
        bounded.files.push(representative.file);
        if (representative.unparsedBytes)
          bounded.unparsed.push(representative.file.path);
        groups.get(path).entryPoints = [representative.file.path];
      }
      bounded.tree = buildTree(bounded.files.map((file) => file.path));
      if (bytes(bounded) <= MAX_AGGREGATED_BYTES)
        break;
      if (smallest)
        return;
    }
    let serializedBytes = bytes(bounded);
    const selected = new Set(bounded.files.map((file) => file.path));
    for (const entry of entries) {
      if (bounded.files.length >= MAX_REPRESENTATIVE_FILES)
        break;
      if (selected.has(entry.file.path))
        continue;
      const group = groups.get(groupPath(entry.directory, depth));
      const anchorDelta = group.entryPoints.length < MAX_ENTRY_POINTS ? bytes(entry.file.path) + 1 : 0;
      const fileDelta = entry.fileBytes + 1;
      const unparsedDelta = entry.unparsedBytes + (entry.unparsedBytes && bounded.unparsed.length ? 1 : 0);
      if (serializedBytes + fileDelta + unparsedDelta + anchorDelta > MAX_AGGREGATED_BYTES)
        continue;
      const addition = treeAddition(bounded.tree, buildTree([entry.file.path]));
      if (serializedBytes + fileDelta + unparsedDelta + anchorDelta + addition.bytes > MAX_AGGREGATED_BYTES)
        continue;
      addition.apply();
      bounded.files.push(entry.file);
      selected.add(entry.file.path);
      if (entry.unparsedBytes)
        bounded.unparsed.push(entry.file.path);
      if (anchorDelta)
        group.entryPoints.push(entry.file.path);
      serializedBytes += fileDelta + unparsedDelta + anchorDelta + addition.bytes;
    }
    if (bytes(bounded) > MAX_AGGREGATED_BYTES)
      return;
    return bounded;
  };
  let bounded = atDepth(maxDepth);
  if (!bounded) {
    let low = 0;
    let high = maxDepth;
    bounded = atDepth(0);
    if (!bounded) {
      throw new Error(`directory summary cannot fit ${MAX_AGGREGATED_BYTES} UTF-8 bytes with an original representative per group. ` + "Re-run with --scope <subdir> or --include <patterns> to narrow the scope.");
    }
    while (low + 1 < high) {
      const depth = Math.floor((low + high) / 2);
      const candidate = atDepth(depth);
      if (candidate) {
        low = depth;
        bounded = candidate;
      } else {
        high = depth;
      }
    }
  }
  return bounded;
}
function comparePaths(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function treeAddition(tree, singleton) {
  let target = tree;
  let source = singleton;
  while (true) {
    const [key, value] = Object.entries(source)[0];
    const existing = target[key];
    if (existing === undefined) {
      const parent = target;
      return {
        bytes: bytes(key) + 1 + bytes(value) + (Object.keys(parent).length ? 1 : 0),
        apply: () => {
          parent[key] = value;
        }
      };
    }
    if (Array.isArray(existing) && Array.isArray(value)) {
      const item = value[0];
      return { bytes: bytes(item) + (existing.length ? 1 : 0), apply: () => {
        existing.push(item);
      } };
    }
    if (Array.isArray(existing) || Array.isArray(value)) {
      throw new Error("conflicting file and directory paths in pack; narrow the scope or rebuild the pack.");
    }
    target = existing;
    source = value;
  }
}
function resolveDependencies(entries, blocks) {
  const byPath = new Map;
  const goDirectories = new Set;
  for (const entry of entries) {
    const path = posix.normalize(entry.file.path);
    byPath.set(path, byPath.has(path) ? null : entry);
    if (path.endsWith(".go"))
      goDirectories.add(entry.directory.path);
  }
  const goModules = new Map;
  for (const block of blocks) {
    if (posix.basename(block.path) !== "go.mod")
      continue;
    const match = /^\s*module\s+(?:"([^"]+)"|([^\s]+))/m.exec(block.body);
    const module = match?.[1] ?? match?.[2];
    if (module)
      goModules.set(module, goModules.has(module) ? null : posix.dirname(posix.normalize(block.path)));
  }
  const uniqueFile = (paths) => {
    let found;
    for (const path of paths) {
      const entry = byPath.get(path);
      if (entry === null || entry && found)
        return;
      if (entry)
        found = entry;
    }
    return found;
  };
  const dependencies = new Map;
  for (const entry of entries) {
    const extension = posix.extname(entry.file.path).toLowerCase();
    const targets = new Set;
    for (const specifier of entry.file.imports) {
      let directory;
      if (JS_EXTENSIONS.includes(extension) && /^(?:\.?\.)(?:\/|$)/.test(specifier)) {
        const path = posix.normalize(posix.join(entry.directory.path, specifier));
        if (path === ".." || path.startsWith("../") || posix.isAbsolute(path))
          continue;
        const exact = byPath.get(path);
        if (exact)
          directory = exact.directory.path;
        else if (exact !== null) {
          const ext = posix.extname(path);
          if (!ext) {
            const directPaths = JS_EXTENSIONS.map((suffix) => path + suffix);
            const directExists = directPaths.some((candidate) => byPath.has(candidate));
            directory = uniqueFile(directExists ? directPaths : JS_EXTENSIONS.map((suffix) => `${path}/index${suffix}`))?.directory.path;
          } else if ([".js", ".jsx", ".mjs", ".cjs"].includes(ext)) {
            const replacements = ext === ".mjs" ? [".mts"] : ext === ".cjs" ? [".cts"] : [".ts", ".tsx"];
            directory = uniqueFile(replacements.map((suffix) => path.slice(0, -ext.length) + suffix))?.directory.path;
          }
        }
      } else if (extension === ".py" && /^[\w.]+$/.test(specifier)) {
        const leading = /^\.+/.exec(specifier)?.[0].length ?? 0;
        let base = ".";
        if (leading) {
          if (entry.directory.parts.length < leading)
            continue;
          base = entry.directory.parts.slice(0, entry.directory.parts.length - leading + 1).join("/");
        }
        const module = specifier.slice(leading).replaceAll(".", "/");
        const path = posix.join(base, module);
        directory = uniqueFile(module ? [`${path}.py`, `${path}/__init__.py`] : [`${path}/__init__.py`])?.directory.path;
      } else if (extension === ".go") {
        let path;
        if (/^\.\.?\//.test(specifier)) {
          path = posix.normalize(posix.join(entry.directory.path, specifier));
        } else {
          let prefix = specifier;
          while (prefix) {
            if (goModules.has(prefix)) {
              const root = goModules.get(prefix);
              if (root !== null && root !== undefined)
                path = posix.join(root, specifier.slice(prefix.length));
              break;
            }
            const slash = prefix.lastIndexOf("/");
            prefix = slash < 0 ? "" : prefix.slice(0, slash);
          }
        }
        if (path && path !== ".." && !path.startsWith("../") && goDirectories.has(path))
          directory = path;
      }
      if (directory !== undefined)
        targets.add(directory);
    }
    if (targets.size)
      dependencies.set(entry, [...targets]);
  }
  return dependencies;
}

// .specify/scripts/ts/src/commands/scout/extract.ts
function extractPack(packPath, outputPath, opts = {}) {
  const content = readFileSync2(packPath, "utf-8");
  const blocks = splitPack(content);
  const files = [];
  const unparsed = [];
  let totalLoc = 0;
  let totalTokens = 0;
  for (const block of blocks) {
    const loc = block.body ? block.body.split(`
`).length : 0;
    const tokens = estimateTokens(block.body);
    const parser = getParser(block.path);
    let imports = [];
    let exports = [];
    let symbols = [];
    if (parser) {
      try {
        imports = parser.extractImports(block.body);
        exports = parser.extractExports(block.body);
        symbols = parser.extractSymbols(block.body);
      } catch {
        unparsed.push(block.path);
      }
    }
    files.push({ path: block.path, loc, tokens, imports, exports, symbols });
    totalLoc += loc;
    totalTokens += tokens;
  }
  const needsAggregation = files.length > MAX_SCOUT_FILES;
  let result = {
    tier1Version: TIER1_VERSION,
    scope: opts.scope ?? basename2(packPath, ".md"),
    totalFiles: files.length,
    totalLoc,
    totalTokens,
    tier1GeneratedAt: new Date().toISOString(),
    files,
    tree: needsAggregation ? {} : buildTree(files.map((f) => f.path)),
    unparsed
  };
  if (needsAggregation)
    result = aggregateTier1(result, blocks);
  mkdirSync3(dirname3(outputPath), { recursive: true });
  const tmp = `${outputPath}.tmp`;
  writeFileSync(tmp, JSON.stringify(result, null, needsAggregation ? undefined : 2), "utf-8");
  renameSync(tmp, outputPath);
  return result;
}

// .specify/scripts/ts/src/commands/scout/index.ts
var PACK_SIZE_WARN_BYTES = 1e6;
function runScout(args, deps = {}) {
  const repomix = deps.runRepomix ?? runRepomix;
  const extract = deps.extractPack ?? extractPack;
  const readCache = deps.readTier1Cache ?? readTier1Cache;
  const packPathOverride = args.mode === "from-pack" ? args.packPath : undefined;
  const paths = resolveCachePaths({
    scopeKey: args.scopeKey,
    packPathOverride,
    outputPathOverride: args.output
  });
  let packPath;
  if (args.mode === "scope") {
    process.stderr.write(`[tdk-scout] running repomix on ${args.scope}
`);
    packPath = repomix({
      scope: args.scope,
      outputPath: paths.packPath,
      include: args.include,
      ignore: args.ignore
    });
  } else {
    packPath = paths.packPath;
  }
  warnOnLargePack(packPath);
  let cacheHit = false;
  const cached = args.forceRefresh ? undefined : readCache(paths.tier1JsonPath, packPath);
  if (cached !== undefined) {
    assertCachedTier1(cached, paths.tier1JsonPath);
    process.stderr.write(`[tdk-scout] tier 1 cache hit
`);
    cacheHit = true;
  } else {
    process.stderr.write(`[tdk-scout] running tier 1 extract
`);
    extract(packPath, paths.tier1JsonPath, { scope: args.scopeKey });
  }
  return {
    packPath,
    tier1JsonPath: paths.tier1JsonPath,
    outputPath: paths.outputPath,
    taskHint: args.taskHint,
    sampleBudget: args.sampleBudget,
    cacheHit
  };
}
function warnOnLargePack(packPath) {
  const packBytes = statSync3(packPath).size;
  if (packBytes <= PACK_SIZE_WARN_BYTES)
    return;
  process.stderr.write(`[tdk-scout] warning: pack is ${packBytes} bytes (> ${PACK_SIZE_WARN_BYTES}); ` + `tier 1 uses bounded directory aggregation above ${MAX_SCOUT_FILES} files. ` + `Pack bytes alone do not determine report size.
`);
}
function assertCachedTier1(tier1, path) {
  const recovery = "Re-run with --force-refresh to rebuild it.";
  if (typeof tier1.totalFiles !== "number" || !Number.isSafeInteger(tier1.totalFiles) || tier1.totalFiles < 0) {
    throw new Error(`cached tier 1 JSON has no usable totalFiles: ${path}. ${recovery}`);
  }
  let valid = tier1.tier1Version === TIER1_VERSION && typeof tier1.scope === "string" && tier1.scope.length > 0 && typeof tier1.tier1GeneratedAt === "string" && tier1.tier1GeneratedAt.length > 0 && Number.isSafeInteger(tier1.totalLoc) && tier1.totalLoc >= 0 && Number.isSafeInteger(tier1.totalTokens) && tier1.totalTokens >= 0 && Array.isArray(tier1.files) && isStringArray(tier1.unparsed) && tier1.tree !== null && typeof tier1.tree === "object" && !Array.isArray(tier1.tree);
  let filePaths;
  if (valid) {
    valid = tier1.files.every((file) => file !== null && typeof file === "object" && typeof file.path === "string" && file.path.length > 0 && Number.isSafeInteger(file.loc) && file.loc >= 0 && Number.isSafeInteger(file.tokens) && file.tokens >= 0 && isStringArray(file.imports) && isStringArray(file.exports) && isStringArray(file.symbols));
    if (valid) {
      filePaths = new Set(tier1.files.map((file) => file.path));
      valid = filePaths.size === tier1.files.length && tier1.unparsed.every((file) => filePaths.has(file));
    }
    if (tier1.totalFiles <= MAX_SCOUT_FILES) {
      valid &&= tier1.aggregated === undefined && tier1.files.length === tier1.totalFiles;
    } else {
      const groups = tier1.aggregated;
      valid &&= tier1.files.length > 0 && tier1.files.length <= MAX_REPRESENTATIVE_FILES && typeof tier1.aggregationDepth === "number" && Number.isSafeInteger(tier1.aggregationDepth) && tier1.aggregationDepth >= 0 && typeof tier1.unparsedCount === "number" && Number.isSafeInteger(tier1.unparsedCount) && tier1.unparsedCount >= tier1.unparsed.length && tier1.unparsedCount <= tier1.totalFiles && Array.isArray(groups) && groups.length > 0 && statSync3(path).size <= MAX_AGGREGATED_BYTES;
      if (valid && groups) {
        const groupPaths = new Set;
        const fileGroups = new Map;
        for (const file of tier1.files) {
          const parent = posix2.dirname(posix2.normalize(file.path));
          const group = tier1.aggregationDepth === 0 || parent === "." ? "." : parent.split("/").slice(0, tier1.aggregationDepth).join("/");
          fileGroups.set(file.path, group);
        }
        let totalFiles = 0;
        let totalLoc = 0;
        let totalTokens = 0;
        for (const group of groups) {
          if (group === null || typeof group !== "object" || typeof group.path !== "string" || !group.path || groupPaths.has(group.path) || !Number.isSafeInteger(group.fileCount) || group.fileCount <= 0 || !Number.isSafeInteger(group.totalLoc) || group.totalLoc < 0 || !Number.isSafeInteger(group.totalTokens) || group.totalTokens < 0 || !Array.isArray(group.entryPoints) || group.entryPoints.length === 0 || !group.entryPoints.every((entry) => typeof entry === "string" && fileGroups.get(entry) === group.path) || !Array.isArray(group.imports)) {
            valid = false;
            break;
          }
          groupPaths.add(group.path);
          totalFiles += group.fileCount;
          totalLoc += group.totalLoc;
          totalTokens += group.totalTokens;
        }
        valid &&= totalFiles === tier1.totalFiles && totalLoc === tier1.totalLoc && totalTokens === tier1.totalTokens && [...fileGroups.values()].every((group) => groupPaths.has(group));
        if (valid) {
          for (const group of groups) {
            const targets = new Set;
            for (const edge of group.imports) {
              if (edge === null || typeof edge !== "object" || !groupPaths.has(edge.path) || edge.path === group.path || targets.has(edge.path) || !Number.isSafeInteger(edge.fileCount) || edge.fileCount <= 0 || edge.fileCount > group.fileCount) {
                valid = false;
                break;
              }
              targets.add(edge.path);
            }
            if (!valid)
              break;
          }
        }
      }
    }
  }
  if (!valid)
    throw new Error(`cached tier 1 JSON has an unusable tier ${TIER1_VERSION} schema: ${path}. ${recovery}`);
}
function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function createScoutCommand() {
  return new Command("scout").description("Codebase navigation: pre-process repomix pack into Tier 1 JSON for tdk-scout-runner agent").option("--scope <dir>", "directory to scout (XOR with --from-pack)").option("--from-pack <file>", "reuse existing repomix pack (XOR with --scope)").option("--task-hint <str>", "bias agent file scoring").option("--sample-budget <n>", "max files for tier 2 to sample (1-50)", "10").option("--output <path>", "output report path (default: cache dir)").option("--force-refresh", "rebuild tier 1 even if cache fresh", false).option("--include <patterns>", "comma-separated glob patterns passed through to repomix (scope mode only)").option("--ignore <patterns>", "comma-separated glob patterns passed through to repomix as exclusions (scope mode only)").action((opts) => {
    try {
      const args = validateArgs({
        scope: opts["scope"],
        fromPack: opts["fromPack"],
        taskHint: opts["taskHint"],
        sampleBudget: opts["sampleBudget"],
        output: opts["output"],
        forceRefresh: opts["forceRefresh"],
        include: opts["include"],
        ignore: opts["ignore"]
      });
      const result = runScout(args);
      writeAgentJson(result);
    } catch (err) {
      process.stderr.write(`[tdk-scout] error: ${err.message}
`);
      process.exit(1);
    }
  });
}
if (__require.main == __require.module) {
  createScoutCommand().parse();
}
export {
  createScoutCommand,
  runScout
};
