import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TRACKER_ACCESS_LEVELS, TRACKER_PROVIDERS } from '../../../../../scripts/ts/src/utils/types';
import { ACTION_KINDS } from '../scripts/tracker-actions';
import { STOP_CODES } from '../scripts/tracker-errors';
import { cli, epic, project, SCRIPTS, spec, useTempDirCleanup } from './fixtures';

useTempDirCleanup();

const CONTRACT = readFileSync(join(import.meta.dir, '../references/action-plan-contract.md'), 'utf8');

describe('contract document', () => {
  it('documents every stop code and every action kind', () => {
    for (const code of STOP_CODES) expect(CONTRACT, code).toContain(`\`${code}\``);
    for (const kind of ACTION_KINDS) expect(CONTRACT, kind).toContain(`\`${kind}\``);
  });

  it('lists only stop codes the code defines', () => {
    const documented = [...CONTRACT.split('## Stop codes')[1]!.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]);
    expect(documented.sort()).toEqual([...STOP_CODES].sort());
  });

  it('config enums stay the ones the schema exports', () => {
    expect(TRACKER_PROVIDERS).toEqual(['github', 'gitlab', 'jira', 'backlog', 'custom']);
    expect(TRACKER_ACCESS_LEVELS).toEqual(['readonly', 'comment', 'write']);
  });
});

describe('built bundle', () => {
  const bundle = join(SCRIPTS, 'tracker-action-plan.js');

  it('prints only JSON and matches the TypeScript entry', () => {
    expect(existsSync(bundle), 'run bun run build first').toBe(true);
    const root = project();
    epic(root, 'sample-epic', ['alpha']);
    spec(root, 'sample-1');
    for (const id of ['sample-epic', 'sample-1']) {
      const args = ['plan', '--project-root', root, '--id', id];
      const fromBundle = cli(args, 'tracker-action-plan.js');
      expect(fromBundle.code).toBe(0);
      expect(fromBundle.stdout.trim().split('\n')).toHaveLength(1);
      const { recipe: a, ...bundleRest } = fromBundle.json;
      const { recipe: b, ...sourceRest } = cli(args).json;
      expect(bundleRest).toEqual(sourceRest);
      expect(a.path).toEndWith('references/providers/github.md');
      expect(b.path).toEndWith('references/providers/github.md');
    }
  });

  it('prints a JSON stop and exits non-zero', () => {
    const r = cli(['plan', '--project-root', project(null), '--id', 'sample-1'], 'tracker-action-plan.js');
    expect(r.code).toBe(1);
    expect(r.json).toMatchObject({ schema: 1, stop: { code: 'not-configured' } });
  });

  it('does not inline the parser that the shared module only builds', () => {
    const text = readFileSync(bundle, 'utf8');
    expect(text).not.toContain('program.parse()');
  });
});

describe('--help', () => {
  const usage = (script: string, args: string[]) => {
    const run = Bun.spawnSync([process.execPath, '--no-install', join(SCRIPTS, script), ...args], { stdout: 'pipe', stderr: 'pipe' });
    return { code: run.exitCode, out: run.stdout.toString(), err: run.stderr.toString() };
  };

  for (const script of ['tracker-action-plan.ts', 'tracker-action-plan.js']) {
    it(`${script}: each command prints its usage on stdout and exits 0, without a project or config`, () => {
      for (const command of ['plan', 'record', 'pull-seed', 'redact']) {
        const run = usage(script, [command, '--help']);
        expect(run.code, command).toBe(0);
        expect(run.err).toBe('');
        expect(run.out).toStartWith(`usage: tracker-action-plan ${command} --project-root <dir>`);
        expect(run.out.trim().split('\n').length).toBe(2);
      }
      expect(usage(script, ['plan', '--help']).out).toContain('[--accept-drift] [--force]');
    });

    it(`${script}: --help alone lists every command`, () => {
      const run = usage(script, ['--help']);
      expect(run.code).toBe(0);
      for (const command of ['plan', 'record', 'pull-seed', 'redact']) expect(run.out).toContain(`${command} --project-root`);
    });
  }

  it('does not change what a run without --help prints', () => {
    expect(cli(['plan', '--bogus']).json['stop'].code).toBe('invalid-argument');
  });
});

it('a missing project root is path-not-found', () => {
  expect(cli(['plan', '--project-root', '/nonexistent-sample-root', '--id', 'x']).json['stop'].code).toBe('path-not-found');
});
