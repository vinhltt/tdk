import { describe, expect, test } from 'bun:test';
import { buildSkillOverridesMerge } from '../src/skill-overrides';
import type { SkillOverrideValue } from '../src/tdk-settings';
import type { DiscoveredPlugin } from '../src/types';

function plugin(name: string, skills: string[]): DiscoveredPlugin {
  return {
    name,
    version: '1.0.0',
    root: `/plugins/${name}`,
    files: [],
    components: { skills: Object.fromEntries(skills.map((skill) => [skill, { version: '1.0.0' }])), agents: {}, hooks: {}, commands: {} },
  };
}

const core = plugin('tdk-core', ['tdk-plan', 'tdk-implement']);
const epic = plugin('tdk-epic', ['tdk-epic-prd']);
const source: Record<string, SkillOverrideValue> = {
  'tdk-plan': 'name-only', 'tdk-epic-prd': 'off', 'tdk-implement': 'on',
};
const keep = (name: string) => name;
const toSample = (name: string) => name.replace(/^tdk-/, 'sample-');

function merge(over: Partial<Parameters<typeof buildSkillOverridesMerge>[0]> = {}) {
  return buildSkillOverridesMerge({
    settings: {}, sourceOverrides: source, plugins: [core, epic], renameSkill: keep, previousManaged: [], ...over,
  });
}

describe('buildSkillOverridesMerge', () => {
  test('writes non-on values for installed plugin skills, keeps unrelated keys, and overwrites hand edits', () => {
    const result = merge({
      plugins: [core],
      settings: { theme: 'dark', skillOverrides: { 'my-team-skill': 'off', 'tdk-plan': 'on' } },
    });
    expect(result.nextSettings).toEqual({
      theme: 'dark', skillOverrides: { 'my-team-skill': 'off', 'tdk-plan': 'name-only' },
    });
    expect(result.managed).toEqual(['tdk-plan']);
    expect(result.mutations).toEqual([{ action: 'set', key: 'tdk-plan', value: 'name-only' }]);
  });

  test('never creates an empty skillOverrides object', () => {
    const result = merge({ sourceOverrides: { 'tdk-implement': 'on' }, settings: { theme: 'dark' } });
    expect(result.nextSettings).toEqual({ theme: 'dark' });
    expect(result.managed).toEqual([]);
  });

  test('changed source value sets the new value and a dropped source key removes the managed key', () => {
    const changed = merge({
      sourceOverrides: { 'tdk-plan': 'off' }, previousManaged: ['tdk-epic-prd', 'tdk-plan'],
      settings: { skillOverrides: { 'tdk-plan': 'name-only', 'tdk-epic-prd': 'off', 'my-team-skill': 'off' } },
    });
    expect(changed.mutations).toEqual([
      { action: 'remove', key: 'tdk-epic-prd' },
      { action: 'set', key: 'tdk-plan', value: 'off' },
    ]);
    expect(changed.nextSettings).toEqual({ skillOverrides: { 'tdk-plan': 'off', 'my-team-skill': 'off' } });
  });

  test('deselecting a plugin removes its managed keys and drops the emptied object', () => {
    const result = merge({
      plugins: [core], sourceOverrides: { 'tdk-epic-prd': 'off' }, previousManaged: ['tdk-epic-prd'],
      settings: { skillOverrides: { 'tdk-epic-prd': 'off' } },
    });
    expect(result.nextSettings).toEqual({});
    expect(result.managed).toEqual([]);
  });

  test('a prefix rename removes old managed keys, writes new ones, and keeps foreign keys', () => {
    const result = merge({
      plugins: [core], renameSkill: toSample, previousManaged: ['tdk-plan'],
      settings: { skillOverrides: { 'tdk-plan': 'name-only', 'my-team-skill': 'off' } },
    });
    expect(result.nextSettings).toEqual({ skillOverrides: { 'sample-plan': 'name-only', 'my-team-skill': 'off' } });
    expect(result.managed).toEqual(['sample-plan']);
  });

  test('returns the very same settings object when nothing changes', () => {
    const settings = { skillOverrides: { 'tdk-plan': 'name-only' } };
    const result = merge({ plugins: [core], settings, previousManaged: ['tdk-plan'] });
    expect(result.mutations).toEqual([]);
    expect(result.nextSettings).toBe(settings);
    expect(result.managed).toEqual(['tdk-plan']);
  });

  test('a non-object skillOverrides yields a collision and leaves settings and ownership untouched', () => {
    const settings = { skillOverrides: ['tdk-plan'] };
    const result = merge({ settings, previousManaged: ['x'] });
    expect(result.collisions.map((collision) => collision.kind)).toEqual(['invalid-skill-overrides']);
    expect(result.nextSettings).toBe(settings);
    expect(result.managed).toEqual(['x']);
    expect(result.mutations).toEqual([]);
  });

  test('a managed key removed by hand while the source also dropped it produces no mutation', () => {
    const result = merge({ sourceOverrides: {}, previousManaged: ['tdk-plan'], settings: { skillOverrides: {} } });
    expect(result.mutations).toEqual([]);
    expect(result.managed).toEqual([]);
  });

  test('a source value moving from name-only to on removes the key from settings and ownership', () => {
    const result = merge({
      plugins: [core], sourceOverrides: { 'tdk-plan': 'on' }, previousManaged: ['tdk-plan'],
      settings: { skillOverrides: { 'tdk-plan': 'name-only', 'my-team-skill': 'off' } },
    });
    expect(result.mutations).toEqual([{ action: 'remove', key: 'tdk-plan' }]);
    expect(result.nextSettings).toEqual({ skillOverrides: { 'my-team-skill': 'off' } });
    expect(result.managed).toEqual([]);
  });

  test('rewriting skillOverrides keeps the key position in settings', () => {
    const result = merge({
      plugins: [core],
      settings: { a: 1, skillOverrides: { 'tdk-plan': 'off' }, z: 2 },
    });
    expect(Object.keys(result.nextSettings as object)).toEqual(['a', 'skillOverrides', 'z']);
  });

  test('keys the installer never wrote are left alone when the source value is on', () => {
    const settings = { skillOverrides: { 'tdk-implement': 'off' } };
    const result = merge({ plugins: [core], settings, sourceOverrides: { 'tdk-implement': 'on' } });
    expect(result.nextSettings).toBe(settings);
  });
});
