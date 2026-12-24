import { describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildCodexPluginArtifacts, assertSafeCodexPluginArtifactPath } from '../src/codex-plugin-emitter';
import { codexScriptTarget } from '../src/codex-target-mapper';
import { rewriteBundleText } from '../src/bundle-prefix-rewrite';
import { applyInstallPlan } from '../src/install-writer';
import { buildClaudeInstallPlan } from '../src/install-plan';
import { discoverPluginInventory } from '../src/plugin-discovery';
import { emptyHarnessManifest } from '../src/manifest-store';
import { makeConsumer, writePluginDependencyPolicy } from './fixtures';
import type { CodexConvertFile, CodexConvertPlugin } from '../src/codex-convert-ir';

const cliPath = path.resolve('src/index.ts');
const manifestCliPath = path.resolve('../../.specify/scripts/ts/src/commands/manifest/compute.ts');
const SOURCE_PLUGINS_DIR = path.resolve(import.meta.dir, '../../../.specify/plugins');
const PLUGIN = 'tdk-core';

/** Plugin-relative path of a shipped bundle that contains the literal; chunk names change on every rebuild. */
function findBundle(needle: string): string {
  const scriptsDir = path.join(SOURCE_PLUGINS_DIR, PLUGIN, 'scripts');
  for (const rel of fs.readdirSync(scriptsDir, { recursive: true, encoding: 'utf-8' }).sort()) {
    const full = path.join(scriptsDir, rel);
    if (fs.statSync(full).isFile() && fs.readFileSync(full, 'utf-8').includes(needle)) return `scripts/${rel}`;
  }
  throw new Error(`No shipped bundle contains ${needle}`);
}

const SETTINGS_LITERAL = '"tdk-settings.json"';
const TMP_LITERAL = '".tdk-tmp"';
const BUNDLE_WITH_SETTINGS = findBundle(SETTINGS_LITERAL);
const BUNDLE_WITH_TMP = findBundle(TMP_LITERAL);

function file(relativePath: string, text: string): CodexConvertFile {
  return {
    sourcePath: `/fake/root/${relativePath}`,
    sourceRelativePath: relativePath,
    content: Buffer.from(text, 'utf-8'),
    checksum: 'checksum',
  };
}

function makePlugin(overrides: Partial<CodexConvertPlugin>): CodexConvertPlugin {
  return {
    name: 'tdk-test',
    version: '1.0.0',
    description: 'Test plugin',
    root: '/fake/root',
    claudePlugin: { name: 'tdk-test' },
    interfaceSource: { displayName: 'Tdk Test' },
    agents: [],
    commands: [],
    skills: [],
    hooks: { commands: [], files: [] },
    lib: [],
    scripts: [],
    warnings: [],
    ...overrides,
  };
}

describe('codex package script bundles', () => {
  const skillText = [
    '# Demo',
    '(cd "$PROJECT_DIR" && node "${CLAUDE_PLUGIN_ROOT}/scripts/commands/run.js" --x)',
    'Template: ${CLAUDE_SKILL_DIR}/references/templates/plan.tpl',
    'Helper: ${CLAUDE_PLUGIN_ROOT}/skills/tdk-demo/references/guide.md',
    '',
  ].join('\n');
  const plugin = makePlugin({
    skills: [{
      name: 'tdk-demo',
      files: [
        file('skills/tdk-demo/SKILL.md', skillText),
        file('skills/tdk-demo/references/templates/plan.tpl', 'plan\n'),
        file('skills/tdk-demo/references/guide.md', 'guide\n'),
      ],
    }],
    scripts: [file('scripts/commands/run.js', 'console.log("run");\n'), file('scripts/index.js', 'export {};\n')],
  });

  test('allows scripts/ artifact paths and maps them under .codex/scripts/<plugin>', () => {
    expect(() => assertSafeCodexPluginArtifactPath('scripts/commands/run.js')).not.toThrow();
    expect(() => assertSafeCodexPluginArtifactPath('scripts/../x.js')).toThrow();
    expect(codexScriptTarget('tdk-core', 'commands/run.js')).toBe('.codex/scripts/tdk-core/commands/run.js');
  });

  test('packages plugin-root scripts byte-identical to source', async () => {
    const { artifacts } = await buildCodexPluginArtifacts(plugin);
    const run = artifacts.find((item) => item.artifactRelativePath === 'scripts/commands/run.js')!;
    expect(run.content.toString('utf-8')).toBe('console.log("run");\n');
    expect(artifacts.some((item) => item.artifactRelativePath === 'scripts/index.js')).toBe(true);
  });

  test('resolves CLAUDE_PLUGIN_ROOT and CLAUDE_SKILL_DIR references to installed Codex paths', async () => {
    const { artifacts } = await buildCodexPluginArtifacts(plugin);
    const skill = artifacts.find((item) => item.artifactRelativePath === 'skills/tdk-demo/SKILL.md')!.content.toString('utf-8');
    expect(skill).not.toContain('CLAUDE_');
    expect(skill).toContain('node "$(pwd)/.codex/scripts/tdk-test/commands/run.js" --x');
    expect(skill).toContain('$(pwd)/.agents/skills/tdk-demo/references/templates/plan.tpl');
    expect(skill).toContain('$(pwd)/.agents/skills/tdk-demo/references/guide.md');
  });

  test('fails the conversion when a script reference has no packaged file', async () => {
    const broken = makePlugin({
      skills: [{ name: 'tdk-demo', files: [file('skills/tdk-demo/SKILL.md', 'node "${CLAUDE_PLUGIN_ROOT}/scripts/missing.js"\n')] }],
    });
    await expect(buildCodexPluginArtifacts(broken)).rejects.toThrow('unknown plugin runtime asset');
  });
});

function sourceFixture(prefix: string) {
  const consumer = makeConsumer(prefix);
  fs.cpSync(path.join(SOURCE_PLUGINS_DIR, PLUGIN), consumer.pluginRoot, { recursive: true });
  const sourceManifest = JSON.parse(fs.readFileSync(path.join(SOURCE_PLUGINS_DIR, 'manifest.json'), 'utf8'));
  fs.writeFileSync(
    path.join(consumer.root, '.specify', 'plugins', 'manifest.json'),
    `${JSON.stringify({ ...sourceManifest, plugins: { [PLUGIN]: sourceManifest.plugins[PLUGIN] } }, null, 2)}\n`,
  );
  writePluginDependencyPolicy(consumer);
  return consumer;
}

function run(cwd: string, cmd: string[]) {
  const result = Bun.spawnSync({ cmd, cwd, stdout: 'pipe', stderr: 'pipe' });
  expect(result.exitCode, result.stderr.toString() + result.stdout.toString()).toBe(0);
}

function convertAndInstall(consumer: ReturnType<typeof makeConsumer>, extraArgs: string[]) {
  run(consumer.scriptsDir, ['bun', cliPath, 'convert', '--plugins', PLUGIN]);
  run(consumer.scriptsDir, ['bun', manifestCliPath, '--project-root', consumer.root, '--write', '--output', 'table']);
  run(consumer.scriptsDir, ['bun', cliPath, 'install', '--harness', 'codex', '--plugins', PLUGIN, '--yes', ...extraArgs]);
}

function referencedPaths(text: string, roots: string[]): string[] {
  const found = new Set<string>();
  for (const root of roots) {
    for (const match of text.matchAll(new RegExp(`\\$\\(pwd\\)/(${root.replace('.', '\\.')}/[^\\s"'\`)]+)`, 'g'))) found.add(match[1]!);
  }
  return [...found];
}

describe('codex install of real plugin script bundles', () => {
  const bundleSource = fs.readFileSync(path.join(SOURCE_PLUGINS_DIR, PLUGIN, BUNDLE_WITH_SETTINGS), 'utf-8');
  const tmpSource = fs.readFileSync(path.join(SOURCE_PLUGINS_DIR, PLUGIN, BUNDLE_WITH_TMP), 'utf-8');
  const branding = { sourcePrefix: 'tdk-', targetPrefix: 'sample-' };

  test('installs bundles unchanged and every rewritten SKILL.md reference resolves on disk', () => {
    const consumer = sourceFixture('tdk-codex-scripts-');
    convertAndInstall(consumer, []);

    const packaged = path.join(consumer.root, '.specify', 'codex-plugins', PLUGIN, ...BUNDLE_WITH_SETTINGS.split('/'));
    expect(fs.readFileSync(packaged, 'utf-8') === bundleSource).toBe(true);
    const installed = path.join(consumer.root, '.codex', 'scripts', PLUGIN, ...BUNDLE_WITH_SETTINGS.slice('scripts/'.length).split('/'));
    expect(fs.readFileSync(installed, 'utf-8') === bundleSource).toBe(true);

    for (const skill of ['tdk-plan', 'tdk-status']) {
      const text = fs.readFileSync(path.join(consumer.root, '.agents', 'skills', skill, 'SKILL.md'), 'utf-8');
      expect(text).not.toContain('CLAUDE_PLUGIN_ROOT');
      expect(text).not.toContain('CLAUDE_SKILL_DIR');
      const paths = referencedPaths(text, ['.codex/scripts', '.agents/skills']);
      expect(paths.length).toBeGreaterThan(0);
      for (const rel of paths) expect(fs.existsSync(path.join(consumer.root, rel)), rel).toBe(true);
    }
  }, 60000);

  test('prefixed install renames script paths and references but brands bundle text like the .specify source', () => {
    const consumer = sourceFixture('tdk-codex-scripts-prefix-');
    convertAndInstall(consumer, ['--prefix', 'sample']);

    expect(fs.existsSync(path.join(consumer.root, '.codex', 'scripts', PLUGIN))).toBe(false);
    const installedBundle = (rel: string) => fs.readFileSync(path.join(consumer.root, '.codex', 'scripts', 'sample-core', ...rel.slice('scripts/'.length).split('/')), 'utf-8');
    const text = installedBundle(BUNDLE_WITH_SETTINGS);
    expect(text === rewriteBundleText(bundleSource, branding)).toBe(true);
    expect(text.includes(SETTINGS_LITERAL)).toBe(true);
    expect(text.includes('sample-settings.json')).toBe(false);
    const tmpText = installedBundle(BUNDLE_WITH_TMP);
    expect(tmpText.includes('".sample-tmp"') && !tmpText.includes(TMP_LITERAL)).toBe(true);
    expect(tmpText === rewriteBundleText(tmpSource, branding)).toBe(true);

    for (const skill of ['sample-plan', 'sample-status']) {
      const skillText = fs.readFileSync(path.join(consumer.root, '.agents', 'skills', skill, 'SKILL.md'), 'utf-8');
      expect(skillText).not.toContain('CLAUDE_');
      const paths = referencedPaths(skillText, ['.codex/scripts', '.agents/skills']);
      expect(paths.some((item) => item.startsWith('.codex/scripts/sample-core/'))).toBe(true);
      for (const rel of paths) expect(fs.existsSync(path.join(consumer.root, rel)), rel).toBe(true);
    }
  }, 60000);

  test('claude flat install with a prefix maps bundle paths without renaming payload identifiers', async () => {
    const consumer = sourceFixture('tdk-claude-scripts-prefix-');
    const inventory = discoverPluginInventory(consumer.root, [PLUGIN]);
    await applyInstallPlan(buildClaudeInstallPlan({
      consumerRoot: consumer.root,
      selectedPlugins: [PLUGIN],
      plugins: inventory.plugins,
      previousManifest: emptyHarnessManifest(),
      settings: {},
      sourcePrefix: 'tdk-',
      targetPrefix: 'sample-',
    }), { yes: true, interactive: false });

    const installed = path.join(consumer.root, '.claude', 'scripts', 'sample-core', ...BUNDLE_WITH_SETTINGS.slice('scripts/'.length).split('/'));
    const text = fs.readFileSync(installed, 'utf-8');
    expect(text === rewriteBundleText(bundleSource, branding)).toBe(true);
    expect(text.includes(SETTINGS_LITERAL)).toBe(true);
    expect(text.includes('sample-settings.json')).toBe(false);
  }, 60000);
});
