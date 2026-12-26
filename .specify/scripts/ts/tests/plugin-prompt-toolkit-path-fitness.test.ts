// Fitness guard: a plugin prompt reaches only its own plugin's files. An executable reference to
// the consumer's .specify toolkit folders fails, except the sanctioned forms below: consumer
// overrides read when they exist, the optional retro fixture fallback, the golden-path consumer
// output path, and the tdk-memory provenance table. Templates (.tpl) count as prompts; CHANGELOG.md and test folders
// are not prompts.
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
  (line) => /"path": "\.specify\/templates\/(project-structure|\{\{template_file\}\})\.md"/.test(line),
];
const SANCTIONED_FILES = [/tdk-memory-init\/references\/VENDORED\.md$/];

const specifyRelative = (abs: string): string => relative(SPECIFY_ROOT, abs).split(sep).join('/');

function promptFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'tests' ? [] : promptFiles(full);
    return /\.(md|tpl)$/.test(entry.name) && entry.name !== 'CHANGELOG.md' ? [full] : [];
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

  it('keeps runtime variables expandable and rewritable: no single or escaped quote before one, no punctuation glued to its path', () => {
    const quoted = promptFiles(PLUGINS_ROOT).flatMap((abs) =>
      readFileSync(abs, 'utf-8').split('\n').filter((line) => line.includes("'${CLAUDE_") || line.includes('\\"${CLAUDE_')).map((line) => specifyRelative(abs) + ': ' + line.trim()));
    expect(quoted).toEqual([]);
    // The custom-channel rewrite reads a path up to whitespace, a quote, a backtick, `$` or `)`, so trailing punctuation joins it.
    const glued = promptFiles(PLUGINS_ROOT).flatMap((abs) => (readFileSync(abs, 'utf-8').match(/\$\{CLAUDE_(PLUGIN_ROOT|SKILL_DIR)\}\/[^\s"'`$)]*/g) ?? []).filter((path) => !/[\w/-]$/.test(path)));
    expect(glued).toEqual([]);
  });

  it('maps every placeholder used under a skill in that skill\'s SKILL.md table', () => {
    const skillDirs = promptFiles(PLUGINS_ROOT).filter((abs) => abs.endsWith(`${sep}SKILL.md`) && !abs.includes(`${sep}_shared${sep}`)).map((abs) => join(abs, '..'));
    const unmapped = skillDirs.flatMap((dir) => {
      const table = readFileSync(join(dir, 'SKILL.md'), 'utf-8');
      const used = promptFiles(dir).flatMap((abs) => readFileSync(abs, 'utf-8').match(/<tdk-(script|template|shared):[^>\s]+\.[a-z]+>/g) ?? []);
      return [...new Set(used)].filter((placeholder) => !table.includes('| `' + placeholder + '` |')).map((placeholder) => specifyRelative(dir) + ': ' + placeholder);
    });
    expect(unmapped).toEqual([]);
  });

  it('scans the plugin prompts, so the check cannot pass vacuously', () => {
    expect(promptFiles(PLUGINS_ROOT).map(specifyRelative)).toContain('plugins/tdk-core/skills/tdk-implement/SKILL.md');
    expect(promptFiles(PLUGINS_ROOT).map(specifyRelative)).toContain('plugins/tdk-core/skills/tdk-plan/references/templates/plan-template.md.tpl');
  });
});
