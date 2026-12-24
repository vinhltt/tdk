import { describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { isPluginScriptBundlePath, rewriteBundleText } from '../src/bundle-prefix-rewrite';

const settings = { sourcePrefix: 'tdk-', targetPrefix: 'sample-' };
const repoRoot = path.resolve(import.meta.dir, '../../..');
const classifyPath = path.join(repoRoot, '.claude/skills/tdk-bump/scripts/classify-distribution.ts');

function bundleFiles(): string[] {
  const pluginsDir = path.join(repoRoot, '.specify/plugins');
  const files: string[] = [];
  for (const plugin of fs.readdirSync(pluginsDir)) {
    const scriptsDir = path.join(pluginsDir, plugin, 'scripts');
    if (!fs.existsSync(scriptsDir)) continue;
    for (const rel of fs.readdirSync(scriptsDir, { recursive: true, encoding: 'utf-8' })) {
      const full = path.join(scriptsDir, rel);
      if (fs.statSync(full).isFile() && rel.endsWith('.js')) files.push(full);
    }
  }
  return files;
}

describe('rewriteBundleText', () => {
  test('keeps payload filenames and path-like tokens that carry the source prefix', () => {
    const input = [
      'const parts = ["plugins", "tdk-settings.json"];',
      "const file = 'plugins/tdk-settings.json';",
      "const key = { 'tdk-core': 1 };",
      'const cache = ".specify/cache/tdk-deps";',
    ].join('\n');
    expect(rewriteBundleText(input, settings)).toBe(input);
  });

  test('brands runtime names the same way as the branded source', () => {
    const input = 'join(dir, ".tdk-tmp", "red-team"); run `/tdk-plan`; a TDK run; tdk-plan';
    expect(rewriteBundleText(input, settings)).toBe(
      'join(dir, ".sample-tmp", "red-team"); run `/sample-plan`; a SAMPLE run; sample-plan',
    );
  });

  test('is a no-op when prefixes match', () => {
    const input = 'join(dir, ".tdk-tmp")';
    expect(rewriteBundleText(input, { sourcePrefix: 'tdk-', targetPrefix: 'tdk-' })).toBe(input);
  });

  test('recognizes only plugin-root script bundles', () => {
    expect(isPluginScriptBundlePath('scripts/index.js')).toBe(true);
    expect(isPluginScriptBundlePath('scripts/chunks/archive-abc.js')).toBe(true);
    expect(isPluginScriptBundlePath('scripts/README.md')).toBe(false);
    expect(isPluginScriptBundlePath('skills/tdk-plan/scripts/x.js')).toBe(false);
    expect(isPluginScriptBundlePath('hooks/x.js')).toBe(false);
  });

  test.skipIf(!fs.existsSync(classifyPath))('matches the distribute.sh source branding on every shipped bundle', async () => {
    const { rewritePayloadText } = await import(classifyPath) as {
      rewritePayloadText: (text: string, source: string, target: string) => string;
    };
    const files = bundleFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf-8');
      expect(rewriteBundleText(text, settings) === rewritePayloadText(text, 'tdk-', 'sample-')).toBe(true);
    }
  });
});
