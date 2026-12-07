import { describe, expect, test } from 'bun:test';
import { resolvePluginSelection } from '../src/plugin-dependencies';

const names = ['tdk-core', 'tdk-epic', 'tdk-inception', 'tdk-memory', 'tdk-utils'];
describe('plugin dependency policy', () => {
  test('rejects malformed graph definitions and unknown requests', () => {
    const base = { version: 1 as const, requiredPlugins: ['tdk-core'], dependencies: { 'tdk-core': ['tdk-utils'] } };

    expect(() => resolvePluginSelection({ ...base, requiredPlugins: ['tdk-core', 'tdk-core'] }, names, [])).toThrow(/Duplicate required/);
    expect(() => resolvePluginSelection({ ...base, dependencies: { 'tdk-core': ['tdk-core'] } }, names, [])).toThrow(/cannot reference itself/);
    expect(() => resolvePluginSelection({ ...base, dependencies: { 'tdk-core': ['tdk-utils'], 'tdk-utils': ['tdk-core'] } }, names, [])).toThrow(/cycle/);
    expect(() => resolvePluginSelection(base, names, ['unknown'])).toThrow(/Requested plugin/);
  });

  test('rejects duplicate dependency edges and dependencies absent from the manifest', () => {
    expect(() => resolvePluginSelection({
      version: 1,
      requiredPlugins: ['tdk-core'],
      dependencies: { 'tdk-core': ['tdk-utils', 'tdk-utils'] },
    }, names, [])).toThrow(/Duplicate dependency/);
    expect(() => resolvePluginSelection({
      version: 1,
      requiredPlugins: ['tdk-core'],
      dependencies: { 'tdk-core': ['tdk-missing'] },
    }, names, [])).toThrow(/missing from/);
  });
});
