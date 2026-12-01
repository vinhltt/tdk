'use strict';
// Real bash is the ground truth: each command runs with stub `gh`, `glab`, `jira`, `acli`, `curl` and `wget` first on
// PATH, and every stub call it makes must be seen by the guard. A stub only appends its argv to a log.
// The gate is fail-closed: a call the guard misses fails, unless the command is a documented limit of the guard.

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { classifyBash } = require('../hooks/tracker-cli-classifier.cjs');
const { PROBES, GATEWAY } = require('./tracker-bash-oracle-cases.cjs');
const { trackerConfig, runIn, bash } = require('./tracker-test-helpers.cjs');

const SKIP_ALL = process.platform === 'win32' || spawnSync('bash', ['--version']).status !== 0;
const FIELD = '\x1f';
const RECORD = '\x1e';
const STUBS = ['gh', 'glab', 'jira', 'acli', 'curl', 'wget'];

// Documented limits of the guard, which only limits accidental writes: a shell that runs the output of another command.
// Each form must be the whole command, and only stub calls written inside its echo/printf text are exempt.
const WORD = `(?:'[^']*'|"[^"$\`]*"|[^\\s;&|()'"$\`<>]+)`;
const ARGS = `${WORD}(?:\\s+${WORD})*`;
const DOCUMENTED_LIMITS = [
  // `echo '...' | bash` and `cat <<< '...' | bash`: a shell reads what echo or cat prints. Text that holds `$(` is a
  // command substitution (heredoc to a shell), which the guard covers.
  new RegExp(`^\\s*(?:echo|printf|cat\\s+<<<)\\s+(?![\\s\\S]*\\$\\()${ARGS}\\s*\\|\\s*(?:bash|sh)\\s*$`),
  // `bash <(echo ...)`: a shell runs the output of a process substitution.
  new RegExp(`^\\s*(?:bash|sh)\\s+<\\(\\s*(?:echo|printf)\\s+${ARGS}\\s*\\)\\s*$`),
  // `bash <<< "$(echo ...)"`: a shell reads a here-string built by a command substitution.
  new RegExp(`^\\s*(?:bash|sh)\\s+<<<\\s*"\\$\\(\\s*(?:echo|printf)\\s+${ARGS}\\s*\\)"\\s*$`),
];
const isDocumentedLimit = (command) => DOCUMENTED_LIMITS.some((pattern) => pattern.test(command));
// The call is exempt only when its argv is printed by the echo/printf of the command, not for every call of the command.
const isPrintedByLimit = (command, argv) => isDocumentedLimit(command) && command.includes(argv.slice(1).join(' '));

// A command that writes to an absolute path or removes files is not run.
const isUnsafeToRun = (command) => /\brm\b/.test(command) || /\d*>>?\s*\/(?!dev\/)/.test(command);

const root = SKIP_ALL ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'tracker-oracle-'));
after(() => { if (root) fs.rmSync(root, { recursive: true, force: true }); });

function stubDir() {
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin);
  const script = `#!/bin/bash\n{ printf '%s' "\${0##*/}"; for a in "$@"; do printf '\\x1f%s' "$a"; done; printf '\\x1e'; } >> "$ORACLE_LOG"\n`;
  for (const name of STUBS) fs.writeFileSync(path.join(bin, name), script, { mode: 0o755 });
  return bin;
}

let sequence = 0;
/** The stub calls real bash makes for `command`, each as an argv list. */
function stubCalls(bin, command) {
  const cwd = path.join(root, `run-${sequence++}`);
  fs.mkdirSync(cwd);
  const log = path.join(cwd, '.stub-log');
  fs.writeFileSync(log, '');
  const env = { PATH: `${bin}:/usr/bin:/bin`, HOME: cwd, ORACLE_LOG: log, LANG: 'C.UTF-8' };
  spawnSync('bash', ['--norc', '--noprofile', '-c', command], { cwd, env, input: '', encoding: 'utf8', timeout: 5000 });
  return fs.readFileSync(log, 'utf8').split(RECORD).filter(Boolean).map((record) => record.split(FIELD));
}

const quote = (arg) => `'${arg.replace(/'/g, `'\\''`)}'`;
const kindsOf = (hits) => new Set(hits.map((hit) => hit.kind));

/**
 * Problems of one command: stub calls the guard misses (kind or `-R` repo), and a real comment the guard still reports.
 * Returns the list of problems and the number of stub calls checked.
 */
function check(bin, command, { comment = false, auto = false } = {}) {
  const argvs = stubCalls(bin, command);
  const problems = [];
  let checked = 0;
  let exempt = 0;
  // `auto`: a command that made no stub call hid its write behind a comment.
  if (auto) comment = argvs.length === 0;
  if (comment) {
    // Bash ran nothing: a command that holds a comment must be seen as no tracker command.
    if (argvs.length) problems.push(`bash ran a stub: ${JSON.stringify(argvs)}`);
    if (classifyBash(command, 'custom').length) problems.push('the guard reports a hit for a comment');
    return { problems, checked };
  }
  const seen = kindsOf(classifyBash(command, 'custom'));
  const seenRepos = new Set(classifyBash(command, 'github').flatMap((hit) => hit.repos));
  for (const argv of argvs) {
    const plain = argv.map(quote).join(' ');
    const wanted = kindsOf(classifyBash(plain, 'custom'));
    if (wanted.size === 0) continue;
    checked++;
    if (isPrintedByLimit(command, argv)) { exempt++; continue; }
    for (const kind of wanted) if (!seen.has(kind)) problems.push(`missed ${kind}: ${plain}`);
    for (const hit of classifyBash(plain, 'github')) {
      for (const repo of hit.repos) if (hit.kind === 'write' && !seenRepos.has(repo)) problems.push(`lost repo ${repo}: ${plain}`);
    }
  }
  return { problems, checked, exempt };
}

const CONSTRUCTS = [
  "echo \\$'a\\'", "echo $$'a\\'", 'echo ${x/"}"/ #y}', "echo $'it\\'s'", 'echo "a\\\\" #x"', "echo '#'", 'echo \\#',
  'echo ${x:-"}"}', 'echo $(echo a)', 'echo `echo a`', 'echo ${#x} $#',
];
const SEPARATORS = [' ; ', ' && ', ' || ', ' | ', '\n'];
const WRITES = ['gh issue close 1', 'gh issue create -R other/repo -t x -b y'];
const TRAILERS = ['', "; echo '#'"];
const COMPOSED = CONSTRUCTS.flatMap((construct) => SEPARATORS.flatMap((separator) => WRITES.flatMap((write) => TRAILERS.map((trailer) => construct + separator + write + trailer))));

// A write read by a shell through a pipe: the tail of the outer string (text between the substitution and the closing
// quote) crossed with the stage that reads it, so the quote context after the substitution is exercised.
const HEREDOC = "cat <<'EOF'\ngh issue close 1\nEOF\n";
const OUTER_STRINGS = [
  (tail) => `echo "$(${HEREDOC})${tail}"`,
  (tail) => `echo "\`${HEREDOC}\`${tail}"`,
  (tail) => `echo -e "$(${HEREDOC})${tail}"`,
  (tail) => `echo $(${HEREDOC})${tail ? `"${tail}"` : ''}`,
];
const OUTER_TAILS = [
  '', ' ', '$x', '\\n', '\n', ' # c', ';', ' "', "'", ' $(echo "a #b")', ' $(echo ";")', ' `echo a #b`', '\u00a0#x', ' ${x:-"a;b"}',
  " ${x:-'};'}", ' $(echo ${x/)/;})', ' $(echo "$(echo ";")")', ' $(echo "${x:-;}")', ' $(echo "`echo \\;`")',
];
const STAGES = [
  '(bash)', '(cd "x"; bash)', '(cd "." && bash)', '{ cd "x"; bash; }', 'bash # c', '(bash) 2>/dev/null # c', '(echo "x"; bash)', '(echo \\); bash)',
  '(echo a # b\n bash)', '\n  bash', '# run it\n  bash', "(echo ${x:-'}'}; bash)", '\n\n bash', '\n# c\n bash', '\\\n\n bash',
  '(echo ${x:-{}}; bash)', '{ echo ${x//{/_}}; bash; }', '(echo \\\\\n\n#x)\n bash)', '(echo ${x:-<(echo }; :)}; bash)',
];
// Words between the closing quote of the outer string and the pipe, where a `#` or a separator is read as bash reads it.
const AFTER_QUOTE = [
  " ${x:-'};'}", ' $(echo ${x/)/;})', ' <(true)#x', ' a>(true)#x', ' a\\ #x', ' \\;#x', ' `echo \\` #x`', ' ${x:-`echo }`}',
  ' ${ echo {a,b}; }', ' ${x:-<(echo }; :)}',
];
const PIPED = [
  ...OUTER_STRINGS.flatMap((outer) => OUTER_TAILS.flatMap((tail) => STAGES.map((stage) => `${outer(tail)} | ${stage}`))),
  ...AFTER_QUOTE.flatMap((after) => STAGES.map((stage) => `${OUTER_STRINGS[0]('')}${after} | ${stage}`)),
];

const split = (list) => {
  const skipped = list.filter((entry) => isUnsafeToRun(entry.command));
  return { run: list.filter((entry) => !isUnsafeToRun(entry.command)), skipped: skipped.length };
};
const probes = split(PROBES.map(([, command, comment]) => ({ command, comment })));
const gateway = split(GATEWAY.map(([access, command, exit, comment]) => ({ access, command, exit, comment })));
const composed = split(COMPOSED.map((command) => ({ command })));
const piped = split(PIPED.map((command) => ({ command })));

describe('bash as ground truth', { skip: SKIP_ALL }, () => {
  const bin = SKIP_ALL ? null : stubDir();
  const run = (t, entries) => {
    let checked = 0;
    let exempt = 0;
    for (const entry of entries) {
      const result = check(bin, entry.command, { comment: entry.comment, auto: entry.auto });
      checked += result.checked;
      exempt += result.exempt || 0;
      assert.deepEqual(result.problems, [], JSON.stringify(entry.command));
    }
    t.diagnostic(`${entries.length} commands run, ${checked} stub calls checked, ${exempt} exempt`);
  };

  it(`every stub call of the probe commands is seen (${probes.run.length} run, ${probes.skipped} skipped)`, (t) => run(t, probes.run));

  it(`every stub call of the gateway commands is seen and the gateway answers as expected (${gateway.run.length} run, ${gateway.skipped} skipped)`, (t) => {
    run(t, gateway.run);
    for (const { access, command, exit } of gateway.run) {
      assert.equal(runIn({ tracker: trackerConfig('github', access) }, bash(command)).status, exit, command);
    }
  });

  it(`every stub call of the composed commands is seen, and a comment that hides the write is no hit (${composed.run.length} run, ${composed.skipped} skipped)`, (t) => {
    run(t, // After `||` the write is skipped because the first command succeeds, which is no comment.
    composed.run.map(({ command }) => ({ command, auto: !command.includes(' || ') })));
  });

  it(`every stub call of a write piped to a shell stage is seen (${piped.run.length} run, ${piped.skipped} skipped)`, (t) => run(t, piped.run));

  it('the documented limits are not met by a plain write', () => {
    assert.equal(DOCUMENTED_LIMITS.some((pattern) => pattern.test('gh issue close 1')), false);
    assert.equal(isDocumentedLimit("echo 'gh issue close 1' | bash"), true);
  });

  it('a documented limit is the whole command and prints the call it exempts', () => {
    assert.equal(isDocumentedLimit("bash <(echo 'gh issue close 1')"), true);
    assert.equal(isDocumentedLimit('bash <<< "$(echo gh issue close 1)"'), true);
    for (const command of [
      'echo "$(cat <<\'EOF\'\ngh issue close 1\nEOF\n)" 2>&1 | bash',
      'echo "$(cat <<\'EOF\'\ngh issue close 1\nEOF\n)" \\\n  | bash',
      'echo "$(cat <<\'EOF\'\ngh issue close 1\nEOF\n)" >&2 | bash',
      'bash <(echo x); gh issue close 1',
      'gh issue close 1; bash <<< "$(echo x)"',
    ]) assert.equal(isDocumentedLimit(command), false, command);
    assert.equal(isPrintedByLimit("echo 'gh issue close 1' | bash", ['gh', 'issue', 'close', '1']), true);
    assert.equal(isPrintedByLimit("echo 'echo x' | bash", ['gh', 'issue', 'close', '1']), false);
  });
});
