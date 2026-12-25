#!/usr/bin/env node

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { constants as fsConstants, promises as fs, type Dirent, type FileHandle, type Stats } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { isAlias, isMap, isScalar, isSeq, parseDocument, type Node } from "yaml";
import { printableTerm, rankNotes, type NoteIdentity, type RankableNote } from "./memory-query-ranking";

const execFileAsync = promisify(execFile);

const MANIFEST_VERSION = "2";
const DEFAULT_MANIFEST_PATH = "memory.yaml";
const INDEX_PATH = "memory-index.md";
const CHANGELOG_PATH = "CHANGELOG.md";
const MEMORY_MAP_PATH = "memory-map.canvas";
const TEMPLATE_DIRECTORY = "_templates";
const EXCLUDED_DIRECTORY_NAMES: Record<string, true> = {
  _deprecated: true,
  "memory-architect": true,
  [TEMPLATE_DIRECTORY]: true,
  assets: true,
};
// Obsidian vault state when the root is opened as a vault: deleted notes and app
// settings are not knowledge, and `.obsidian` may legitimately hold symlinks.
const VAULT_STATE_DIRECTORY_NAMES = new Set([".obsidian", ".trash"]);
const MAX_MANIFEST_BYTES = 1_048_576;
const MAX_YAML_NODES = 20_000;
const MAX_YAML_DEPTH = 32;
const MAX_INVENTORY_ENTRIES = 100_000;
const CONFIG_RELATIVE_PATH = [".specify", ".specify.json"];
const DEFAULT_MEMORY_PATH = ".specify/memory";
const FALLBACK_MEMORY_PATH = "memory";
const CONSTITUTION_PATH = "constitution.md";
const MAX_CONFIG_BYTES = 1_048_576;
const MAX_INDEX_BYTES = 4_194_304;
// A scope is compared literally, so a pattern would match nothing and look like no result.
const SCOPE_PATTERN_CHARACTER = /[*?{}[\]]/;
const MAX_RANK_INPUT_BYTES = 1_048_576;
const MAX_FRONTMATTER_CHARACTERS = 65_536;
const YAML_PARSE_OPTIONS = {
  customTags: null,
  merge: false,
  prettyErrors: false,
  resolveKnownTags: false,
  schema: "core",
  strict: true,
  stringKeys: true,
  uniqueKeys: true,
  version: "1.2",
} as const;
// Characters that could break out of a quoted shell argument or a one-line status field:
// C0/C1 controls, line/paragraph separators, backslash, and shell metacharacters.
const FORBIDDEN_MEMORY_PATH_CHARACTERS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\\`$"';&|<>]/;
// A resolved location (canonical root, workspace) is only ever placed inside double
// quotes, so only characters that stay active there matter. A backslash is a path
// separator on Windows and an escape elsewhere.
const FORBIDDEN_LOCATION_CHARACTERS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029`$"]/;
// The vault is placed inside a double-quoted CLI argument, so only inert characters pass.
const READER_VAULT_PATTERN = /^[A-Za-z0-9 ._-]{1,64}$/;
const READER_ON_UNAVAILABLE = ["ask", "fallback", "fail"] as const;
const COVERAGE_PATTERN = /^Binding coverage: (\d+)(?: of |\/)(\d+) typed files[ \t\r]*$/m;
const DOMAIN_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;
// Git may rewrite line endings of these text files at checkout, so their identity is
// the content with CRLF folded to LF. Every other file keeps its byte-exact digest.
const LINE_ENDING_NEUTRAL_SUFFIXES = [".md", ".md.tpl", ".canvas"];
const CARRIAGE_RETURN = 0x0d;
const LINE_FEED = 0x0a;
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

type Invocation =
  | { command: "hash"; memoryRootArgument: string; relativePath: string; allowExternalRoot: boolean; raw: boolean }
  | { command: "validate"; memoryRootArgument: string; manifestRelativePath: string; allowExternalRoot: boolean }
  | { command: "resolve"; memoryRootArgument: string | undefined; allowExternalRoot: boolean }
  | { command: "rank"; memoryRootArgument: string; allowExternalRoot: boolean; scopes: string[] }
  | { command: "print-term" };

type FileReceipt = {
  path: string;
  sha256: string;
  updated_at: string;
  updated_by: string;
};

type TemplateReceipt = {
  path: string;
  sha256: string;
  source_version: string;
};

type Manifest = {
  generatedAt: string;
  memoryIndexSha256: string;
  files: FileReceipt[];
  templates: TemplateReceipt[];
};

type HashMismatch = {
  path: string;
  expected: string | null;
  actual: string | null;
};

// `canonical` is what `hash` prints and what new receipts record. `legacy` holds the
// other digests an older runtime could have recorded for the same content.
type ContentDigests = {
  canonical: string;
  legacy: string[];
};

class CliError extends Error {}

function fail(message: string): never {
  throw new CliError(message);
}

function usage(): never {
  fail(
    "Usage:\n" +
      "  node memory-manifest.cjs hash <memoryRoot> <relPath> [--raw] [--allow-external-root]\n" +
      "  node memory-manifest.cjs validate <memoryRoot> [--manifest <relativePath>] [--allow-external-root]\n" +
      "  node memory-manifest.cjs resolve [--memory-root <path>] [--allow-external-root]\n" +
      "  node memory-manifest.cjs rank <memoryRoot> [--scope <prefix>]... [--allow-external-root] < request.json\n" +
      "  node memory-manifest.cjs rank --print-term < request.json",
  );
}

function parseInvocation(argumentsAfterNode: string[]): Invocation {
  const [command, ...rest] = argumentsAfterNode;

  if (command === "hash") {
    let allowExternalRoot = false;
    let raw = false;
    const positional: string[] = [];

    for (const argument of rest) {
      if (argument === "--allow-external-root") {
        if (allowExternalRoot) fail("--allow-external-root may only be provided once");
        allowExternalRoot = true;
      } else if (argument === "--raw") {
        if (raw) fail("--raw may only be provided once");
        raw = true;
      } else if (argument.startsWith("--")) {
        usage();
      } else {
        positional.push(argument);
      }
    }

    if (positional.length !== 2) usage();
    return {
      command,
      memoryRootArgument: positional[0],
      relativePath: positional[1],
      allowExternalRoot,
      raw,
    };
  }

  if (command === "validate") {
    if (rest.length === 0 || rest[0].startsWith("--")) usage();

    const memoryRootArgument = rest[0];
    let allowExternalRoot = false;
    let manifestRelativePath = DEFAULT_MANIFEST_PATH;
    let manifestProvided = false;

    for (let index = 1; index < rest.length; index += 1) {
      const argument = rest[index];
      if (argument === "--allow-external-root") {
        if (allowExternalRoot) fail("--allow-external-root may only be provided once");
        allowExternalRoot = true;
        continue;
      }
      if (argument === "--manifest") {
        if (manifestProvided || index + 1 >= rest.length || rest[index + 1].startsWith("--")) usage();
        manifestProvided = true;
        manifestRelativePath = rest[index + 1];
        index += 1;
        continue;
      }
      usage();
    }

    return { command, memoryRootArgument, manifestRelativePath, allowExternalRoot };
  }

  if (command === "resolve") {
    let allowExternalRoot = false;
    let memoryRootArgument: string | undefined;

    for (let index = 0; index < rest.length; index += 1) {
      const argument = rest[index];
      if (argument === "--allow-external-root") {
        if (allowExternalRoot) fail("--allow-external-root may only be provided once");
        allowExternalRoot = true;
        continue;
      }
      if (argument === "--memory-root") {
        if (memoryRootArgument !== undefined || index + 1 >= rest.length || rest[index + 1].startsWith("--")) usage();
        memoryRootArgument = rest[index + 1];
        index += 1;
        continue;
      }
      usage();
    }

    return { command, memoryRootArgument, allowExternalRoot };
  }

  if (command === "rank") {
    if (rest.length === 1 && rest[0] === "--print-term") return { command: "print-term" };
    if (rest.length === 0 || rest[0].startsWith("--")) usage();

    const memoryRootArgument = rest[0];
    let allowExternalRoot = false;
    const scopes: string[] = [];

    for (let index = 1; index < rest.length; index += 1) {
      const argument = rest[index];
      if (argument === "--allow-external-root") {
        if (allowExternalRoot) fail("--allow-external-root may only be provided once");
        allowExternalRoot = true;
        continue;
      }
      if (argument === "--scope") {
        if (index + 1 >= rest.length || rest[index + 1].startsWith("--")) usage();
        validateRelativePath(rest[index + 1], "--scope");
        if (SCOPE_PATTERN_CHARACTER.test(rest[index + 1])) fail("--scope takes a literal path prefix, not a pattern");
        scopes.push(rest[index + 1]);
        index += 1;
        continue;
      }
      usage();
    }

    return { command, memoryRootArgument, allowExternalRoot, scopes };
  }

  usage();
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : String(error.code);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function lstatOptional(filePath: string): Promise<Stats | undefined> {
  try {
    return await fs.lstat(filePath);
  } catch (error) {
    if (errorCode(error) === "ENOENT") return undefined;
    fail(`cannot inspect ${filePath}: ${errorMessage(error)}`);
  }
}

async function realpathFromNearestExisting(inputPath: string): Promise<string> {
  let candidate = resolve(inputPath);
  const missingSegments: string[] = [];

  while (true) {
    try {
      const physical = await fs.realpath(candidate);
      return resolve(physical, ...missingSegments.reverse());
    } catch (error) {
      if (errorCode(error) !== "ENOENT" && errorCode(error) !== "ENOTDIR") {
        fail(`cannot resolve ${candidate}: ${errorMessage(error)}`);
      }

      const parent = dirname(candidate);
      if (parent === candidate) fail(`cannot resolve an existing ancestor for ${inputPath}`);
      missingSegments.push(basename(candidate));
      candidate = parent;
    }
  }
}

function isContained(parentPath: string, childPath: string): boolean {
  const relation = relative(parentPath, childPath);
  return relation === "" || (!relation.startsWith(`..${sep}`) && relation !== ".." && !isAbsolute(relation));
}

function requireContained(parentPath: string, childPath: string, subject: string): void {
  if (isContained(parentPath, childPath)) return;
  fail(`${subject} escapes containment: ${childPath} is not within ${parentPath}`);
}

async function discoverWorkspaceRoot(): Promise<string> {
  const cwd = await fs.realpath(process.cwd());
  let candidate = cwd;

  while (true) {
    const hasGit = await lstatOptional(join(candidate, ".git"));
    const hasSpecify = await lstatOptional(join(candidate, ".specify"));
    if (hasGit !== undefined || hasSpecify !== undefined) return candidate;

    const parent = dirname(candidate);
    if (parent === candidate) {
      console.error(`WARNING: no .git or .specify ancestor found; using cwd as workspace root: ${cwd}`);
      return cwd;
    }
    candidate = parent;
  }
}

// The spellings an absolute argument may use for the workspace before any link is
// followed: its real path, and the path the process started in. POSIX reports the
// working directory physically, so both are the same there; Windows keeps the
// spelling it was given, such as an 8.3 short name (C:\Users\RUNNER~1) that realpath
// expands. The started-in spelling counts only when it is the same directory.
async function workspaceSpellings(workspaceRoot: string): Promise<string[]> {
  let candidate = resolve(process.cwd());
  while (true) {
    const hasGit = await lstatOptional(join(candidate, ".git"));
    const hasSpecify = await lstatOptional(join(candidate, ".specify"));
    if (hasGit !== undefined || hasSpecify !== undefined) break;
    const parent = dirname(candidate);
    if (parent === candidate) return [workspaceRoot];
    candidate = parent;
  }
  if (candidate === workspaceRoot) return [workspaceRoot];
  try {
    return (await fs.realpath(candidate)) === workspaceRoot ? [workspaceRoot, candidate] : [workspaceRoot];
  } catch {
    return [workspaceRoot];
  }
}

async function isLexicallyInWorkspace(workspaceRoot: string, lexicalPath: string): Promise<boolean> {
  if (isContained(workspaceRoot, lexicalPath)) return true;
  return (await workspaceSpellings(workspaceRoot)).some((spelling) => isContained(spelling, lexicalPath));
}

async function resolveMemoryRoot(memoryRootArgument: string, allowExternalRoot: boolean): Promise<string> {
  const workspaceRoot = await discoverWorkspaceRoot();
  const lexicalPath = resolve(workspaceRoot, memoryRootArgument);
  if (!allowExternalRoot && !(await isLexicallyInWorkspace(workspaceRoot, lexicalPath))) {
    fail(`memory root path escapes containment: ${lexicalPath} is not within ${workspaceRoot}`);
  }
  const candidate = await realpathFromNearestExisting(lexicalPath);
  if (!allowExternalRoot) requireContained(workspaceRoot, candidate, "memory root symlink");
  const info = await lstatOptional(lexicalPath);
  if (info === undefined) fail(`memory root does not exist: ${lexicalPath}`);

  let memoryRoot: string;
  try {
    memoryRoot = await fs.realpath(lexicalPath);
  } catch (error) {
    fail(`cannot resolve memory root ${lexicalPath}: ${errorMessage(error)}`);
  }

  if (!allowExternalRoot) requireContained(workspaceRoot, memoryRoot, "memory root");
  if (!info.isDirectory() && !info.isSymbolicLink()) fail(`memory root is not a directory: ${lexicalPath}`);

  const physicalInfo = await lstatOptional(memoryRoot);
  if (physicalInfo === undefined || !physicalInfo.isDirectory()) fail(`memory root is not a directory: ${memoryRoot}`);
  return memoryRoot;
}

function validateRelativePath(relativePath: string, subject: string): string[] {
  if (relativePath.length === 0 || relativePath.includes("\0")) fail(`${subject} must be a non-empty relative path`);
  if (relativePath.includes("\\") || relativePath.startsWith("/") || /^[A-Za-z]:/.test(relativePath)) {
    fail(`${subject} must use a portable relative path`);
  }

  const parts = relativePath.split("/");
  if (parts.some((part) => part.length === 0 || part === "." || part === "..")) {
    fail(`${subject} must not contain empty, dot, or parent path segments`);
  }
  return parts;
}

async function rejectSymlink(entryPath: string, memoryRoot: string): Promise<never> {
  let destination: string;
  try {
    destination = await fs.realpath(entryPath);
  } catch (error) {
    fail(`cannot resolve symbolic link ${entryPath}: ${errorMessage(error)}`);
  }
  requireContained(memoryRoot, destination, "symbolic link target");
  fail(`symbolic links are not permitted in memory inventory paths: ${entryPath}`);
}

type InspectedTarget =
  | { kind: "missing" }
  | { kind: "non-file" }
  | { kind: "file"; path: string };

async function inspectContainedTarget(memoryRoot: string, relativePath: string, subject: string): Promise<InspectedTarget> {
  const parts = validateRelativePath(relativePath, subject);
  let candidate = memoryRoot;

  for (const part of parts) {
    candidate = join(candidate, part);
    const info = await lstatOptional(candidate);
    if (info === undefined) return { kind: "missing" };
    if (info.isSymbolicLink()) await rejectSymlink(candidate, memoryRoot);
  }

  requireContained(memoryRoot, candidate, subject);
  const info = await lstatOptional(candidate);
  if (info === undefined) return { kind: "missing" };
  if (!info.isFile()) return { kind: "non-file" };
  return { kind: "file", path: candidate };
}

async function hashRegularFile(filePath: string): Promise<string> {
  let handle: FileHandle | undefined;
  try {
    handle = await fs.open(filePath, fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0));
    const info = await handle.stat();
    if (!info.isFile()) fail(`not a regular file: ${filePath}`);

    const digest = createHash("sha256");
    const stream = handle.createReadStream({ autoClose: false });
    for await (const chunk of stream) digest.update(chunk);
    return digest.digest("hex");
  } catch (error) {
    if (error instanceof CliError) throw error;
    fail(`cannot read ${filePath}: ${errorMessage(error)}`);
  } finally {
    await handle?.close();
  }
}

async function readRegularFile(filePath: string): Promise<Buffer> {
  let handle: FileHandle | undefined;
  try {
    handle = await fs.open(filePath, fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0));
    const info = await handle.stat();
    if (!info.isFile()) fail(`not a regular file: ${filePath}`);
    return await handle.readFile();
  } catch (error) {
    if (error instanceof CliError) throw error;
    fail(`cannot read ${filePath}: ${errorMessage(error)}`);
  } finally {
    await handle?.close();
  }
}

function isLineEndingNeutral(relativePath: string): boolean {
  return LINE_ENDING_NEUTRAL_SUFFIXES.some((suffix) => relativePath.endsWith(suffix));
}

function crlfToLf(source: Buffer): Buffer {
  const output = Buffer.allocUnsafe(source.length);
  let length = 0;
  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === CARRIAGE_RETURN && source[index + 1] === LINE_FEED) continue;
    output[length] = source[index];
    length += 1;
  }
  return output.subarray(0, length);
}

function lfToCrlf(source: Buffer): Buffer {
  const output = Buffer.allocUnsafe(source.length * 2);
  let length = 0;
  for (const byte of source) {
    if (byte === LINE_FEED) {
      output[length] = CARRIAGE_RETURN;
      length += 1;
    }
    output[length] = byte;
    length += 1;
  }
  return output.subarray(0, length);
}

function sha256Hex(contents: Buffer): string {
  return createHash("sha256").update(contents).digest("hex");
}

async function digestsOfFile(filePath: string, relativePath: string): Promise<ContentDigests> {
  if (!isLineEndingNeutral(relativePath)) return { canonical: await hashRegularFile(filePath), legacy: [] };

  const bytes = await readRegularFile(filePath);
  const normalized = crlfToLf(bytes);
  return { canonical: sha256Hex(normalized), legacy: [sha256Hex(bytes), sha256Hex(lfToCrlf(normalized))] };
}

async function readManifestSource(filePath: string): Promise<string> {
  let handle: FileHandle | undefined;
  try {
    handle = await fs.open(filePath, fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0));
    const info = await handle.stat();
    if (!info.isFile()) fail(`manifest is not a regular file: ${filePath}`);
    if (info.size > MAX_MANIFEST_BYTES) fail(`manifest exceeds ${MAX_MANIFEST_BYTES} bytes: ${filePath}`);
    return await handle.readFile({ encoding: "utf8" });
  } catch (error) {
    if (error instanceof CliError) throw error;
    fail(`cannot read manifest ${filePath}: ${errorMessage(error)}`);
  } finally {
    await handle?.close();
  }
}

function rejectUnsupportedYamlNodes(node: Node | null | undefined, state: { nodes: number; depth: number }): void {
  if (node === null || node === undefined) return;
  state.nodes += 1;
  if (state.nodes > MAX_YAML_NODES) fail(`manifest exceeds ${MAX_YAML_NODES} YAML nodes`);
  if (state.depth > MAX_YAML_DEPTH) fail(`manifest exceeds YAML nesting depth ${MAX_YAML_DEPTH}`);
  if (isAlias(node)) fail("manifest YAML aliases are not allowed");
  if ("anchor" in node && node.anchor !== undefined) fail("manifest YAML anchors are not allowed");
  if (node.tag !== undefined && !node.tag.startsWith("tag:yaml.org,2002:")) {
    fail(`manifest YAML custom tag is not allowed: ${node.tag}`);
  }

  if (isMap(node)) {
    for (const pair of node.items) {
      state.depth += 1;
      rejectUnsupportedYamlNodes(pair.key, state);
      rejectUnsupportedYamlNodes(pair.value, state);
      state.depth -= 1;
    }
  } else if (isSeq(node)) {
    for (const item of node.items) {
      state.depth += 1;
      rejectUnsupportedYamlNodes(item, state);
      state.depth -= 1;
    }
  }
}

function mapEntries(node: Node | null | undefined, subject: string): Map<string, Node | null> {
  if (!isMap(node)) fail(`${subject} must be a mapping`);
  const result = new Map<string, Node | null>();

  for (const pair of node.items) {
    if (!isScalar(pair.key) || typeof pair.key.value !== "string") fail(`${subject} keys must be strings`);
    if (result.has(pair.key.value)) fail(`${subject} contains duplicate key ${pair.key.value}`);
    result.set(pair.key.value, pair.value ?? null);
  }

  return result;
}

function requireExactKeys(entries: Map<string, Node | null>, required: string[], optional: string[], subject: string): void {
  const allowed = new Set([...required, ...optional]);
  for (const key of entries.keys()) {
    if (!allowed.has(key)) fail(`${subject} contains unsupported key ${key}`);
  }
  for (const key of required) {
    if (!entries.has(key)) fail(`${subject} is missing required key ${key}`);
  }
}

function stringValue(node: Node | null | undefined, subject: string): string {
  if (!isScalar(node) || typeof node.value !== "string") fail(`${subject} must be a string`);
  return node.value;
}

function requireHash(value: string, subject: string): string {
  if (!SHA256_PATTERN.test(value)) fail(`${subject} must be a lowercase 64-character SHA-256 hexadecimal digest`);
  return value;
}

function requireTimestamp(value: string, subject: string): string {
  if (!ISO_TIMESTAMP_PATTERN.test(value) || Number.isNaN(Date.parse(value))) {
    fail(`${subject} must be an ISO 8601 timestamp with a timezone`);
  }
  return value;
}

function requireNonEmpty(value: string, subject: string): string {
  if (value.trim().length === 0) fail(`${subject} must not be empty`);
  return value;
}

function requireFileInventoryPath(value: string, subject: string): string {
  const parts = validateRelativePath(value, subject);
  if (parts.includes(TEMPLATE_DIRECTORY)) {
    fail(`${subject} is a template asset; use templates[] instead`);
  }
  if (value === INDEX_PATH) fail(`${subject} must not be ${INDEX_PATH}; it is covered by memory_index_sha256`);
  if (value !== MEMORY_MAP_PATH && !value.endsWith(".md")) {
    fail(`${subject} must name a Markdown note or ${MEMORY_MAP_PATH}`);
  }
  return value;
}

function requireTemplateInventoryPath(value: string, subject: string): string {
  const parts = validateRelativePath(value, subject);
  if (parts[0] !== TEMPLATE_DIRECTORY || !value.endsWith(".md.tpl")) {
    fail(`${subject} must be a .md.tpl file below ${TEMPLATE_DIRECTORY}/`);
  }
  if (parts.slice(1).some((part) => part === "_deprecated" || part === "memory-architect" || part === "assets")) {
    fail(`${subject} must not be inside an excluded directory`);
  }
  return value;
}

function parseFileReceipt(node: Node | null | undefined, index: number): FileReceipt {
  const subject = `files[${index}]`;
  const entries = mapEntries(node, subject);
  requireExactKeys(entries, ["path", "sha256", "updated_at", "updated_by"], [], subject);
  return {
    path: requireFileInventoryPath(stringValue(entries.get("path"), `${subject}.path`), `${subject}.path`),
    sha256: requireHash(stringValue(entries.get("sha256"), `${subject}.sha256`), `${subject}.sha256`),
    updated_at: requireTimestamp(stringValue(entries.get("updated_at"), `${subject}.updated_at`), `${subject}.updated_at`),
    updated_by: requireNonEmpty(stringValue(entries.get("updated_by"), `${subject}.updated_by`), `${subject}.updated_by`),
  };
}

function parseTemplateReceipt(node: Node | null | undefined, index: number): TemplateReceipt {
  const subject = `templates[${index}]`;
  const entries = mapEntries(node, subject);
  requireExactKeys(entries, ["path", "sha256", "source_version"], [], subject);
  return {
    path: requireTemplateInventoryPath(stringValue(entries.get("path"), `${subject}.path`), `${subject}.path`),
    sha256: requireHash(stringValue(entries.get("sha256"), `${subject}.sha256`), `${subject}.sha256`),
    source_version: requireNonEmpty(stringValue(entries.get("source_version"), `${subject}.source_version`), `${subject}.source_version`),
  };
}

function parseReceiptSequence<T>(node: Node | null | undefined, subject: string, parseReceipt: (item: Node | null | undefined, index: number) => T): T[] {
  if (!isSeq(node)) fail(`${subject} must be a sequence`);
  return node.items.map((item, index) => parseReceipt(item, index));
}

async function readManifest(manifestPath: string): Promise<Manifest> {
  const source = await readManifestSource(manifestPath);
  let document;
  try {
    document = parseDocument(source, YAML_PARSE_OPTIONS);
  } catch (error) {
    fail(`failed to parse manifest ${manifestPath}: ${errorMessage(error)}`);
  }

  if (document.errors.length > 0 || document.warnings.length > 0) {
    const diagnostics = [...document.errors, ...document.warnings].map((diagnostic) => diagnostic.message).join("; ");
    fail(`failed to parse manifest ${manifestPath}: ${diagnostics}`);
  }

  rejectUnsupportedYamlNodes(document.contents, { nodes: 0, depth: 0 });
  const entries = mapEntries(document.contents, "manifest");
  requireExactKeys(entries, ["version", "generated_at", "memory_index_sha256", "files"], ["templates"], "manifest");

  const version = stringValue(entries.get("version"), "manifest.version");
  if (version !== MANIFEST_VERSION) fail(`manifest.version must be ${MANIFEST_VERSION}`);

  const manifest: Manifest = {
    generatedAt: requireTimestamp(stringValue(entries.get("generated_at"), "manifest.generated_at"), "manifest.generated_at"),
    memoryIndexSha256: requireHash(
      stringValue(entries.get("memory_index_sha256"), "manifest.memory_index_sha256"),
      "manifest.memory_index_sha256",
    ),
    files: parseReceiptSequence(entries.get("files"), "manifest.files", parseFileReceipt),
    templates: entries.has("templates")
      ? parseReceiptSequence(entries.get("templates"), "manifest.templates", parseTemplateReceipt)
      : [],
  };

  const paths = new Set<string>();
  for (const receipt of [...manifest.files, ...manifest.templates]) {
    if (paths.has(receipt.path)) fail(`manifest contains duplicate receipt path ${receipt.path}`);
    paths.add(receipt.path);
  }

  return manifest;
}


async function scanFiles(
  memoryRoot: string,
  startingRelativePath: string,
  includeFile: (relativePath: string) => boolean,
): Promise<string[]> {
  const found: string[] = [];
  const pending: Array<{ path: string; relativePath: string }> = [
    { path: startingRelativePath === "" ? memoryRoot : join(memoryRoot, ...startingRelativePath.split("/")), relativePath: startingRelativePath },
  ];
  let visitedEntries = 0;

  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) break;

    let entries: Dirent[];
    try {
      entries = await fs.readdir(current.path, { withFileTypes: true });
    } catch (error) {
      fail(`cannot read directory ${current.path}: ${errorMessage(error)}`);
    }

    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      visitedEntries += 1;
      if (visitedEntries > MAX_INVENTORY_ENTRIES) fail(`memory inventory exceeds ${MAX_INVENTORY_ENTRIES} entries`);

      const absolutePath = join(current.path, entry.name);
      const relativePath = current.relativePath === "" ? entry.name : `${current.relativePath}/${entry.name}`;
      const info = await lstatOptional(absolutePath);
      if (info === undefined) fail(`memory inventory entry disappeared while scanning: ${absolutePath}`);
      // Vault state is skipped whole, even when the directory itself is a symlink.
      if (VAULT_STATE_DIRECTORY_NAMES.has(entry.name) && (info.isDirectory() || info.isSymbolicLink())) continue;
      if (info.isSymbolicLink()) await rejectSymlink(absolutePath, memoryRoot);

      if (info.isDirectory()) {
        requireContained(memoryRoot, absolutePath, "memory inventory directory");
        if (EXCLUDED_DIRECTORY_NAMES[entry.name] !== true) pending.push({ path: absolutePath, relativePath });
        continue;
      }
      if (info.isFile()) {
        if (includeFile(relativePath)) found.push(relativePath);
        continue;
      }
      fail(`unsupported filesystem entry in memory inventory: ${absolutePath}`);
    }
  }

  return found.sort();
}

async function scanManifestFiles(memoryRoot: string): Promise<string[]> {
  return scanFiles(memoryRoot, "", (relativePath) => {
    if (relativePath === INDEX_PATH || relativePath === CHANGELOG_PATH || relativePath === MEMORY_MAP_PATH) return false;
    return relativePath.endsWith(".md");
  });
}

async function scanTemplateFiles(memoryRoot: string): Promise<string[]> {
  const templateRoot = await inspectContainedTarget(memoryRoot, TEMPLATE_DIRECTORY, "template directory");
  if (templateRoot.kind === "missing") return [];
  if (templateRoot.kind !== "non-file") fail(`template directory is not a directory: ${join(memoryRoot, TEMPLATE_DIRECTORY)}`);

  const templateInfo = await lstatOptional(join(memoryRoot, TEMPLATE_DIRECTORY));
  if (templateInfo === undefined || !templateInfo.isDirectory()) {
    fail(`template directory is not a directory: ${join(memoryRoot, TEMPLATE_DIRECTORY)}`);
  }
  return scanFiles(memoryRoot, TEMPLATE_DIRECTORY, (relativePath) => relativePath.endsWith(".md.tpl"));
}

async function digestsOfContainedFile(memoryRoot: string, relativePath: string, subject: string): Promise<ContentDigests | undefined> {
  const target = await inspectContainedTarget(memoryRoot, relativePath, subject);
  if (target.kind !== "file") return undefined;
  return digestsOfFile(target.path, relativePath);
}


async function validate(memoryRootArgument: string, manifestRelativePath: string, allowExternalRoot: boolean): Promise<void> {
  const memoryRoot = await resolveMemoryRoot(memoryRootArgument, allowExternalRoot);
  const manifestTarget = await inspectContainedTarget(memoryRoot, manifestRelativePath, "manifest path");
  if (manifestTarget.kind !== "file") fail(`manifest not found: ${join(memoryRoot, ...validateRelativePath(manifestRelativePath, "manifest path"))}`);

  const manifest = await readManifest(manifestTarget.path);
  // Skills loop over these lists and pass each path to a shell command, where double
  // quotes leave the forbidden characters active. Such a path is only ever reported,
  // masked, so reads keep working and no loop can reach it.
  const unsafePaths = new Set<string>();
  const isShellSafe = (relativePath: string): boolean => {
    if (!hasForbiddenLocationCharacter(relativePath)) return true;
    unsafePaths.add(displayMemoryPath(relativePath));
    return false;
  };
  const diskFiles = new Set((await scanManifestFiles(memoryRoot)).filter(isShellSafe));
  const diskTemplates = new Set((await scanTemplateFiles(memoryRoot)).filter(isShellSafe));
  const fileReceipts = manifest.files.filter((receipt) => isShellSafe(receipt.path));
  const templateReceipts = manifest.templates.filter((receipt) => isShellSafe(receipt.path));
  const manifestPaths = new Set(fileReceipts.map((receipt) => receipt.path));
  const templatePaths = new Set(templateReceipts.map((receipt) => receipt.path));

  const mismatches: HashMismatch[] = [];
  const missingFromDisk: string[] = [];
  const legacyReceipts: string[] = [];
  let verifiedCount = 0;

  // A receipt from an older runtime proves the same content, so it counts as verified
  // and is only listed for an optional re-baseline.
  const matchesReceipt = (relativePath: string, recorded: string, digests: ContentDigests): boolean => {
    if (recorded === digests.canonical) return true;
    if (!digests.legacy.includes(recorded)) return false;
    legacyReceipts.push(relativePath);
    return true;
  };

  for (const receipt of [...fileReceipts].sort((left, right) => left.path.localeCompare(right.path))) {
    const digests = await digestsOfContainedFile(memoryRoot, receipt.path, `manifest file ${receipt.path}`);
    if (digests === undefined) {
      missingFromDisk.push(receipt.path);
    } else if (matchesReceipt(receipt.path, receipt.sha256, digests)) {
      verifiedCount += 1;
    } else {
      mismatches.push({ path: receipt.path, expected: receipt.sha256, actual: digests.canonical });
    }
  }

  const indexDigests = await digestsOfContainedFile(memoryRoot, INDEX_PATH, "memory index");
  const indexMismatch = indexDigests === undefined || !matchesReceipt(INDEX_PATH, manifest.memoryIndexSha256, indexDigests);

  const templateMismatches: HashMismatch[] = [];
  for (const receipt of [...templateReceipts].sort((left, right) => left.path.localeCompare(right.path))) {
    const digests = await digestsOfContainedFile(memoryRoot, receipt.path, `template ${receipt.path}`);
    if (digests === undefined || !matchesReceipt(receipt.path, receipt.sha256, digests)) {
      templateMismatches.push({ path: receipt.path, expected: receipt.sha256, actual: digests?.canonical ?? null });
    }
  }
  for (const relativePath of [...diskTemplates].sort((left, right) => left.localeCompare(right))) {
    if (templatePaths.has(relativePath)) continue;
    const digests = await digestsOfContainedFile(memoryRoot, relativePath, `template ${relativePath}`);
    if (digests === undefined) fail(`template disappeared while validating: ${relativePath}`);
    templateMismatches.push({ path: relativePath, expected: null, actual: digests.canonical });
  }

  const result = {
    mismatches: mismatches.sort((left, right) => left.path.localeCompare(right.path)),
    missing_from_manifest: [...diskFiles].filter((relativePath) => !manifestPaths.has(relativePath)).sort((left, right) => left.localeCompare(right)),
    missing_from_disk: missingFromDisk.sort((left, right) => left.localeCompare(right)),
    verified_count: verifiedCount,
    index_mismatch: indexMismatch,
    templates_mismatches: templateMismatches.sort((left, right) => left.path.localeCompare(right.path)),
    unsafe_paths: [...unsafePaths].sort((left, right) => left.localeCompare(right)),
    legacy_receipts: legacyReceipts.sort((left, right) => left.localeCompare(right)),
  };
  console.log(JSON.stringify(result, null, 2));
}

async function hash(memoryRootArgument: string, relativePath: string, allowExternalRoot: boolean, raw: boolean): Promise<void> {
  const memoryRoot = await resolveMemoryRoot(memoryRootArgument, allowExternalRoot);
  const target = await inspectContainedTarget(memoryRoot, relativePath, "hash path");
  if (target.kind !== "file") fail(`file not found: ${join(memoryRoot, ...validateRelativePath(relativePath, "hash path"))}`);
  console.log(raw ? await hashRegularFile(target.path) : (await digestsOfFile(target.path, relativePath)).canonical);
}

type ReaderOnUnavailable = (typeof READER_ON_UNAVAILABLE)[number];

type ReaderConfig =
  | { backend: "file"; invalid: boolean }
  | { backend: "obsidian-cli"; invalid: false; vault: string; onUnavailable: ReaderOnUnavailable };

type StatusReport = {
  status: "ready" | "uninitialized" | "error";
  root: string | null;
  memory_path: string;
  external: boolean;
  reader: ReaderConfig["backend"];
  reader_fallback: "none" | "config-invalid";
  // Present only for the opt-in CLI reader, so a file reader's report never changes.
  reader_cli?: { vault: string; on_unavailable: ReaderOnUnavailable; workspace: string };
  binding_coverage: string;
  domains: string;
  constitution: "present" | "absent";
  warnings: string[];
  error: string | null;
  // Remediation selector for `external-not-allowed`; null for every other outcome.
  hint: string | null;
};

type RawConfig =
  | { invalid: true; displayPath: string }
  | { invalid: false; displayPath: string; memoryPath: string | undefined; allowExternal: boolean; reader: ReaderConfig };

const FILE_READER: ReaderConfig = { backend: "file", invalid: false };
const INVALID_READER: ReaderConfig = { backend: "file", invalid: true };

function isReaderOnUnavailable(value: unknown): value is ReaderOnUnavailable {
  return (READER_ON_UNAVAILABLE as readonly unknown[]).includes(value);
}

// A malformed reader must never block memory: the reader is an optional nomination
// aid, so it degrades to the file reader with a warning instead of `config-invalid`.
function parseReaderConfig(reader: unknown): ReaderConfig {
  if (reader === undefined) return FILE_READER;
  if (typeof reader !== "object" || reader === null || Array.isArray(reader)) return INVALID_READER;
  const { backend, vault, onUnavailable } = reader as Record<string, unknown>;
  if (backend === "file") return FILE_READER;
  if (backend === undefined) return vault === undefined && onUnavailable === undefined ? FILE_READER : INVALID_READER;
  if (backend !== "obsidian-cli") return INVALID_READER;
  if (typeof vault !== "string" || !READER_VAULT_PATTERN.test(vault)) return INVALID_READER;
  const policy = onUnavailable === undefined ? "ask" : onUnavailable;
  if (!isReaderOnUnavailable(policy)) return INVALID_READER;
  return { backend: "obsidian-cli", invalid: false, vault, onUnavailable: policy };
}

export function hasForbiddenLocationCharacter(value: string, platform: string = process.platform): boolean {
  return FORBIDDEN_LOCATION_CHARACTERS.test(value) || (platform !== "win32" && value.includes("\\"));
}
function displayMemoryPath(value: string): string {
  return value.replace(new RegExp(FORBIDDEN_MEMORY_PATH_CHARACTERS.source, "g"), "?");
}

// Reads `.specify/.specify.json` without schema coupling: only the keys this
// runtime needs are inspected, and any structural surprise is `config-invalid`.
async function readRawConfig(workspaceRoot: string): Promise<RawConfig> {
  const configPath = join(workspaceRoot, ...CONFIG_RELATIVE_PATH);
  const info = await lstatOptional(configPath);
  const absent: RawConfig = {
    invalid: false,
    displayPath: DEFAULT_MEMORY_PATH,
    memoryPath: undefined,
    allowExternal: false,
    reader: FILE_READER,
  };
  if (info === undefined) return absent;

  const invalid: RawConfig = { invalid: true, displayPath: DEFAULT_MEMORY_PATH };
  if (!info.isFile() || info.size > MAX_CONFIG_BYTES) return invalid;

  let parsed: unknown;
  try {
    parsed = JSON.parse(await fs.readFile(configPath, "utf8"));
  } catch {
    return invalid;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return invalid;

  const memory = (parsed as Record<string, unknown>).memory;
  if (memory === undefined) return absent;
  if (typeof memory !== "object" || memory === null || Array.isArray(memory)) return invalid;

  const { path, allowExternal, reader } = memory as Record<string, unknown>;
  let memoryPath: string | undefined;
  let displayPath = DEFAULT_MEMORY_PATH;
  if (path !== undefined) {
    if (typeof path !== "string" || path.trim().length === 0) return invalid;
    displayPath = displayMemoryPath(path);
    if (FORBIDDEN_MEMORY_PATH_CHARACTERS.test(path)) return { invalid: true, displayPath };
    memoryPath = path;
  }
  if (allowExternal !== undefined && typeof allowExternal !== "boolean") return { invalid: true, displayPath };

  return { invalid: false, displayPath, memoryPath, allowExternal: allowExternal === true, reader: parseReaderConfig(reader) };
}

// A linked worktree shares the repository's main worktree; a plain checkout or a
// submodule (whose first listed worktree is itself) keeps its own root.
async function mainWorktreeRoot(workspaceRoot: string): Promise<string> {
  const gitEntry = await lstatOptional(join(workspaceRoot, ".git"));
  if (gitEntry === undefined || !gitEntry.isFile()) return workspaceRoot;

  try {
    const { stdout } = await execFileAsync("git", ["-C", workspaceRoot, "worktree", "list", "--porcelain"], {
      encoding: "utf8",
      timeout: 10_000,
    });
    const lines = (stdout.split(/\r?\n\r?\n/)[0] ?? "").split(/\r?\n/);
    if (lines.includes("bare")) return workspaceRoot;
    const pathLine = lines.find((line) => line.startsWith("worktree "));
    if (pathLine === undefined) return workspaceRoot;
    return await fs.realpath(pathLine.slice("worktree ".length));
  } catch {
    return workspaceRoot;
  }
}

// Relative `memory.path` values that leave the main worktree (for example
// `../team-memory`) resolve from the main worktree so every worktree of a
// repository reaches the same root. Paths that stay inside the repository keep
// resolving in the current worktree, where the branch's own memory lives.
async function configuredRootPath(workspaceRoot: string, memoryPath: string): Promise<string> {
  if (isAbsolute(memoryPath)) return resolve(memoryPath);
  const base = await mainWorktreeRoot(workspaceRoot);
  const viaMainWorktree = resolve(base, memoryPath);
  return isContained(base, viaMainWorktree) ? resolve(workspaceRoot, memoryPath) : viaMainWorktree;
}

async function isDirectory(candidate: string): Promise<boolean> {
  try {
    return (await fs.stat(candidate)).isDirectory();
  } catch (error) {
    if (errorCode(error) === "ENOENT" || errorCode(error) === "ENOTDIR") return false;
    fail(`cannot inspect ${candidate}: ${errorMessage(error)}`);
  }
}

async function readContainedText(memoryRoot: string, relativePath: string, maxBytes: number): Promise<string | undefined> {
  const target = await inspectContainedTarget(memoryRoot, relativePath, relativePath);
  if (target.kind !== "file") return undefined;
  let handle: FileHandle | undefined;
  try {
    handle = await fs.open(target.path, fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0));
    const info = await handle.stat();
    if (!info.isFile() || info.size > maxBytes) return undefined;
    return await handle.readFile({ encoding: "utf8" });
  } catch {
    return undefined;
  } finally {
    await handle?.close();
  }
}

function parseBindingCoverage(indexSource: string): string {
  const match = COVERAGE_PATTERN.exec(indexSource);
  if (match === null) return "unknown";
  const covered = Number(match[1]);
  const total = Number(match[2]);
  if (!Number.isSafeInteger(covered) || !Number.isSafeInteger(total) || covered > total) return "unknown";
  return `${covered} of ${total} typed files`;
}

function parseDomainMap(indexSource: string): string {
  const lines = indexSource.split(/\r?\n/);
  const headingIndex = lines.findIndex((line) => line.trim() === "## Domain Map");
  if (headingIndex < 0) return "unknown";

  const domains: string[] = [];
  let rowCount = 0;
  let inRows = false;
  for (const line of lines.slice(headingIndex + 1)) {
    if (line.startsWith("#")) break;
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    if (!inRows) {
      // The table header precedes the `|---|---|` separator; rows follow it.
      inRows = /^\|[\s:|-]+$/.test(trimmed) && trimmed.includes("-");
      continue;
    }
    const name = (trimmed.slice(1).split("|")[0] ?? "").trim().replace(/^`|`$/g, "");
    if (name.startsWith("_(")) continue; // empty-table placeholder row
    rowCount += 1;
    if (DOMAIN_NAME_PATTERN.test(name) && !domains.includes(name)) domains.push(name);
  }
  if (domains.length > 0) return domains.join(", ");
  // Rows exist but none names a domain: the table is not understood, so do not claim "none".
  return rowCount === 0 ? "none" : "unknown";
}

async function isRegularFileBelow(root: string, relativePath: string): Promise<boolean> {
  try {
    return (await inspectContainedTarget(root, relativePath, relativePath)).kind === "file";
  } catch (error) {
    if (error instanceof CliError) return false;
    throw error;
  }
}

async function resolveStatus(explicitRoot: string | undefined, allowFlag: boolean): Promise<StatusReport> {
  const workspaceRoot = await discoverWorkspaceRoot();
  const config = await readRawConfig(workspaceRoot);
  const configuredPath = config.invalid ? undefined : config.memoryPath;
  const warnings: string[] = configuredPath !== undefined && isAbsolute(configuredPath) ? ["absolute-path"] : [];
  const reader: ReaderConfig = config.invalid ? FILE_READER : config.reader;
  if (reader.invalid) warnings.push("reader-config-invalid");
  const base: StatusReport = {
    status: "error",
    root: null,
    memory_path: config.displayPath,
    external: false,
    reader: reader.backend,
    reader_fallback: reader.invalid ? "config-invalid" : "none",
    ...(reader.backend === "obsidian-cli"
      ? { reader_cli: { vault: reader.vault, on_unavailable: reader.onUnavailable, workspace: workspaceRoot } }
      : {}),
    binding_coverage: "n/a",
    domains: "n/a",
    constitution: "absent",
    warnings,
    error: null,
    hint: null,
  };
  const failure = (code: string, extra: Partial<StatusReport> = {}): StatusReport => ({ ...base, ...extra, error: code });

  if (config.invalid) return failure("config-invalid");
  if (explicitRoot !== undefined && explicitRoot.trim().length === 0) return failure("config-invalid");

  let lexicalRoot: string;
  let freshInitRoot = false;
  if (explicitRoot !== undefined) {
    lexicalRoot = resolve(workspaceRoot, explicitRoot);
  } else if (configuredPath !== undefined) {
    lexicalRoot = await configuredRootPath(workspaceRoot, configuredPath);
  } else {
    const existing: string[] = [];
    for (const candidate of [DEFAULT_MEMORY_PATH, FALLBACK_MEMORY_PATH]) {
      const candidatePath = join(workspaceRoot, ...candidate.split("/"));
      if (await isDirectory(candidatePath)) existing.push(candidatePath);
    }
    if (existing.length > 1) return failure("ambiguous-default");
    if (existing.length === 1) {
      lexicalRoot = existing[0];
    } else {
      freshInitRoot = true;
      const specifyPresent = (await lstatOptional(join(workspaceRoot, ".specify"))) !== undefined;
      lexicalRoot = join(workspaceRoot, ...(specifyPresent ? DEFAULT_MEMORY_PATH : FALLBACK_MEMORY_PATH).split("/"));
    }
  }

  const canonicalRoot = await realpathFromNearestExisting(lexicalRoot);
  // `memory.path` was screened above with the strict set; the resolved locations are
  // later placed inside double quotes in shell commands, so they get the narrower
  // location set (a symlink target, directory name, or explicit root can carry them).
  if (hasForbiddenLocationCharacter(canonicalRoot) || hasForbiddenLocationCharacter(workspaceRoot)) {
    return failure("containment");
  }
  const lexicallyInside = await isLexicallyInWorkspace(workspaceRoot, lexicalRoot);
  const external = !(lexicallyInside && isContained(workspaceRoot, canonicalRoot));
  // A root equal to, or above, the workspace is never a memory root, and neither is any
  // filesystem root: one is its own parent. On Windows a root on another drive, such as
  // D:\ for a workspace on C:, does not contain the workspace, so only the second test
  // refuses it.
  if (isContained(canonicalRoot, workspaceRoot) || dirname(canonicalRoot) === canonicalRoot) {
    return failure("containment", { external });
  }

  // External roots need the per-invocation flag, or `allowExternal: true` for the
  // root that `memory.path` itself names (never for an unrelated explicit root).
  if (external && !allowFlag) {
    let permittedByConfig = false;
    if (config.allowExternal && configuredPath !== undefined) {
      const configCanonical = await realpathFromNearestExisting(await configuredRootPath(workspaceRoot, configuredPath));
      permittedByConfig = configCanonical === canonicalRoot;
    }
    if (!permittedByConfig) {
      if (lexicallyInside) return failure("containment", { external });
      const hint = config.allowExternal && configuredPath !== undefined ? "explicit-root-differs" : "enable-allow-external";
      return failure("external-not-allowed", { external, hint });
    }
  }

  // Permission checks passed: report the session root even when it does not exist yet
  // so initialization can create it.
  if (!freshInitRoot && !(await isDirectory(lexicalRoot))) {
    return failure("root-missing", { root: canonicalRoot, external });
  }

  const result: StatusReport = { ...base, root: canonicalRoot, external };
  const legacyRoot = await realpathFromNearestExisting(join(workspaceRoot, ...DEFAULT_MEMORY_PATH.split("/")));
  if (await isRegularFileBelow(canonicalRoot, CONSTITUTION_PATH)) result.constitution = "present";
  if (canonicalRoot !== legacyRoot && (await isRegularFileBelow(legacyRoot, CONSTITUTION_PATH))) {
    result.warnings = [...warnings, "legacy-constitution"];
  }

  if (freshInitRoot) return { ...result, status: "uninitialized" };

  let hasIndex: boolean;
  let hasManifest: boolean;
  try {
    hasIndex = (await inspectContainedTarget(canonicalRoot, INDEX_PATH, "memory index")).kind === "file";
    hasManifest = (await inspectContainedTarget(canonicalRoot, DEFAULT_MANIFEST_PATH, "memory manifest")).kind === "file";
  } catch (error) {
    if (error instanceof CliError) return failure("containment", { external, warnings: result.warnings });
    throw error;
  }
  if (!hasIndex && !hasManifest) return { ...result, status: "uninitialized" };
  if (hasIndex !== hasManifest) return failure("memory-incomplete", { root: canonicalRoot, external, warnings: result.warnings });

  const indexSource = await readContainedText(canonicalRoot, INDEX_PATH, MAX_INDEX_BYTES);
  return {
    ...result,
    status: "ready",
    binding_coverage: indexSource === undefined ? "unknown" : parseBindingCoverage(indexSource),
    domains: indexSource === undefined ? "unknown" : parseDomainMap(indexSource),
  };
}

async function resolveCommand(explicitRoot: string | undefined, allowFlag: boolean): Promise<void> {
  console.log(JSON.stringify(await resolveStatus(explicitRoot, allowFlag), null, 2));
}

type RankRequest = {
  terms: string[];
  candidates: string[] | undefined;
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

// Terms come from untrusted text, so they travel on stdin only and no error repeats them.
async function readRankRequest(): Promise<RankRequest> {
  if (process.stdin.isTTY) fail("rank reads its JSON request from stdin");

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > MAX_RANK_INPUT_BYTES) fail(`rank input exceeds ${MAX_RANK_INPUT_BYTES} bytes`);
    chunks.push(chunk);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    fail("rank input is not valid JSON");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) fail("rank input must be a JSON object");

  const { terms, candidates, ...unknownKeys } = parsed as Record<string, unknown>;
  if (Object.keys(unknownKeys).length > 0) fail("rank input accepts only terms and candidates");
  if (!isStringArray(terms) || terms.length === 0) fail("rank input needs a non-empty terms array of strings");
  if (candidates !== undefined && !isStringArray(candidates)) fail("rank input candidates must be an array of strings");
  return { terms, candidates };
}

function scalarText(node: unknown): string | undefined {
  if (!isScalar(node) || node.value === null || node.value === undefined) return undefined;
  return String(node.value);
}

// A malformed block is no identity rather than a failure: the note still ranks by path
// and body. Aliases are never followed, so only literal scalars can name a note.
function readNoteIdentity(text: string): NoteIdentity {
  const identity: NoteIdentity = { aliases: [] };
  if (!text.startsWith("---\n")) return identity;
  const closing = /\n---[ \t]*(?:\n|$)/.exec(text.slice(3, MAX_FRONTMATTER_CHARACTERS));
  if (closing === null) return identity;

  let document;
  try {
    document = parseDocument(text.slice(3, 3 + closing.index), YAML_PARSE_OPTIONS);
  } catch {
    return identity;
  }
  if (document.errors.length > 0 || !isMap(document.contents)) return identity;

  for (const pair of document.contents.items) {
    const key = isScalar(pair.key) ? pair.key.value : undefined;
    if (key === "id") identity.id = scalarText(pair.value);
    if (key === "title") identity.title = scalarText(pair.value);
    if (key === "aliases") {
      const values = isSeq(pair.value) ? pair.value.items : [pair.value];
      identity.aliases = values.map(scalarText).filter((value): value is string => value !== undefined);
    }
  }
  return identity;
}

async function readRankableNote(memoryRoot: string, relativePath: string): Promise<RankableNote> {
  const bytes = await readRegularFile(join(memoryRoot, ...relativePath.split("/")));
  const text = crlfToLf(bytes).toString("utf8");
  return { path: relativePath, text, identity: readNoteIdentity(text) };
}

function isWithinScopes(relativePath: string, scopes: string[]): boolean {
  if (scopes.length === 0) return true;
  const path = relativePath.normalize("NFC");
  return scopes.some((scope) => {
    const prefix = scope.normalize("NFC");
    return path === prefix || path.startsWith(`${prefix}/`);
  });
}

async function rank(memoryRootArgument: string, allowExternalRoot: boolean, scopes: string[]): Promise<void> {
  const request = await readRankRequest();
  const memoryRoot = await resolveMemoryRoot(memoryRootArgument, allowExternalRoot);
  const inventory = await scanFiles(memoryRoot, "", (relativePath) => relativePath.endsWith(".md"));

  // Results reach shell commands, so an active name is only reported, masked, as in validate.
  const safePaths: string[] = [];
  const unsafePaths = new Set<string>();
  for (const relativePath of inventory) {
    if (hasForbiddenLocationCharacter(relativePath)) unsafePaths.add(displayMemoryPath(relativePath));
    else safePaths.push(relativePath);
  }

  // Candidates only narrow the inventory, so containment and exclusions have one source.
  let nominated = safePaths;
  let rejectedCandidates = 0;
  if (request.candidates !== undefined) {
    const diskPathByNormalForm = new Map(safePaths.map((relativePath) => [relativePath.normalize("NFC"), relativePath]));
    const accepted = new Set<string>();
    for (const candidate of request.candidates) {
      const diskPath = diskPathByNormalForm.get(candidate.normalize("NFC"));
      if (diskPath === undefined) rejectedCandidates += 1;
      else accepted.add(diskPath);
    }
    nominated = [...accepted];
  }

  const notes: RankableNote[] = [];
  for (const relativePath of nominated) {
    if (isWithinScopes(relativePath, scopes)) notes.push(await readRankableNote(memoryRoot, relativePath));
  }

  const { total, selected, omitted } = rankNotes(request.terms, notes);
  const result = {
    total,
    selected,
    omitted,
    rejected_candidates: rejectedCandidates,
    unsafe_paths: [...unsafePaths].sort((left, right) => left.localeCompare(right)),
  };
  console.log(JSON.stringify(result, null, 2));
}

async function printTerm(): Promise<void> {
  const { terms, candidates } = await readRankRequest();
  if (terms.length !== 1 || candidates !== undefined) fail("rank --print-term needs exactly one term and no candidates");
  console.log(JSON.stringify({ term: printableTerm(terms[0]) }));
}

async function main(): Promise<void> {
  if (Number(process.versions.node.split(".")[0]) < 18) fail("Node.js >=18 is required");
  const invocation = parseInvocation(process.argv.slice(2));
  if (invocation.command === "hash") {
    await hash(invocation.memoryRootArgument, invocation.relativePath, invocation.allowExternalRoot, invocation.raw);
  } else if (invocation.command === "validate") {
    await validate(invocation.memoryRootArgument, invocation.manifestRelativePath, invocation.allowExternalRoot);
  } else if (invocation.command === "rank") {
    await rank(invocation.memoryRootArgument, invocation.allowExternalRoot, invocation.scopes);
  } else if (invocation.command === "print-term") {
    await printTerm();
  } else {
    await resolveCommand(invocation.memoryRootArgument, invocation.allowExternalRoot);
  }
}

// Importing the bundle (tests of the pure helpers) must not run the CLI.
if (typeof require !== "undefined" && require.main === module) {
  void main().catch((error: unknown) => {
    console.error(`ERROR: ${errorMessage(error)}`);
    process.exitCode = 1;
  });
}
