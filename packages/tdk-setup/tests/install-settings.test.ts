import { describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import {
  assertAllowedOmpTargetDir,
  defaultInstallSettings,
  loadInstallSettings,
  parseHarnessList,
  resolveClaudeSettings,
  saveInstallSettings,
  settingsPathFor,
} from '../src/install-settings';
import { makeConsumer } from './fixtures';

describe('install settings', () => {
  test('loads global prefix and plugin defaults', () => {
    const consumer = makeConsumer();
    fs.writeFileSync(settingsPathFor(consumer.root), JSON.stringify({
      version: 1,
      defaults: {
        sourcePrefix: 'tdk',
        targetPrefix: 'sample',
        selectedPlugins: ['tdk-core'],
        rewrite: { paths: true, textFiles: true, hooks: true },
      },
      harnesses: {
        claude: { enabled: true, targetDir: '.claude', settingsPath: '.claude/settings.json' },
      },
    }));

    const settings = loadInstallSettings(consumer.root);

    expect(settings?.defaults.sourcePrefix).toBe('tdk-');
    expect(settings?.defaults.targetPrefix).toBe('sample-');
    expect(settings?.defaults.selectedPlugins).toEqual(['tdk-core']);
  });

  test('provides the validated OMP target and default model map', () => {
    const consumer = makeConsumer();
    const settings = defaultInstallSettings();

    expect(assertAllowedOmpTargetDir(consumer.root, '.omp')).toBe('.omp');
    expect(() => assertAllowedOmpTargetDir(consumer.root, '.codex')).toThrow(/Only .omp/);
    expect(settings.harnesses.omp).toEqual({
      enabled: true,
      targetDir: '.omp',
      modelMap: { haiku: '@smol', sonnet: '@task', opus: '@slow' },
    });
  });

  test('loads a persisted OMP model map override', () => {
    const consumer = makeConsumer();
    const settings = defaultInstallSettings();
    settings.harnesses.omp!.modelMap.sonnet = '@review';
    fs.writeFileSync(settingsPathFor(consumer.root), JSON.stringify(settings));

    expect(loadInstallSettings(consumer.root)?.harnesses.omp?.modelMap).toEqual({
      haiku: '@smol',
      sonnet: '@review',
      opus: '@slow',
    });
  });

  test('rejects per-harness prefix and plugin overrides in v1', () => {
    const consumer = makeConsumer();
    fs.writeFileSync(settingsPathFor(consumer.root), JSON.stringify({
      version: 1,
      defaults: {
        sourcePrefix: 'tdk-',
        targetPrefix: 'tdk-',
        selectedPlugins: [],
        rewrite: { paths: true, textFiles: true, hooks: true },
      },
      harnesses: {
        claude: {
          enabled: true,
          targetDir: '.claude',
          settingsPath: '.claude/settings.json',
          targetPrefix: 'sample-',
        },
      },
    }));

    expect(() => loadInstallSettings(consumer.root)).toThrow(/Per-harness targetPrefix/);
  });

  test('parses comma-separated harness names for future multi-harness CLI', () => {
    expect(parseHarnessList('claude,codex,claude')).toEqual(['claude', 'codex']);
    expect(() => parseHarnessList('claude,unknown')).toThrow(/Unsupported harness/);
  });

  test('rejects installing Claude when settings explicitly disable it', () => {
    const consumer = makeConsumer();
    fs.writeFileSync(settingsPathFor(consumer.root), JSON.stringify({
      version: 1,
      defaults: {
        sourcePrefix: 'tdk-',
        targetPrefix: 'tdk-',
        selectedPlugins: ['tdk-core'],
        rewrite: { paths: true, textFiles: true, hooks: true },
      },
      harnesses: {
        claude: { enabled: false, targetDir: '.claude', settingsPath: '.claude/settings.json' },
      },
    }));

    const settings = loadInstallSettings(consumer.root);

    expect(() => resolveClaudeSettings({ root: consumer.root, settings })).toThrow(/disabled/);
  });

  test('keeps claude skillOverrides through load and save, and rejects unknown values', () => {
    const consumer = makeConsumer();
    const write = (skillOverrides: Record<string, string>) => fs.writeFileSync(settingsPathFor(consumer.root), JSON.stringify({
      version: 1,
      defaults: { sourcePrefix: 'tdk-', targetPrefix: 'tdk-', selectedPlugins: [] },
      harnesses: { claude: { enabled: true, targetDir: '.claude', skillOverrides } },
    }));
    write({ 'tdk-plan': 'name-only' });

    const loaded = loadInstallSettings(consumer.root)!;
    expect(loaded.harnesses.claude.skillOverrides).toEqual({ 'tdk-plan': 'name-only' });
    saveInstallSettings(consumer.root, loaded);
    expect(loadInstallSettings(consumer.root)?.harnesses.claude.skillOverrides).toEqual({ 'tdk-plan': 'name-only' });

    write({ 'tdk-plan': 'hidden' });
    expect(() => loadInstallSettings(consumer.root)).toThrow(/Invalid install-settings.json/);
  });
});
