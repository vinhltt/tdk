import { afterAll, describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseFeatureId } from '../src/utils/feature';
import { makeRepo } from './fixtures/polyrepo';

const STATUS_SOURCE = resolve(import.meta.dir, '../src/commands/feature/status.ts');
const roots: string[] = [];

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

function writeFeature(dir: string, title: string): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'spec.md'), `# ${title}\n`);
  writeFileSync(join(dir, 'plan.md'), '# Plan\n');
}

function makeWorkspace(): string {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'tdk-status-id-')));
  roots.push(root);
  makeRepo(root, 'main');
  mkdirSync(join(root, '.specify'), { recursive: true });
  writeFileSync(join(root, '.specify/.specify.json'), JSON.stringify({ name: 'sample-workspace' }));
  return root;
}

function runStatus(root: string, id: string): { exitCode: number; stdout: string } {
  const proc = Bun.spawnSync([process.execPath, STATUS_SOURCE, id], {
    cwd: root,
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  return { exitCode: proc.exitCode, stdout: proc.stdout.toString() };
}

describe('status collector feature id validation', () => {
  // Each entry: the id, and the directory (relative to the repo root) an unchecked join would read.
  const traversals: [string, string][] = [
    ['../x', 'x'],
    ['archive/../x', '.specify/x'],
    ['archive/../../x', 'x'],
    ['archive/feature//sample-absolute', '.specify/archive/feature/sample-absolute'],
  ];

  for (const [id, target] of traversals) {
    it(`rejects '${id}' without reading the artifacts it points at`, () => {
      const root = makeWorkspace();
      mkdirSync(join(root, '.specify/feature'), { recursive: true });
      mkdirSync(join(root, '.specify/archive/feature'), { recursive: true });
      writeFeature(join(root, target), 'Sample outside');

      const { exitCode, stdout } = runStatus(root, id);
      const status = JSON.parse(stdout);
      expect(exitCode).toBe(1);
      expect(status['error']).toContain('path traversal detected');
      expect(status['featureId']).toBe(id);
      expect(stdout).not.toContain('Sample outside');
    });
  }

  it('resolves valid active and archived ids', () => {
    const root = makeWorkspace();
    writeFeature(join(root, '.specify/feature/sample-1'), 'Sample active');
    writeFeature(join(root, '.specify/archive/feature/sample-2'), 'Sample archived');

    const cases: [string, string, boolean][] = [
      ['sample-1', '.specify/feature/sample-1', false],
      ['feature/sample-1', '.specify/feature/sample-1', false],
      ['sample-2', '.specify/archive/feature/sample-2', true],
      ['archive/feature/sample-2', '.specify/archive/feature/sample-2', true],
    ];
    for (const [id, location, archived] of cases) {
      const { exitCode, stdout } = runStatus(root, id);
      const status = JSON.parse(stdout);
      expect(exitCode).toBe(0);
      expect(status['location']).toBe(location);
      expect(status['archived']).toBe(archived);
    }
  });
});

describe('feature id components that Windows reads as absolute or drive-relative', () => {
  const ids = ['feature/d:\\secret', 'feature/d:secret', 'feature/C:/x', 'feature/\\\\host\\share', 'd:x', '\\x'];
  for (const id of ids) {
    it(`rejects '${id}' on every OS`, () => {
      expect(() => parseFeatureId(id, '/repo', '.specify', 'feature')).toThrow('path traversal detected');
    });
  }
});
