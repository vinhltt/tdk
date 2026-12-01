import { describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { checkCodexHarnessCompat, HARNESS_PAYLOAD_RELATIVE_PATH } from '../src/codex-harness-compat';
import { buildCodexPluginArtifacts } from '../src/codex-plugin-emitter';
import { discoverCodexConvertPlugins } from '../src/codex-plugin-tree-adapter';

// Smoke test over the real tdk-tracker source tree (read-only): the Claude-side
// PreToolUse guard must survive Codex conversion as a generated wrapper, not
// break the emitter or the harness preflight.
const SOURCE_ROOT = path.resolve(import.meta.dir, '../../..');
const PLUGIN = 'tdk-tracker';
const GUARD = 'tracker-write-guard';

function sourceHookConfig() {
  const hooksJson = JSON.parse(fs.readFileSync(
    path.join(SOURCE_ROOT, '.specify', 'plugins', PLUGIN, 'hooks', 'hooks.json'),
    'utf-8',
  ));
  return hooksJson.hooks.PreToolUse[0] as { matcher: string; hooks: Array<{ command: string }> };
}

async function convertTrackerPlugin() {
  const [plugin] = discoverCodexConvertPlugins(SOURCE_ROOT, [PLUGIN]);
  if (!plugin) throw new Error(`${PLUGIN} not discovered`);
  const result = await buildCodexPluginArtifacts(plugin);
  const byPath = new Map(result.artifacts.map((item) => [item.artifactRelativePath, item.content.toString('utf-8')]));
  return { plugin, result, byPath };
}

describe('codex convert of the real tdk-tracker plugin', () => {
  test('source hook command keeps the gateway shape the converter accepts', () => {
    const group = sourceHookConfig();
    expect(group.hooks.map((hook) => hook.command)).toEqual([
      `node "\${CLAUDE_PLUGIN_ROOT}/hooks/hook-gateway.cjs" ${GUARD}`,
    ]);
  });

  test('emits the guard as a wrapped PreToolUse hook with the original matcher', async () => {
    const { byPath } = await convertTrackerPlugin();

    const fragment = JSON.parse(byPath.get('hooks/codex-hooks.json') ?? 'null');
    expect(Object.keys(fragment)).toEqual(['PreToolUse']);
    expect(fragment.PreToolUse).toHaveLength(1);
    const entry = fragment.PreToolUse[0];
    expect(entry.matcher).toBe(sourceHookConfig().matcher);
    expect(entry._origin).toBe(PLUGIN);

    const wrapperPath = (entry.command as string).match(/^node "(hooks\/wrappers\/[^"]+\.cjs)"$/)?.[1];
    expect(wrapperPath).toBeDefined();
    const wrapper = byPath.get(wrapperPath!);
    expect(wrapper).toBeDefined();
    expect(wrapper).toContain('hooks/hook-gateway.cjs');
    expect(wrapper).toContain(GUARD);
    // The wrapper labels the run as Codex, and the gateway exits 0 for any
    // harness other than Claude, so the guard is carried but inert under Codex.
    expect(wrapper).toContain('TDK_HARNESS: "codex"');
  });

  test('ships every source hook module the gateway requires', async () => {
    const { plugin, byPath } = await convertTrackerPlugin();
    const sourceHookFiles = plugin.hooks.files.map((file) => file.sourceRelativePath).sort();
    expect(sourceHookFiles).toContain('hooks/hook-gateway.cjs');
    expect(sourceHookFiles).toContain(`hooks/${GUARD}.cjs`);
    for (const file of sourceHookFiles) expect(byPath.has(file)).toBe(true);
  });

  test('keeps the pull and sync skills side by side so the pull skill reaches the sibling bundle', async () => {
    const { byPath } = await convertTrackerPlugin();
    expect(byPath.has('skills/tdk-tracker-pull/SKILL.md')).toBe(true);
    expect(byPath.has('skills/tdk-tracker-sync/SKILL.md')).toBe(true);
    expect(byPath.has('skills/tdk-tracker-sync/scripts/tracker-action-plan.js')).toBe(true);
    expect(byPath.get('skills/tdk-tracker-pull/SKILL.md')).toContain('<loaded-skill-root>/../tdk-tracker-sync/scripts/tracker-action-plan.js');
  });

  test('declares the hooks file in the Codex plugin manifest', async () => {
    const { byPath } = await convertTrackerPlugin();
    const pluginJson = JSON.parse(byPath.get('.codex-plugin/plugin.json') ?? 'null');
    expect(pluginJson.name).toBe(PLUGIN);
    expect(pluginJson.hooks).toBe('./hooks/codex-hooks.json');
  });

  test('passes the harness preflight without depending on the shared payload loader', async () => {
    const { plugin } = await convertTrackerPlugin();
    expect(plugin.lib).toEqual([]);
    expect(checkCodexHarnessCompat({
      hookSources: plugin.hooks.files.map((file) => ({ path: file.sourceRelativePath, content: file.content })),
      harnessPayload: null,
      harnessPayloadPath: `${PLUGIN}/${HARNESS_PAYLOAD_RELATIVE_PATH}`,
    })).toEqual({ compatible: true });
  });
});
