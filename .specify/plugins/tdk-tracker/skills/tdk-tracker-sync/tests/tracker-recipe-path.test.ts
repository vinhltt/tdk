import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { cli, project, spec, tmpDir, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

const run = (root: string) => cli(['plan', '--project-root', root, '--id', 'sample-1']);

describe('recipe path', () => {
  it('uses the bundled provider recipe and flags experimental providers', () => {
    const root = project();
    spec(root, 'sample-1');
    expect(run(root).json['recipe']).toMatchObject({ source: 'provider', experimental: false });
    expect(run(root).json['recipe'].path).toEndWith('references/providers/github.md');
    const gl = project({ provider: 'gitlab', target: { project: 'sample-group/sample' } });
    spec(gl, 'sample-1');
    expect(run(gl).json['recipe'].experimental).toBe(true);
  });

  it('a configured recipe overrides every provider, including custom', () => {
    for (const tracker of [{}, { provider: 'custom', target: {} }]) {
      const root = project({ recipe: 'recipes/mine.md', ...tracker });
      write(join(root, 'recipes/mine.md'), 'x');
      spec(root, 'sample-1');
      const r = run(root);
      expect(r.json['recipe']).toMatchObject({ source: 'config', experimental: false });
      expect(r.json['recipe'].path).toEndWith('recipes/mine.md');
    }
  });

  it('rejects a recipe that escapes through a symlink', () => {
    const root = project({ recipe: 'link.md' });
    const outside = tmpDir();
    write(join(outside, 'secret.md'), 'x');
    require('node:fs').symlinkSync(join(outside, 'secret.md'), join(root, 'link.md'));
    spec(root, 'sample-1');
    expect(run(root).json['stop'].code).toBe('path-outside-workspace');
  });

  it('authoring templates must be inside the workspace and not dotenv files', () => {
    const dotenv = '.env.local';
    const root = project({ authoring: { epic: 'tpl/epic.md' } });
    write(join(root, 'tpl/epic.md'), 'x');
    spec(root, 'sample-1');
    expect(run(root).json['authoring'].epic).toEndWith('tpl/epic.md');

    const env = project({ authoring: { spec: `tpl/${dotenv}` } });
    write(join(env, `tpl/${dotenv}`), 'x');
    spec(env, 'sample-1');
    expect(run(env).json['stop'].code).toBe('authoring-env-file');

    const outside = tmpDir();
    write(join(outside, 't.md'), 'x');
    const out = project({ authoring: { seed: join(outside, 't.md') } });
    spec(out, 'sample-1');
    expect(run(out).json['stop'].code).toBe('path-outside-workspace');

    const linked = project({ authoring: { spec: 'tpl/plain.md' } });
    write(join(linked, dotenv), 'x');
    write(join(linked, 'tpl/x'), '');
    require('node:fs').symlinkSync(join(linked, dotenv), join(linked, 'tpl/plain.md'));
    spec(linked, 'sample-1');
    expect(run(linked).json['stop'].code).toBe('authoring-env-file');
  });
});
