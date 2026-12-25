import { describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { buildCodexWritePlan } from '../src/codex-output-writer';
import { buildWrapperScript, CODEX_CAPABILITY_TABLE } from '../src/lib/harness-transform';
import { discoverFlatClaudeInventory } from '../src/flat-claude-adapter';
import { makeConsumer } from './fixtures';

function writeFile(root: string, relativePath: string, content: string): void {
  const filePath = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
}

describe('codex output writer', () => {
  test('preserves non-node hook commands and quoted args through shell wrappers', async () => {
    const consumer = makeConsumer('tdk-output-hook-shell-');
    writeFile(consumer.root, '.claude/hooks/foo.sh', 'printf "{}"');
    writeFile(consumer.root, '.claude/settings.json', JSON.stringify({
      hooks: {
        PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'bash .claude/hooks/foo.sh "two words"' }] }],
      },
    }));

    const writePlan = await buildCodexWritePlan(discoverFlatClaudeInventory(consumer.root));
    const wrapper = writePlan.files.find((file) => file.targetRelativePath.includes('.codex/hooks/wrappers/'));

    expect(wrapper?.content.toString('utf-8')).toContain('bash .codex/hooks/foo.sh \\"two words\\"');
    expect(wrapper?.content.toString('utf-8')).toContain(process.platform === 'win32' ? '"cmd.exe"' : '"sh"');
  });

  test('removes stale convert-flat hooks while preserving user-owned hooks', async () => {
    const consumer = makeConsumer('tdk-output-stale-hooks-');
    writeFile(consumer.root, '.codex/hooks.json', JSON.stringify({
      PreToolUse: [{ command: 'node "hooks/wrappers/old.cjs"', _origin: 'convert-flat' }],
      UserPromptSubmit: [{ command: 'user-owned' }],
    }));
    writeFile(consumer.root, '.claude/settings.json', JSON.stringify({ hooks: {} }));

    const writePlan = await buildCodexWritePlan(discoverFlatClaudeInventory(consumer.root));
    const hooksJson = writePlan.files.find((file) => file.targetRelativePath === '.codex/hooks.json');
    const parsed = JSON.parse(hooksJson?.content.toString('utf-8') ?? '{}');

    expect(hooksJson).toBeDefined();
    expect(parsed.PreToolUse).toBeUndefined();
    expect(parsed.UserPromptSubmit).toEqual([{ command: 'user-owned' }]);
  });

  test('uses distinct wrappers for same command with different timeouts', async () => {
    const consumer = makeConsumer('tdk-output-timeout-wrappers-');
    writeFile(consumer.root, '.claude/hooks/foo.sh', 'printf "{}"');
    writeFile(consumer.root, '.claude/settings.json', JSON.stringify({
      hooks: {
        PreToolUse: [{
          hooks: [
            { type: 'command', command: 'bash .claude/hooks/foo.sh', timeout: 1000 },
            { type: 'command', command: 'bash .claude/hooks/foo.sh', timeout: 2000 },
          ],
        }],
      },
    }));

    const writePlan = await buildCodexWritePlan(discoverFlatClaudeInventory(consumer.root));
    const wrappers = writePlan.files.filter((file) => file.targetRelativePath.includes('.codex/hooks/wrappers/'));
    const hooksJson = writePlan.files.find((file) => file.targetRelativePath === '.codex/hooks.json');
    const parsed = JSON.parse(hooksJson?.content.toString('utf-8') ?? '{}');

    expect(wrappers).toHaveLength(2);
    expect(new Set(parsed.PreToolUse.map((hook: { command: string }) => hook.command)).size).toBe(2);
    expect(parsed.PreToolUse.map((hook: { timeout: number }) => hook.timeout).sort()).toEqual([1000, 2000]);
  });
});

describe('codex hook wrapper', () => {
  test('a project-root node invocation runs the hook without a shell, rooted at CLAUDE_PROJECT_DIR', () => {
    const consumer = makeConsumer('tdk-wrapper-project-root-');
    writeFile(consumer.root, '.codex/hooks/probe.cjs', [
      'const stdin = require("node:fs").readFileSync(0, "utf8");',
      'process.stdout.write(JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), harness: process.env.TDK_HARNESS, stdin }));',
    ].join('\n'));
    const wrapper = buildWrapperScript({
      script: [{ kind: 'project-root' }, { kind: 'literal', value: '/.codex/hooks/probe.cjs' }],
      args: [[{ kind: 'literal', value: 'two words' }], [{ kind: 'project-root' }, { kind: 'literal', value: '/data' }]],
      cdProjectRoot: true,
    }, CODEX_CAPABILITY_TABLE.at(-1)!);
    expect(wrapper).not.toContain('"sh"');
    expect(wrapper).not.toContain('cmd.exe');
    expect(wrapper).toContain('//   cd "$CLAUDE_PROJECT_DIR" && node ${CLAUDE_PROJECT_DIR}/.codex/hooks/probe.cjs two words ${CLAUDE_PROJECT_DIR}/data');
    writeFile(consumer.root, '.codex/hooks/wrappers/probe-wrapper.cjs', wrapper);

    const payload = JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'status' });
    const run = spawnSync('node', [path.join(consumer.root, '.codex/hooks/wrappers/probe-wrapper.cjs')], {
      cwd: os.tmpdir(),
      env: { ...process.env, CLAUDE_PROJECT_DIR: consumer.root },
      input: payload,
      encoding: 'utf-8',
    });

    expect(run.status, run.stderr).toBe(0);
    const output = JSON.parse(run.stdout) as { args: string[]; cwd: string; harness: string; stdin: string };
    expect(output.args).toEqual(['two words', `${consumer.root}/data`]);
    expect(fs.realpathSync.native(output.cwd)).toBe(fs.realpathSync.native(consumer.root));
    expect(output.harness).toBe('codex');
    expect(output.stdin).toBe(payload);
  });
});
