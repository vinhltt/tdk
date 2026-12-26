import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { parseAutoGenSections } from '../src/lib/auto-gen-markers';

const TS_ROOT = resolve(import.meta.dir, '..');
const SPECIFY_ROOT = resolve(import.meta.dir, '../../..');

function readSpecify(relativePath: string): string {
  return readFileSync(resolve(SPECIFY_ROOT, relativePath), 'utf-8');
}

function section(content: string, heading: string): string {
  const start = content.search(new RegExp(`^${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm'));
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = content.slice(start + heading.length);
  const next = rest.search(/\n### /);
  return next === -1 ? rest : rest.slice(0, next);
}

describe('constitution-driven project init contract', () => {
  it('does not expose tdk-docs as a user-facing skill or manifest component', () => {
    const removedSkillPath = ['plugins/tdk-core/skills', 'tdk-docs', 'SKILL.md'].join('/');
    expect(existsSync(resolve(SPECIFY_ROOT, removedSkillPath))).toBe(false);

    const manifest = JSON.parse(readSpecify('plugins/manifest.json')) as {
      plugins?: Record<string, { components?: { skills?: Record<string, unknown> }; files?: Record<string, string> }>;
    };
    const core = manifest.plugins?.['tdk-core'];
    expect(core?.components?.skills ?? {}).not.toHaveProperty('tdk-docs');
    const removedSkillPrefix = ['skills', 'tdk-docs', ''].join('/');
    expect(Object.keys(core?.files ?? {}).some(file => file.startsWith(removedSkillPrefix))).toBe(false);
  });

  it('removes public project-docs CLI surfaces while keeping sub-workspace docs', () => {
    const index = readSpecify('scripts/ts/src/index.ts');
    expect(index).not.toContain('createProjectDocsCommandGroup');
    expect(index).not.toContain("new Command('docs')");

    const rootHelp = spawnSync(
      'bun',
      ['src/index.ts', '--help'],
      {
      cwd: TS_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf-8',
    });
    expect(rootHelp.status).toBe(0);
    expect(rootHelp.stdout.toString()).not.toMatch(/\n\s+docs\b/);

    const subWorkspaceHelp = spawnSync(
      'bun',
      ['src/index.ts', 'sub-workspace', '--help'],
      {
      cwd: TS_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf-8',
    });
    expect(subWorkspaceHelp.status).toBe(0);
    expect(subWorkspaceHelp.stdout.toString()).toMatch(/\n\s+docs\b/);
  });

  it('preserves tdk-docs-writer for sub-workspace documentation', () => {
    expect(existsSync(resolve(SPECIFY_ROOT, 'plugins/tdk-inception/agents/tdk-docs-writer.md'))).toBe(true);

    const subWorkspaceSkill = readSpecify('plugins/tdk-inception/skills/tdk-sub-workspace-docs/SKILL.md');
    expect(subWorkspaceSkill).toContain('tdk-docs-writer');

    const manifest = JSON.parse(readSpecify('plugins/manifest.json')) as {
      plugins?: Record<string, { components?: { agents?: Record<string, unknown> }; files?: Record<string, string> }>;
    };
    const inception = manifest.plugins?.['tdk-inception'];
    expect(inception?.components?.agents ?? {}).toHaveProperty('tdk-docs-writer');
    expect(Object.keys(inception?.files ?? {})).toContain('agents/tdk-docs-writer.md');
  });

  it('documents fresh and existing memory behavior in tdk-constitution', () => {
    const skill = readSpecify('plugins/tdk-inception/skills/tdk-constitution/SKILL.md');

    expect(skill).toContain('--init');
    expect(skill).toContain('create-if-missing');
    expect(skill).toContain('<memoryRoot>/constitution.md');
    expect(skill).toContain('/tdk-memory-query --status');
    expect(skill).toContain('===TDK-MEMORY-STATUS===');
    expect(skill).toContain('memory-index.md');
    expect(skill).toContain('memory.yaml');
    expect(skill).toContain('tdk-memory-init');
    expect(skill).toContain('tdk-memory-update');
    expect(skill).toContain('README conflicts');
    expect(skill).toContain('stop for confirmation');
    expect(skill).not.toContain('always operate on the existing `.specify/memory/constitution.md` file');
    expect(skill).not.toContain('.specify/memory');
  });

  it('wires constitution init to arc42 summaries and typed memory templates', () => {
    const skill = readSpecify('plugins/tdk-inception/skills/tdk-constitution/SKILL.md');

    const canonicalSection = section(skill, '### Arc42 And Typed Memory Templates');
    const templateTargets: ReadonlyArray<readonly [source: string, target: string]> = [
      ['arc42-readme-template.md.tpl', 'arc42/README.md'],
      ['arc42-summary-template.md.tpl', 'arc42/01-introduction-and-goals.md'],
      ['decision-record-template.md.tpl', 'decisions/{decision-id}.md'],
      ['risk-debt-template.md.tpl', 'risks-and-debt/{risk-or-debt-id}.md'],
      ['quality-requirement-template.md.tpl', 'quality-requirements/{quality-attribute}.md'],
    ];

    for (const [sourcePath, target] of templateTargets) {
      expect(existsSync(resolve(SPECIFY_ROOT, 'plugins/tdk-memory/skills/tdk-memory-init/references/templates/memory', sourcePath))).toBe(true);
      expect(canonicalSection).toContain(target);
    }

    expect(canonicalSection).toContain('binding: false');
    expect(canonicalSection).toContain('start from the matching memory template');
    expect(canonicalSection).not.toContain('project-overview-prd.md');
    expect(canonicalSection).not.toContain('product-context.md');
    expect(canonicalSection).not.toContain('system-architecture.md');
    expect(canonicalSection).not.toContain('project-roadmap.md');
  });

  it('handles legacy root project docs with report plus stub policy', () => {
    const skill = readSpecify('plugins/tdk-inception/skills/tdk-constitution/SKILL.md');
    const legacySection = section(skill, '### Legacy Root Project Docs Policy');

    for (const legacyFile of [
      'project-overview-prd.md',
      'product-context.md',
      'system-architecture.md',
      'project-roadmap.md',
    ]) {
      expect(legacySection).toContain(legacyFile);
    }

    expect(legacySection).toContain('Policy: report + stub');
    expect(legacySection).toContain('markerless');
    expect(legacySection).toContain('not overwrite');
    expect(legacySection).toContain('legacy and non-authoritative');
    expect(skill).toContain('update only matching AUTO-GEN sections');
  });

  it('constitution bootstrap template has source and instruction comments', () => {
    const template = readSpecify('plugins/tdk-inception/skills/tdk-constitution/templates/constitution.md.tpl');
    const sections = parseAutoGenSections(template);
    const ids = sections.map(section => section.id);

    expect(ids).toEqual([
      'constitution-title',
      'core-principles',
      'additional-constraints',
      'development-workflow',
      'project-knowledge-authority',
      'governance',
    ]);
    for (const section of sections) {
      expect(section.sources.length).toBeGreaterThan(0);
      expect(section.instruction.length).toBeGreaterThan(0);
    }
    expect(template).toContain('[PROJECT_NAME]');
    expect(template).toContain('[CONSTITUTION_VERSION]');
  });

  it('spec template points durable facts at memory v3 routes', () => {
    const template = readSpecify('templates/spec-template.md.tpl');

    expect(template).toContain('constitution and memory v3 typed routes');
    expect(template).toContain('arc42 summaries only as read-model context');
    expect(template).not.toContain('constitution/product-context.md');
  });

  const CONSTITUTION_MODE_TRUTH_TABLE = [
    '`--init`+missing initializes',
    '`--init`+existing stops and points to `--update`',
    '`--update`+existing updates',
    '`--update`+missing stops and points to `--init`',
    'no flag+existing follows compatible update',
    'no flag+missing stops and points to `--init`',
    'conflicting or unknown modes stop',
  ] as const;

  it.each([...CONSTITUTION_MODE_TRUTH_TABLE])(
    'documents the constitution init/update/no-flag truth-table row: %s',
    (row) => {
      const skill = readSpecify('plugins/tdk-inception/skills/tdk-constitution/SKILL.md');
      expect(skill).toContain(row);
    },
  );

  it('lets --init --auto run without questions, writing nothing where a question would be', () => {
    const skill = readSpecify('plugins/tdk-inception/skills/tdk-constitution/SKILL.md');
    const modeResolution = section(skill, '### Mode Resolution');
    const autoStart = modeResolution.indexOf('#### Auto mode');

    // The clause follows the ensure-templates step it covers, inside Mode Resolution.
    expect(autoStart).toBeGreaterThan(modeResolution.indexOf('After resolving an actionable mode'));
    const clause = modeResolution.slice(autoStart);
    expect(clause.split('\n').filter((line) => line.trim() !== '').length).toBeLessThanOrEqual(5);

    for (const text of [
      '`--auto` is valid only with `--init`',
      'TODO(RATIFICATION_DATE)',
      'returns the error line to the caller',
      'Any other question: take the non-writing branch',
      'The project root is the session working directory',
      'Never start the tdk-memory-init interview under `--auto`',
    ]) {
      expect(clause).toContain(text);
    }
    expect(clause).toMatch(/create or edit no template override under `\$PROJECT_DIR\/\.specify\/templates\/`/);
  });
});
