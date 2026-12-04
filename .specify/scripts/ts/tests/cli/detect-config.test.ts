import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { detectConfig } from '../../src/utils/index';

describe('detect-config.test.ts (integration)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'tdk-detect-'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  // --- detect-config integration tests (using detectConfig function directly) ---

  it('D-01: minimal config → configFound=true', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');
    writeFileSync(configPath, JSON.stringify({
      version: '1.0',
      name: 'test-workspace',
    }));

    const result = detectConfig({ cwd: tempDir });

    expect(result.configFound).toBe(true);
    expect(result.workspaceName).toBe('test-workspace');
  });

  it('D-02: dotnet config with --sub-workspace backend --module api → targetModule present', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');

    // Create a config with sub-workspace and module
    writeFileSync(configPath, JSON.stringify({
      version: '1.0',
      name: 'dotnet-app',
      subWorkspaces: [
        {
          name: 'backend',
          path: 'backend',
          modules: [
            { name: 'api', path: 'api' },
            { name: 'auth', path: 'auth' },
          ],
        },
      ],
    }));

    // Create the actual directory structure
    mkdirSync(join(tempDir, 'backend', 'api'), { recursive: true });
    mkdirSync(join(tempDir, 'backend', 'auth'), { recursive: true });

    const result = detectConfig({
      cwd: tempDir,
      subWorkspace: 'backend',
      module: 'api',
    });

    expect(result.configFound).toBe(true);
    expect((result.targetModule as any)?.name).toBe('api');
    expect(Object.keys(result.targetModule ?? {}).sort()).toEqual(['name', 'path', 'root']);
    expect((result.targetSubWorkspace as any)?.name).toBe('backend');
    expect(Object.keys(result.targetSubWorkspace?.modules?.[0] ?? {}).sort()).toEqual(['name', 'path', 'root']);
  });

  it('D-03: dotnet config with --module nope → error=module_not_found', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');

    writeFileSync(configPath, JSON.stringify({
      version: '1.0',
      name: 'dotnet-app',
      subWorkspaces: [
        {
          name: 'backend',
          path: 'backend',
          modules: [
            { name: 'api', path: 'api' },
          ],
        },
      ],
    }));

    mkdirSync(join(tempDir, 'backend', 'api'), { recursive: true });

    const result = detectConfig({
      cwd: tempDir,
      subWorkspace: 'backend',
      module: 'nope',
    });

    expect(result.error).toBe('module_not_found');
    expect(result.requestedModule).toBe('nope');
  });

  it('D-04: empty dir → configFound=false', () => {
    const result = detectConfig({ cwd: tempDir });

    expect(result.configFound).toBe(false);
  });

  it('D-06: minimal with --sub-workspace backend → current output key allowlist', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');

    writeFileSync(configPath, JSON.stringify({
      version: '1.0',
      name: 'test-app',
      subWorkspaces: [
        {
          name: 'backend',
          path: 'backend',
        },
      ],
    }));

    mkdirSync(join(tempDir, 'backend'), { recursive: true });

    const result = detectConfig({
      cwd: tempDir,
      subWorkspace: 'backend',
    });

    expect(result.configFound).toBe(true);
    expect(Object.keys(result).sort()).toEqual([
      'commands',
      'configFound',
      'defaultFolder',
      'docsPath',
      'docsSyncBackup',
      'docsSyncExclude',
      'inlineRules',
      'memoryPath',
      'metadata',
      'rulesFiles',
      'specsRoot',
      'subWorkspaces',
      'targetSubWorkspace',
      'warnings',
      'workspaceName',
      'workspaceRoot',
    ]);
  });

  it('D-extra: sub-workspace auto-detect from cwd inside sw', () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    const configPath = join(specDir, '.specify.json');

    writeFileSync(configPath, JSON.stringify({
      version: '1.0',
      name: 'test-app',
      subWorkspaces: [
        { name: 'backend', path: 'backend' },
        { name: 'frontend', path: 'frontend' },
      ],
    }));

    mkdirSync(join(tempDir, 'backend', 'src'), { recursive: true });
    mkdirSync(join(tempDir, 'frontend', 'src'), { recursive: true });

    // Call from inside backend directory
    const result = detectConfig({
      cwd: join(tempDir, 'backend', 'src'),
    });

    expect(result.configFound).toBe(true);
    expect((result.targetSubWorkspace as any)?.name).toBe('backend');
  });

  it('D-07: CLI stdout JSON envelope replaces rawConfig with featureEnv + testConfig', async () => {
    const specDir = join(tempDir, '.specify');
    mkdirSync(specDir);
    writeFileSync(join(specDir, '.specify.json'), JSON.stringify({
      version: '1.0',
      name: 'envelope-test',
      git: { prefixList: 'feat,fix' },
      test: { api: { outputDir: 'custom/api' } },
    }));

    // cliPath: tests/cli/<this-file> → up 2 → src/commands/detect-config.ts
    const cliPath = join(import.meta.dir, '..', '..', 'src', 'commands', 'detect-config.ts');
    const proc = Bun.spawn(['bun', 'run', cliPath], {
      cwd: tempDir,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const stdout = await new Response(proc.stdout).text();
    await proc.exited;

    const output = JSON.parse(stdout);
    // 3 focused assertions: envelope replaces rawConfig, featureEnv populated, testConfig populated
    expect(output.rawConfig).toBeUndefined();
    expect(output.featureEnv?.prefixList).toBe('feat,fix');
    expect(output.testConfig?.found).toBe(true);
  });

  describe('tracker envelope keys', () => {
    const cliPath = join(import.meta.dir, '..', '..', 'src', 'commands', 'detect-config.ts');

    async function runDetect(config: unknown): Promise<Record<string, unknown>> {
      const specDir = join(tempDir, '.specify');
      mkdirSync(specDir);
      writeFileSync(join(specDir, '.specify.json'), JSON.stringify(config));
      const proc = Bun.spawn(['bun', 'run', cliPath], { cwd: tempDir, stdout: 'pipe', stderr: 'pipe' });
      const stdout = await new Response(proc.stdout).text();
      await proc.exited;
      return JSON.parse(stdout) as Record<string, unknown>;
    }

    it('reports null for both keys when there is no tracker block', async () => {
      const output = await runDetect({ version: '1.0', name: 'sample' });
      expect(output.trackerConfig).toBeNull();
      expect(output.trackerConfigError).toBeNull();
    });

    it('returns the declaration string unchanged when it is a non-empty string', async () => {
      const declaration = 'use skill gh-community:gh-cli — repo sample-org/sample-repo; sync automatically';
      const output = await runDetect({ version: '1.0', name: 'sample', tracker: declaration });
      expect(output.trackerConfigError).toBeNull();
      expect(output.trackerConfig).toBe(declaration);
    });

    it('reports a migration error for the object block of tdk-tracker 1.x', async () => {
      const output = await runDetect({
        version: '1.0',
        name: 'sample',
        tracker: { provider: 'github', access: 'comment', target: { repo: 'sample-org/sample-repo' } },
      });
      expect(output.trackerConfig).toBeNull();
      expect(output.trackerConfigError).toContain('tracker is now a free-text declaration');
      expect(output.trackerConfigError).toContain('rewrite it as a string');
      expect(output.workspaceName).toBe('sample');
    });

    it('reports the same error for an empty or blank string', async () => {
      for (const tracker of ['', '   ']) {
        const output = await runDetect({ version: '1.0', name: 'sample', tracker });
        expect(output.trackerConfig).toBeNull();
        expect(output.trackerConfigError).toContain('tracker is now a free-text declaration');
        rmSync(join(tempDir, '.specify'), { recursive: true, force: true });
      }
    });

    it('leaves the other envelope keys unchanged', async () => {
      const output = await runDetect({ version: '1.0', name: 'sample' });
      expect(Object.keys(output).sort()).toEqual([
        'commands', 'configFound', 'defaultFolder', 'docsPath', 'docsSyncBackup', 'docsSyncExclude', 'featureEnv',
        'inlineRules', 'memoryPath', 'metadata', 'rulesFiles', 'specsRoot', 'subWorkspaces', 'testConfig',
        'trackerConfig', 'trackerConfigError', 'warnings', 'workspaceName', 'workspaceRoot',
      ]);
    });
  });
});
