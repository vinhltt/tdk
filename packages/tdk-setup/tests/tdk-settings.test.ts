import { describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { resolvePluginSelection } from '../src/plugin-dependencies';
import { loadTdkSettings } from '../src/tdk-settings';
import { makeConsumer, sha256, writeMultiPluginManifest, writePluginDependencyPolicy } from './fixtures';

const names = ['tdk-core', 'tdk-epic', 'tdk-inception', 'tdk-memory', 'tdk-utils'];
const policy = {
  requiredPlugins: ['tdk-core', 'tdk-inception'],
  dependencies: {
    'tdk-core': ['tdk-utils'],
    'tdk-inception': ['tdk-memory', 'tdk-utils'],
  },
};

function makeCatalogConsumer(): ReturnType<typeof makeConsumer> {
  const consumer = makeConsumer();
  writeMultiPluginManifest(consumer, Object.fromEntries(names.map((name) => [name, { version: '1.0.0', files: {} }])));
  return consumer;
}

function writeRawSettings(consumer: ReturnType<typeof makeConsumer>, content: string): void {
  fs.writeFileSync(path.join(consumer.root, '.specify', 'plugins', 'tdk-settings.json'), content, 'utf-8');
  fs.writeFileSync(path.join(consumer.root, '.specify', 'release-manifest.json'), JSON.stringify({
    schemaVersion: 1,
    algorithm: 'sha256',
    files: { '.specify/plugins/tdk-settings.json': { sha256: sha256(content), size: Buffer.byteLength(content) } },
  }), 'utf-8');
}

describe('tdk settings loader', () => {
  test('loads a release-checksummed policy and resolves lexical closures', () => {
    const consumer = makeCatalogConsumer();
    writePluginDependencyPolicy(consumer, policy);

    const selection = resolvePluginSelection(loadTdkSettings(consumer.root, names).policy, names, ['tdk-epic', 'tdk-core']);

    expect(selection.requiredBasePlugins).toEqual(['tdk-core', 'tdk-inception', 'tdk-memory', 'tdk-utils']);
    expect(selection.optionalPlugins).toEqual(['tdk-epic']);
    expect(selection.requestedPlugins).toEqual(['tdk-epic']);
    expect(selection.resolvedPlugins).toEqual(['tdk-core', 'tdk-epic', 'tdk-inception', 'tdk-memory', 'tdk-utils']);
  });

  test('rejects missing settings instead of using a hardcoded fallback', () => {
    const consumer = makeCatalogConsumer();

    expect(() => loadTdkSettings(consumer.root, names)).toThrow(/Rerun distribute\.sh/);
  });

  test('verifies settings bytes against the release manifest before parsing', () => {
    const consumer = makeCatalogConsumer();
    writePluginDependencyPolicy(consumer, policy);
    fs.writeFileSync(path.join(consumer.root, '.specify', 'plugins', 'tdk-settings.json'), '{invalid', 'utf-8');

    expect(() => loadTdkSettings(consumer.root, names)).toThrow(/checksum mismatch/);
  });

  test('returns claude skill overrides and ignores unknown sections', () => {
    const consumer = makeCatalogConsumer();
    writeRawSettings(consumer, JSON.stringify({
      version: 1,
      plugins: policy,
      harnesses: { claude: { skillOverrides: { 'tdk-plan': 'name-only', 'tdk-scout': 'off' } }, codex: { anything: true } },
      future: { key: 1 },
    }));

    const settings = loadTdkSettings(consumer.root, names);

    expect(settings.claudeSkillOverrides).toEqual({ 'tdk-plan': 'name-only', 'tdk-scout': 'off' });
    expect(settings.policy.requiredPlugins).toEqual(['tdk-core', 'tdk-inception']);
  });

  test('returns empty overrides when the harnesses section is absent', () => {
    const consumer = makeCatalogConsumer();
    writePluginDependencyPolicy(consumer, policy);

    expect(loadTdkSettings(consumer.root, names).claudeSkillOverrides).toEqual({});
  });

  test('rejects override values outside the supported set', () => {
    const consumer = makeCatalogConsumer();
    writePluginDependencyPolicy(consumer, policy, { 'tdk-plan': 'hidden' });

    expect(() => loadTdkSettings(consumer.root, names)).toThrow(/Invalid TDK settings/);
  });
});
