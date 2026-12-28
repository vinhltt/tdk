// Keeps the epic issue's dependency graph a verbatim copy of the manifest section.
import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SKILL_PATH = resolve(import.meta.dir, '../../../plugins/tdk-tracker/skills/tdk-tracker-sync/SKILL.md');

describe('tdk-tracker-sync epic dependency graph', () => {
  it('copies the manifest section between Details and Source and never builds one', () => {
    const skill = readFileSync(SKILL_PATH, 'utf-8');
    expect(skill).toMatch(/- \*\*Details:\*\*[\s\S]+- \*\*Dependency Graph:\*\* epic only[\s\S]+- \*\*Source:\*\*/);
    expect(skill).toMatch(/`tasks-breakdown\.md`, verbatim, Mermaid block included/);
    expect(skill).toContain('A manifest without that section: leave it out; never build one.');
  });
});
