import {
  Command
} from "../../chunks/archive-rbv83yyc.js";
import"../../chunks/archive-2k52a43r.js";
import"../../chunks/archive-1tx9m5kt.js";
import {
  validateSpecificationQualityGate
} from "../../chunks/archive-t5qksaf6.js";
import {
  writeAgentJson
} from "../../chunks/archive-h6609yaf.js";
import"../../chunks/archive-qebgmd4t.js";

// .specify/scripts/ts/src/commands/util/validate-specification-quality-gate.ts
import { existsSync, readFileSync } from "node:fs";
var program = new Command().name("validate-specification-quality-gate").description("Validate the Specification Quality Gate in spec.md").argument("<spec-path>", "Path to spec.md").option("--legacy-checklist <path>", "Legacy checklists/requirements.md fallback path").option("--json", "Output compact JSON", false).action((specPath, options) => {
  let markdown;
  try {
    markdown = readFileSync(specPath, "utf-8");
  } catch {
    process.stderr.write(`ERROR: Cannot read spec: ${specPath}
`);
    process.exitCode = 1;
    return;
  }
  const result = validateSpecificationQualityGate(markdown, {
    legacyChecklistExists: options.legacyChecklist ? existsSync(options.legacyChecklist) : false
  });
  if (options.json) {
    writeAgentJson(result);
  } else {
    process.stdout.write(`${result.allowed ? "PASS" : "BLOCKED"}: ${result.mode}
`);
    for (const warning of result.warnings)
      process.stderr.write(`WARNING: ${warning}
`);
    for (const error of result.errors)
      process.stderr.write(`ERROR: ${error}
`);
  }
  if (!result.allowed)
    process.exitCode = 1;
});
program.parse();
