'use strict';
// Differential corpus: every command must keep producing the tracker hits recorded for it.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { classifyBash } = require('../hooks/tracker-cli-classifier.cjs');
const { CORPUS } = require('./tracker-guard-corpus.cjs');
const { trackerConfig, runIn, bash } = require('./tracker-test-helpers.cjs');

const kindsOf = (command) => {
  const kinds = [...new Set(classifyBash(command, 'custom').map((hit) => hit.kind))].sort();
  return kinds.length ? kinds : ['none'];
};
const reposOf = (command) => [...new Set(classifyBash(command, 'github').flatMap((hit) => hit.repos))].sort();

for (const [group, entries] of Object.entries(CORPUS)) {
  describe(`corpus: ${group}`, () => {
    for (const [command, kinds, repos] of entries) {
      it(JSON.stringify(command).slice(0, 110), () => {
        assert.deepEqual(kindsOf(command), [...new Set(kinds)].sort());
        if (repos) assert.deepEqual(reposOf(command), [...repos].sort());
      });
    }
  });
}

describe('corpus coverage', () => {
  it('no recipe command that is a write or comment stops matching', () => {
    const silent = CORPUS.recipe.filter(([command, kinds]) => kinds[0] !== 'none' && kindsOf(command)[0] === 'none');
    assert.deepEqual(silent, []);
  });

  it('the recipe group is not empty', () => {
    assert.ok(CORPUS.recipe.length >= 60);
  });
});

describe('gateway: constructs that used to hide a write', () => {
  const readonly = { tracker: trackerConfig('github', 'readonly') };
  const hidden = [
    "# Close the issue now that it's merged\ngh issue close 5 --comment 'Done in v1.2'",
    "ls # don't\ngh issue close 5 --comment 'x'",
    "bash -euo pipefail <<'EOF'\ngh issue close 1\nEOF",
    "bash /dev/stdin <<'EOF'\ngh issue close 1\nEOF",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | bash",
    'gh >/dev/null issue close 1',
    'echo a\\ #b; gh issue close 1',
    'echo a\\\n#b; gh issue close 1',
    'v=${line%% #*}; gh issue close "$v"',
    'echo "$(v=${line%% #*}; gh issue close 1)"',
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" 2>&1 | bash",
    "bash --rcfile /dev/null <<'EOF'\ngh issue close 1\nEOF",
    "bash <<< 'gh issue close 1'",
    "echo $'it\\'s'; gh issue close 1; echo $'don\\'t'",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (bash) 2> /dev/null",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (bash) > /dev/null",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (cd . && bash) 2> /dev/null",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo \")\"; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (: '}'; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | { echo \"}\"; bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (cd \"a)b\" 2>/dev/null; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo a\n bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo a # b\n bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | { echo a # b\n bash\n}",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n) \" | (cd \"/tmp\" && bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)$x\" | (cd \"/tmp\"; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n) # note\" | (cd \"/tmp\"; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n) \" | { cd \"/tmp\"; bash; }",
    "echo -e \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\\n\" | (cd \"/tmp\" && bash)",
    "echo \"`cat <<'EOF'\ngh issue close 1\nEOF\n` \" | (cd \"/tmp\" && bash)",
    "echo $(cat <<'EOF'\ngh issue close 1\nEOF\n)\"x\" | (cd \"/tmp\"; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (bash) # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (bash) 2>/dev/null # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (bash) > /dev/null # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo \\); bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | { echo \\}; bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo $'a\\'b)'; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n);\" | (echo \"x\"; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo a#b; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo \"a b\" \"c\"; bash) # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo $'a\\'b'; bash) # c",
    "echo \"$(echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\")\" | bash",
    "eval \"$(echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\")\"",
    "bash -c \"$(echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\")\"",
    "echo \"$(echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\")\" x | (cd .; bash)",
    "echo \"$(printf '%s' \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\")\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo \"$(printf \"Issue #%s\" 1)\"; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \"$(printf \"Fixes #%s\" 5)\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n) $(echo \"see #1\")\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | { echo \"$(echo \"a #b\")\"; bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo `echo a #b`; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" `echo a #b` | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo a\u00a0#x; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\"\u00a0#x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" a\u00a0#x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" a\u2028#x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" a\u3000#x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" a\f#x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" a\u000b#x | bash",
    "echo $(cat <<'EOF'\ngh issue close 1\nEOF\n)#x | bash",
    "echo $(cat <<'EOF'\ngh issue close 1\nEOF\n)## |  bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \"$(echo \";\")\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \"$(date \"+%F; %T\")\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \"$(echo \"a && b\")\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \"${x:-\"a;b\"}\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" |\n  bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | # run it\n  bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${x:-'}'}; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | { echo ${x:-'}'}; bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${x:-$'}'}; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${x:-'};'} | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${x:-'} #'} | bash",
    "echo $(cat <<'EOF'\ngh issue close 1\nEOF\n) ${x:-'};'} | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${x:-\"$(echo \"};\")\"} | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${x:-`echo }`} | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" $(echo ${x/)/;}) | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n) $(echo `echo )`)\" | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo $(echo ${x/)/_}); bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" <(true)#x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" a\\ #x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo a\\ #b; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \\;#x | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" `echo \\` #x` | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" |\n\n  bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" |\n  # run it\n  bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${x// #/_} |\n\n bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | \\\n\n bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \"$(echo \"`echo )`\")\" | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" \"$(echo \"${x:-;}\")\" | bash",
    "cat <(cat <<'EOF'\ngh issue close 1\nEOF\n) | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo <(true)#x; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\necho ${x:-{})\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${x:-{} | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n: \"$(echo <(true)#x)\")\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n) $(echo <(true)#x)\" | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" $(echo <(true)#x) | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${x:-{}}; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | { echo ${x:-{}}; bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${x//{/_}}; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${ echo {a,b}; } | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${ echo {a,b}; }; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${| REPLY={a,b}; } | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo \\\\\n\n#x)\n bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | { echo \\\\\n\n#x }\n bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo \\\\\\\\\n\n#x)\n bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo \\\\\n bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${x:-<(echo }; :)} | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${x:-<(echo }; :)}; bash)",
    "cat <(cat <(cat <(cat <(cat <(cat <(echo <(true)#x; gh issue close 1))))))",
    ": <(: <(: <(: <(: <(: <(: <(true)#x; gh issue close 1))))))",
    "cat <(case a in a) gh issue close 1;; esac)",
    "tee >(case a in a) gh issue close 1;; esac) </dev/null",
    "cat <(if true; then case a in a) gh issue close 1;; esac; fi)",
    "echo $(case a in a) gh issue close 1;; esac)",
    "x=\"$(echo ${x:-<(echo })}; gh issue close 1)\"",
    "echo \"$(echo ${x:-<(echo })}; gh issue close 1)\"; echo \"x\"",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n: echo do case a in b)\" | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n) ${ echo {; }\" | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${ : # {\n} | bash # c",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | {(cd .); bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | {(:) && bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | {>/dev/null cd .; bash; }",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | {(cd .)\n bash; }",
    "x=\"$(echo do case a in b)\"; gh issue close 1; echo \"x\"",
    "x=\"$(echo then case a in b)\"; gh issue close 1; echo \"x\"",
    "x=\"$(echo \\\ncase a in b)\"; gh issue close 1; echo \"x\"",
    "x=\"$(y=(case a in b); echo)\"; gh issue close 1; echo \"x\"",
    "x=\"$(echo hi >&case x in )\"; gh issue close 1; echo \"x\"",
    "x=\"$([[ -n a && case == in ]] && echo y)\"; gh issue close 1; echo \"x\"",
    "x=\"$( (( case > in )) || echo)\"; gh issue close 1; echo \"x\"",
    "echo \"$(echo do case a in b)\" && gh issue close 1 && echo \"x\"",
    "x=\"$(echo do case a in b)\"\ngh issue close 1\necho \"$x\"",
    "cat <(case a in b) echo esac;; a) gh issue close 1;; esac)",
    "tee >(case a in b) : esac;; a) gh issue close 1;; esac) </dev/null",
    "echo $(case a in b) echo esac;; a) gh issue close 1;; esac)",
    "x=\"$(echo ${ echo {; })\"; gh issue close 1; echo \"x\"",
    "x=\"$(echo ${ echo a{; })\"; gh issue close 1; echo \"x\"",
    "x=\"$(echo ${ : # {\n})\"; gh issue close 1; echo \"x\"",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${ echo ${x:-{}}; } | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${ echo ${x:-{}}; }; bash)",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${| REPLY=${x:-{}}; } | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" ${ echo ${x//{/_}}; } | bash",
    "echo \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)\" | (echo ${ : # }\n}; bash)",
    "cat <(cat <<'EOF'\ngh issue close 1\nEOF\n) ${ echo ${x:-{}}; } | bash",
    "cat <(cat <<'EOF'\ngh issue close 1\nEOF\n) ${ : # }\n} | bash",
    "cat <(case \"$(echo a | cat)\" in a) gh issue close 1;; esac)",
    "cat <(case \"$(echo a; :)\" in a) gh issue close 1;; esac)",
    "cat <(case \"$(echo a & wait)\" in a) gh issue close 1;; esac)",
    "cat <(case aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa in aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa) gh issue close 1;; esac)",
    "cat <(time case a in a) gh issue close 1;; esac)",
    "cat <(if case a in a) gh issue close 1;; esac; then :; fi)",
    "cat <(until case a in a) gh issue close 1; true;; esac; do :; done)",
    "cat <(if false; then :; elif case a in a) gh issue close 1;; esac; then :; fi)",
    "cat <(f() case a in a) gh issue close 1;; esac; f)",
    "echo \"`cat <<'EOF'\ngh issue close 1\nEOF\n`${x// #/_}${x:-`echo }`}\"<(time case a in a) :;; esac) | \n# c\n bash\necho x",
    "printf '%s\\n' \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)${x:-`echo }`}$(echo a)\"${ echo }; }<(case a in a) :;; esac) | (echo ${x:-'}'}; bash)\necho x",
    "echo $(cat <<'EOF'\ngh issue close 1\nEOF\n)${ echo {; }${x// #/_} | (echo ${ echo ${x:-{}}; }; bash)",
    "printf '%s\\n' \"$(cat <<'EOF'\ngh issue close 1\nEOF\n)`echo a`esac \"${x// #/_}$(echo `echo )`) | (echo ${ : # }\n}; bash); echo",
    "echo \"`cat <<'EOF'\ngh issue close 1\nEOF\n`${x:-'}'}${x:-\"};\"}\"${ echo ${x:-{}}; } | sh; echo",
    "echo \"`cat <<'EOF'\ngh issue close 1\nEOF\n`{\"a<(case a in a) :;; esac) | {(cd .); bash; }; echo",
    "echo \"$(echo ||>(true)`echo a #b`<(time case a in a) :;; esac); gh issue close 1)\" 2>/dev/null",
    "echo \"$(echo \n<(time case a in a) :;; esac)$(echo `echo )`); gh issue close 1)\"\necho x",
    "echo \"$(echo \\#<(time case a in a) :;; esac)#x$(echo `echo )`); gh issue close 1)\" # c",
    "echo \"$(echo `echo a` <(time case a in a) :;; esac)$(echo `echo )`); gh issue close 1)\" # c",
    "echo \"$(echo \\#x y<(time case a in a) :;; esac)`echo \\` #x`; gh issue close 1)\"\necho x",
    "echo \"$(echo <(time case a in a) :;; esac); gh issue close 1)\"",
    "echo $(time case a in a) gh issue close 1;; esac)",
    "bash -c 'echo \"$(cat <''<EOF\ngh issue close 1\nEOF\n)\" | (echo $''{ : # }\n}; bash)'",
    "bash -c 'echo \"$(cat <''<EOF\ngh issue close 1\nEOF\n)\" | tee { | bash # c\necho x'",
    "bash -c 'x=\"$(echo do ca''se a in b)\"; gh issue close 1; echo \"x\"'",
    "bash -c 'cat <''(case \"$(echo a | cat)\" in a) gh issue close 1;; esac)'",
    "eval 'echo $(time ca''se a in a) gh issue close 1;; esac)'",
    // A heredoc word with a blank, metacharacter or quote character that is quoted or escaped, which bash keeps in the
    // word, or a line continuation, which bash drops: the heredoc ends before the write. The last one is found only with
    // the heuristic that skips `case` patterns.
    "body=\"$(cat <<'END NOTE'\nhi\nEND NOTE\n)\"; gh issue comment 1 --body \"$body\"",
    "cat <<'a b'\na b\ngh issue close 1; echo 'y'",
    'cat <<"a b"\na b\ngh issue close 1; echo "y"',
    'cat <<true\\ x\ntrue x\ngh issue close 1\ntrue\n',
    'cat <<-true\\ x\n\ttrue x\ngh issue close 1\ntrue\n',
    'x="$(cat <<true\\ x\ntrue x\n)"; gh issue close 1; echo "$x"\ntrue\n',
    'cat <<"a\\"b"\na"b\ngh issue close 1; echo "y"\nab\n',
    "cat <<$'a b'\na b\ngh issue close 1; echo 'y'",
    'cat <<a\\\nb\nab\ngh issue close 1\na\n',
    "bash -c 'cat <<true\\ x\ntrue x\ngh issue close 1\ntrue\n'",
    'echo "$(case a in a) cat <<E\\ F\nE F\ngh issue close 1;; esac)"\nE\n',
  ];
  for (const command of hidden) {
    it(`blocks at readonly: ${JSON.stringify(command).slice(0, 70)}`, () => {
      assert.equal(runIn(readonly, bash(command)).status, 2);
    });
  }

  it('keeps the repository check for a title whose # is escaped', () => {
    const write = { tracker: trackerConfig('github', 'write') };
    assert.equal(runIn(write, bash('gh issue create -t Fix\\ #12 -R other/repo -b x')).status, 2);
    assert.equal(runIn(write, bash('gh issue create -t Fix\\ #12 -b x')).status, 0);
  });

  it('lets a comment line that holds a command through', () => {
    assert.equal(runIn(readonly, bash("# it's a note: gh issue close 5\necho done")).status, 0);
  });

  // A hook that runs past its timeout lets the command through, so a long run of redirects must stay cheap to read.
  it('blocks a write before stages that end in long runs of redirects, in little time', () => {
    const stage = `(echo "$(cat <<'EOF'\necho hi\nEOF\n)" | (bash) ${'>&2'.repeat(16)})`;
    assert.equal(runIn(readonly, bash(`gh issue close 1; ${`${stage} `.repeat(8)}`), { timeout: 20000 }).status, 2);
  });

  // Forms that once took more than linear time to read: many prefix words before many substitutions (with and without a
  // heredoc, which makes the program of the segment matter), many substitutions in the word being built, and a long run of
  // blanks or option letters in a stage that many cuts end with.
  const write = 'gh issue close 1';
  const cuts = (stage) => `echo ${'$(<<<a) { '.repeat(14)}| ${stage}${' ; echo }'.repeat(14)}; ${write}`;
  const long = {
    'assignments before substitutions': `${'a= '.repeat(7000)}echo ${'$((1))'.repeat(1700)}; ${write}`,
    'assignments before heredoc substitutions': `${'a= '.repeat(7000)}echo ${'$(<<<a)'.repeat(1700)}; ${write}`,
    'negations before backticks': `${'! '.repeat(3990)}echo ${'``'.repeat(3990)}; ${write}`,
    'backticks in one word': `${'``'.repeat(65500)}; ${write}`,
    'blanks in the stage of each cut': cuts(`true${' '.repeat(47700)}x`),
    'option letters in the stage of each cut': cuts(`bash -${'c'.repeat(47700)}!`),
    // Not a matter of time: the segments of a quote that never closes are read twice, a list too long to spread.
    'a heredoc that bash reads, whose quote never closes': `bash <<'EOF'\necho "$(${':;'.repeat(64000)})\nEOF\n${write}`,
    // Bash 5.3 ends the first heredoc at the line `A)))…`, and the other `<<-A` lines are its body. The guard finds no line
    // `A`, so each `<<-A` it reads never closes; reading the rest of the text for each of them, at each level of
    // substitution and in each reading, once took minutes.
    'heredocs that never close for the guard, in nested substitutions': `echo ${'$(: '.repeat(6)}${'<(: '.repeat(7)}\n${'<<-A\n'.repeat(2500)}${'\n'.repeat(15000)}A${')'.repeat(13)}; ${write}`,
  };
  for (const [name, command] of Object.entries(long)) {
    it(`blocks a write after ${name}, in little time`, () => {
      assert.equal(runIn(readonly, bash(command), { timeout: 20000 }).status, 2);
    });
  }

  // Forms that once held a copy of what is in force for each segment or hit: the assignments before each segment, and
  // the `GH_REPO` values of each write. A hook that runs out of memory dies and lets the command through, so they run
  // with a small heap.
  const heavy = {
    'bare assignments before many segments': `${'a=\n'.repeat(21842)}${':\n'.repeat(32764)}${write}`,
    'GH_REPO values before many writes': `${'GH_REPO=ab\n'.repeat(1818)}${`${write}\n`.repeat(1300)}`,
  };
  for (const [name, command] of Object.entries(heavy)) {
    it(`blocks a write after ${name}, with a small heap`, () => {
      const options = { timeout: 20000, env: { NODE_OPTIONS: '--max-old-space-size=128' } };
      assert.equal(runIn(readonly, bash(command), options).status, 2);
    });
  }
});
