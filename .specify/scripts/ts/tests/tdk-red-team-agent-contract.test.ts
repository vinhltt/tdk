import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PLUGINS = resolve(import.meta.dir, '../../../plugins');

const read = (relativePath: string): string => readFileSync(resolve(PLUGINS, relativePath), 'utf-8');

// /tdk-plan --red-team validates this JSON, so the epic mode must stay a separate trailing section.
describe('red-team agent contract', () => {
  for (const lens of ['skeptic', 'security', 'reliability']) {
    it(`keeps the ${lens} plan branch verbatim and adds the epic mode after it`, () => {
      const text = read(`tdk-utils/agents/tdk-red-team-${lens}.md`);
      const epicIndex = text.indexOf('## Epic Review Mode');
      expect(epicIndex).toBeGreaterThan(text.indexOf('## Boundaries'));
      const plan = text.slice(0, epicIndex);
      for (const pinned of [
        `"persona": "${lens}"`,
        '"target_phase": "plan.md" | "phase-NN-slug.md"',
        '"severity": "Critical|High|Medium"',
        'Full `plan.md` text',
        'Full text of every `phase-*.md`',
        '`target_phase` MUST be the exact basename of an existing file in the spec dir',
      ]) {
        expect(plan).toContain(pinned);
      }
      const epic = text.slice(epicIndex);
      expect(epic).toContain('REVIEW_MODE: epic');
      expect(epic).toContain('epic-prd/slice-map.md');
    });
  }

  it('routes epic review panel adjudication to tdk-counsel', () => {
    const counsel = read('tdk-core/agents/tdk-counsel.md');
    expect(counsel).toContain('Epic review panel');
    expect(counsel).toMatch(/^\|[^\n]*\/tdk-epic-hld[^\n]*\| this agent \|$/m);
  });
});
