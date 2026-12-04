import { describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { makeConsumer, sha256, writeManifest, writePluginDependencyPolicy, writePluginFile, type FixtureConsumer } from './fixtures';

// Upgrade path for a consumer that installed the plugin when it still shipped a
// PreToolUse hook (`hooks/hooks.json` + gateway) and now installs a release
// without any `hooks/` directory.

const cliPath = path.resolve('src/index.ts');
const manifestCliPath = path.resolve('../../.specify/scripts/ts/src/commands/manifest/compute.ts');
const PLUGIN = 'tdk-tracker';
const GUARD_COMMAND = 'node "${CLAUDE_PLUGIN_ROOT}/hooks/hook-gateway.cjs" tracker-write-guard';
const USER_HOOK_COMMAND = 'node "$CLAUDE_PROJECT_DIR/scripts/sample-org-audit.cjs"';
const USER_HOOK_MATCHER = 'Bash';

const PLUGIN_JSON = `${JSON.stringify({ name: PLUGIN, description: 'Tracker plugin', version: '1.0.0' }, null, 2)}\n`;
const SKILL = '---\nname: tdk-tracker-sync\ndescription: Sync tracker\n---\n\nSync the tracker.\n';
const GATEWAY = '"use strict";\nprocess.stdin.pipe(process.stdout);\n';
const GUARD_HOOK = '"use strict";\nprocess.stdin.pipe(process.stdout);\n';
const HOOKS_JSON = `${JSON.stringify({
  version: '1.0.0',
  hooks: {
    PreToolUse: [{
      matcher: 'Bash|Edit|Write|MultiEdit|mcp__.*',
      hooks: [{ type: 'command', command: GUARD_COMMAND }],
    }],
  },
}, null, 2)}\n`;

function runCli(cwd: string, args: string[]) {
  return Bun.spawnSync({ cmd: ['bun', cliPath, ...args], cwd, stdout: 'pipe', stderr: 'pipe' });
}

function expectOk(result: ReturnType<typeof runCli>, label: string): void {
  expect(result.exitCode, `${label}: ${result.stderr.toString()}${result.stdout.toString()}`).toBe(0);
}

function writeSourcePlugin(consumer: FixtureConsumer, withHooks: boolean): void {
  const pluginDir = path.join(consumer.root, '.specify', 'plugins', PLUGIN);
  fs.rmSync(pluginDir, { recursive: true, force: true });
  const files: Record<string, string> = {
    '.claude-plugin/plugin.json': PLUGIN_JSON,
    'skills/tdk-tracker-sync/SKILL.md': SKILL,
  };
  if (withHooks) {
    files['hooks/hook-gateway.cjs'] = GATEWAY;
    files['hooks/tracker-write-guard.cjs'] = GUARD_HOOK;
    files['hooks/hooks.json'] = HOOKS_JSON;
  }
  for (const [relativePath, content] of Object.entries(files)) writePluginFile(consumer, relativePath, content, PLUGIN);
  writeManifest(consumer, Object.fromEntries(Object.entries(files).map(([file, content]) => [file, sha256(content)])), PLUGIN);
  writePluginDependencyPolicy(consumer);
}

/** A consumer whose installed `.claude/settings.json` already holds the old guard plus a user-owned hook. */
function installPreviousRelease(): FixtureConsumer {
  const consumer = makeConsumer('sample-tracker-upgrade-');
  fs.writeFileSync(path.join(consumer.root, '.specify', '.specify.json'), JSON.stringify({ version: '1.0', name: 'sample' }), 'utf-8');
  fs.writeFileSync(path.join(consumer.root, '.claude', 'settings.json'), JSON.stringify({
    env: { SAMPLE_FLAG: '1' },
    hooks: {
      PreToolUse: [{ matcher: USER_HOOK_MATCHER, hooks: [{ type: 'command', command: USER_HOOK_COMMAND }] }],
    },
  }, null, 2), 'utf-8');
  writeSourcePlugin(consumer, true);
  expectOk(runCli(consumer.root, ['install', '--harness', 'claude', '--plugins', PLUGIN, '--yes']), 'previous claude install');
  return consumer;
}

/** The release without `hooks/` replaces the source plugin tree. */
function replaceSourceWithCurrentRelease(consumer: FixtureConsumer): void {
  writeSourcePlugin(consumer, false);
}

function reinstallClaude(consumer: FixtureConsumer) {
  const result = runCli(consumer.root, ['install', '--harness', 'claude', '--plugins', PLUGIN, '--yes']);
  return result;
}

function convertAndInstallCodex(consumer: FixtureConsumer): void {
  expectOk(runCli(consumer.scriptsDir, ['convert', '--plugins', PLUGIN]), 'codex convert');
  const manifest = Bun.spawnSync({
    cmd: ['bun', manifestCliPath, '--project-root', consumer.root, '--write', '--output', 'table'],
    cwd: consumer.scriptsDir,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  expect(manifest.exitCode, manifest.stderr.toString()).toBe(0);
  expectOk(runCli(consumer.scriptsDir, ['install', '--harness', 'codex', '--plugins', PLUGIN, '--yes']), 'codex install');
}

function convertFlatCodex(consumer: FixtureConsumer): void {
  expectOk(runCli(consumer.root, ['convert-flat', consumer.root, '--harness', 'codex', '--yes']), 'convert-flat');
}

type HookGroup = { matcher?: string; hooks?: Array<{ command?: string }>; command?: string; _origin?: string };

function readJson(consumer: FixtureConsumer, relativePath: string): Record<string, unknown> {
  const file = path.join(consumer.root, relativePath);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')) : {};
}

function claudePreToolUse(consumer: FixtureConsumer): HookGroup[] {
  const hooks = readJson(consumer, '.claude/settings.json').hooks as Record<string, HookGroup[]> | undefined;
  return hooks?.PreToolUse ?? [];
}

function codexPreToolUse(consumer: FixtureConsumer): HookGroup[] {
  return (readJson(consumer, '.codex/hooks.json').PreToolUse ?? []) as HookGroup[];
}

/** True when any serialized hook entry still points at the plugin's removed gateway. */
function referencesTrackerGateway(entries: HookGroup[]): boolean {
  return JSON.stringify(entries).includes(`${PLUGIN}`) && /hook-gateway\.cjs/.test(JSON.stringify(entries));
}

/** True when a Codex hook entry is owned by the plugin or runs a wrapper around the removed guard. */
function codexRunsTrackerGuard(consumer: FixtureConsumer): boolean {
  return codexPreToolUse(consumer).some((entry) => {
    if (entry._origin === PLUGIN) return true;
    const wrapper = entry.command?.match(/"(hooks\/wrappers\/[^"]+)"/)?.[1];
    if (!wrapper) return false;
    const wrapperFile = path.join(consumer.root, '.codex', wrapper);
    return fs.existsSync(wrapperFile) && fs.readFileSync(wrapperFile, 'utf-8').includes('tracker-write-guard');
  });
}

/** Generated packages are consumer-local and gitignored; `convert` never prunes files a previous run emitted. */
function clearGeneratedCodexPackages(consumer: FixtureConsumer): void {
  fs.rmSync(path.join(consumer.root, '.specify', 'codex-plugins'), { recursive: true, force: true });
}

function assertUserHookIntact(entries: HookGroup[]): void {
  expect(entries.some((entry) => entry.matcher === USER_HOOK_MATCHER
    && entry.hooks?.some((hook) => hook.command === USER_HOOK_COMMAND))).toBe(true);
}

describe('previous-release tracker hook cleanup on upgrade', () => {
  test('claude reinstall removes the old guard and keeps user-owned hooks and settings', () => {
    const consumer = installPreviousRelease();
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(true);
    assertUserHookIntact(claudePreToolUse(consumer));

    replaceSourceWithCurrentRelease(consumer);
    expectOk(reinstallClaude(consumer), 'claude reinstall');

    const entries = claudePreToolUse(consumer);
    expect(referencesTrackerGateway(entries)).toBe(false);
    assertUserHookIntact(entries);
    expect((readJson(consumer, '.claude/settings.json').env as Record<string, string>).SAMPLE_FLAG).toBe('1');
  }, 60000);

  test('codex convert after a claude reinstall keeps the old guard while stale generated packages remain', () => {
    const consumer = installPreviousRelease();
    convertAndInstallCodex(consumer);
    expect(codexRunsTrackerGuard(consumer)).toBe(true);

    replaceSourceWithCurrentRelease(consumer);
    expectOk(reinstallClaude(consumer), 'claude reinstall');
    convertAndInstallCodex(consumer);

    // Current behavior: the earlier run's generated hooks/ tree is still in .specify/codex-plugins.
    expect(fs.existsSync(path.join(consumer.root, '.specify', 'codex-plugins', PLUGIN, 'hooks', 'codex-hooks.json'))).toBe(true);
    expect(codexRunsTrackerGuard(consumer)).toBe(true);
  }, 120000);

  test('codex convert after a claude reinstall and a cleared generated package removes the old guard', () => {
    const consumer = installPreviousRelease();
    convertAndInstallCodex(consumer);
    expect(codexRunsTrackerGuard(consumer)).toBe(true);

    replaceSourceWithCurrentRelease(consumer);
    expectOk(reinstallClaude(consumer), 'claude reinstall');
    clearGeneratedCodexPackages(consumer);
    convertAndInstallCodex(consumer);

    expect(codexRunsTrackerGuard(consumer)).toBe(false);
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(false);
    expect(fs.existsSync(path.join(consumer.root, '.codex', 'hooks', 'hook-gateway.cjs'))).toBe(false);
  }, 120000);

  test('convert-flat after a claude reinstall removes the old guard and keeps the user hook', () => {
    const consumer = installPreviousRelease();
    convertFlatCodex(consumer);
    expect(codexRunsTrackerGuard(consumer)).toBe(true);

    replaceSourceWithCurrentRelease(consumer);
    expectOk(reinstallClaude(consumer), 'claude reinstall');
    convertFlatCodex(consumer);

    expect(codexRunsTrackerGuard(consumer)).toBe(false);
    expect(codexPreToolUse(consumer)).toHaveLength(1);
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(false);
  }, 120000);

  test('documents current behavior: codex convert without a claude reinstall or cleared package keeps the old guard', () => {
    const consumer = installPreviousRelease();
    convertAndInstallCodex(consumer);
    replaceSourceWithCurrentRelease(consumer);
    convertAndInstallCodex(consumer);

    expect(codexRunsTrackerGuard(consumer)).toBe(true);
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(true);
  }, 120000);

  test('documents current behavior: codex convert with a cleared package cleans Codex but not Claude settings', () => {
    const consumer = installPreviousRelease();
    convertAndInstallCodex(consumer);
    replaceSourceWithCurrentRelease(consumer);
    clearGeneratedCodexPackages(consumer);
    convertAndInstallCodex(consumer);

    expect(codexRunsTrackerGuard(consumer)).toBe(false);
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(true);
  }, 120000);

  test('documents current behavior: convert-flat on the old claude state carries the old guard into codex', () => {
    const consumer = installPreviousRelease();
    convertFlatCodex(consumer);
    replaceSourceWithCurrentRelease(consumer);
    convertFlatCodex(consumer);

    expect(codexRunsTrackerGuard(consumer)).toBe(true);
    expect(codexPreToolUse(consumer)).toHaveLength(2);
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(true);
  }, 120000);

  test('documents current behavior: convert-flat on the old claude state without a prior codex run also emits the old guard', () => {
    const consumer = installPreviousRelease();
    replaceSourceWithCurrentRelease(consumer);
    convertFlatCodex(consumer);

    expect(codexRunsTrackerGuard(consumer)).toBe(true);
  }, 120000);

  test('documents current behavior: an unmanaged duplicate of a newly managed hook blocks removal of the old guard', () => {
    const consumer = installPreviousRelease();
    replaceSourceWithCurrentRelease(consumer);

    // A second plugin newly declares a hook the consumer already copied into settings by hand.
    const other = 'sample-extra';
    const otherHooks = JSON.stringify({
      hooks: { UserPromptSubmit: [{ matcher: '', hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/hook-gateway.cjs" sample-hook' }] }] },
    });
    writePluginFile(consumer, 'hooks/hooks.json', otherHooks, other);
    writePluginFile(consumer, 'hooks/hook-gateway.cjs', GATEWAY, other);
    writePluginFile(consumer, '.claude-plugin/plugin.json', `${JSON.stringify({ name: other, version: '1.0.0' })}\n`, other);
    const manifestPath = path.join(consumer.root, '.specify', 'plugins', 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    manifest.plugins[other] = {
      version: '1.0.0',
      components: { skills: {}, agents: {}, hooks: {}, commands: {} },
      files: {
        'hooks/hooks.json': sha256(otherHooks),
        'hooks/hook-gateway.cjs': sha256(GATEWAY),
        '.claude-plugin/plugin.json': sha256(`${JSON.stringify({ name: other, version: '1.0.0' })}\n`),
      },
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

    const settingsPath = path.join(consumer.root, '.claude', 'settings.json');
    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    settings.hooks.UserPromptSubmit = [{
      matcher: '',
      hooks: [{ type: 'command', command: 'cd "$CLAUDE_PROJECT_DIR" && node "${CLAUDE_PROJECT_DIR}/.claude/hooks/sample-extra/hooks/hook-gateway.cjs" sample-hook' }],
    }];
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');

    const result = runCli(consumer.root, ['install', '--harness', 'claude', '--plugins', `${PLUGIN},${other}`, '--yes']);
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain('Unmanaged duplicate hook exists for UserPromptSubmit');
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(true);

    // Manual remedy: drop the hand-copied duplicate, then the install proceeds and removes the old guard.
    delete settings.hooks.UserPromptSubmit;
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
    expectOk(runCli(consumer.root, ['install', '--harness', 'claude', '--plugins', `${PLUGIN},${other}`, '--yes']), 'claude reinstall after manual cleanup');
    expect(referencesTrackerGateway(claudePreToolUse(consumer))).toBe(false);
    assertUserHookIntact(claudePreToolUse(consumer));
  }, 120000);
});
