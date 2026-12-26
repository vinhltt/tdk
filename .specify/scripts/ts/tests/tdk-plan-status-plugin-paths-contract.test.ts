import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Marketplace installs ship only the plugin cache; the consumer repo keeps .specify/.specify.json and
// project data. tdk-plan and tdk-status must reach scripts and templates through the plugin, and
// references (where Claude does not substitute path variables) through placeholders SKILL.md maps.

const SPECIFY = resolve(import.meta.dir, '../../..');
const SKILLS = resolve(SPECIFY, 'plugins/tdk-core/skills');
const SCRIPTS_SRC = resolve(SPECIFY, 'scripts/ts/src');

const ALLOWED_CONSUMER_OVERRIDES = new Set([
  '.specify/templates/plan-template.md.tpl',
  '.specify/templates/plan/delegate-routing-template.tpl',
]);

const TEMPLATE_SOURCES: Record<string, string> = {
  'plan-template.md.tpl': 'templates/plan-template.md.tpl',
  'delegate-routing-template.tpl': 'templates/plan/delegate-routing-template.tpl',
};

const read = (path: string): string => readFileSync(path, 'utf-8');

function skillFiles(skill: string): { skill: string; references: Array<{ name: string; text: string }> } {
  const dir = resolve(SKILLS, skill);
  const refDir = resolve(dir, 'references');
  const references = existsSync(refDir)
    ? readdirSync(refDir)
        .filter((file) => file.endsWith('.md'))
        .map((file) => ({ name: `${skill}/references/${file}`, text: read(resolve(refDir, file)) }))
    : [];
  return { skill: read(resolve(dir, 'SKILL.md')), references };
}

function consumerPluginPaths(text: string): string[] {
  return [...text.matchAll(/\.specify\/(?:scripts|templates|_shared|plugins)(?:\/[\w.\-/]*)?/g)]
    .map((match) => match[0])
    .filter((path) => !ALLOWED_CONSUMER_OVERRIDES.has(path));
}

function placeholders(text: string, kind: 'script' | 'template'): string[] {
  return [...new Set([...text.matchAll(new RegExp(`<tdk-${kind}:([^>\\s]+)>`, 'g'))].map((match) => match[1]!))];
}

describe.each(['tdk-status', 'tdk-plan'])('%s plugin-relative paths', (skillName) => {
  const { skill, references } = skillFiles(skillName);
  const all = [{ name: `${skillName}/SKILL.md`, text: skill }, ...references];

  it('never runs scripts or reads templates from the consumer .specify payload', () => {
    for (const { name, text } of all) {
      expect({ name, paths: consumerPluginPaths(text) }).toEqual({ name, paths: [] });
      expect({ name, bunSrc: text.includes('bun src/') }).toEqual({ name, bunSrc: false });
    }
  });

  it('guards the project root by its .specify/.specify.json config', () => {
    expect(skill).toContain('[ -z "$PROJECT_DIR" ] || [ ! -f "$PROJECT_DIR/.specify/.specify.json" ]');
  });

  it('keeps path variables out of references', () => {
    for (const { name, text } of references) {
      expect({ name, hasVariable: text.includes('${CLAUDE_') }).toEqual({ name, hasVariable: false });
    }
  });

  it('maps every reference placeholder to one concrete file in SKILL.md', () => {
    const referenceText = references.map(({ text }) => text).join('\n');

    for (const rel of placeholders(referenceText, 'script')) {
      expect(rel).toMatch(/^[\w-]+(?:\/[\w-]+)*\.js$/);
      expect(skill).toContain(`| \`<tdk-script:${rel}>\` | \`\${CLAUDE_PLUGIN_ROOT}/scripts/${rel}\` |`);
    }
    for (const name of placeholders(referenceText, 'template')) {
      expect(Object.keys(TEMPLATE_SOURCES)).toContain(name);
      expect(skill).toContain(
        `| \`<tdk-template:${name}>\` | \`\${CLAUDE_SKILL_DIR}/references/templates/${name}\` |`,
      );
    }
  });

  it('points every plugin script and template at an existing source file', () => {
    for (const match of skill.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/([\w\-/]+)\.js/g)) {
      expect(existsSync(resolve(SCRIPTS_SRC, `${match[1]}.ts`))).toBe(true);
    }
    for (const match of skill.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/references\/templates\/([\w.\-]+)/g)) {
      const source = TEMPLATE_SOURCES[match[1]!];
      expect(source).toBeDefined();
      expect(existsSync(resolve(SPECIFY, source!))).toBe(true);
    }
  });
});

describe('tdk-load-project-context plugin-relative paths', () => {
  const skill = read(resolve(SPECIFY, 'plugins/tdk-utils/skills/tdk-load-project-context/SKILL.md'));

  it('runs config detection from the plugin bundle inside the guarded project root', () => {
    expect(consumerPluginPaths(skill)).toEqual([]);
    expect(skill).not.toContain('bun src/');
    expect(skill).toContain('[ -z "$PROJECT_DIR" ] || [ ! -f "$PROJECT_DIR/.specify/.specify.json" ]');
    expect(skill).toContain('(cd "$PROJECT_DIR" && node "${CLAUDE_PLUGIN_ROOT}/scripts/commands/detect-config.js")');
  });

  it('points the bundled script at an existing source file', () => {
    expect(existsSync(resolve(SCRIPTS_SRC, 'commands/detect-config.ts'))).toBe(true);
    expect(existsSync(resolve(SPECIFY, 'plugins/tdk-utils/scripts/commands/detect-config.js'))).toBe(true);
  });
});

describe('tdk-plan template wiring', () => {
  const { skill, references } = skillFiles('tdk-plan');
  const all = [skill, ...references.map(({ text }) => text)].join('\n');

  it('passes the bundled plan template to every setup-plan call', () => {
    const calls = all.split('\n').filter((line) => /setup-plan\.js(?:>)?" /.test(line));
    expect(calls.length).toBeGreaterThan(1);
    for (const line of calls) {
      expect(line).toMatch(/--template "(?:<tdk-template:plan-template\.md\.tpl>|\$\{CLAUDE_SKILL_DIR\}\/references\/templates\/plan-template\.md\.tpl)"/);
    }
  });

  it('prefers the consumer delegate-routing override over the bundled template', () => {
    const routing = references.find(({ name }) => name.endsWith('/delegate-routing-injection.md'))!.text;
    expect(routing).toContain(
      'the consumer override `<specs.root>/templates/plan/delegate-routing-template.tpl` (default `.specify/templates/plan/delegate-routing-template.tpl`) when it exists, else `<tdk-template:delegate-routing-template.tpl>`',
    );
  });
});
