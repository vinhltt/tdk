import { afterAll, describe, expect, it } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { makeRepo } from './fixtures/polyrepo';

const STATUS_SOURCE = resolve(import.meta.dir, '../src/commands/feature/status.ts');
const roots: string[] = [];

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

function makeWorkspace(): string {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'tdk-status-case-')));
  roots.push(root);
  makeRepo(root, 'main');
  mkdirSync(join(root, '.specify'), { recursive: true });
  writeFileSync(join(root, '.specify/.specify.json'), JSON.stringify({ name: 'sample-workspace' }));
  return root;
}

function runStatus(root: string, id: string): Record<string, any> {
  const stdout = execFileSync('bun', [STATUS_SOURCE, id], {
    cwd: root,
    encoding: 'utf-8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  return JSON.parse(stdout);
}

describe('status collector folder case', () => {
  it('finds an upper-case feature folder from either spelling of the id', () => {
    const root = makeWorkspace();
    const dir = join(root, '.specify/feature/SAMPLE-1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'spec.md'), '# Sample feature\n');

    for (const id of ['SAMPLE-1', 'sample-1']) {
      const status = runStatus(root, id);
      expect(status['error']).toBeUndefined();
      expect(status['featureId']).toBe('sample-1');
      expect(status['artifacts']['spec']['exists']).toBe(true);
    }
  });

  it('ignores archived copies that differ only by case while the active folder exists', () => {
    const root = makeWorkspace();
    const dir = join(root, '.specify/feature/sample-3');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'spec.md'), '# Sample feature\n');
    mkdirSync(join(root, '.specify/archive/feature/Sample-3'), { recursive: true });
    if (existsSync(join(root, '.specify/archive/feature/SAMPLE-3'))) return; // case-insensitive filesystem
    mkdirSync(join(root, '.specify/archive/feature/SAMPLE-3'));

    const status = runStatus(root, 'sample-3');
    expect(status['error']).toBeUndefined();
    expect(status['archived']).toBe(false);
  });
});
