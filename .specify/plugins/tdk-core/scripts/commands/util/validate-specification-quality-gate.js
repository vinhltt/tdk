import {
  Command
} from "../../chunks/archive-9bfxwfw1.js";
import"../../chunks/archive-s5btvtqv.js";
import"../../chunks/archive-mhg8t2za.js";
import {
  validateSpecificationQualityGate
} from "../../chunks/archive-t5qksaf6.js";
import"../../chunks/archive-xgrrnbgp.js";
import {
  writeAgentJson
} from "../../chunks/archive-72qhnr8f.js";
import"../../chunks/archive-g3aphvrc.js";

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
