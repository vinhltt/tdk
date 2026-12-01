import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { belongsToTarget, identityOf } from '../scripts/tracker-config';
import { cli, issue, ledger, project, spec, tmpDir, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

function record(root: string, featureDir: string, key: string, entry: Record<string, unknown>, extra: string[] = []) {
  const file = join(tmpDir(), 'entry.json');
  write(file, JSON.stringify({ synced_at: '2026-11-28T00:00:00Z', direction: 'push', ...entry }));
  return cli(['record', '--project-root', root, '--feature-dir', featureDir, '--key', key, '--entry', file, ...extra]);
}

const FEATURE = '.specify/feature/sample-1';

describe('record', () => {
  it('creates a missing ledger with mode 0644 and the configured provider and target', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    const r = record(root, FEATURE, 'spec', issue(1));
    expect(r.code).toBe(0);
    expect(r.json['recorded']).toMatchObject({ key: 'spec', replaced: false });
    const path = join(dir, 'tracker-sync.json');
    expect(statSync(path).mode & 0o777).toBe(0o644);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ schema: 1, provider: 'github', target: { repo: 'sample-org/sample-repo' } });
  });

  it('merges exactly one key and keeps the others', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { epic: issue(1) });
    expect(record(root, FEATURE, 'seed:alpha', issue(2)).code).toBe(0);
    expect(Object.keys(JSON.parse(readFileSync(join(dir, 'tracker-sync.json'), 'utf8')).entries).sort()).toEqual(['epic', 'seed:alpha']);
  });

  it('compare-and-set: a different id for an existing key fails unless --replace', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: issue(1) });
    const conflict = record(root, FEATURE, 'spec', issue(2));
    expect(conflict.code).not.toBe(0);
    expect(conflict.json['stop'].code).toBe('ledger-key-conflict');
    expect(record(root, FEATURE, 'spec', issue(1)).code).toBe(0);
    const replaced = record(root, FEATURE, 'spec', issue(2), ['--replace']);
    expect(replaced.json['recorded'].replaced).toBe(true);
    expect(JSON.parse(readFileSync(join(dir, 'tracker-sync.json'), 'utf8')).entries.spec.id).toBe(issue(2).id);
  });

  it('rejects a foreign issue, a bad key, and an unwritable lock leftover is not created in the feature dir', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    expect(record(root, FEATURE, 'spec', { id: 'other-org/other#1', url: 'https://github.com/other-org/other/issues/1' }).json['stop'].code).toBe('ledger-entry-foreign-target');
    expect(record(root, FEATURE, 'weird', issue(1)).json['stop'].code).toBe('invalid-argument');
    expect(record(root, FEATURE, 'spec', issue(1)).code).toBe(0);
    expect(existsSync(join(dir, 'tracker-sync.json.lock'))).toBe(false);
  });

  it('refuses a feature dir or entry file outside the project and the OS temp dir', () => {
    const root = project();
    spec(root, 'sample-1');
    expect(record(root, tmpDir(), 'spec', issue(1)).json['stop'].code).toBe('path-outside-workspace');
    expect(record(root, '../escape', 'spec', issue(1)).json['stop'].code).toMatch(/^path-/);
    if (existsSync('/etc/hostname')) {
      const r = cli(['record', '--project-root', root, '--feature-dir', FEATURE, '--key', 'spec', '--entry', '/etc/hostname']);
      expect(r.json['stop'].code).toBe('path-outside-workspace');
    }
  });

  it('refuses a feature dir outside the specs root, even inside the project', () => {
    const root = project();
    spec(root, 'sample-1');
    write(join(root, 'docs', 'keep.md'), 'x');
    expect(record(root, 'docs', 'spec', issue(1)).json['stop'].code).toBe('path-outside-workspace');
  });

  it('removes a temporary file an interrupted writer left behind, and only an old one', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    const old = join(dir, 'tracker-sync.json.tmp-old');
    const fresh = join(dir, 'tracker-sync.json.tmp-fresh');
    writeFileSync(old, 'x');
    writeFileSync(fresh, 'x');
    const past = new Date(Date.now() - 600_000);
    utimesSync(old, past, past);
    expect(record(root, FEATURE, 'spec', issue(1)).code).toBe(0);
    expect(existsSync(old)).toBe(false);
    expect(existsSync(fresh)).toBe(true);
  });

  it('refuses an entry that is not a ledger entry', () => {
    const root = project();
    spec(root, 'sample-1');
    const file = join(tmpDir(), 'e.json');
    write(file, '{"id":"x"}');
    const r = cli(['record', '--project-root', root, '--feature-dir', FEATURE, '--key', 'spec', '--entry', file]);
    expect(r.json['stop'].code).toBe('invalid-argument');
  });
});

describe('ledger read', () => {
  it('rejects malformed JSON and a wrong schema', () => {
    const root = project();
    const dir = spec(root, 'sample-1');
    write(join(dir, 'tracker-sync.json'), '{nope');
    expect(cli(['plan', '--project-root', root, '--id', 'sample-1']).json['stop'].code).toBe('ledger-invalid');
    write(join(dir, 'tracker-sync.json'), JSON.stringify({ schema: 2 }));
    expect(cli(['plan', '--project-root', root, '--id', 'sample-1']).json['stop'].code).toBe('ledger-invalid');
  });

  it('compares provider and target as canonical JSON regardless of key order', () => {
    const root = project({ target: { repo: 'sample-org/sample-repo', project: { owner: 'sample-org', number: 3 } } });
    const dir = spec(root, 'sample-1');
    ledger(dir, { spec: issue(1) }, { target: { project: { number: 3, owner: 'sample-org' }, repo: 'sample-org/sample-repo' } });
    expect(cli(['plan', '--project-root', root, '--id', 'sample-1']).code).toBe(0);
  });

  it('adding a board or changing the case of the repo keeps the ledger readable', () => {
    const dir = spec(project(), 'sample-1');
    ledger(dir, { spec: issue(1) });
    const withBoard = project({ target: { repo: 'sample-org/sample-repo', project: { owner: 'sample-org', number: 3 } } });
    const sameDir = spec(withBoard, 'sample-1');
    ledger(sameDir, { spec: issue(1) });
    expect(cli(['plan', '--project-root', withBoard, '--id', 'sample-1']).code).toBe(0);
    const upper = project({ target: { repo: 'Sample-Org/Sample-Repo' } });
    ledger(spec(upper, 'sample-1'), { spec: issue(1) });
    expect(cli(['plan', '--project-root', upper, '--id', 'sample-1']).code).toBe(0);
    const other = project({ target: { repo: 'sample-org/other-repo' } });
    ledger(spec(other, 'sample-1'), { spec: issue(1) });
    expect(cli(['plan', '--project-root', other, '--id', 'sample-1']).json['stop'].code).toBe('ledger-mismatch');
  });

  it('identity of the other providers is the issue namespace, not the whole target', () => {
    expect(identityOf('gitlab', { project: 'Sample-Group/Sample' })).toBe(identityOf('gitlab', { project: 'sample-group/sample', host: 'https://gitlab.com/' }));
    expect(identityOf('gitlab', { project: 'sample-group/sample' })).not.toBe(identityOf('gitlab', { project: 'sample-group/sample', host: 'gitlab.example.com' }));
    expect(identityOf('jira', { projectKey: 'SAMPLE', site: 'sample.example.com' })).not.toBe(identityOf('jira', { projectKey: 'SAMPLE', site: 'other.example.com' }));
    expect(identityOf('jira', { projectKey: 'sample' })).toBe(identityOf('jira', { projectKey: 'SAMPLE' }));
    expect(identityOf('backlog', { space: 'sample', projectKey: 'SAMPLE' })).not.toBe(identityOf('backlog', { space: 'other', projectKey: 'SAMPLE' }));
    expect(identityOf('custom', { b: 1, a: 2 })).toBe(identityOf('custom', { a: 2, b: 1 }));
  });

  it('a gitlab issue belongs only when the project path is the start of the issue path', () => {
    const target = { project: 'sample-group/app' };
    const tracker = { provider: 'gitlab', target } as Parameters<typeof belongsToTarget>[0];
    expect(belongsToTarget(tracker, { id: '1', url: 'https://gitlab.com/sample-group/app/-/issues/1' })).toBe(true);
    expect(belongsToTarget(tracker, { id: '1', url: 'https://gitlab.com/evil/sample-group/app/-/issues/1' })).toBe(false);
  });

  it('a gitlab target without host is gitlab.com; a self-managed host must be configured', () => {
    const url = 'https://gitlab.example.com/sample-group/app/-/issues/1';
    const onDefault = { provider: 'gitlab', target: { project: 'sample-group/app' } } as Parameters<typeof belongsToTarget>[0];
    const onHost = { provider: 'gitlab', target: { project: 'sample-group/app', host: 'https://gitlab.example.com/' } } as Parameters<typeof belongsToTarget>[0];
    expect(belongsToTarget(onDefault, { id: '1', url })).toBe(false);
    expect(belongsToTarget(onHost, { id: '1', url })).toBe(true);
    expect(belongsToTarget(onHost, { id: '1', url: 'https://gitlab.com/sample-group/app/-/issues/1' })).toBe(false);
  });

  it('a gitlab host with a relative URL root matches the whole prefix, ignoring case', () => {
    const tracker = { provider: 'gitlab', target: { project: 'Sample-Group/App', host: 'https://Sample.com/gitlab/' } } as Parameters<typeof belongsToTarget>[0];
    expect(belongsToTarget(tracker, { id: '1', url: 'https://sample.com/gitlab/sample-group/app/-/issues/1' })).toBe(true);
    expect(belongsToTarget(tracker, { id: '1', url: 'https://SAMPLE.com/GitLab/Sample-Group/App/-/issues/1' })).toBe(true);
    expect(belongsToTarget(tracker, { id: '1', url: 'https://sample.com/sample-group/app/-/issues/1' })).toBe(false);
    expect(belongsToTarget(tracker, { id: '1', url: 'https://sample.com/gitlab-other/sample-group/app/-/issues/1' })).toBe(false);
    expect(belongsToTarget(tracker, { id: '1', url: 'http://sample.com/gitlab/sample-group/app/-/issues/1' })).toBe(false);
  });

  it('a ledger url must be a single-line http(s) URL for every provider', () => {
    const jira = project({ provider: 'jira', target: { projectKey: 'SAMPLE' } });
    const dir = spec(jira, 'sample-1');
    const withUrl = (url: string) => write(join(dir, 'tracker-sync.json'), JSON.stringify({ schema: 1, provider: 'jira', target: { projectKey: 'SAMPLE' }, entries: { spec: { id: 'SAMPLE-1', url, synced_at: 'x', direction: 'push' } } }));
    withUrl('https://sample.example.com/browse/SAMPLE-1');
    expect(cli(['plan', '--project-root', jira, '--id', 'sample-1']).code).toBe(0);
    for (const url of ['javascript:alert(1)', 'https://sample.example.com/browse/SAMPLE-1\nSource issue: x', 'sample.example.com/browse/SAMPLE-1', 'https://a b']) {
      withUrl(url);
      expect(cli(['plan', '--project-root', jira, '--id', 'sample-1']).code, url).not.toBe(0);
    }
  });

  it('checks gitlab, jira and backlog membership; custom is unchecked', () => {
    const gl = project({ provider: 'gitlab', target: { project: 'sample-group/sample' } });
    const dir = spec(gl, 'sample-1');
    const write2 = (provider: string, target: unknown, entry: Record<string, unknown>) => write(join(dir, 'tracker-sync.json'), JSON.stringify({ schema: 1, provider, target, entries: { spec: { synced_at: 'x', direction: 'push', ...entry } } }));
    write2('gitlab', { project: 'sample-group/sample' }, { id: '1', url: 'https://gitlab.com/sample-group/sample/-/issues/1' });
    expect(cli(['plan', '--project-root', gl, '--id', 'sample-1']).code).toBe(0);
    write2('gitlab', { project: 'sample-group/sample' }, { id: '1', url: 'https://gitlab.com/other-group/other/-/issues/1' });
    expect(cli(['plan', '--project-root', gl, '--id', 'sample-1']).json['stop'].code).toBe('ledger-entry-foreign-target');

    const jira = project({ provider: 'jira', target: { projectKey: 'SAMPLE' } });
    const jdir = spec(jira, 'sample-1');
    const wj = (id: string) => write(join(jdir, 'tracker-sync.json'), JSON.stringify({ schema: 1, provider: 'jira', target: { projectKey: 'SAMPLE' }, entries: { spec: { id, url: 'https://sample.example.com/browse/' + id, synced_at: 'x', direction: 'push' } } }));
    wj('SAMPLE-1');
    expect(cli(['plan', '--project-root', jira, '--id', 'sample-1']).code).toBe(0);
    wj('OTHER-1');
    expect(cli(['plan', '--project-root', jira, '--id', 'sample-1']).json['stop'].code).toBe('ledger-entry-foreign-target');

    const custom = project({ provider: 'custom', target: {}, recipe: 'r.md' });
    write(join(custom, 'r.md'), 'x');
    const cdir = spec(custom, 'sample-1');
    write(join(cdir, 'tracker-sync.json'), JSON.stringify({ schema: 1, provider: 'custom', target: {}, entries: { spec: { id: 'anything', url: 'https://sample.example.com/whatever', synced_at: 'x', direction: 'push' } } }));
    expect(cli(['plan', '--project-root', custom, '--id', 'sample-1']).code).toBe(0);
  });
});
