// Fitness guard: a plugin prompt reaches only its own plugin's files. An executable reference to
// the consumer's .specify toolkit folders fails, except the sanctioned forms below: consumer
// overrides read when they exist, the optional retro fixture fallback, the golden-path consumer
// output path, and the tdk-memory provenance table. CHANGELOG.md and test folders are not prompts.
import { describe, expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const SPECIFY_ROOT = resolve(import.meta.dir, '../../..');
const PLUGINS_ROOT = join(SPECIFY_ROOT, 'plugins');
const TOOLKIT_REFERENCE = /\.specify\/(scripts|templates|_shared|plugins|docs|examples)\b/;

// A line passes when any one of these sanctioned forms matches it.
const SANCTIONED_LINE_FORMS: ((line: string) => boolean)[] = [
  (line) => /(\$PROJECT_DIR|<project[ -]root>)\/\.specify\/templates\//.test(line),
  (line) => /consumer override/.test(line) && /\.specify\/templates\//.test(line),
  (line) => /optional fixture fallback/i.test(line) && /\$PROJECT_DIR\/\.specify\/examples\/specs\//.test(line),
  (line) => line.includes('"path": ".specify/templates/project-structure.md"'),
];
const SANCTIONED_FILES = [/tdk-memory-init\/references\/VENDORED\.md$/];

const specifyRelative = (abs: string): string => relative(SPECIFY_ROOT, abs).split(sep).join('/');

function promptFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'tests' ? [] : promptFiles(full);
    return entry.name.endsWith('.md') && entry.name !== 'CHANGELOG.md' ? [full] : [];
  });
}

function unsanctionedReferences(): string[] {
  return promptFiles(PLUGINS_ROOT).flatMap((abs) => {
    const file = specifyRelative(abs);
    if (SANCTIONED_FILES.some((re) => re.test(file))) return [];
    return readFileSync(abs, 'utf-8')
      .split('\n')
      .filter((line) => TOOLKIT_REFERENCE.test(line) && !SANCTIONED_LINE_FORMS.some((form) => form(line)))
      .map((line) => file + ': ' + line.trim());
  });
}

describe('plugin prompts reach no toolkit folder outside the sanctioned forms', () => {
  it('has no executable .specify toolkit reference beyond the sanctioned forms', () => {
    expect(unsanctionedReferences()).toEqual([]);
  });

  it('scans the plugin prompts, so the check cannot pass vacuously', () => {
    expect(promptFiles(PLUGINS_ROOT).map(specifyRelative)).toContain('plugins/tdk-core/skills/tdk-implement/SKILL.md');
  });
});
