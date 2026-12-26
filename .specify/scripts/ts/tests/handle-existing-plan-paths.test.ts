import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parse as parseYaml } from 'yaml';
import { validatePhaseFile } from '../src/commands/util/phase-file-validator';

const SKILL_DOC = resolve(
  __dirname,
  '../../../plugins/tdk-core/skills/tdk-plan/references/handle-existing-plan.md'
);

function extractPhaseFileTemplate(content: string): string {
  const match = content.match(/## Phase File Content Template[\s\S]*?```markdown\n([\s\S]*?)\n```/);

  if (!match?.[1]) {
    throw new Error('Phase File Content Template fenced markdown block not found');
  }

  return match[1];
}

function extractFrontmatter(content: string): string {
  const match = content.match(/^---\n([\s\S]*?)\n---/);

  if (!match?.[1]) {
    throw new Error('YAML frontmatter block not found');
  }

  return match[1];
}

describe('handle-existing-plan.md path conventions', () => {
  const content = readFileSync(SKILL_DOC, 'utf-8');
  const phaseFileTemplate = extractPhaseFileTemplate(content);

  it('uses phases/ prefix for generated file paths', () => {
    expect(content).toMatch(/phases\/phase-\$\{NN\}/);
  });

  it('uses phases/ prefix for collision check', () => {
    expect(content).toMatch(/phases\/phase-\$\{NN\}.*already exists/);
  });

  it('phases table links point to phases/ subdir', () => {
    expect(content).toMatch(/\(phases\/phase-\$\{NN\}/);
  });

  it('phase file template starts with YAML frontmatter', () => {
    expect(phaseFileTemplate.trimStart()).toStartWith('---\n');
  });

  it('phase file template includes required frontmatter fields', () => {
    for (const field of ['phase', 'title', 'status', 'priority', 'effort', 'dependencies', 'parallel_safe']) {
      expect(phaseFileTemplate).toMatch(new RegExp(`^${field}:`, 'm'));
    }
  });

  it('phase file template frontmatter parses after placeholder substitution', () => {
    const renderedTemplate = phaseFileTemplate
      .replaceAll('{N}', '3')
      .replaceAll('{NN}', '03')
      .replaceAll('{Phase Title YAML}', '"Append follow-up"')
      .replaceAll('{Phase Name}', 'Append follow-up')
      .replaceAll('{Dependencies YAML}', '[]')
      .replaceAll('{Parallel Safe}', 'auto')
      .replaceAll('{Parallel Reason Field}', '')
      .replaceAll('{Related Code File Entries}', '- Create: `src/new-file.ts`');
    const frontmatter = parseYaml(extractFrontmatter(renderedTemplate)) as {
      phase?: number;
      title?: string;
      status?: string;
      priority?: string;
      effort?: string;
      dependencies?: unknown[];
      parallel_safe?: string;
    };

    expect(frontmatter).toEqual({
      phase: 3,
      title: 'Append follow-up',
      status: 'todo',
      priority: 'P2',
      effort: '1h',
      dependencies: [],
      parallel_safe: 'auto',
    });
  });

  it('phase file template renders quoted titles as valid YAML and concrete headings', () => {
    const title = 'Append "quoted" follow-up';
    const renderedTemplate = phaseFileTemplate
      .replaceAll('{N}', '3')
      .replaceAll('{NN}', '03')
      .replaceAll('{Phase Title YAML}', JSON.stringify(title))
      .replaceAll('{Phase Name}', title)
      .replaceAll('{Dependencies YAML}', '[1, 2]')
      .replaceAll('{Parallel Safe}', 'never')
      .replaceAll('{Parallel Reason Field}', 'parallel_reason: "reads cannot be bounded"')
      .replaceAll('{Related Code File Entries}', '- Modify: `src/existing-file.ts`');
    const frontmatter = parseYaml(extractFrontmatter(renderedTemplate)) as {
      title?: string;
      parallel_safe?: string;
      parallel_reason?: string;
    };

    expect(frontmatter.title).toBe(title);
    expect(frontmatter.parallel_safe).toBe('never');
    expect(frontmatter.parallel_reason).toBe('reads cannot be bounded');
    expect(renderedTemplate).toContain('# Phase 03: Append "quoted" follow-up');
    expect(renderedTemplate).not.toContain('# Phase NN:');
  });

  it('places canonical parallel metadata immediately after dependencies', () => {
    expect(phaseFileTemplate).toMatch(
      /dependencies: \{Dependencies YAML\}\nparallel_safe: \{Parallel Safe\}\n\{Parallel Reason Field\}/,
    );
  });

  it('requires exact Related Code Files entries before template emission', () => {
    expect(content).toContain('`{Related Code File Entries}` -> one or more exact concrete');
    expect(phaseFileTemplate).toContain('{Related Code File Entries}');
  });

  it('makes append dependencies reciprocal and rolls back the whole append on failure', () => {
    expect(content).toMatch(/same sorted,\s+unique earlier-phase numbers/);
    expect(content).toMatch(/each blocker's `Blocks` cell/);
    expect(content).toMatch(/preserve every existing phase file byte-for-byte/i);
  });

  it('phase file template includes required sections in order', () => {
    const requiredSections = [
      '## Context Links',
      '## Overview',
      '## Key Insights',
      '## Requirements',
      '## Architecture',
      '## Related Code Files',
      '## Implementation Steps',
      '## Todo List',
      '## Success Criteria',
      '## Risk Assessment',
      '## Security Considerations',
      '## Next Steps',
      '## Unresolved Questions',
    ];

    let previousIndex = -1;
    for (const section of requiredSections) {
      const index = phaseFileTemplate.indexOf(section);
      expect(index).toBeGreaterThan(previousIndex);
      previousIndex = index;
    }
  });

  function renderWithReviewLink(reviewLink: string | null): string {
    const rendered = phaseFileTemplate
      .replaceAll('{N}', '4')
      .replaceAll('{NN}', '04')
      .replaceAll('{Phase Title YAML}', '"Fix retry loop"')
      .replaceAll('{Phase Name}', 'Fix retry loop')
      .replaceAll('{Dependencies YAML}', '[]')
      .replaceAll('{Parallel Safe}', 'auto')
      .replaceAll('{Parallel Reason Field}', '')
      .replaceAll('{Related Code File Entries}', '- Modify: `src/retry.ts`');
    return reviewLink === null
      ? rendered.replace(/^\{Review Context Link\}\n/m, '')
      : rendered.replace('{Review Context Link}', reviewLink);
  }

  it.each([
    ['with finding IDs', '- Review: `../reviews/20261011-090507-full-standard.md` (F2, F5)'],
    ['without finding IDs', '- Review: `../reviews/20261011-090507-full-standard.md`'],
    ['with the line deleted', null],
  ])('renders the review context link %s into a valid phase file', (_case, reviewLink) => {
    const rendered = renderWithReviewLink(reviewLink);
    const contextLinks = rendered.slice(rendered.indexOf('## Context Links'), rendered.indexOf('## Overview'));
    expect(contextLinks).toContain('- Spec: `../spec.md`\n');
    expect(rendered).not.toContain('{Review Context Link}');
    if (reviewLink === null) expect(contextLinks).not.toContain('Review:');
    else expect(contextLinks).toContain(`- Spec: \`../spec.md\`\n${reviewLink}\n`);
    expect(validatePhaseFile(rendered).errors).toEqual([]);
  });

  it('documents the review context link placeholder and when it is deleted', () => {
    expect(content).toContain('`{Review Context Link}` -> for a phase appended from a review report');
    expect(content).toMatch(/New plans and rewrites always delete it/);
    expect(phaseFileTemplate).toContain('- Spec: `../spec.md`\n{Review Context Link}\n');
  });

  it('phase file template does not use the legacy bold status block', () => {
    expect(phaseFileTemplate).not.toContain('**Status:**');
  });
});
