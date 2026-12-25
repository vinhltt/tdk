#!/usr/bin/env node
// Dev Context Injector — UserPromptSubmit hook.
// Builds and injects speckit development context (workspace info, rules, paths, git config)
// into model context on each user prompt. Skips if recently injected (dedup via transcript).
//
// Called via hook-gateway.cjs (stdin passed as param) or standalone (reads stdin directly).
// Fail-open: any error → exit 0 (never blocks prompt submission).

try {
  const fs = require('fs');
  const { loadPayloadHarness } = require('../lib/harness-payload.cjs');
  const { logHook, createHookTimer, logHookCrash } = require('../lib/hook-logger.cjs');
  const { buildSpeckitContext, wasRecentlyInjected, getGitBranch } = require('../lib/context-builder.cjs');
  const {
    loadSpeckitConfig,
    resolveTrustedProjectRoot,
    resolveHookConfigRoot,
    canonicalizePath
  } = require('../lib/speckit-config-reader.cjs');
  const { resolveSessionTickets } = require('../lib/session-ticket-resolver.cjs');
  const { recordSession } = require('../lib/session-tracker.cjs');
  const { buildSessionProvenance, relativeLocator } = require('../lib/session-provenance.cjs');

  function logTracking(fields) {
    try {
      logHook('session-tracker', { event: 'UserPromptSubmit', ...fields });
    } catch (_) {
      // Logging must never decide whether the remaining tickets get recorded.
    }
  }

  /**
   * The workspace root is canonical (realpath) while the harness can report an activity path
   * through a symlink or, on Windows, an 8.3 short name. Use the canonical form only when that is
   * what places the path inside the root, so every other locator stays as reported.
   * @param {string|null} target
   * @param {string} workspaceRoot
   * @returns {string|null}
   */
  function rootLocatablePath(target, workspaceRoot) {
    if (relativeLocator(target, workspaceRoot) !== null) return target;
    const canonical = canonicalizePath(target);
    return relativeLocator(canonical, workspaceRoot) !== null ? canonical : target;
  }

  /**
   * Record this session against every ticket the prompt associates with it.
   * Associations are additive and each write is isolated, so one failing
   * target never suppresses the others or the injected context.
   * @param {import('../lib/harness-payload.cjs').HarnessPayload} payload
   * @param {{ resolveSessionTickets?: Function, recordSession?: Function, loadSpeckitConfig?: Function, buildSessionProvenance?: Function, getGitBranch?: Function }} [dependencies]
   */
  function trackSession(payload, dependencies = {}) {
    const resolveTickets = dependencies.resolveSessionTickets || resolveSessionTickets;
    const record = dependencies.recordSession || recordSession;
    const loadConfig = dependencies.loadSpeckitConfig || loadSpeckitConfig;
    const buildProvenance = dependencies.buildSessionProvenance || buildSessionProvenance;
    const gitBranch = dependencies.getGitBranch || getGitBranch;

    const workspaceRoot = resolveTrustedProjectRoot();
    if (!workspaceRoot) {
      logTracking({
        status: 'skip',
        note: 'invalid-project-root',
        message: 'Skipped session tracking: invalid-project-root'
      });
      return;
    }

    let config;
    try {
      config = loadConfig(workspaceRoot, { strict: true });
    } catch (_) {
      logTracking({
        status: 'skip',
        note: 'invalid-config',
        message: 'Skipped session tracking: invalid-config'
      });
      return;
    }

    const resolution = resolveTickets({ payload, config, workspaceRoot });
    if (resolution.reason) {
      logTracking({
        status: 'skip',
        note: resolution.reason,
        message: `Skipped session tracking: ${resolution.reason}`
      });
    }
    for (const candidate of resolution.skipped || []) {
      logTracking({
        status: 'skip',
        note: candidate.reason,
        ticketId: candidate.ticketId,
        message: `Skipped session tracking for ${candidate.ticketId}: ${candidate.reason}`
      });
    }

    // One git probe per hook invocation, whatever the association count, and
    // none at all when every association dedups.
    let branchProbed = false;
    let branchValue = null;
    const memoGitBranch = (dir) => {
      if (!branchProbed) {
        branchProbed = true;
        branchValue = gitBranch(dir);
      }
      return branchValue;
    };
    const provenanceFor = (source) => () => buildProvenance({
      sessionId: payload.sessionId,
      harness: payload.harness,
      cwd: rootLocatablePath(payload.cwd, workspaceRoot),
      transcriptPath: rootLocatablePath(payload.transcriptPath, workspaceRoot),
      workspaceRoot,
      source
    }, { getGitBranch: memoGitBranch });

    for (const association of resolution.associations || []) {
      try {
        const tracking = record({
          specsRoot: config.specs.root,
          defaultFolder: config.specs.defaultFolder,
          ticketId: association.ticketId,
          sessionId: payload.sessionId,
          cwd: workspaceRoot,
          provenance: provenanceFor(association.source)
        });
        logTracking({
          status: tracking?.skipped ? 'skip' : 'ok',
          note: tracking?.skipped || association.source,
          ticketId: association.ticketId,
          source: association.source,
          recorded: tracking?.recorded === true,
          message: tracking?.skipped
            ? `Skipped session tracking for ${association.ticketId}: ${tracking.skipped}`
            : `Session ${tracking?.recorded ? 'recorded' : 'already recorded'} for ${association.ticketId}`
        });
      } catch (error) {
        logTracking({
          status: 'skip',
          note: 'record-error',
          ticketId: association.ticketId,
          source: association.source,
          message: `Failed session tracking for ${association.ticketId}: ${error?.code || 'record-error'}`
        });
      }
    }
  }
  /**
   * Main entry point for dev-context-injector hook.
   * @param {string} [stdinData] - Pre-read stdin from hook-gateway.cjs. If omitted, reads stdin directly.
   * @param {{ resolveSessionTickets?: Function, recordSession?: Function, loadSpeckitConfig?: Function, buildSessionProvenance?: Function, getGitBranch?: Function }} [trackingDependencies]
   * @returns {number} Exit code (always 0 — fail-open).
   */
  function main(stdinData, trackingDependencies) {
    const timer = createHookTimer('dev-context-injector', { event: 'UserPromptSubmit' });
    try {
      const stdin = (stdinData ?? fs.readFileSync(0, 'utf-8')).trim();
      if (!stdin) {
        timer.end({ status: 'skip', note: 'empty-input', message: 'Skipped: empty stdin input' });
        return 0;
      }
      const payload = loadPayloadHarness(stdin);
      try {
        trackSession(payload, trackingDependencies);
      } catch (error) {
        logHookCrash('session-tracker', error, { event: 'UserPromptSubmit' });
      }
      if (wasRecentlyInjected(payload.transcriptPath)) {
        timer.end({ status: 'skip', note: 'recently-injected', message: 'Skipped: context already injected in recent session' });
        return 0;
      }
      const { content } = buildSpeckitContext({ cwd: process.cwd(), projectRoot: resolveHookConfigRoot() });
      console.log(content);
      timer.end({ status: 'ok', note: 'context-injected', message: 'Speckit context built and injected successfully', content: content });
      return 0;
    } catch (error) {
      logHookCrash('dev-context-injector', error, { event: 'UserPromptSubmit' });
      return 0;
    }
  }
  module.exports = { main };

  if (require.main === module) {
    process.exit(main());
  }
} catch (error) {
  try {
    const { logHookCrash } = require('../lib/hook-logger.cjs');
    logHookCrash('dev-context-injector', error, { event: 'UserPromptSubmit' });
  } catch (_) {}
  process.exit(0);
}
