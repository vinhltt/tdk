import {
  Command
} from "../../chunks/status-nrr0bg2x.js";
import {
  __require,
  parseConfig,
  $parse,
  formatAgentJson,
  writeAgentJson
} from "../../chunks/status-a1w6mfcr.js";
import {
  parsePhasesTable
} from "../../chunks/status-6bpj2xdx.js";
import {
  readPhaseFrontmatterStatus
} from "../../chunks/status-vdx9gv6q.js";

// .specify/scripts/ts/src/commands/routing/phase-delegates.ts
import { existsSync as existsSync2, readFileSync as readFileSync2, realpathSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute as isAbsolute2, join as join2, relative as relative2, resolve as resolve2, sep } from "node:path";

// .specify/scripts/ts/src/utils/delegate-routing.ts
import { existsSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

// .specify/scripts/ts/src/utils/delegate-routing-proposal.ts
class RoutingProposalError extends Error {
  constructor(message) {
    super(message);
    this.name = "RoutingProposalError";
  }
}
function normalizePlainToken(value, label) {
  if (typeof value !== "string") {
    throw new RoutingProposalError(`${label} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) {
    throw new RoutingProposalError(`${label} must be a single non-empty line`);
  }
  return trimmed;
}
function normalizeSkillName(value) {
  const trimmed = normalizePlainToken(value, "skill");
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (!/^\/[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(withSlash)) {
    throw new RoutingProposalError(`invalid skill name: ${trimmed}`);
  }
  return withSlash;
}
function normalizeAgentName(value) {
  const trimmed = normalizePlainToken(value, "agent");
  if (!/^@[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(trimmed)) {
    throw new RoutingProposalError(`invalid agent name: ${trimmed}`);
  }
  return trimmed;
}
function normalizeDelegate(value) {
  const trimmed = normalizePlainToken(value, "delegate");
  return trimmed.startsWith("@") ? normalizeAgentName(trimmed) : normalizeSkillName(trimmed);
}

// .specify/scripts/ts/src/utils/delegate-routing.ts
var ROUTING_RELATIVE_PATH = ["custom-workflow", "delegate-routing.md"];
class DelegateRoutingError extends Error {
  constructor(message) {
    super(message);
    this.name = "DelegateRoutingError";
  }
}
function resolveDelegateRoutingPath(projectRoot) {
  const root = resolve(projectRoot);
  const configPath = join(root, ".specify", ".specify.json");
  if (!existsSync(configPath)) {
    throw new Error(`Missing config: ${configPath}`);
  }
  const { config, error } = parseConfig(configPath);
  if (error || !config) {
    throw new Error(error ?? `Unable to parse config: ${configPath}`);
  }
  const docsPath = config.docs?.path ?? ".specify/configurations";
  const docsRoot = isAbsolute(docsPath) ? resolve(docsPath) : resolve(root, docsPath);
  const rel = relative(root, docsRoot);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new DelegateRoutingError(`docs.path must resolve inside project root: ${docsPath}`);
  }
  return join(docsRoot, ...ROUTING_RELATIVE_PATH);
}
function splitMarkdown(markdown) {
  const normalized = markdown.replace(/\r\n/g, `
`);
  const trailingNewline = normalized.endsWith(`
`);
  const body = trailingNewline ? normalized.slice(0, -1) : normalized;
  const allCrlf = markdown.includes(`\r
`) && !markdown.replace(/\r\n/g, "").includes(`
`);
  return {
    lines: body.length === 0 ? [] : body.split(`
`),
    trailingNewline,
    newline: allCrlf ? `\r
` : `
`
  };
}
function isHtmlCommentLine(line) {
  return line.trimStart().startsWith("<!--");
}
function isDefaultPlaceholder(value) {
  const normalized = value.trim().toLowerCase();
  return normalized.length === 0 || normalized === "none" || normalized === "n/a" || normalized.includes("default") && normalized.includes("no special skill") || normalized.includes("default") && normalized.includes("no delegate");
}
function parseRouteDelegates(value) {
  if (isDefaultPlaceholder(value))
    return [];
  const delegates = [];
  for (const raw of value.split(",")) {
    const trimmed = raw.trim();
    if (!trimmed || isDefaultPlaceholder(trimmed))
      continue;
    try {
      const delegate = normalizeDelegate(trimmed);
      if (!delegates.includes(delegate))
        delegates.push(delegate);
    } catch {
      if (!delegates.includes(trimmed))
        delegates.push(trimmed);
    }
  }
  return delegates;
}
function parseDelegateRouting(markdown) {
  const { lines, trailingNewline, newline } = splitMarkdown(markdown);
  const sections = [];
  const routes = [];
  let current;
  lines.forEach((line, lineIndex) => {
    if (!isHtmlCommentLine(line)) {
      const heading = /^##\s+(.+?)\s*$/.exec(line);
      if (heading?.[1]) {
        current = { name: heading[1].trim(), headingLine: lineIndex, routes: [] };
        sections.push(current);
        return;
      }
    }
    if (!current || isHtmlCommentLine(line))
      return;
    const route = /^\s*-\s*([^:]+?)\s*:\s*(.*?)\s*$/.exec(line);
    if (!route?.[1])
      return;
    const activeRoute = {
      section: current.name,
      domain: route[1].trim(),
      delegates: parseRouteDelegates(route[2] ?? ""),
      lineIndex,
      raw: line
    };
    current.routes.push(activeRoute);
    routes.push(activeRoute);
  });
  return { lines, trailingNewline, newline, sections, routes };
}
function routeKey(section, domain) {
  return `${section.toLowerCase()}\x00${domain.toLowerCase()}`;
}
function delegatesKey(delegates) {
  return delegates.join("\x00");
}
function findSection(document, section) {
  const wanted = section.toLowerCase();
  return document.sections.find((candidate) => candidate.name.toLowerCase() === wanted);
}
function findRoute(section, domain) {
  const wanted = domain.toLowerCase();
  return section?.routes.find((route) => route.domain.toLowerCase() === wanted);
}
function checkDelegateRouting(document) {
  const seen = new Map;
  const warnings = [];
  const errors = [];
  for (const route of document.routes) {
    const key = routeKey(route.section, route.domain);
    const previous = seen.get(key);
    if (!previous) {
      seen.set(key, route);
      continue;
    }
    if (delegatesKey(previous.delegates) === delegatesKey(route.delegates)) {
      warnings.push(`Duplicate route '${route.domain}' in '${route.section}' has identical delegates.`);
    } else {
      errors.push(`Conflicting route '${route.domain}' in '${route.section}' has multiple delegate lists.`);
    }
  }
  return { warnings, errors };
}

// .specify/scripts/ts/src/utils/phase-delegates.ts
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { posix } from "node:path";
var ROUTING_DOMAIN_KEYWORDS = [
  { keywords: ["test", "ut", "spec"], domains: ["test"] },
  { keywords: ["database", "schema", "migration"], domains: ["database"] },
  { keywords: ["ui", "component", "screen", "mockup"], domains: ["design", "implement"] },
  { keywords: ["api", "endpoint", "service"], domains: ["implement"] },
  { keywords: ["research", "exploration"], domains: ["research"] }
];

class PhaseDelegatesError extends Error {
  status;
  details;
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = "PhaseDelegatesError";
  }
}
function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function classifyRouteFile(path) {
  try {
    const bytes = readFileSync(path);
    const markdown = bytes.toString("utf-8");
    const populated = parseDelegateRouting(markdown).routes.some((route) => route.delegates.length > 0);
    return { state: populated ? "present-populated" : "present-empty", sha: sha256(bytes), bytes, markdown };
  } catch (error) {
    if (error.code === "ENOENT") {
      try {
        lstatSync(path);
      } catch (statError) {
        if (statError.code === "ENOENT")
          return { state: "missing", sha: null };
      }
    }
    return { state: "unreadable", sha: null, error: error instanceof Error ? error.message : String(error) };
  }
}
function detectDomains(title, overview = "", paths = []) {
  const text = [title, overview, ...paths].join(`
`);
  const domains = [];
  for (const row of ROUTING_DOMAIN_KEYWORDS) {
    if (!row.keywords.some((keyword) => new RegExp(`(?:^|[^a-z0-9])${keyword}s?(?=$|[^a-z0-9])`, "i").test(text)))
      continue;
    for (const domain of row.domains)
      if (!domains.includes(domain))
        domains.push(domain);
  }
  return domains.length > 0 ? domains : ["implement"];
}
function normalizedPath(path) {
  return posix.normalize(path.replace(/\\/g, "/").replace(/^\.\//, "")).replace(/\/$/, "");
}
function resolveExpected(document, subWorkspaces, paths, domains, testMode) {
  const depthOf = (workspace) => {
    const prefix = normalizedPath(workspace.path);
    return prefix === "." ? 0 : prefix.split("/").length;
  };
  const matches = (workspace, path) => {
    const prefix = normalizedPath(workspace.path);
    const candidate = normalizedPath(path);
    return prefix === "." || candidate === prefix || candidate.startsWith(`${prefix}/`);
  };
  const matchedNames = new Set;
  const ownerNames = new Set;
  for (const path of paths) {
    const matching = subWorkspaces.filter((workspace) => matches(workspace, path));
    const deepest = Math.max(...matching.map(depthOf));
    for (const workspace of matching) {
      matchedNames.add(workspace.name.toLowerCase());
      if (depthOf(workspace) === deepest)
        ownerNames.add(workspace.name.toLowerCase());
    }
  }
  const matchedSectionNames = new Set;
  const matchedSections = document.sections.filter((section) => {
    const name = section.name.toLowerCase();
    if (!matchedNames.has(name) || matchedSectionNames.has(name))
      return false;
    matchedSectionNames.add(name);
    return true;
  });
  const global = findSection(document, "global");
  const sections = matchedSections.length > 0 ? matchedSections : [global];
  const orderedDomains = testMode === "ut_backfill" ? ["test"] : testMode === "tdd" ? ["test", ...domains] : domains;
  const delegates = [];
  for (const domain of new Set(orderedDomains)) {
    for (const section of sections) {
      const localRoute = findRoute(section, domain);
      const route = localRoute?.delegates.length || !ownerNames.has(section?.name.toLowerCase() ?? "") ? localRoute : findRoute(global, domain);
      for (const delegate of route?.delegates ?? [])
        if (!delegates.includes(delegate))
          delegates.push(delegate);
    }
    if (matchedSectionNames.size > 0 && [...ownerNames].some((name) => !matchedSectionNames.has(name))) {
      for (const delegate of findRoute(global, domain)?.delegates ?? [])
        if (!delegates.includes(delegate))
          delegates.push(delegate);
    }
  }
  return {
    skills: delegates.filter((delegate) => !delegate.startsWith("@")),
    agents: delegates.filter((delegate) => delegate.startsWith("@"))
  };
}
function rawLines(markdown) {
  return markdown.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}
function lineText(line) {
  return line.replace(/\r?\n$/, "");
}
function scanPhaseMarkdown(lines) {
  const prose = [];
  const sections = [];
  let title;
  let current;
  let fence;
  let ambiguousFence;
  for (let i = 0;i < lines.length; i++) {
    const text = lineText(lines[i]);
    const marker = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(text);
    prose.push(false);
    if (fence) {
      if (marker && marker[2][0] === fence.character && marker[2].length >= fence.length && /^[ \t]*$/.test(marker[3])) {
        fence.closingIndentation = marker[1].length;
        if (fence.indentation > 0 && fence.closingIndentation !== fence.indentation)
          ambiguousFence ??= fence;
        fence = undefined;
      }
      continue;
    }
    if (marker && (marker[2][0] !== "`" || !marker[3].includes("`"))) {
      fence = { character: marker[2][0], length: marker[2].length, indentation: marker[1].length, line: i + 1 };
      continue;
    }
    prose[i] = true;
    if (/^# /.test(text)) {
      title ??= text.slice(2);
      if (current)
        current.end = i;
      current = undefined;
    } else if (/^## /.test(text)) {
      if (current)
        current.end = i;
      current = { start: i, end: lines.length, heading: text };
      sections.push(current);
    }
  }
  if (fence && fence.indentation > 0)
    ambiguousFence ??= fence;
  return { title: title ?? "", prose, sections, openFence: fence, ambiguousFence };
}
function delegateSections(sections) {
  const ranges = [];
  for (const section of sections) {
    if (section.heading !== "## Delegate Skills" && section.heading !== "## Delegate Agents")
      continue;
    ranges.push({ start: section.start, end: section.end, group: section.heading === "## Delegate Skills" ? "skills" : "agents" });
  }
  return ranges;
}
function bulletToken(line, group) {
  const bullet = /^\s*-\s+(.+?)\s*$/.exec(lineText(line));
  if (!bullet?.[1] || /[{}]|your-|\(default/i.test(bullet[1]))
    return;
  const prefix = group === "skills" ? "/" : "@";
  const quoted = new RegExp("`(" + prefix + "[^`\\s]+)`").exec(bullet[1]);
  const raw = new RegExp("(?:^|\\s)(" + prefix + "[^\\s`]+)").exec(bullet[1]);
  return quoted?.[1] ?? raw?.[1] ?? bullet[1];
}
function parsePhaseDelegates(markdown) {
  const lines = rawLines(markdown);
  const { prose, sections } = scanPhaseMarkdown(lines);
  const groups = { skills: [], agents: [] };
  for (const section of delegateSections(sections)) {
    for (let i = section.start + 1;i < section.end; i++) {
      if (!prose[i])
        continue;
      const token = bulletToken(lines[i], section.group);
      if (token && !groups[section.group].includes(token))
        groups[section.group].push(token);
    }
  }
  return groups;
}
function extractPhaseRoutingInput(markdown) {
  const lines = rawLines(markdown);
  const { title, prose, sections } = scanPhaseMarkdown(lines);
  const sectionBody = (heading) => {
    const section = sections.find((section) => section.heading === `## ${heading}`);
    if (!section)
      return [];
    const body = [];
    for (let i = section.start + 1;i < section.end; i++)
      if (prose[i])
        body.push(lineText(lines[i]));
    return body;
  };
  const paths = [];
  for (const line of sectionBody("Related Code Files")) {
    const quoted = [...line.matchAll(/`([^`]+)`/g)];
    const candidates = quoted.length > 0 ? quoted.map((match) => match[1]) : [/^\s*-\s+(?:(?:Create|Modify|Read|Delete)\s*:\s*)?(\S+)/i.exec(line)?.[1]].filter((value) => !!value);
    for (const candidate of candidates)
      if (!paths.includes(candidate))
        paths.push(candidate);
  }
  return { title, overview: sectionBody("Overview").join(`
`), paths };
}
function rewriteDelegateSections(markdown, expected, anchor) {
  const original = rawLines(markdown);
  const purposes = { skills: new Map, agents: new Map };
  const { sections, ambiguousFence } = scanPhaseMarkdown(original);
  const ranges = delegateSections(sections);
  const existing = { skills: [], agents: [] };
  for (const section of ranges) {
    const heading = `## Delegate ${section.group === "skills" ? "Skills" : "Agents"}`;
    const tokens = [];
    for (let i = section.start + 1;i < section.end; i++) {
      const text = lineText(original[i]);
      if (text.trim() === "")
        continue;
      if (/^\s*(?:`{3,}|~{3,})/.test(text)) {
        throw new PhaseDelegatesError("delegate_section_in_fence", `Cannot rewrite ${heading}: fence content on line ${i + 1} is not a managed delegate bullet; clean the section manually.`);
      }
      const token = bulletToken(original[i], section.group);
      if (!text.startsWith("-") || !token?.startsWith(section.group === "skills" ? "/" : "@")) {
        throw new PhaseDelegatesError("delegate_section_not_clean", `Cannot rewrite ${heading}: content on line ${i + 1} is not a managed delegate bullet; clean the section manually.`);
      }
      tokens.push(token);
      if (!purposes[section.group].has(token))
        purposes[section.group].set(token, text);
    }
    existing[section.group].push({ section, tokens });
  }
  const lines = [...original];
  for (let i = ranges.length - 1;i >= 0; i--) {
    const section = ranges[i];
    lines.splice(section.start, section.end - section.start);
  }
  const newline = /\r\n|\n/.exec(markdown)?.[0] ?? `
`;
  const block = [];
  for (const group of ["skills", "agents"]) {
    if (expected[group].length === 0)
      continue;
    if (block.length > 0 && !block[block.length - 1].endsWith(`
`))
      block.push(newline);
    const previous = existing[group];
    if (previous.length === 1 && previous[0].tokens.length === expected[group].length && previous[0].tokens.every((token, index) => token === expected[group][index])) {
      const { start, end } = previous[0].section;
      block.push(...original.slice(start, end));
      continue;
    }
    block.push(`## Delegate ${group === "skills" ? "Skills" : "Agents"}${newline}`);
    for (const token of expected[group])
      block.push(`${purposes[group].get(token) ?? `- \`${token}\``}${newline}`);
    block.push(newline);
  }
  const heading = anchor === "key-insights" ? "## Key Insights" : "## Test Quality Gate";
  let anchorFence;
  if (block.length > 0) {
    const remaining = scanPhaseMarkdown(lines);
    const anchorSection = remaining.sections.find((section) => section.heading === heading);
    if (!anchorSection)
      throw new PhaseDelegatesError("anchor_missing", `Missing ${heading} delegate anchor; add the ${heading} section and rerun check.`);
    const insertAt = anchorSection.end;
    anchorFence = insertAt === lines.length ? remaining.openFence : undefined;
    if (insertAt < lines.length && !block[block.length - 1].endsWith(`
`))
      block.push(newline);
    if (insertAt > 0 && !lines[insertAt - 1].endsWith(`
`))
      block.unshift(newline);
    lines.splice(insertAt, 0, ...block);
  }
  const rewritten = lines.join("");
  if (rewritten !== markdown) {
    if (ambiguousFence) {
      const closing = ambiguousFence.closingIndentation === undefined ? "is unclosed" : `closes with ${ambiguousFence.closingIndentation} leading spaces`;
      throw new PhaseDelegatesError("fence_container_ambiguous", `Cannot change delegates: the fence on line ${ambiguousFence.line} opens with ${ambiguousFence.indentation} leading spaces and ${closing}; CommonMark list-container boundaries may differ. Align opener/closer indentation or close the fence manually, then rerun check.`);
    }
    if ((expected.skills.length > 0 || expected.agents.length > 0) && anchorFence) {
      throw new PhaseDelegatesError("anchor_in_fence", `Cannot insert delegates after ${heading}: the anchor ends inside an unclosed ${anchorFence.character.repeat(anchorFence.length)} fence.`);
    }
  }
  return rewritten;
}
function phaseSnapshotDigest(routeBytes, planBytes, configBytes, phases) {
  const hash = createHash("sha256");
  const add = (bytes) => {
    hash.update(`${bytes.length}:`).update(bytes);
  };
  hash.update(routeBytes === undefined ? "missing:" : "present:");
  if (routeBytes !== undefined)
    add(routeBytes);
  add(planBytes);
  add(configBytes);
  for (const phase of [...phases].sort((a, b) => a.path.localeCompare(b.path, "en"))) {
    add(Buffer.from(phase.path));
    add(phase.bytes);
  }
  return hash.digest("hex");
}

// .specify/scripts/ts/src/commands/util/phase-frontmatter-reader.ts
function readPhaseFrontmatter(markdown) {
  const match = markdown.match(/^---\s*\n([\s\S]*?)\n---(?:\s*\n|$)/);
  if (!match)
    return { metadata: {} };
  try {
    const value = $parse(match[1] ?? "");
    if (value === null || value === undefined)
      return { metadata: {} };
    if (typeof value !== "object" || Array.isArray(value)) {
      return { metadata: {}, error: "Phase frontmatter must be a YAML mapping" };
    }
    return { metadata: value };
  } catch (error) {
    const message = error instanceof Error ? error.message.split(`
`)[0] : String(error);
    return { metadata: {}, error: `Malformed phase frontmatter: ${message}` };
  }
}

// .specify/scripts/ts/src/commands/routing/phase-delegates.ts
function writeFailure(error) {
  const payload = error instanceof PhaseDelegatesError ? { status: error.status, ...error.details, errors: [error.message] } : { status: "error", errors: [error instanceof Error ? error.message : String(error)] };
  process.stdout.write(formatAgentJson({ ok: false, ...payload }));
  process.exit(1);
}
function containedPhasePath(planDirectory, canonicalDirectory, file) {
  const path = resolve2(planDirectory, file);
  const lexical = relative2(planDirectory, path);
  if (!lexical || lexical === ".." || lexical.startsWith(`..${sep}`) || isAbsolute2(lexical)) {
    throw new PhaseDelegatesError("path_outside_plan", `Phase path escapes the plan directory: ${file}`, { file });
  }
  const canonicalPath = realpathSync(path);
  const canonical = relative2(canonicalDirectory, canonicalPath);
  if (!canonical || canonical === ".." || canonical.startsWith(`..${sep}`) || isAbsolute2(canonical)) {
    throw new PhaseDelegatesError("path_outside_plan", `Phase realpath escapes the canonical plan directory: ${file}`, { file });
  }
  return { path, canonicalPath };
}
function collectSnapshot(options) {
  const projectRoot = resolve2(options.projectRoot ?? process.cwd());
  const plan = resolve2(options.plan);
  const planDirectory = dirname(plan);
  const canonicalDirectory = realpathSync(planDirectory);
  const routingFile = resolveDelegateRoutingPath(projectRoot);
  const route = classifyRouteFile(routingFile);
  if (route.state === "unreadable") {
    throw new PhaseDelegatesError("unreadable", `Cannot read routing file: ${route.error}`, { routingFile, state: route.state });
  }
  const warnings = [];
  if (route.state === "missing" && existsSync2(join2(dirname(routingFile), "plan-skill-routing.md"))) {
    warnings.push("Legacy routing file detected; rename to delegate-routing.md and migrate @agent syntax");
  }
  const document = parseDelegateRouting(route.markdown ?? "");
  const routeCheck = checkDelegateRouting(document);
  warnings.push(...routeCheck.warnings);
  if (routeCheck.errors.length > 0)
    throw new PhaseDelegatesError("error", routeCheck.errors.join("; "), { routingFile });
  const configPath = join2(projectRoot, ".specify", ".specify.json");
  const configBytes = readFileSync2(configPath);
  const { config, error } = parseConfig(configPath);
  if (!config || error)
    throw new PhaseDelegatesError("error", error ?? `Cannot read config: ${configPath}`);
  const planBytes = readFileSync2(plan);
  const planMarkdown = planBytes.toString("utf-8");
  const frontmatter = readPhaseFrontmatter(planMarkdown);
  if (frontmatter.error)
    throw new PhaseDelegatesError("error", frontmatter.error);
  const rawMode = frontmatter.metadata.test_mode;
  const testMode = rawMode === "tdd" || rawMode === "ut_backfill" ? rawMode : "none";
  const parsed = parsePhasesTable(planMarkdown);
  if (parsed.errors.length > 0)
    throw new PhaseDelegatesError("error", parsed.errors.map((entry) => `Line ${entry.line}: ${entry.message}`).join("; "));
  const numbers = parsed.phases.map((row) => row.number);
  if (new Set(numbers).size !== numbers.length)
    throw new PhaseDelegatesError("error", "Duplicate phase numbers in the plan table.");
  const selectedNumbers = [...new Set(options.phase.map((value) => {
    const number = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < 0 || !numbers.includes(number)) {
      throw new PhaseDelegatesError("error", `Unknown or invalid phase selector: ${value}`);
    }
    return number;
  }))].sort((a, b) => a - b);
  const rows = parsed.phases.filter((row) => selectedNumbers.length === 0 || selectedNumbers.includes(row.number));
  const canonicalTargets = new Set;
  const phaseFiles = rows.map((row) => {
    const { path, canonicalPath } = containedPhasePath(planDirectory, canonicalDirectory, row.file);
    if (canonicalTargets.has(canonicalPath))
      throw new PhaseDelegatesError("error", `Multiple phase rows resolve to the same file: ${row.file}`);
    canonicalTargets.add(canonicalPath);
    return { row, path, canonicalPath, bytes: readFileSync2(canonicalPath) };
  });
  const snapshotDigest = phaseSnapshotDigest(route.bytes, planBytes, configBytes, phaseFiles.map((phase) => ({ path: phase.row.file, bytes: phase.bytes })));
  if (options.snapshot !== undefined && options.snapshot !== snapshotDigest) {
    throw new PhaseDelegatesError("stale", "Routing, plan, config, phase bytes or the selected phase set changed since check; rerun check and review.");
  }
  const phases = phaseFiles.map(({ row, path, canonicalPath, bytes }) => {
    const markdown = bytes.toString("utf-8");
    let frontmatterStatus;
    try {
      frontmatterStatus = readPhaseFrontmatterStatus(markdown, row.file);
    } catch (error) {
      throw new PhaseDelegatesError("status_mismatch", `Phase ${row.number}: table status ${row.status}; ${error instanceof Error ? error.message : String(error)}`, {
        phase: row.number,
        tableStatus: row.status,
        frontmatterStatus: null
      });
    }
    if (frontmatterStatus !== row.status) {
      throw new PhaseDelegatesError("status_mismatch", `Phase ${row.number}: table status ${row.status} does not match frontmatter status ${frontmatterStatus}.`, {
        phase: row.number,
        tableStatus: row.status,
        frontmatterStatus
      });
    }
    const input = extractPhaseRoutingInput(markdown);
    const domains = detectDomains(input.title, input.overview, input.paths);
    const expected = route.state === "missing" || route.state === "present-empty" ? { skills: [], agents: [] } : resolveExpected(document, config.subWorkspaces ?? [], input.paths, domains, testMode);
    const actual = parsePhaseDelegates(markdown);
    const anchor = testMode === "none" || readPhaseFrontmatter(markdown).metadata.phase_type === "spike" ? "key-insights" : "test-quality-gate";
    let rewritten = bytes;
    let rewriteError;
    if (route.state !== "missing") {
      try {
        const encodedExpected = {
          skills: expected.skills.map((token) => Buffer.from(token).toString("latin1")),
          agents: expected.agents.map((token) => Buffer.from(token).toString("latin1"))
        };
        rewritten = Buffer.from(rewriteDelegateSections(bytes.toString("latin1"), encodedExpected, anchor), "latin1");
      } catch (error) {
        if (error instanceof PhaseDelegatesError) {
          const phaseError = new PhaseDelegatesError(error.status, `Phase ${row.number} (${row.file}): ${error.message}`, { phase: row.number, file: row.file });
          if (error.status !== "anchor_missing" && error.status !== "anchor_in_fence" && error.status !== "delegate_section_in_fence" && error.status !== "delegate_section_not_clean" && error.status !== "fence_container_ambiguous")
            throw phaseError;
          rewriteError = phaseError;
          warnings.push(`[${error.status}] ${phaseError.message}`);
        } else {
          throw error;
        }
      }
    }
    return {
      row,
      path,
      canonicalPath,
      bytes,
      rewritten,
      rewriteError,
      report: {
        number: row.number,
        file: row.file,
        path,
        status: row.status,
        eligible: row.status === "todo" && rewriteError === undefined,
        ...rewriteError ? { excludedReason: `[${rewriteError.status}] ${rewriteError.message}` } : row.status !== "todo" ? { excludedReason: `Phase status is ${row.status}; only todo phases are eligible.` } : {},
        expected,
        actual,
        domains,
        drift: rewriteError !== undefined || !rewritten.equals(bytes),
        optOut: route.state === "missing",
        anchor,
        phaseSha256: sha256(bytes)
      }
    };
  });
  return {
    phases,
    rows: parsed.phases,
    planDirectory,
    canonicalDirectory,
    payload: { ok: true, plan, routingFile, state: route.state, testMode, routeSha256: route.sha, snapshotDigest, warnings, phases: phases.map((phase) => phase.report) }
  };
}
function applySnapshot(options, snapshot) {
  const rewriteError = snapshot.phases.find((phase) => phase.row.status === "todo" && phase.rewriteError)?.rewriteError;
  if (rewriteError)
    throw rewriteError;
  if (options.phase.length > 0) {
    const excluded = snapshot.phases.filter((phase) => !phase.report.eligible).map((phase) => phase.row.number);
    if (excluded.length > 0)
      throw new PhaseDelegatesError("excluded", `Explicitly selected phases are not todo: ${excluded.join(", ")}.`, { phases: excluded });
  }
  if (options.allowInProgressPlan && options.phase.length === 0) {
    throw new PhaseDelegatesError("excluded", "--allow-in-progress-plan requires explicitly selected todo phases.");
  }
  if (!options.allowInProgressPlan && snapshot.rows.some((row) => row.status === "in_progress")) {
    throw new PhaseDelegatesError("in_progress", "The plan contains an in_progress phase; routing refresh cannot mutate it.");
  }
  const targets = snapshot.phases.filter((phase) => phase.report.eligible && phase.report.drift);
  const assertCurrent = (phase) => {
    const current = containedPhasePath(snapshot.planDirectory, snapshot.canonicalDirectory, phase.row.file);
    if (current.canonicalPath !== phase.canonicalPath || !readFileSync2(current.canonicalPath).equals(phase.bytes)) {
      throw new PhaseDelegatesError("stale", `Phase ${phase.row.number} changed before writing.`);
    }
  };
  for (const phase of targets)
    assertCurrent(phase);
  const attempted = [];
  try {
    for (const phase of targets) {
      assertCurrent(phase);
      attempted.push(phase);
      writeFileSync(phase.canonicalPath, phase.rewritten);
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const phase of attempted.reverse()) {
      try {
        const target = containedPhasePath(snapshot.canonicalDirectory, snapshot.canonicalDirectory, relative2(snapshot.canonicalDirectory, phase.canonicalPath));
        if (target.canonicalPath !== phase.canonicalPath)
          throw new Error(`Rollback target changed: ${phase.row.file}`);
        if (!readFileSync2(target.canonicalPath).equals(phase.bytes))
          writeFileSync(target.canonicalPath, phase.bytes);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError instanceof Error ? rollbackError.message : String(rollbackError));
      }
    }
    if (rollbackErrors.length > 0)
      throw new PhaseDelegatesError("rollback_failed", `Phase write failed and rollback could not restore all bytes: ${rollbackErrors.join("; ")}`, { cause: error instanceof Error ? error.message : String(error) });
    if (error instanceof PhaseDelegatesError)
      throw error;
    throw new PhaseDelegatesError("write_failed", `Phase write failed; original phase bytes restored: ${error instanceof Error ? error.message : String(error)}`);
  }
  return targets.map((phase) => phase.row.number);
}
function executePhaseDelegates(action, options) {
  if (action === "apply" && options.snapshot === undefined) {
    throw new PhaseDelegatesError("stale", "Apply requires the snapshotDigest from a matching check.");
  }
  const snapshot = collectSnapshot(options);
  const changedPhases = action === "apply" ? applySnapshot(options, snapshot) : [];
  return { ...snapshot.payload, status: action === "check" ? "checked" : "applied", ...action === "apply" ? { changedPhases } : {} };
}
function createPhaseDelegatesCommand() {
  const command = new Command("phase-delegates").description("Check and approval-bound refresh of phase delegate sections");
  command.command("domains").description("Detect the ordered routing domains from purpose and trigger text").requiredOption("--text <text>", "purpose and trigger text").action((options) => writeAgentJson({ ok: true, domains: detectDomains(options.text) }));
  command.command("resolve").description("Resolve routed delegates for an explicit domain and paths; the domain is never injected into phases (used by /tdk-review)").option("--project-root <root>", "project root", process.cwd()).requiredOption("--domain <domain>", "routing domain, e.g. review").requiredOption("--path <paths...>", "workspace-relative paths that select sub-workspace sections").action((options) => {
    try {
      const projectRoot = resolve2(options.projectRoot);
      const route = classifyRouteFile(resolveDelegateRoutingPath(projectRoot));
      if (route.state === "unreadable")
        throw new PhaseDelegatesError("unreadable", `Cannot read routing file: ${route.error}`);
      const { config, error } = parseConfig(join2(projectRoot, ".specify", ".specify.json"));
      if (!config || error)
        throw new PhaseDelegatesError("error", error ?? "Cannot read config");
      const delegates = resolveExpected(parseDelegateRouting(route.markdown ?? ""), config.subWorkspaces ?? [], options.path, [options.domain], "none");
      writeAgentJson({ ok: true, domain: options.domain, state: route.state, ...delegates });
    } catch (error) {
      writeFailure(error);
    }
  });
  for (const action of ["check", "apply"]) {
    const operation = command.command(action).description(action === "check" ? "Preview phase delegates and snapshot the selected phase set" : "Apply an approved snapshot to eligible phase files").option("--project-root <root>", "project root", process.cwd()).requiredOption("--plan <path>", "plan.md path").option("--phase <number>", "phase to report; repeat to select the approval scope", (value, previous) => {
      previous.push(value);
      return previous;
    }, []);
    if (action === "apply")
      operation.requiredOption("--snapshot <digest>", "snapshotDigest from the matching check").option("--allow-in-progress-plan", "allow owned, explicitly selected todo phases in an active plan", false);
    operation.action((options) => {
      try {
        writeAgentJson(executePhaseDelegates(action, options));
      } catch (error) {
        writeFailure(error);
      }
    });
  }
  return command;
}
if (__require.main == __require.module)
  createPhaseDelegatesCommand().parse();
export {
  createPhaseDelegatesCommand,
  executePhaseDelegates
};
