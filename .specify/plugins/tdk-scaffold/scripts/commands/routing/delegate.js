import {
  __require,
  Command,
  findConfigFile,
  RoutingProposalError,
  validateRoutingProposal,
  DelegateRoutingError,
  resolveDelegateRoutingPath,
  parseDelegateRouting,
  checkDelegateRouting,
  diffRoutingProposal,
  registerRoutingProposal,
  verifyRoutingProposal,
  routingApprovalDigest,
  formatAgentJson,
  writeAgentJson,
  writeStderrLine,
  loadFeatureEnv
} from "../../chunks/delegate-cwxtqvh1.js";

// .specify/scripts/ts/src/commands/routing/delegate.ts
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
var TEMPLATE_HELP = "routing template used when the project has no templates/plan/delegate-routing-template.tpl override";
var LEGACY_ROUTING_WARNING = "Legacy routing file detected; rename to delegate-routing.md and migrate @agent syntax";
function projectRootFrom(options) {
  return resolve(options.projectRoot ?? process.cwd());
}
function fail(message) {
  writeStderrLine(`Error: ${message}`);
  process.exit(1);
}
function writeFailedPayload(payload) {
  process.stdout.write(formatAgentJson({ ok: false, ...payload }));
  process.exit(1);
}
function handleActionError(error) {
  if (error instanceof DelegateRoutingError || error instanceof RoutingProposalError) {
    writeFailedPayload({ status: "error", errors: [error.message] });
  }
  throw error;
}
var isFile = (path) => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};
function resolveRoutingTemplate(projectRoot, template) {
  const specsRoot = loadFeatureEnv(findConfigFile(projectRoot)).specsRoot;
  const override = join(projectRoot, specsRoot, "templates", "plan", "delegate-routing-template.tpl");
  return [override, template ? resolve(template) : undefined].find((c) => c !== undefined && isFile(c));
}
function missingFileHint(routingFile, projectRoot, template) {
  const source = resolveRoutingTemplate(projectRoot, template);
  if (source === undefined) {
    writeFailedPayload({
      status: "template_missing",
      routingFile,
      errors: [`Routing file not found at ${routingFile} and no routing template: no project override under the specs root templates/plan/ and no regular-file --template <path>.`]
    });
  }
  return `Routing file not found at ${routingFile}. Copy ${source} to that path, then rerun diff.`;
}
function collectWarnings(document, proposalWarnings, operationWarnings = []) {
  return [...checkDelegateRouting(document).warnings, ...proposalWarnings, ...operationWarnings];
}
function readProposal(path) {
  if (!path)
    fail("Need --proposal <path>");
  const proposalPath = resolve(path);
  if (!existsSync(proposalPath))
    fail(`Proposal not found: ${proposalPath}`);
  try {
    const { proposal, warnings } = validateRoutingProposal(JSON.parse(readFileSync(proposalPath, "utf-8")));
    return { proposalPath, proposal, warnings };
  } catch (error) {
    if (error instanceof RoutingProposalError)
      fail(error.message);
    if (error instanceof SyntaxError)
      fail(`Invalid proposal JSON: ${error.message}`);
    throw error;
  }
}
function readRoutingFile(projectRoot) {
  const routingFile = resolveDelegateRoutingPath(projectRoot);
  if (!existsSync(routingFile))
    return { routingFile };
  const bytes = readFileSync(routingFile);
  return { routingFile, markdown: bytes.toString("utf-8"), bytes };
}
function createDelegateRoutingCommand() {
  const command = new Command("delegate").description("Manage {docs.path}/custom-workflow/delegate-routing.md");
  command.command("diff").description("Compare a routing proposal with the current route file").option("--project-root <root>", "project root", process.cwd()).requiredOption("--proposal <path>", "delegate-routing-proposal.json path").option("--template <path>", TEMPLATE_HELP).action((opts) => {
    try {
      const projectRoot = projectRootFrom(opts);
      const { proposalPath, proposal, warnings: proposalWarnings } = readProposal(opts.proposal);
      const { routingFile, markdown, bytes } = readRoutingFile(projectRoot);
      const document = parseDelegateRouting(markdown ?? "");
      const diff = diffRoutingProposal(document, proposal);
      const legacyFile = join(dirname(routingFile), "plan-skill-routing.md");
      const warnings = [
        ...markdown === undefined ? [missingFileHint(routingFile, projectRoot, opts.template), ...existsSync(legacyFile) ? [LEGACY_ROUTING_WARNING] : []] : [],
        ...collectWarnings(document, proposalWarnings, diff.warnings)
      ];
      writeAgentJson({
        ok: true,
        status: markdown === undefined ? "missing" : "present",
        routingFile,
        proposalPath,
        approvalDigest: routingApprovalDigest(proposal, bytes),
        operations: diff.operations,
        warnings
      });
    } catch (error) {
      handleActionError(error);
    }
  });
  command.command("register").description("Apply a reviewed routing proposal; requires --yes, --approval and an existing route file").option("--project-root <root>", "project root", process.cwd()).requiredOption("--proposal <path>", "delegate-routing-proposal.json path").option("--yes", "confirm route file mutation", false).option("--approval <digest>", "approvalDigest from the reviewed diff").option("--template <path>", TEMPLATE_HELP).action((opts) => {
    try {
      const projectRoot = projectRootFrom(opts);
      const { proposalPath, proposal, warnings: proposalWarnings } = readProposal(opts.proposal);
      const { routingFile, markdown, bytes } = readRoutingFile(projectRoot);
      if (!opts.yes) {
        writeFailedPayload({ status: "confirmation_required", routingFile, proposalPath });
      }
      if (!opts.approval) {
        writeFailedPayload({ status: "approval_required", routingFile, proposalPath });
      }
      if (opts.approval !== routingApprovalDigest(proposal, bytes)) {
        writeFailedPayload({
          status: "stale_approval",
          routingFile,
          proposalPath,
          errors: ["Proposal or route file changed since diff; rerun diff and review."]
        });
      }
      if (markdown === undefined) {
        writeFailedPayload({
          status: "missing",
          routingFile,
          proposalPath,
          errors: [missingFileHint(routingFile, projectRoot, opts.template)]
        });
      }
      const document = parseDelegateRouting(markdown);
      const result = registerRoutingProposal(markdown, proposal);
      if (result.changed)
        writeFileSync(routingFile, result.markdown, "utf-8");
      writeAgentJson({
        ok: true,
        status: result.changed ? "registered" : "noop",
        routingFile,
        proposalPath,
        operations: result.operations,
        warnings: collectWarnings(document, proposalWarnings)
      });
    } catch (error) {
      handleActionError(error);
    }
  });
  command.command("verify").description("Verify that a proposal is already reflected in the route file").option("--project-root <root>", "project root", process.cwd()).requiredOption("--proposal <path>", "delegate-routing-proposal.json path").action((opts) => {
    try {
      const projectRoot = projectRootFrom(opts);
      const { proposalPath, proposal, warnings: proposalWarnings } = readProposal(opts.proposal);
      const { routingFile, markdown } = readRoutingFile(projectRoot);
      if (markdown === undefined) {
        writeFailedPayload({ status: "missing", scope: "route-equality", routingFile, proposalPath });
      }
      const document = parseDelegateRouting(markdown);
      const result = verifyRoutingProposal(document, proposal);
      const payload = {
        status: result.verified ? "verified" : "mismatch",
        scope: "route-equality",
        routingFile,
        proposalPath,
        operations: result.operations,
        warnings: collectWarnings(document, proposalWarnings, result.warnings)
      };
      if (!result.verified)
        writeFailedPayload(payload);
      writeAgentJson({ ok: true, ...payload });
    } catch (error) {
      handleActionError(error);
    }
  });
  return command;
}
if (__require.main == __require.module) {
  createDelegateRoutingCommand().parse();
}
export {
  createDelegateRoutingCommand
};
