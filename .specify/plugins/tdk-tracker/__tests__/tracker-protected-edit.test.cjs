'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { trackerConfig, makeProject, runGateway } = require('./tracker-test-helpers.cjs');

let dir;
const specifyPath = () => path.join(dir, '.specify', '.specify.json');
const edit = (file, oldString, newString, extra) => ({
  tool_name: 'Edit',
  tool_input: Object.assign({ file_path: file, old_string: oldString, new_string: newString }, extra),
});
const status = (payload) => runGateway(dir, payload).status;

afterEach(() => { if (dir) fs.rmSync(dir, { recursive: true, force: true }); });

describe('.specify.json edits with a tracker block', () => {
  beforeEach(() => {
    dir = makeProject({
      name: 'sample',
      tracker: trackerConfig('github', 'comment', { auto: false }),
      hooks: { disabled: [] },
    });
  });

  it('blocks raising access, passes lowering access', () => {
    assert.equal(status(edit(specifyPath(), '"access": "comment"', '"access": "write"')), 2);
    assert.equal(status(edit(specifyPath(), '"access": "comment"', '"access": "readonly"')), 0);
    assert.equal(status(edit(specifyPath(), '"access": "comment"', '"access": "comment"')), 0);
  });

  it('passes unrelated key edits', () => {
    assert.equal(status(edit(specifyPath(), '"name": "sample"', '"name": "renamed"')), 0);
  });
});

describe('.specify.json edits when the old access value is unknown', () => {
  beforeEach(() => {
    dir = makeProject({ name: 'sample', tracker: trackerConfig('github', 'read-only', { auto: false }) });
  });

  it('treats the unknown level as readonly: raising is blocked, fixing to readonly passes', () => {
    assert.equal(status(edit(specifyPath(), '"access": "read-only"', '"access": "write"')), 2);
    assert.equal(status(edit(specifyPath(), '"access": "read-only"', '"access": "comment"')), 2);
    assert.equal(status(edit(specifyPath(), '"access": "read-only"', '"access": "readonly"')), 0);
  });
});

describe('.specify.json edits with a tracker block (continued)', () => {
  beforeEach(() => {
    dir = makeProject({
      name: 'sample',
      tracker: trackerConfig('github', 'comment', { auto: false }),
      hooks: { disabled: [] },
    });
  });

  it('blocks changing provider, target, auto, recipe, authoring', () => {
    assert.equal(status(edit(specifyPath(), '"provider": "github"', '"provider": "custom"')), 2);
    assert.equal(status(edit(specifyPath(), 'sample-org/sample-repo', 'other-org/other-repo')), 2);
    assert.equal(status(edit(specifyPath(), '"auto": false', '"auto": true')), 2);
    assert.equal(status(edit(specifyPath(), '"auto": false', '"auto": false, "recipe": "x.md"')), 2);
    assert.equal(status(edit(specifyPath(), '"auto": false', '"auto": false, "authoring": {"epic": "e.md"}')), 2);
  });

  it('schema defaults are normalized before comparing', () => {
    assert.equal(status(edit(specifyPath(), '"auto": false', '"auto": false, "recipe": null')), 0);
    assert.equal(status(edit(specifyPath(), '"auto": false', '"auto": false, "authoring": {}, "closeOn": [], "createAt": "specify"')), 0);
    assert.equal(status(edit(specifyPath(), '"auto": false', '"auto": false, "recipe": "r.md"')), 2);
  });

  it('blocks removing the tracker block and adding the guard to hooks.disabled', () => {
    assert.equal(status(edit(specifyPath(), '"tracker"', '"tracker_off"')), 2);
    assert.equal(status(edit(specifyPath(), '"disabled": []', '"disabled": ["tracker-write-guard"]')), 2);
    assert.equal(status(edit(specifyPath(), '"disabled": []', '"disabled": ["other-hook"]')), 0);
  });

  it('replace_all is applied to every occurrence', () => {
    fs.writeFileSync(specifyPath(), JSON.stringify({
      name: 'sample', x: 'comment', tracker: trackerConfig('github', 'comment'),
    }, null, 2));
    assert.equal(status(edit(specifyPath(), 'comment', 'write', { replace_all: true })), 2);
    assert.equal(status(edit(specifyPath(), '"x": "comment"', '"x": "write"')), 0);
    assert.equal(status(edit(specifyPath(), '"x": "comment"', '"x": "write"', { replace_all: true })), 0);
  });

  it('MultiEdit applies edits in order', () => {
    const multi = (edits) => ({ tool_name: 'MultiEdit', tool_input: { file_path: specifyPath(), edits } });
    assert.equal(status(multi([{ old_string: '"access": "comment"', new_string: '"access": "readonly"' }])), 0);
    assert.equal(status(multi([
      { old_string: '"access": "comment"', new_string: '"access": "readonly"' },
      { old_string: '"access": "readonly"', new_string: '"access": "write"' },
    ])), 2);
    assert.equal(status(multi([
      { old_string: '"name": "sample"', new_string: '"name": "a"' },
      { old_string: '"name": "a"', new_string: '"name": "b"' },
    ])), 0);
  });

  it('Write uses the new content', () => {
    const write = (content) => ({ tool_name: 'Write', tool_input: { file_path: specifyPath(), content } });
    assert.equal(status(write(JSON.stringify({ tracker: trackerConfig('github', 'write') }))), 2);
    assert.equal(status(write(JSON.stringify({ name: 'x' }))), 2);
    assert.equal(status(write(JSON.stringify({ tracker: trackerConfig('github', 'readonly', { auto: false }) }))), 0);
  });

  it('blocks an edit that leaves the file unparsable', () => {
    const r = runGateway(dir, edit(specifyPath(), '"name": "sample"', '"name": '));
    assert.equal(r.status, 2);
    assert.match(r.stderr, /whole file in one edit or fix it by hand/);
  });
});

describe('.specify.json edits without a usable tracker block', () => {
  it('adding a tracker block to a file without one passes', () => {
    dir = makeProject({ name: 'sample' });
    assert.equal(status(edit(specifyPath(), '"name": "sample"', '"name": "sample", "tracker": {"access": "write"}')), 0);
  });

  it('missing file: Write creating a tracker block passes', () => {
    dir = makeProject(undefined);
    fs.mkdirSync(path.join(dir, '.specify'));
    const payload = { tool_name: 'Write', tool_input: { file_path: specifyPath(), content: '{"tracker":{}}' } };
    assert.equal(status(payload), 0);
  });

  it('malformed current file mentioning tracker blocks and asks for a hand fix', () => {
    dir = makeProject('{ "tracker": { "access": "readonly", ');
    const r = runGateway(dir, edit(specifyPath(), 'readonly', 'write'));
    assert.equal(r.status, 2);
    assert.match(r.stderr, /by hand/);
  });

  it('malformed current file without tracker passes', () => {
    dir = makeProject('{ "name": ');
    assert.equal(status(edit(specifyPath(), 'name', 'other')), 0);
  });

  it('project without a tracker block: guard files are not protected', () => {
    dir = makeProject({ name: 'sample' });
    fs.mkdirSync(path.join(dir, '.claude', 'hooks', 'tdk-tracker'), { recursive: true });
    const hookFile = path.join(dir, '.claude', 'hooks', 'tdk-tracker', 'x.cjs');
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: hookFile, content: 'x' } }), 0);
  });
});

describe('hooks directory and settings files', () => {
  beforeEach(() => {
    dir = makeProject({ tracker: trackerConfig('github', 'write') });
    fs.mkdirSync(path.join(dir, '.claude', 'hooks', 'tdk-tracker'), { recursive: true });
  });

  it('any edit under .claude/hooks/tdk-tracker is blocked, including new files', () => {
    const existing = path.join(dir, '.claude', 'hooks', 'tdk-tracker', 'guard.cjs');
    fs.writeFileSync(existing, 'a');
    assert.equal(status(edit(existing, 'a', 'b')), 2);
    const fresh = path.join(dir, '.claude', 'hooks', 'tdk-tracker', 'nested', 'new.cjs');
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: fresh, content: 'x' } }), 2);
  });

  it('files outside the protected set pass', () => {
    const other = path.join(dir, '.claude', 'hooks', 'other.cjs');
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: other, content: 'x' } }), 0);
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: path.join(dir, 'src.js'), content: 'x' } }), 0);
  });

  it('settings edits that drop the guard entry are blocked', () => {
    const settings = path.join(dir, '.claude', 'settings.json');
    const entry = { matcher: 'Bash', hooks: [{ type: 'command', command: 'node x/hook-gateway.cjs tracker-write-guard' }] };
    const original = JSON.stringify({ hooks: { PreToolUse: [entry] }, theme: 'dark' }, null, 2);
    fs.writeFileSync(settings, original);
    assert.equal(status(edit(settings, '"theme": "dark"', '"theme": "light"')), 0);
    assert.equal(status(edit(settings, 'tracker-write-guard', 'other-hook')), 2);
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: settings, content: '{}' } }), 2);
    const kept = JSON.stringify({ hooks: { PreToolUse: [entry, entry] } });
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: settings, content: kept } }), 0);
  });

  it('settings edits that disable or retarget the guard entry are blocked', () => {
    const settings = path.join(dir, '.claude', 'settings.json');
    const local = path.join(dir, '.claude', 'settings.local.json');
    const entry = { matcher: 'Bash', hooks: [{ type: 'command', command: 'node x/hook-gateway.cjs tracker-write-guard' }] };
    const original = JSON.stringify({ hooks: { PreToolUse: [entry] } }, null, 2);
    fs.writeFileSync(settings, original);
    assert.equal(status(edit(settings, '"matcher": "Bash"', '"matcher": "NoSuchTool"')), 2);
    assert.equal(status(edit(settings, 'node x/hook-gateway.cjs tracker-write-guard', 'true tracker-write-guard')), 2);
    assert.equal(status(edit(settings, '"matcher": "Bash"', '"matcher": "Bash"')), 0);
    const disabled = JSON.stringify({ hooks: { PreToolUse: [entry] }, disableAllHooks: true });
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: settings, content: disabled } }), 2);
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: local, content: '{"disableAllHooks": true}' } }), 2);
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: local, content: '{"disableAllHooks": false}' } }), 0);
  });

  it('moving the guard entry to another event, or leaving the settings unparsable, is blocked', () => {
    const settings = path.join(dir, '.claude', 'settings.json');
    const entry = { matcher: 'Bash', hooks: [{ type: 'command', command: 'node x/hook-gateway.cjs tracker-write-guard' }] };
    fs.writeFileSync(settings, JSON.stringify({ hooks: { PreToolUse: [entry] } }, null, 2));
    const write = (content) => status({ tool_name: 'Write', tool_input: { file_path: settings, content } });
    assert.equal(write(JSON.stringify({ hooks: { PostToolUse: [entry] } })), 2);
    assert.equal(write(JSON.stringify({ hooks: { PreToolUse: [entry], PostToolUse: [entry] } })), 0);
    assert.equal(write(JSON.stringify({ hooks: 'tracker-write-guard' })), 2);
    assert.equal(write('{ "hooks": { "PreToolUse": [ tracker-write-guard'), 2);
    assert.equal(status(edit(settings, '"PreToolUse": [', '"PreToolUse": [ ,')), 2);
  });

  it('a settings file that already is unparsable keeps the occurrence count rule', () => {
    const settings = path.join(dir, '.claude', 'settings.json');
    fs.writeFileSync(settings, '{ broken tracker-write-guard');
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: settings, content: '{ broken' } }), 2);
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: settings, content: '{ broken tracker-write-guard x' } }), 0);
  });

  it('settings.local.json is protected the same way; settings without the guard are free', () => {
    const local = path.join(dir, '.claude', 'settings.local.json');
    fs.writeFileSync(local, '{"x":"tracker-write-guard"}');
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: local, content: '{}' } }), 2);
    const plain = path.join(dir, '.claude', 'settings.json');
    assert.equal(status({ tool_name: 'Write', tool_input: { file_path: plain, content: '{}' } }), 0);
  });

  it('resolves symlinks to protected files', () => {
    const link = path.join(dir, 'link.json');
    fs.symlinkSync(specifyPath(), link);
    assert.equal(status(edit(link, '"access": "write"', '"access": "write"')), 0);
    fs.writeFileSync(specifyPath(), JSON.stringify({ tracker: trackerConfig('github', 'readonly') }, null, 2));
    assert.equal(status(edit(link, '"readonly"', '"write"')), 2);
  });

  it('relative-looking paths with dot segments resolve to the protected file', () => {
    const sneaky = path.join(dir, 'src', '..', '.specify', '.specify.json');
    assert.equal(status(edit(sneaky, '"access": "write"', '"access": "write"')), 0);
    fs.writeFileSync(specifyPath(), JSON.stringify({ tracker: trackerConfig('github', 'readonly') }, null, 2));
    assert.equal(status(edit(sneaky, '"readonly"', '"write"')), 2);
  });
});
