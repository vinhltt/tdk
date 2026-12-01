'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { trackerConfig, runIn, runGateway, bash } = require('./tracker-test-helpers.cjs');

const cfg = (provider, access, extra) => ({ name: 'sample', tracker: trackerConfig(provider, access, extra) });
const blocked = (r) => assert.equal(r.status, 2, r.stderr);
const allowed = (r) => assert.equal(r.status, 0, r.stderr);

describe('github CLI classification', () => {
  const writes = [
    'gh issue create --title x', 'gh issue edit 1', 'gh issue close 1', 'gh issue lock 1',
    'gh label create bug', 'gh project item-add 1 --url u', 'gh project field-create 1',
  ];
  for (const command of writes) {
    it(`write: ${command}`, () => {
      blocked(runIn(cfg('github', 'readonly'), bash(command)));
      blocked(runIn(cfg('github', 'comment'), bash(command)));
      allowed(runIn(cfg('github', 'write'), bash(command)));
    });
  }

  it('comment is allowed at comment level and blocked at readonly', () => {
    blocked(runIn(cfg('github', 'readonly'), bash('gh issue comment 1 -b hi')));
    allowed(runIn(cfg('github', 'comment'), bash('gh issue comment 1 -b hi')));
  });

  it('reads pass at every level', () => {
    for (const command of ['gh issue list', 'gh issue view 1', 'gh pr create', 'gh repo view', 'gh project list']) {
      allowed(runIn(cfg('github', 'readonly'), bash(command)));
    }
  });

  it('scans compound commands, substitutions and nested shells', () => {
    for (const command of [
      'echo hi && gh issue create -t x',
      'ls; gh issue close 3 | cat',
      'echo $(gh issue create -t x)',
      'echo `gh issue create -t x`',
      'bash -c "gh issue create -t x"',
      "sh -c 'echo ok; gh issue edit 2'",
      'GH_TOKEN=abc gh issue create -t x',
      'echo "$(gh label delete bug)"',
      'false || gh issue reopen 4',
      'echo hi\ngh issue create -t x',
    ]) blocked(runIn(cfg('github', 'readonly'), bash(command)));
  });

  it('does not treat quoted text as a command', () => {
    allowed(runIn(cfg('github', 'readonly'), bash('echo "run gh issue create later"')));
    allowed(runIn(cfg('github', 'readonly'), bash("git commit -m 'gh issue close'")));
  });

  it('other providers CLIs pass under a github config', () => {
    for (const command of ['glab issue create', 'jira issue create', 'glab issue note 1']) {
      allowed(runIn(cfg('github', 'readonly'), bash(command)));
    }
  });

  it('write level blocks a different repo via -R and via URL', () => {
    blocked(runIn(cfg('github', 'write'), bash('gh issue create -R other-org/other-repo -t x')));
    blocked(runIn(cfg('github', 'write'), bash('gh issue edit https://github.com/other-org/other-repo/issues/1')));
    allowed(runIn(cfg('github', 'write'), bash('gh issue create -R Sample-Org/Sample-Repo -t x')));
    allowed(runIn(cfg('github', 'write'), bash('gh issue edit --repo sample-org/sample-repo 1')));
  });
});

describe('github target confinement', () => {
  it('comment access blocks a comment on another repo and allows the target repo', () => {
    const r = runIn(cfg('github', 'comment'), bash('gh issue comment 1 -R other-org/other-repo -b hi'));
    blocked(r);
    assert.match(r.stderr, /outside tracker target/);
    blocked(runIn(cfg('github', 'comment'), bash('gh issue comment https://github.com/other-org/other-repo/issues/1 -b hi')));
    allowed(runIn(cfg('github', 'comment'), bash('gh issue comment 1 -R sample-org/sample-repo -b hi')));
    allowed(runIn(cfg('github', 'comment'), bash('gh issue comment 1 -b hi')));
  });

  it('write access blocks comments on another repo', () => {
    blocked(runIn(cfg('github', 'write'), bash('gh issue comment 1 -R other-org/other-repo -b hi')));
  });

  it('write access confines gh api REST writes by their repos/<owner>/<repo> endpoint', () => {
    const write = cfg('github', 'write');
    const r = runIn(write, bash('gh api -X POST repos/other-org/other-repo/issues/1/sub_issues -F sub_issue_id=2'));
    blocked(r);
    assert.match(r.stderr, /outside tracker target/);
    blocked(runIn(write, bash('gh api /repos/other-org/other-repo/issues -f title=x')));
    blocked(runIn(write, bash("gh api 'repos/other-org/other-repo/issues' --method POST -F 'title=@run/title.txt'")));
    blocked(runIn(write, bash('gh api --method PATCH https://api.github.com/repos/other-org/other-repo/issues/1 --input body.json')));
    allowed(runIn(write, bash('gh api -X POST repos/Sample-Org/Sample-Repo/issues/1/sub_issues -F sub_issue_id=2')));
    allowed(runIn(write, bash('gh api -X POST repos/{owner}/{repo}/issues/1/sub_issues -F sub_issue_id=2')));
  });
});

describe('gh api classification', () => {
  const cases = [
    ['graphql query passes', "gh api graphql -f query='query{viewer{login}}'", false],
    ['graphql mutation blocks', "gh api graphql -f query='mutation{addComment(input:{}){clientMutationId}}'", true],
    ['graphql -F mutation blocks', "gh api graphql -F query='mutation { x }'", true],
    ['REST POST blocks', 'gh api repos/sample-org/sample-repo/issues -X POST', true],
    ['REST --method PATCH blocks', 'gh api repos/sample-org/sample-repo/issues/1 --method PATCH', true],
    ['REST GET passes', 'gh api repos/sample-org/sample-repo/issues', false],
    ['REST explicit GET passes', 'gh api -X GET repos/sample-org/sample-repo/issues -f state=open', false],
    ['REST -f without -X blocks', 'gh api repos/sample-org/sample-repo/issues -f title=x', true],
    ['REST --input blocks', 'gh api repos/sample-org/sample-repo/issues --input body.json', true],
    ['graphql unreadable --input blocks', 'gh api graphql --input /nonexistent/sample-query.json', true],
  ];
  for (const [name, command, isWrite] of cases) {
    it(name, () => {
      const r = runIn(cfg('github', 'readonly'), bash(command));
      assert.equal(r.status, isWrite ? 2 : 0, r.stderr);
    });
  }

  it('graphql --input file is read for mutation', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracker-input-'));
    try {
      const read = path.join(dir, 'read.json');
      const write = path.join(dir, 'write.json');
      fs.writeFileSync(read, '{"query":"query { viewer { login } }"}');
      fs.writeFileSync(write, '{"query":"mutation { x }"}');
      allowed(runIn(cfg('github', 'readonly'), bash(`gh api graphql --input ${read}`)));
      blocked(runIn(cfg('github', 'readonly'), bash(`gh api graphql --input ${write}`)));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('gitlab, jira and custom CLIs', () => {
  it('glab write, comment, read and api', () => {
    blocked(runIn(cfg('gitlab', 'readonly'), bash('glab issue create -t x')));
    blocked(runIn(cfg('gitlab', 'comment'), bash('glab work-items update 1')));
    blocked(runIn(cfg('gitlab', 'readonly'), bash('glab api projects/1/issues -X POST')));
    blocked(runIn(cfg('gitlab', 'readonly'), bash("glab api graphql -f query='mutation { x }'")));
    allowed(runIn(cfg('gitlab', 'comment'), bash('glab issue note 1 -m hi')));
    blocked(runIn(cfg('gitlab', 'readonly'), bash('glab issue note 1 -m hi')));
    allowed(runIn(cfg('gitlab', 'readonly'), bash('glab issue list')));
    allowed(runIn(cfg('gitlab', 'readonly'), bash("glab api graphql -f query='query { x }'")));
    allowed(runIn(cfg('gitlab', 'readonly'), bash('gh issue create')));
    // One line with the CLIs of two providers: only the configured provider's call is judged.
    allowed(runIn(cfg('gitlab', 'readonly'), bash('gh issue create -t x; glab issue list')));
    blocked(runIn(cfg('gitlab', 'readonly'), bash('gh issue list; glab issue create -t x')));
  });

  it('jira write and comment', () => {
    blocked(runIn(cfg('jira', 'comment'), bash('jira issue move SAMPLE-1 Done')));
    blocked(runIn(cfg('jira', 'readonly'), bash('jira epic add SAMPLE-1 SAMPLE-2')));
    allowed(runIn(cfg('jira', 'comment'), bash('jira issue comment add SAMPLE-1 "hi"')));
    blocked(runIn(cfg('jira', 'readonly'), bash('jira issue comment add SAMPLE-1 "hi"')));
    allowed(runIn(cfg('jira', 'readonly'), bash('jira issue list')));
  });

  it('custom matches every CLI; backlog has no CLI', () => {
    blocked(runIn(cfg('custom', 'readonly'), bash('gh issue create')));
    blocked(runIn(cfg('custom', 'readonly'), bash('glab issue create')));
    blocked(runIn(cfg('custom', 'readonly'), bash('jira issue create')));
    allowed(runIn(cfg('backlog', 'readonly'), bash('gh issue create')));
  });

  it('a program word with blanks does not hide the call of another provider', () => {
    // `"glab issue close 1/gh" issue close 1` runs gh, and its words read like the glab segment before or after it. In
    // the last two rows only the readings without heuristics see the second segment.
    const gh = '"glab issue close 1/gh" issue close 1';
    const glab = 'glab issue close 1/gh issue close 1';
    blocked(runIn(cfg('github', 'readonly'), bash(`${glab}; ${gh}`)));
    blocked(runIn(cfg('gitlab', 'readonly'), bash(`${gh}; ${glab}`)));
    blocked(runIn(cfg('github', 'readonly'), bash(`${glab}; x="$(echo do case a in b)"; ${gh}; echo "x"`)));
    blocked(runIn(cfg('gitlab', 'readonly'), bash(`${gh}; x="$(echo do case a in b)"; ${glab}; echo "x"`)));
  });
});

describe('config states and decision', () => {
  const writeCmd = bash('gh issue create -t x');

  it('no file, no tracker key: pass', () => {
    allowed(runIn(undefined, writeCmd));
    allowed(runIn({ name: 'sample' }, writeCmd));
  });

  it('malformed JSON blocks with tracker config invalid', () => {
    const r = runIn('{ not json', writeCmd);
    blocked(r);
    assert.match(r.stderr, /tracker config invalid/);
  });

  it('wrong shapes block with tracker config invalid', () => {
    for (const tracker of [
      { provider: 'nope', access: 'write', target: {} },
      { provider: 'github', access: 'admin', target: { repo: 'a/b' } },
      { provider: 'github', access: 'write', target: { repo: 'no-slash' } },
      { provider: 'gitlab', access: 'write', target: { repo: 'a/b' } },
      { provider: 'jira', access: 'write', target: { projectKey: '' } },
      { provider: 'backlog', access: 'write', target: { space: 'sample' } },
      'github',
    ]) {
      const r = runIn({ tracker }, writeCmd);
      blocked(r);
      assert.match(r.stderr, /tracker config invalid/);
    }
  });

  it('read-only calls never read config, even when it is malformed', () => {
    allowed(runIn('{ not json', bash('gh issue list')));
  });

  it('hooks.disabled containing the guard passes', () => {
    allowed(runIn({ tracker: trackerConfig('github', 'readonly'), hooks: { disabled: ['tracker-write-guard'] } }, writeCmd));
    allowed(runIn({ tracker: { provider: 'bad' }, hooks: { disabled: ['tracker-write-guard'] } }, writeCmd));
  });

  it('block message names kind, command, access and how to change it', () => {
    const r = runIn(cfg('github', 'readonly'), bash('gh issue create -t ' + 'x'.repeat(300)));
    blocked(r);
    assert.match(r.stderr, /tracker write/);
    assert.match(r.stderr, /gh issue create/);
    assert.match(r.stderr, /"readonly"/);
    assert.match(r.stderr, /hooks\.disabled/);
    assert.match(r.stderr, /not a security boundary/);
    assert.match(r.stderr, /Stop and ask the user/);
    assert.match(r.stderr, /as the user's own choice, by adding "tracker-write-guard" to hooks\.disabled/);
    assert.ok(r.stderr.split('\n')[0].length < 180);
  });

  it('comment message reports kind comment', () => {
    assert.match(runIn(cfg('github', 'readonly'), bash('gh issue comment 1 -b x')).stderr, /tracker comment/);
  });

  it('fails closed when config cannot be read after classification', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracker-dir-'));
    try {
      fs.mkdirSync(path.join(dir, '.specify', '.specify.json'), { recursive: true });
      const r = runGateway(dir, writeCmd);
      assert.equal(r.status, 2);
      assert.match(r.stderr, /tracker-write-guard failed closed/);
      allowed(runGateway(dir, bash('gh issue list')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('shell forms around provider commands', () => {
  const nested = [
    'for n in 1 2; do gh issue close $n; done',
    'if true; then gh issue create -t x; fi',
    '{ gh issue create -t x; }',
    '! gh issue create -t x',
    'while read n; do gh issue edit $n; done',
    'xargs gh issue close',
    'timeout 30 gh issue create -t x',
    'nice -n 5 gh issue create -t x',
    'env -u FOO gh issue create -t x',
    'sudo -u bob gh issue create -t x',
    'gh issue create -t x>/dev/null',
    'cat <<EOF\n$(gh issue create -t x)\nEOF',
    'gh issue new -t x',
    'gh project close 1', 'gh project copy 1', 'gh project field-delete 1', 'gh project item-create 1',
    'gh project mark-template 1', 'gh project unlink 1',
  ];
  for (const command of nested) {
    it(`blocked at readonly: ${JSON.stringify(command)}`, () => blocked(runIn(cfg('github', 'readonly'), bash(command))));
  }

  it('glab aliases and comment', () => {
    for (const command of ['glab issue new', 'glab issue del 1', 'glab issue open 1', 'glab issue unsubscribe 1']) {
      blocked(runIn(cfg('gitlab', 'readonly'), bash(command)));
    }
    blocked(runIn(cfg('gitlab', 'readonly'), bash('glab issue comment 1 -m hi')));
    allowed(runIn(cfg('gitlab', 'comment'), bash('glab issue comment 1 -m hi')));
    blocked(runIn(cfg('gitlab', 'comment'), bash('glab issue new')));
  });

  it('a here-string does not hide the commands after it', () => {
    blocked(runIn(cfg('github', 'readonly'), bash('read -r a b <<< "$line"\ngh issue close "$a"')));
    blocked(runIn(cfg('github', 'readonly'), bash('cat <<< hello\ngh issue close 5')));
    blocked(runIn(cfg('github', 'readonly'), bash('(( x <<= 1 ))\ngh issue close 1')));
  });

  it('an apostrophe in a heredoc inside a substitution does not hide what follows', () => {
    const body = "gh issue comment 5 --body \"$(cat <<'EOF'\nIt doesn't work\nEOF\n)\"";
    blocked(runIn(cfg('github', 'comment'), bash(`${body} && gh issue close 5`)));
    blocked(runIn(cfg('github', 'comment'), bash(`${body}\ngh issue close 5`)));
    allowed(runIn(cfg('github', 'comment'), bash(body)));
  });

  it('a heredoc that feeds a shell is a script; one that never closes is not data', () => {
    blocked(runIn(cfg('github', 'readonly'), bash("bash <<'EOF'\ngh issue close 1\nEOF")));
    blocked(runIn(cfg('github', 'readonly'), bash("cat <<'EOF' | sh -s\ngh issue close 1\nEOF")));
    blocked(runIn(cfg('github', 'readonly'), bash('cat <<EOF\ngh issue close 1')));
    blocked(runIn(cfg('github', 'readonly'), bash("echo don't; gh issue close 1")));
    allowed(runIn(cfg('github', 'readonly'), bash('bash script.sh <<EOF\ngh issue close 1\nEOF')));
  });

  it('a block message shows the shell text of an expansion, not a marker', () => {
    const variable = runIn(cfg('github', 'write'), bash('gh issue create -R "$REPO" -t x'));
    blocked(variable);
    assert.match(variable.stderr, /It names \$REPO,/);
    const substitution = runIn(cfg('github', 'readonly'), bash('gh issue close $(cat n)'));
    assert.match(substitution.stderr, /gh issue close \$\(…\)/);
    assert.doesNotMatch(variable.stderr + substitution.stderr, /[\uFFFC\uFFFD]/);
  });

  it('heredoc text is not a command, an unquoted expansion inside it is', () => {
    allowed(runIn(cfg('github', 'readonly'), bash('cat <<EOF > notes.md\ngh issue create -t x\nEOF')));
    allowed(runIn(cfg('github', 'readonly'), bash("cat <<'EOF'\n$(gh issue create -t x)\nEOF")));
    blocked(runIn(cfg('github', 'readonly'), bash('cat <<EOF > notes.md\nbody\nEOF\ngh issue create -t x')));
  });

  it('GH_REPO names a repository, in a prefix or an earlier export', () => {
    blocked(runIn(cfg('github', 'write'), bash('GH_REPO=other-org/other-repo gh issue create -t x')));
    blocked(runIn(cfg('github', 'write'), bash('export GH_REPO=other-org/other-repo; gh issue close 1')));
    allowed(runIn(cfg('github', 'write'), bash('GH_REPO=Sample-Org/Sample-Repo gh issue create -t x')));
  });

  it('repository forms with a host prefix', () => {
    allowed(runIn(cfg('github', 'write'), bash('gh issue create -R github.com/sample-org/sample-repo -t x')));
    blocked(runIn(cfg('github', 'write'), bash('gh issue create -R github.com/other-org/other-repo -t x')));
    blocked(runIn(cfg('github', 'write'), bash('gh issue close https://www.github.com/other-org/other-repo/issues/1')));
  });

  it('a graphql query that cannot be read is a write', () => {
    blocked(runIn(cfg('github', 'readonly'), bash('gh api graphql -f query="$Q"')));
    blocked(runIn(cfg('github', 'readonly'), bash('gh api graphql -f query=$(cat q.graphql)')));
    blocked(runIn(cfg('github', 'readonly'), bash("gh api graphql -f query='mutation { x }'")));
    blocked(runIn(cfg('github', 'readonly'), bash("gh api graphql -f query='nothing useful'")));
    allowed(runIn(cfg('github', 'readonly'), bash("gh api graphql -f query='query($id: ID!) { node(id: $id) { id } }' -F id=x")));
  });

  it('a trailing --help only prints usage, unless it is the value of a flag', () => {
    allowed(runIn(cfg('github', 'readonly'), bash('gh project item-edit --help')));
    allowed(runIn(cfg('github', 'readonly'), bash('gh issue create --help')));
    blocked(runIn(cfg('github', 'readonly'), bash('gh issue create -b --help')));
  });
});
