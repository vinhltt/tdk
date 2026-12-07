import { describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  makeConsumer, sha256, treeHash, writeMultiPluginManifest, writePluginDependencyPolicy, writePluginFile,
  type FixtureConsumer,
} from './fixtures';

const cliPath = path.resolve(import.meta.dir, '../src/index.ts');
const policy = { requiredPlugins: ['tdk-core'], dependencies: {} };
const sourceOverrides = { 'tdk-plan': 'name-only', 'tdk-epic-prd': 'name-only', 'tdk-implement': 'on' };

function run(consumer: FixtureConsumer, args: string[]) {
  const result = spawnSync(process.execPath, [cliPath, 'install', consumer.root, ...args], {
    cwd: consumer.scriptsDir, encoding: 'utf-8', input: '', timeout: 15000,
  });
  if (result.error) throw result.error;
  return { exitCode: result.status, stdout: result.stdout, stderr: result.stderr };
}

function install(consumer: FixtureConsumer, args: string[]) {
  const result = run(consumer, ['--harness', 'claude', '--yes', ...args]);
  expect(result.exitCode, `${result.stdout}\n${result.stderr}`).toBe(0);
  return result;
}

const hooksJson = JSON.stringify({
  hooks: { UserPromptSubmit: [{ matcher: '*', hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/hook-gateway.cjs" demo' }] }] },
});

function makeFixture(
  seed: Record<string, string> | undefined = { 'my-team-skill': 'off', 'sample-plan': 'on' },
  withHooks = false,
): FixtureConsumer {
  const consumer = makeConsumer('tdk-skill-overrides-');
  const plugins: Record<string, { version: string; files: Record<string, string>; skills: string[] }> = {};
  const layout: Record<string, string[]> = { 'tdk-core': ['tdk-plan', 'tdk-implement'], 'tdk-epic': ['tdk-epic-prd'] };
  for (const [name, skills] of Object.entries(layout)) {
    const files: Record<string, string> = {};
    for (const skill of skills) {
      const relative = `skills/${skill}/SKILL.md`;
      const content = `---\nname: ${skill}\n---\n`;
      writePluginFile(consumer, relative, content, name);
      files[relative] = sha256(content);
    }
    if (withHooks && name === 'tdk-core') {
      writePluginFile(consumer, 'hooks/hook-gateway.cjs', '// gateway\n', name);
      writePluginFile(consumer, 'hooks/hooks.json', hooksJson, name);
      files['hooks/hook-gateway.cjs'] = sha256('// gateway\n');
      files['hooks/hooks.json'] = sha256(hooksJson);
    }
    plugins[name] = { version: '1.0.0', files, skills };
  }
  writeMultiPluginManifest(consumer, plugins);
  writePluginDependencyPolicy(consumer, policy, sourceOverrides);
  if (seed) fs.writeFileSync(path.join(consumer.root, '.claude/settings.json'), JSON.stringify({ skillOverrides: seed }));
  return consumer;
}

const readJson = (consumer: FixtureConsumer, relative: string) =>
  JSON.parse(fs.readFileSync(path.join(consumer.root, relative), 'utf-8'));
const overrides = (consumer: FixtureConsumer) => readJson(consumer, '.claude/settings.json').skillOverrides;
const managed = (consumer: FixtureConsumer) =>
  readJson(consumer, '.specify/state/harness-install/claude.json').managedSkillOverrides;

describe('install skill overrides', () => {
  test('writes renamed non-on overrides for selected plugins, records ownership, and keeps foreign keys', () => {
    const consumer = makeFixture();
    install(consumer, ['--plugins', 'tdk-epic', '--prefix', 'sample']);

    expect(overrides(consumer)).toEqual({
      'my-team-skill': 'off', 'sample-plan': 'name-only', 'sample-epic-prd': 'name-only',
    });
    expect(readJson(consumer, '.specify/install-settings.json').harnesses.claude.skillOverrides).toEqual(sourceOverrides);
    expect(managed(consumer)).toEqual(['sample-epic-prd', 'sample-plan']);
    const check = run(consumer, ['--harness', 'claude', '--check']);
    expect(check.exitCode, check.stdout).toBe(0);

    const settingsPath = path.join(consumer.root, '.claude/settings.json');
    const edited = readJson(consumer, '.claude/settings.json');
    edited.skillOverrides['sample-plan'] = 'on';
    fs.writeFileSync(settingsPath, JSON.stringify(edited));
    const stale = run(consumer, ['--harness', 'claude', '--check']);
    expect(stale.exitCode).toBe(1);
    expect(stale.stdout).toContain('stale: .claude/settings.json (skillOverrides set: sample-plan)');
  });

  test('reinstall follows source changes and plugin deselection without touching foreign keys', () => {
    const consumer = makeFixture();
    install(consumer, ['--plugins', 'tdk-epic', '--prefix', 'sample']);

    writePluginDependencyPolicy(consumer, policy, { 'tdk-plan': 'off' });
    install(consumer, ['--plugins', 'tdk-epic']);
    expect(overrides(consumer)).toEqual({ 'my-team-skill': 'off', 'sample-plan': 'off' });

    writePluginDependencyPolicy(consumer, policy, sourceOverrides);
    install(consumer, ['--plugins', 'tdk-epic']);
    expect(overrides(consumer)['sample-epic-prd']).toBe('name-only');
    install(consumer, ['--plugins', 'tdk-core']);
    expect(overrides(consumer)).toEqual({ 'my-team-skill': 'off', 'sample-plan': 'name-only' });
    expect(managed(consumer)).toEqual(['sample-plan']);
  });

  test('skill override keys follow textFiles rewrite, not paths rewrite', () => {
    for (const [rewrite, expected] of [
      [{ paths: false, textFiles: true, hooks: true }, 'sample-plan'],
      [{ paths: true, textFiles: false, hooks: true }, 'tdk-plan'],
    ] as const) {
      const consumer = makeFixture({});
      fs.writeFileSync(path.join(consumer.root, '.specify/install-settings.json'), JSON.stringify({
        version: 1,
        defaults: { sourcePrefix: 'tdk-', targetPrefix: 'sample-', selectedPlugins: ['tdk-core'], rewrite },
        harnesses: { claude: { enabled: true, targetDir: '.claude', settingsPath: '.claude/settings.json' } },
      }));
      install(consumer, ['--plugins', 'tdk-core']);
      expect(Object.keys(overrides(consumer))).toEqual([expected]);
    }
  });

  test('check reports both hook drift and skill override drift', () => {
    const consumer = makeFixture({}, true);
    install(consumer, ['--plugins', 'tdk-core']);
    fs.writeFileSync(path.join(consumer.root, '.claude/settings.json'), JSON.stringify({ skillOverrides: { 'tdk-plan': 'on' } }));
    const result = run(consumer, ['--harness', 'claude', '--check']);
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain('skillOverrides set: tdk-plan');
    expect(result.stdout).toContain('hook settings differ from payload');
  });

  test('a malformed managedSkillOverrides entry aborts install without writing', () => {
    const consumer = makeFixture(undefined);
    install(consumer, ['--plugins', 'tdk-core']);
    const file = path.join(consumer.root, '.specify/state/harness-install/claude.json');
    const manifest = readJson(consumer, '.specify/state/harness-install/claude.json');
    manifest.managedSkillOverrides = 'tdk-plan';
    fs.writeFileSync(file, JSON.stringify(manifest));
    const before = treeHash(consumer.root);
    const result = run(consumer, ['--harness', 'claude', '--plugins', 'tdk-core', '--yes']);
    expect(result.exitCode).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toContain('unexpected manifest shape');
    expect(treeHash(consumer.root)).toBe(before);
  });

  test('dry-run lists skill override changes and writes nothing', () => {
    const consumer = makeFixture();
    const before = treeHash(consumer.root);
    const result = run(consumer, ['--harness', 'claude', '--plugins', 'tdk-epic', '--prefix', 'sample', '--dry-run']);
    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stdout).toContain('Skill overrides: 2');
    expect(result.stdout).toContain('set: sample-plan = name-only');
    expect(treeHash(consumer.root)).toBe(before);
  });

  test('prefix migration moves managed keys to the new prefix', () => {
    const consumer = makeFixture({ 'my-team-skill': 'off' });
    install(consumer, ['--plugins', 'tdk-core']);
    expect(overrides(consumer)['tdk-plan']).toBe('name-only');

    install(consumer, ['--plugins', 'tdk-core', '--migrate-prefix', 'sample']);
    expect(overrides(consumer)).toEqual({ 'my-team-skill': 'off', 'sample-plan': 'name-only' });
    expect(managed(consumer)).toEqual(['sample-plan']);
  });
});
