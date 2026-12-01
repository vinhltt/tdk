import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  findConfigFile,
  parseConfig,
  findSubWorkspace,
  autoDetectSubWorkspace,
  findModule,
  autoDetectModule,
  validateModules,
  validatePathContainment,
  detectConfig,
  type SpecifyConfig,
} from '../../src/utils/index';
import { SpecifyConfigSchema, TRACKER_LIFECYCLE_STATUSES, TrackerConfigSchema } from '../../src/utils/types';
import { LIFECYCLE_STATUSES } from '../../src/commands/util/plan-root-status';

const TDK_CONFIG_PATH = resolve(import.meta.dir, '../../../../.specify.json');

describe('config.test.ts', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'tdk-test-'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  // --- findConfigFile tests ---

  it('C-01: findConfigFile from workspace root (.json) → returns path', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, JSON.stringify({ name: 'test' }));

    const result = findConfigFile(tempDir);
    expect(result).toBe(configPath);
  });

  it('C-02: findConfigFile from subdirectory → walks up', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, JSON.stringify({ name: 'test' }));

    const subDir = join(tempDir, 'src', 'api');
    mkdirSync(subDir, { recursive: true });

    const result = findConfigFile(subDir);
    expect(result).toBe(configPath);
  });

  it('C-03: findConfigFile no config → null', () => {
    const result = findConfigFile(tempDir);
    expect(result).toBeNull();
  });

  it('C-04: findConfigFile prefers .json over .yaml', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const jsonPath = join(specDir, '.specify.json');
    const yamlPath = join(specDir, '.specify.yaml');
    writeFileSync(jsonPath, JSON.stringify({ name: 'test' }));
    writeFileSync(yamlPath, 'name: test');

    const result = findConfigFile(tempDir);
    expect(result).toBe(jsonPath);
  });

  // --- parseConfig tests ---

  it('C-05: parseConfig valid JSON → validated config', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test-workspace',
      specs: { root: '.specify', defaultFolder: 'feature' },
    };
    writeFileSync(configPath, JSON.stringify(config));

    const { config: parsed, error } = parseConfig(configPath);
    expect(error).toBeNull();
    expect(parsed?.name).toBe('test-workspace');
    expect(parsed?.specs?.root).toBe('.specify');
  });

  it('C-05b: parseConfig accepts optional memory path with default', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, JSON.stringify({
      name: 'test-workspace',
      memory: { path: '.specify/project-memory' },
    }));

    const { config: parsed, error } = parseConfig(configPath);
    expect(error).toBeNull();
    expect(parsed?.memory?.path).toBe('.specify/project-memory');
    expect(parsed?.memory?.allowExternal).toBe(false);

    const defaulted = SpecifyConfigSchema.parse({ name: 'default-memory' });
    expect(defaulted.memory).toEqual({ path: '.specify/memory', allowExternal: false });
  });

  it('C-05b2: memory.allowExternal is opt-in and unknown memory keys are stripped', () => {
    const allowed = SpecifyConfigSchema.parse({
      name: 'external-memory',
      memory: { path: '../shared-memory', allowExternal: true, somethingElse: 'x' },
    });
    expect(allowed.memory).toEqual({ path: '../shared-memory', allowExternal: true });
    expect(SpecifyConfigSchema.safeParse({ name: 'bad', memory: { allowExternal: 'yes' } }).success).toBe(false);
  });

  it('C-05b3: memory.reader keeps a valid backend and defaults onUnavailable to ask', () => {
    const memoryOf = (reader: unknown) => SpecifyConfigSchema.parse({ name: 'reader', memory: { reader } }).memory;

    expect(memoryOf({ backend: 'file' })?.reader).toEqual({ backend: 'file' });
    expect(memoryOf({ backend: 'obsidian-cli', vault: 'Team Vault_1.0-a' })?.reader).toEqual({
      backend: 'obsidian-cli',
      vault: 'Team Vault_1.0-a',
      onUnavailable: 'ask',
    });
    for (const onUnavailable of ['ask', 'fallback', 'fail']) {
      expect(memoryOf({ backend: 'obsidian-cli', vault: 'v', onUnavailable })?.reader).toEqual({
        backend: 'obsidian-cli',
        vault: 'v',
        onUnavailable,
      });
    }
  });

  it('C-05b4: a malformed memory.reader parses as absent and never fails the config', () => {
    const malformed = [
      'obsidian-cli',
      5,
      null,
      ['file'],
      {},
      { backend: 'other-reader', vault: 'v' },
      { backend: 'obsidian-cli' },
      { backend: 'obsidian-cli', vault: 7 },
      { backend: 'obsidian-cli', vault: '' },
      { backend: 'obsidian-cli', vault: 'x'.repeat(65) },
      { backend: 'obsidian-cli', vault: 'a"b' },
      { backend: 'obsidian-cli', vault: 'v', onUnavailable: 'never' },
    ];
    for (const reader of malformed) {
      const parsed = SpecifyConfigSchema.safeParse({ name: 'reader', memory: { path: 'memory', reader } });
      expect(parsed.success).toBe(true);
      expect(parsed.data?.memory?.reader).toBeUndefined();
      expect(parsed.data?.memory?.path).toBe('memory');
    }
  });

  it('C-05c: parseConfig accepts current TDK config with rules.path', () => {
    const { config: parsed, error } = parseConfig(TDK_CONFIG_PATH);
    expect(error).toBeNull();
    expect(parsed?.name).toBe('tdk');
    expect(parsed?.rules).toEqual({ path: '.specify/rules' });
    expect('$schema' in (parsed as Record<string, unknown>)).toBe(false);
  });

  it('C-05d: parseConfig accepts rules.path config', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, JSON.stringify({
      name: 'rules-path-workspace',
      rules: { path: '.specify/rules' },
    }));

    const { config: parsed, error } = parseConfig(configPath);
    expect(error).toBeNull();
    expect(parsed?.rules).toEqual({ path: '.specify/rules' });
  });

  it('C-05e: detectConfig exposes inlineRules only for legacy rules arrays', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, JSON.stringify({
      name: 'rules-path-workspace',
      rules: { path: '.specify/rules' },
    }));

    expect(detectConfig({ cwd: tempDir }).inlineRules).toEqual([]);

    const inlineRules = [{ path: 'src/**/*.ts', content: 'Use strict TypeScript.' }];
    writeFileSync(configPath, JSON.stringify({
      name: 'inline-rules-workspace',
      rules: inlineRules,
    }));

    expect(detectConfig({ cwd: tempDir }).inlineRules).toEqual(inlineRules);
  });

  it('C-05f: parseConfig strips unknown sub-workspace and module fields', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, JSON.stringify({
      name: 'removed-field-workspace',
      subWorkspaces: [
        {
          name: 'backend',
          path: 'backend',
          pluginOwnedValue: { enabled: true },
          modules: [
            { name: 'api', path: 'api', pluginOwnedValue: { enabled: true } },
          ],
        },
      ],
    }));

    const { config: parsed, error } = parseConfig(configPath);
    expect(error).toBeNull();
    expect(Object.keys(parsed?.subWorkspaces?.[0] ?? {}).sort()).toEqual(['modules', 'name', 'path']);
    expect(Object.keys(parsed?.subWorkspaces?.[0]?.modules?.[0] ?? {}).sort()).toEqual(['name', 'path']);
  });

  it('C-06: parseConfig invalid JSON → error', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, '{ invalid json');

    const { config, error } = parseConfig(configPath);
    expect(config).toBeNull();
    expect(error).toContain('parse_error');
  });

  it('C-07: parseConfig YAML file → migration hint error', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.yaml');
    writeFileSync(configPath, 'name: test');

    const { config, error } = parseConfig(configPath);
    expect(config).toBeNull();
    expect(error).toContain('yaml_not_supported');
  });

  // --- findSubWorkspace tests ---

  it('C-08: findSubWorkspace by name → correct sw', () => {
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test',
      subWorkspaces: [
        { name: 'backend', path: 'backend' },
        { name: 'frontend', path: 'frontend' },
      ],
    };

    const sw = findSubWorkspace(config, 'backend');
    expect(sw?.name).toBe('backend');
    expect(sw?.path).toBe('backend');
  });

  it('C-09: findSubWorkspace not found → undefined', () => {
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test',
      subWorkspaces: [{ name: 'backend', path: 'backend' }],
    };

    const sw = findSubWorkspace(config, 'nonexistent');
    expect(sw).toBeUndefined();
  });

  it('C-10: autoDetectSubWorkspace CWD inside sw → sw name', () => {
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test',
      subWorkspaces: [
        { name: 'backend', path: 'backend' },
        { name: 'frontend', path: 'frontend' },
      ],
    };

    const backendDir = join(tempDir, 'backend', 'src');
    mkdirSync(backendDir, { recursive: true });

    const result = autoDetectSubWorkspace(config, tempDir, backendDir);
    expect(result).toBe('backend');
  });

  it('C-11: autoDetectSubWorkspace CWD at root → null', () => {
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test',
      subWorkspaces: [{ name: 'backend', path: 'backend' }],
    };

    const result = autoDetectSubWorkspace(config, tempDir, tempDir);
    expect(result).toBeNull();
  });

  it('C-12: autoDetectSubWorkspace prefix safety: "backend/" NOT match "backend-v2/"', () => {
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test',
      subWorkspaces: [
        { name: 'backend', path: 'backend' },
        { name: 'backend-v2', path: 'backend-v2' },
      ],
    };

    const backendDir = join(tempDir, 'backend', 'src');
    mkdirSync(backendDir, { recursive: true });

    const result = autoDetectSubWorkspace(config, tempDir, backendDir);
    expect(result).toBe('backend');
  });

  // --- findModule tests ---

  it('C-13: findModule by name → module', () => {
    const sw = {
      name: 'backend',
      path: 'backend',
      modules: [
        { name: 'api', path: 'api' },
        { name: 'auth', path: 'auth' },
      ],
    };

    const mod = findModule(sw, 'api');
    expect(mod?.name).toBe('api');
    expect(mod?.path).toBe('api');
  });

  it('C-14: findModule not found → undefined', () => {
    const sw = {
      name: 'backend',
      path: 'backend',
      modules: [{ name: 'api', path: 'api' }],
    };

    const mod = findModule(sw, 'nonexistent');
    expect(mod).toBeUndefined();
  });

  it('C-15: findModule no modules key → undefined', () => {
    const sw = { name: 'backend', path: 'backend' };
    const mod = findModule(sw, 'api');
    expect(mod).toBeUndefined();
  });

  // --- autoDetectModule tests ---

  it('C-16: autoDetectModule CWD inside module → module name', () => {
    const sw = {
      name: 'backend',
      path: 'backend',
      modules: [
        { name: 'api', path: 'api' },
        { name: 'auth', path: 'auth' },
      ],
    };

    const apiDir = join(tempDir, 'backend', 'api', 'src');
    mkdirSync(apiDir, { recursive: true });

    const result = autoDetectModule(sw, join(tempDir, 'backend'), apiDir);
    expect(result).toBe('api');
  });

  it('C-17: autoDetectModule longest match wins', () => {
    const sw = {
      name: 'backend',
      path: 'backend',
      modules: [
        { name: 'api', path: 'api' },
        { name: 'api-internal', path: 'api/internal' },
      ],
    };

    const internalDir = join(tempDir, 'backend', 'api', 'internal', 'src');
    mkdirSync(internalDir, { recursive: true });

    const result = autoDetectModule(sw, join(tempDir, 'backend'), internalDir);
    expect(result).toBe('api-internal');
  });

  // --- validateModules tests ---

  it('C-20: validateModules duplicate names → warning', () => {
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test',
      subWorkspaces: [
        {
          name: 'backend',
          path: 'backend',
          modules: [
            { name: 'api', path: 'api' },
            { name: 'api', path: 'api2' },
          ],
        },
      ],
    };

    const warnings = validateModules(config);
    expect(warnings.some(w => w.includes('Duplicate module name'))).toBe(true);
  });

  it('C-21: validateModules overlapping paths → warning', () => {
    const config: SpecifyConfig = {
      version: '1.0',
      name: 'test',
      subWorkspaces: [
        {
          name: 'backend',
          path: 'backend',
          modules: [
            { name: 'api', path: 'api' },
            { name: 'api-v2', path: 'api' },
          ],
        },
      ],
    };

    const warnings = validateModules(config);
    expect(warnings.some(w => w.includes('Overlapping module path'))).toBe(true);
  });

  // --- validatePathContainment tests ---

  it('validatePathContainment with ../ → throws', () => {
    expect(() => {
      validatePathContainment(tempDir, join(tempDir, '..', 'escape'));
    }).toThrow();
  });

  it('validatePathContainment safe path → no throw', () => {
    const safePath = join(tempDir, 'subdir', 'file');
    expect(() => {
      validatePathContainment(tempDir, safePath);
    }).not.toThrow();
  });
});

describe('tracker config schema', () => {
  const base = { provider: 'github', access: 'write', target: { repo: 'sample/sample-repo' } };

  it('keeps the lifecycle literal list equal to LIFECYCLE_STATUSES', () => {
    expect([...TRACKER_LIFECYCLE_STATUSES]).toEqual([...LIFECYCLE_STATUSES]);
  });

  it('applies defaults to a minimal block', () => {
    const parsed = TrackerConfigSchema.parse(base);
    expect(parsed).toMatchObject({ auto: false, recipe: null, createAt: 'specify', ticketIsIssueKey: false, closeOn: [] });
  });

  it('validates the target shape per provider', () => {
    const ok = (provider: string, target: unknown) => TrackerConfigSchema.safeParse({ ...base, provider, target }).success;
    expect(ok('github', { repo: 'sample/sample-repo', project: { owner: 'sample', number: 3 } })).toBe(true);
    expect(ok('github', { repo: 'not-a-repo' })).toBe(false);
    expect(ok('github', { repo: 'sample/sample-repo', project: { owner: 'sample', number: 0 } })).toBe(false);
    expect(ok('gitlab', { project: 'sample/group', host: 'gitlab.sample.test' })).toBe(true);
    expect(ok('gitlab', {})).toBe(false);
    expect(ok('jira', { projectKey: 'SAMPLE', site: 'sample.atlassian.test' })).toBe(true);
    expect(ok('jira', { site: 'x' })).toBe(false);
    expect(ok('backlog', { space: 'sample', projectKey: 'SAMPLE' })).toBe(true);
    expect(ok('backlog', { space: 'sample' })).toBe(false);
    expect(ok('custom', { anything: 1 })).toBe(true);
  });

  it('rejects unknown statusMap keys and empty values', () => {
    expect(TrackerConfigSchema.safeParse({ ...base, statusMap: { done: 'Closed' }, closeOn: ['done'] }).success).toBe(true);
    expect(TrackerConfigSchema.safeParse({ ...base, statusMap: { bogus: 'Closed' } }).success).toBe(false);
    expect(TrackerConfigSchema.safeParse({ ...base, statusMap: { done: '' } }).success).toBe(false);
    expect(TrackerConfigSchema.safeParse({ ...base, closeOn: ['bogus'] }).success).toBe(false);
  });

  it('parses an invalid tracker block as absent without failing the whole config', () => {
    const parsed = SpecifyConfigSchema.parse({ name: 'sample', tracker: { provider: 'github' } });
    expect(parsed.tracker).toBeUndefined();
    expect(SpecifyConfigSchema.parse({ name: 'sample', tracker: base }).tracker?.provider).toBe('github');
  });
});
