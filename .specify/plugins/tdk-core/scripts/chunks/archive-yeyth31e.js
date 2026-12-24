import {
  $parse
} from "./archive-1tx9m5kt.js";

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
function readParallelSafety(metadata) {
  const rawSafe = metadata["parallel_safe"];
  const rawReason = metadata["parallel_reason"];
  const errors = [];
  let parallelSafe = null;
  if (rawSafe === "auto" || rawSafe === "never") {
    parallelSafe = rawSafe;
  } else if (rawSafe !== undefined) {
    errors.push(`Unknown parallel_safe: ${String(rawSafe)}; expected auto or never`);
  }
  const reasonPresent = rawReason !== undefined;
  const parallelReason = typeof rawReason === "string" && rawReason.trim().length > 0 ? rawReason : null;
  const reasonValid = parallelReason !== null;
  if (reasonPresent && !reasonValid) {
    errors.push("parallel_reason must be a non-empty string");
  } else if (parallelSafe === "never" && !reasonPresent) {
    errors.push("parallel_safe: never requires a parallel_reason");
  } else if (parallelSafe === "auto" && reasonPresent) {
    errors.push("parallel_safe: auto must not carry a parallel_reason");
  } else if (parallelSafe === null && rawSafe === undefined && reasonPresent) {
    errors.push("parallel_reason present without parallel_safe");
  }
  return { parallelSafe, parallelReason, errors };
}

export { readPhaseFrontmatter, readParallelSafety };
