import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';

export interface FixtureConsumer {
  root: string;
  scriptsDir: string;
  pluginRoot: string;
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** Includes directories, file bytes/metadata, and links without following them. */
export function treeHash(root: string): string {
  const hash = createHash('sha256');
  const visit = (relative: string): void => {
    const absolute = path.join(root, relative);
    const stat = fs.lstatSync(absolute);
    hash.update(JSON.stringify([relative, stat.mode, stat.mtimeMs]));
    if (stat.isSymbolicLink()) hash.update(JSON.stringify(fs.readlinkSync(absolute)));
    else if (stat.isDirectory()) {
      for (const name of fs.readdirSync(absolute).sort()) visit(path.join(relative, name));
    } else hash.update(fs.readFileSync(absolute));
  };
  visit('');
  return hash.digest('hex');
}

/**
 * Temp roots handed out by makeTempDir, keyed by the test file that created them.
 * Bun runs every test file in one process and sets Bun.main to the file being run,
 * so the key tells tests/preload.ts which roots belong to a file that has finished.
 */
const createdRoots = new Map<string, string[]>();

/** Creates a directory under os.tmpdir() that is removed once the creating test file has run. */
export function makeTempDir(prefix: string): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const owned = createdRoots.get(Bun.main);
  if (owned) owned.push(root);
  else createdRoots.set(Bun.main, [root]);
  return root;
}

/**
 * Removes the temp roots created through makeTempDir, except those owned by keepFile.
 * Every root is attempted before the first failure is reported, so one locked path
 * (a Windows handle not yet released) does not leave the others behind.
 */
export function cleanupTempRoots(keepFile?: string): void {
  const failures: unknown[] = [];
  for (const [file, roots] of createdRoots) {
    if (file === keepFile) continue;
    createdRoots.delete(file);
    for (const root of roots) {
      try {
        fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch (error) {
        failures.push(error);
      }
    }
  }
  if (failures.length > 0) throw new AggregateError(failures, `Could not remove ${failures.length} test temp root(s)`);
}

export function makeConsumer(prefix = 'tdk-harness-'): FixtureConsumer {
  const root = makeTempDir(prefix);
  const scriptsDir = path.join(root, '.specify', 'scripts', 'ts');
  const pluginRoot = path.join(root, '.specify', 'plugins', 'tdk-core');
  fs.mkdirSync(scriptsDir, { recursive: true });
  fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
  fs.mkdirSync(pluginRoot, { recursive: true });
  return { root, scriptsDir, pluginRoot };
}

export function pluginRoot(consumer: FixtureConsumer, plugin = 'tdk-core'): string {
  return path.join(consumer.root, '.specify', 'plugins', plugin);
}

export function writePluginFile(consumer: FixtureConsumer, relativePath: string, content: string, plugin = 'tdk-core'): void {
  const filePath = path.join(pluginRoot(consumer, plugin), relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
}

export function writeManifest(consumer: FixtureConsumer, files: Record<string, string>, plugin = 'tdk-core'): void {
  writeMultiPluginManifest(consumer, {
    [plugin]: { version: '1.0.0', files },
  });
}

export function writeMultiPluginManifest(consumer: FixtureConsumer, plugins: Record<string, { version: string; files: Record<string, string>; skills?: string[] }>): void {
  const manifestPath = path.join(consumer.root, '.specify', 'plugins', 'manifest.json');
  const manifestPlugins: Record<string, unknown> = {};
  for (const [name, plugin] of Object.entries(plugins)) {
    manifestPlugins[name] = {
      version: plugin.version,
      components: {
        skills: Object.fromEntries((plugin.skills ?? []).map((skill) => [skill, { version: plugin.version }])),
        agents: {},
        hooks: {},
        commands: {},
      },
      files: plugin.files,
    };
  }
  fs.writeFileSync(manifestPath, JSON.stringify({
    algorithm: 'sha256',
    generated_at: '2026-05-29T00:00:00Z',
    plugins: manifestPlugins,
  }, null, 2), 'utf-8');
}

export function writePluginDependencyPolicy(
  consumer: FixtureConsumer,
  policy: { requiredPlugins: string[]; dependencies: Record<string, string[]> } = {
    requiredPlugins: [],
    dependencies: {},
  },
  skillOverrides?: Record<string, string>,
): void {
  const policyPath = path.join(consumer.root, '.specify', 'plugins', 'tdk-settings.json');
  const policyContent = `${JSON.stringify({
    version: 1,
    plugins: policy,
    ...(skillOverrides ? { harnesses: { claude: { skillOverrides } } } : {}),
  }, null, 2)}\n`;
  fs.writeFileSync(policyPath, policyContent, 'utf-8');
  const releaseManifestPath = path.join(consumer.root, '.specify', 'release-manifest.json');
  fs.writeFileSync(releaseManifestPath, JSON.stringify({
    schemaVersion: 1,
    algorithm: 'sha256',
    files: {
      '.specify/plugins/tdk-settings.json': {
        sha256: sha256(policyContent),
        size: Buffer.byteLength(policyContent),
      },
    },
  }, null, 2), 'utf-8');
}

export function writeBasicPlugin(consumer: FixtureConsumer): void {
  const skill = '# Skill\n';
  const agent = '# Agent\n';
  const gateway = '#!/usr/bin/env node\n';
  const lib = 'module.exports = {};\n';
  const script = 'console.log("ok");\n';
  const hooksJson = JSON.stringify({
    hooks: {
      UserPromptSubmit: [
        {
          matcher: '*',
          hooks: [
            { type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/hook-gateway.cjs" dev-context-injector' },
          ],
        },
      ],
    },
  }, null, 2);

  writePluginFile(consumer, 'skills/demo/SKILL.md', skill);
  writePluginFile(consumer, 'agents/demo.md', agent);
  writePluginFile(consumer, 'hooks/hook-gateway.cjs', gateway);
  writePluginFile(consumer, 'hooks/hooks.json', hooksJson);
  writePluginFile(consumer, 'lib/demo.cjs', lib);
  writePluginFile(consumer, 'scripts/demo.js', script);
  writeManifest(consumer, {
    'skills/demo/SKILL.md': sha256(skill),
    'agents/demo.md': sha256(agent),
    'hooks/hook-gateway.cjs': sha256(gateway),
    'hooks/hooks.json': sha256(hooksJson),
    'lib/demo.cjs': sha256(lib),
    'scripts/demo.js': sha256(script),
  });
}

export function writePrefixedSkillPlugin(consumer: FixtureConsumer, plugin = 'tdk-core'): void {
  const skill = '# tdk-demo\nUse tdk-demo from command text.\n';
  writePluginFile(consumer, 'skills/tdk-demo/SKILL.md', skill, plugin);
  writeMultiPluginManifest(consumer, {
    [plugin]: {
      version: '1.0.0',
      files: { 'skills/tdk-demo/SKILL.md': sha256(skill) },
    },
  });
}

export function writeHookOnlyPlugin(consumer: FixtureConsumer, plugin: string, hookName = 'shared-gateway.cjs'): void {
  const gateway = `#!/usr/bin/env node\nconsole.log("${plugin}");\n`;
  const hooksJson = JSON.stringify({
    hooks: {
      UserPromptSubmit: [
        {
          matcher: '*',
          hooks: [
            { type: 'command', command: `node "\${CLAUDE_PLUGIN_ROOT}/hooks/${hookName}" ${plugin}` },
          ],
        },
      ],
    },
  }, null, 2);
  writePluginFile(consumer, `hooks/${hookName}`, gateway, plugin);
  writePluginFile(consumer, 'hooks/hooks.json', hooksJson, plugin);
}
