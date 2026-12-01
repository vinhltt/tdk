import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli, project, tmpDir, useTempDirCleanup, write } from './fixtures';

useTempDirCleanup();

const block = (ref: string, extra = '') => `<!-- tdk:begin -->\n## Summary\n\nSample\n${extra}\nSource: [spec](https://example.com/spec.md)\n\ntdk-ref: ${ref}\n<!-- tdk:end -->`;
const NEW = block('feature/sample-1');
/** The block with a checklist group in front of its Source line, one blank line between them. */
const withGroup = (...items: string[]) => NEW.replace('\nSource:', `\n${items.join('\n')}\n\nSource:`);
const OLD = block('feature/sample-1', '\nEdited by a person\n');

interface Run { json: Record<string, unknown>; body: string; block: string }

/** Runs `splice` on a body file and returns the output, and the body and block files after the run. */
const TRACKERS = {
  github: {},
  jira: { provider: 'jira', target: { projectKey: 'SAMPLE', site: 'sample.atlassian.net' } },
  custom: { provider: 'custom', target: { anything: true }, recipe: 'sample-recipe.md' },
} as const;

/** The same block as `NEW`, in the plain marker lines of Jira and Backlog. */
const PLAIN = NEW.replace('<!-- tdk:begin -->', 'tdk:begin').replace('<!-- tdk:end -->', 'tdk:end');

function splice(body: string, blockText: string | null, flags: string[] = [], script?: string, provider: keyof typeof TRACKERS = 'github'): Run {
  const dir = tmpDir();
  const bodyPath = join(dir, 'body.md');
  const blockPath = join(dir, 'block-1.md');
  write(bodyPath, body);
  if (blockText !== null) write(blockPath, blockText);
  const args = ['splice', '--project-root', project(TRACKERS[provider]), '--body', bodyPath, ...(blockText === null ? [] : ['--block', blockPath]), ...flags];
  const r = cli(args, script);
  return { json: r.json, body: readFileSync(bodyPath, 'utf8'), block: blockText === null ? '' : readFileSync(blockPath, 'utf8') };
}

const stopCode = (run: Run) => (run.json['stop'] as { code: string } | undefined)?.code;

/** Splices `body` and expects a stop on damaged markers that leaves the body file as it was. */
function stopsUnchanged(body: string): void {
  const r = splice(body, `${NEW}\n`);
  expect(stopCode(r)).toBe('markers-damaged');
  expect(r.body).toBe(body);
}

describe('splice: no block in the body', () => {
  it('uses the block as the body when the body is empty', () => {
    const r = splice('', `${NEW}\n`);
    expect(r.body).toBe(NEW);
    expect(r.json).toEqual({ schema: 1, mode: 'append', changed: true, checklist_kept: 0 });
  });

  it('keeps the body byte for byte, then a blank line and the block, with or without a final newline', () => {
    expect(splice('Text  \n  indented', `${NEW}\n`).body).toBe(`Text  \n  indented\n\n${NEW}`);
    expect(splice('Text\n', `${NEW}\n`).body).toBe(`Text\n\n${NEW}`);
  });

  it('never rewrites the block file', () => {
    expect(splice('Text', `${NEW}\n`).block).toBe(`${NEW}\n`);
  });
});

describe('splice: replace the block', () => {
  it('replaces a block at the start, the middle and the end, and keeps the text around it', () => {
    expect(splice(`${OLD}\n\nAfter  \n`, `${NEW}\n`).body).toBe(`${NEW}\n\nAfter  \n`);
    expect(splice(`Before\n\n${OLD}\n\nAfter`, `${NEW}\n`).body).toBe(`Before\n\n${NEW}\n\nAfter`);
    const end = splice(`Before\n\n${OLD}`, `${NEW}\n`);
    expect(end.body).toBe(`Before\n\n${NEW}`);
    expect(end.json).toEqual({ schema: 1, mode: 'replace', changed: true, checklist_kept: 0 });
  });

  it('finds a block of marker lines a tracker escaped or wrapped', () => {
    const wrapped = 'Before\n\n**tdk:begin**\n\nOld text\n\ntdk-ref: feature/sample-1\n\n**tdk:end**\n\nAfter';
    expect(splice(wrapped, `${PLAIN}\n`, [], undefined, 'jira').body).toBe(`Before\n\n${PLAIN}\n\nAfter`);
    const escaped = 'Before\n\\_tdk:begin\\_\nOld text\n[TDK:END]\nAfter';
    expect(splice(escaped, `${PLAIN}\n`, [], undefined, 'jira').body).toBe(`Before\n${PLAIN}\nAfter`);
  });

  it('folds CRLF to LF and replaces the block', () => {
    const body = `Text\r\n\r\n${OLD.replace(/\n/g, '\r\n')}\r\nAfter`;
    expect(splice(body, `${NEW}\r\n`).body).toBe(`Text\n\n${NEW}\nAfter`);
  });

  it('is idempotent: the same input again changes nothing', () => {
    const first = splice('Text', `${NEW}\n`);
    const second = splice(first.body, `${NEW}\n`);
    expect(second.body).toBe(first.body);
    expect(second.json).toEqual({ schema: 1, mode: 'replace', changed: false, checklist_kept: 0 });
  });
});

describe('splice: damaged markers and an invalid block', () => {
  const damaged: Array<[string, string]> = [
    ['a begin without an end', 'Text\n\n<!-- tdk:begin -->\nOld'],
    ['an end before a begin', '<!-- tdk:end -->\nText\n<!-- tdk:begin -->'],
    ['more than one block', `${OLD}\n\n${OLD}`],
    ['an HTML begin marker next to an end marker with another marker between', `${OLD}\n<!-- tdk:end -->`],
  ];
  for (const [name, body] of damaged) {
    it(`stops with markers-damaged and writes nothing for ${name}`, () => {
      const r = splice(body, `${NEW}\n`);
      expect(stopCode(r)).toBe('markers-damaged');
      expect(r.body).toBe(body);
    });
  }

  it('stops with block-invalid when the block file has no begin and end markers', () => {
    for (const text of ['Just text\n', `Text before\n${NEW}\n`, `${NEW}\ntext after\n`, `${PLAIN}\n`]) {
      const r = splice('Text', text);
      expect(stopCode(r), text).toBe('block-invalid');
      expect(r.body).toBe('Text');
    }
  });
});

describe('splice: marker lines of the other forms and of other providers', () => {
  it('stops with markers-damaged on Jira for more than one block of marker lines or a stray end marker line', () => {
    for (const body of ['tdk:begin\na\ntdk:end\ntdk:begin\nb\ntdk:end', 'Text\ntdk:end']) {
      const r = splice(body, `${PLAIN}\n`, [], undefined, 'jira');
      expect(stopCode(r), body).toBe('markers-damaged');
      expect(r.body).toBe(body);
    }
  });

  it('stops with markers-damaged on a custom provider for markers of both forms', () => {
    const body = `${OLD}\n\ntdk:begin\nOld\ntdk:end`;
    const r = splice(body, `${NEW}\n`, [], undefined, 'custom');
    expect(stopCode(r)).toBe('markers-damaged');
    expect(r.body).toBe(body);
    expect(splice(OLD, `${NEW}\n`, [], undefined, 'custom').body).toBe(NEW);
    expect(splice('tdk:begin\nOld\ntdk:end', `${PLAIN}\n`, [], undefined, 'custom').body).toBe(PLAIN);
  });

  it('counts an HTML marker with spaces around it, and reads a marker that shares its line as text', () => {
    const spaced = `Before\n\n   <!-- tdk:begin -->  \nOld\n <!--tdk:end-->\t\nAfter`;
    expect(splice(spaced, `${NEW}\n`).body).toBe(`Before\n\n${NEW}\nAfter`);
    for (const indent of ['    ', '\t', '     ']) {
      const example = `${indent}<!-- tdk:begin -->\n${indent}indented example\n${indent}<!-- tdk:end -->`;
      const r = splice(`Before\n\n${example}`, `${NEW}\n`);
      expect(r.body, JSON.stringify(indent)).toBe(`Before\n\n${example}\n\n${NEW}`);
      expect(r.json['mode']).toBe('append');
    }
    const plain = '    tdk:begin\n    indented example\n    tdk:end';
    expect(splice(plain, `${PLAIN}\n`, [], undefined, 'jira').json['mode']).toBe('append');
    const shared = 'We use `<!-- tdk:begin -->` and `<!-- tdk:end -->` around the block.';
    const r = splice(shared, `${NEW}\n`);
    expect(r.body).toBe(`${shared}\n\n${NEW}`);
    expect(r.json['mode']).toBe('append');
  });
});

describe('splice: text a person wrote that looks like markers', () => {
  it('appends after a sentence that quotes both markers, and keeps the sentence', () => {
    const body = 'Notes: sync writes `<!-- tdk:begin -->` and `<!-- tdk:end -->` around its block.';
    const r = splice(body, `${NEW}\n`);
    expect(r.body).toBe(`${body}\n\n${NEW}`);
    expect(r.json).toEqual({ schema: 1, mode: 'append', changed: true, checklist_kept: 0 });
  });

  it('reads a marker alone on its line apart from backticks as text', () => {
    const body = 'See\n`<!-- tdk:begin -->`\ndocs\n\n' + NEW;
    const r = splice(body, `${NEW}\n`);
    expect(r.json).toEqual({ schema: 1, mode: 'replace', changed: false, checklist_kept: 0 });
    expect(r.body).toBe(body);
  });

  it('appends on GitHub when the body has plain marker lines, and keeps the lines between them', () => {
    const body = 'Steps:\ntdk:begin\nmy notes here\ntdk:end\nbye';
    expect(splice(body, `${NEW}\n`).body).toBe(`${body}\n\n${NEW}`);
  });

  it('replaces only the real block when a sentence also quotes a marker', () => {
    const body = `We use \`<!-- tdk:begin -->\` as the marker.\n\n${OLD}\n\nAfter`;
    const r = splice(body, `${NEW}\n`);
    expect(r.body).toBe(`We use \`<!-- tdk:begin -->\` as the marker.\n\n${NEW}\n\nAfter`);
    expect(r.json['mode']).toBe('replace');
  });

  it('keeps an example inside a fenced code block, with ``` and with ~~~, and appends the block', () => {
    for (const fence of ['```', '~~~~', '   ```']) {
      const body = `${fence}\n<!-- tdk:begin -->\nexample\n<!-- tdk:end -->\n${fence.trim()}`;
      const r = splice(body, `${NEW}\n`);
      expect(r.body, fence).toBe(`${body}\n\n${NEW}`);
      expect(r.json['mode']).toBe('append');
    }
  });

  it('stops when an unclosed fence would swallow the block, and writes nothing on any run', () => {
    for (const body of ['Intro\n```\ncode', `Intro\n\n\`\`\`text\n${OLD}`]) {
      for (let run = 0; run < 3; run++) {
        const r = splice(body, `${NEW}\n`);
        expect(stopCode(r), body).toBe('markers-damaged');
        expect(r.body).toBe(body);
      }
    }
  });

  it('closes a fence only with at least as many of the same character and no text after them', () => {
    const body = `~~~~\n~~~\n${OLD}\n~~~~ text\n`;
    expect(stopCode(splice(body, `${NEW}\n`))).toBe('markers-damaged');
    const closed = `~~~~\n~~~~\n${OLD}`;
    expect(splice(closed, `${NEW}\n`).body).toBe(`~~~~\n~~~~\n${NEW}`);
  });

  it('replaces the plain marker lines Jira keeps, as it did before: they are markers of that provider', () => {
    const body = 'Intro\n[tdk:begin]\nperson text A\ntdk: end\nOutro';
    const r = splice(body, `${PLAIN}\n`, [], undefined, 'jira');
    expect(r.body).toBe(`Intro\n${PLAIN}\nOutro`);
    expect(r.json['mode']).toBe('replace');
  });

  it('does not read HTML marker lines as markers on Jira', () => {
    expect(splice(OLD, `${PLAIN}\n`, [], undefined, 'jira').json['mode']).toBe('append');
  });
});

describe('splice: marker lines with an escape', () => {
  it('replaces an HTML marker with a backslash before it, and leaves no escape behind', () => {
    const body = 'Before\n\\<!-- tdk:begin -->\nOld\n\\<!-- tdk:end -->\nAfter';
    const first = splice(body, `${NEW}\n`);
    expect(first.body).toBe(`Before\n${NEW}\nAfter`);
    expect(first.body).not.toContain('\\<!--');
    const second = splice(first.body, `${NEW}\n`);
    expect(second.body).toBe(first.body);
    expect(second.json['changed']).toBe(false);
  });

  it('reads an entity-escaped marker and a list item as text', () => {
    for (const marker of ['&lt;!-- tdk:begin --&gt;', '- tdk:begin']) {
      const r = splice(`Text\n${marker}\nmore`, `${NEW}\n`);
      expect(r.json['mode'], marker).toBe('append');
      expect(r.body).toBe(`Text\n${marker}\nmore\n\n${NEW}`);
    }
  });
});

describe('splice: the block file', () => {
  const bodies = ['Text\n\n' + OLD + '\n\nAfter', 'Text\n\n' + OLD];
  const accepted: Array<[string, string]> = [
    ['trailing blank lines', `${NEW}\n\n`], ['a leading blank line', `\n${NEW}\n`], ['a BOM', `\uFEFF${NEW}\n`],
    ['CRLF and a blank last line', `${NEW.replace(/\n/g, '\r\n')}\r\n\r\n`], ['spaces and tabs around', ` \t\n${NEW}\n \t\n`],
  ];
  for (const [name, file] of accepted) {
    it(`accepts ${name} outside the markers, inserts only the block and is idempotent`, () => {
      for (const body of bodies) {
        const first = splice(body, file);
        expect(first.body).toBe(body.replace(OLD, NEW));
        const second = splice(first.body, file);
        expect(second.body).toBe(first.body);
        expect(second.json['changed']).toBe(false);
      }
    });
  }

  it('stops with block-invalid for text outside the markers', () => {
    for (const file of [`${NEW}\n\nfooter\n`, `header\n${NEW}\n`]) {
      const r = splice('Text', file);
      expect(stopCode(r), file).toBe('block-invalid');
      expect(r.body).toBe('Text');
    }
  });
});

describe('splice: --keep-checklist', () => {
  const old = block('feature/sample-1', '\n- [x] #3\n- [ ] #4\nEdited by a person\n');

  it('carries the checklist lines in order before the Source line and drops other edits', () => {
    const r = splice(`Text\n\n${old}\n\nAfter`, `${NEW}\n`, ['--keep-checklist']);
    expect(r.body).toBe(`Text\n\n${withGroup('- [x] #3', '- [ ] #4')}\n\nAfter`);
    expect(r.json).toEqual({ schema: 1, mode: 'replace', changed: true, checklist_kept: 2 });
  });

  it('does not copy a line the new block already has, and puts lines before tdk-ref when there is no Source line', () => {
    const fresh = '<!-- tdk:begin -->\n\n- [x] #3\n\ntdk-ref: feature/sample-1\n<!-- tdk:end -->';
    const r = splice(old, `${fresh}\n`, ['--keep-checklist']);
    expect(r.body).toBe('<!-- tdk:begin -->\n\n- [x] #3\n- [ ] #4\n\ntdk-ref: feature/sample-1\n<!-- tdk:end -->');
    const bare = splice(old, '<!-- tdk:begin -->\ntdk-ref: feature/sample-1\n<!-- tdk:end -->\n', ['--keep-checklist']);
    expect(bare.body).toBe('<!-- tdk:begin -->\n\n- [x] #3\n- [ ] #4\n\ntdk-ref: feature/sample-1\n<!-- tdk:end -->');
    expect(r.json['checklist_kept']).toBe(1);
  });

  it('lets the carried mark replace the line of the same ref in the new block, once', () => {
    const old = withGroup('- [x] #3');
    const r = splice(old, `${withGroup('- [ ] #3')}\n`, ['--keep-checklist']);
    expect(r.body).toBe(withGroup('- [x] #3'));
    expect(r.json['checklist_kept']).toBe(1);
    const again = splice(r.body, `${withGroup('- [ ] #3')}\n`, ['--keep-checklist']);
    expect(again.json['changed']).toBe(false);
    expect(again.body).toBe(r.body);
  });

  it('keeps a carried line as written with trailing whitespace, and adds a ref the new block lacks', () => {
    const old = withGroup('- [x] #3\t', '- [ ] #7 ');
    const r = splice(old, `${withGroup('- [ ] #3')}\n`, ['--keep-checklist']);
    expect(r.body).toBe(withGroup('- [x] #3\t', '- [ ] #7 '));
    expect(splice(r.body, `${withGroup('- [ ] #3')}\n`, ['--keep-checklist']).json['changed']).toBe(false);
  });

  it('keeps `[~]` and other bullet lines', () => {
    const body = block('feature/sample-1', '\n- [~] #5\n* [ ] #6\n+ [X] #7\n- [ ] not a ref\n');
    const r = splice(body, `${NEW}\n`, ['--keep-checklist']);
    expect(r.body).toBe(withGroup('- [~] #5', '* [ ] #6', '+ [X] #7'));
    expect(r.json['checklist_kept']).toBe(3);
  });

  it('puts the group before the last Source line above tdk-ref, not before a Source line in the text', () => {
    const body = NEW.replace('Sample\n', 'Sample\n\nSource: vendor interview\n');
    const r = splice(body, null, ['--checklist-item', '#7']);
    expect(r.body).toBe(body.replace('\nSource: [spec]', '\n- [ ] #7\n\nSource: [spec]'));
  });

  it('drops the checklist without the flag, and is idempotent with it', () => {
    expect(splice(old, `${NEW}\n`).body).toBe(NEW);
    const first = splice(old, `${NEW}\n`, ['--keep-checklist']);
    const second = splice(first.body, `${NEW}\n`, ['--keep-checklist']);
    expect(second.body).toBe(first.body);
    expect(second.json['changed']).toBe(false);
  });
});

describe('splice: --checklist-item', () => {
  it('adds one line before the Source line and leaves the rest of the body alone', () => {
    const r = splice(`Text  \n\n${OLD}\n\nAfter`, null, ['--checklist-item', '#7']);
    expect(r.body).toBe(`Text  \n\n${OLD.replace('\nSource:', '\n- [ ] #7\n\nSource:')}\n\nAfter`);
    expect(r.json).toEqual({ schema: 1, mode: 'checklist', changed: true, checklist_kept: 0 });
  });

  it('appends to the end of an existing group and keeps one blank line before Source', () => {
    const body = withGroup('- [x] #3', '- [ ] #4');
    expect(splice(body, null, ['--checklist-item', '#7']).body).toBe(withGroup('- [x] #3', '- [ ] #4', '- [ ] #7'));
    const crowded = NEW.replace('\nSource:', '\n- [ ] #3\n\n\nSource:');
    expect(splice(crowded, null, ['--checklist-item', '#7']).body).toBe(withGroup('- [ ] #3', '- [ ] #7'));
  });

  it('adds nothing when the line is there open or done', () => {
    for (const line of ['- [ ] #7', '- [x] #7', '- [X] #7', '* [x] #7', '+ [ ] #7', '- [~] #7']) {
      const body = block('feature/sample-1', `\n${line}\n`);
      const r = splice(body, null, ['--checklist-item', '#7']);
      expect(r.body).toBe(body);
      expect(r.json['changed']).toBe(false);
    }
  });

  it('treats a line with trailing spaces or tabs as the line that is there', () => {
    for (const line of ['- [ ] #7 ', '- [x] #7\t', '- [ ] #7 \t ']) {
      const body = block('feature/sample-1', `\n${line}\n`);
      const r = splice(body, null, ['--checklist-item', '#7']);
      expect(r.body).toBe(body);
      expect(r.json['changed']).toBe(false);
    }
  });

  it('does not mistake #17 for #7', () => {
    expect(splice(block('feature/sample-1', '\n- [x] #17\n'), null, ['--checklist-item', '#7']).json['changed']).toBe(true);
  });

  it('is idempotent', () => {
    const first = splice(OLD, null, ['--checklist-item', '#7']);
    expect(splice(first.body, null, ['--checklist-item', '#7']).body).toBe(first.body);
  });

  it('stops with block-missing, markers-damaged or invalid-argument', () => {
    expect(stopCode(splice('Text', null, ['--checklist-item', '#7']))).toBe('block-missing');
    expect(stopCode(splice('<!-- tdk:begin -->', null, ['--checklist-item', '#7']))).toBe('markers-damaged');
    expect(stopCode(splice(OLD, null, ['--checklist-item', '7']))).toBe('invalid-argument');
  });
});

describe('splice: arguments and paths', () => {
  it('needs exactly one of --block and --checklist-item, and --keep-checklist only with --block', () => {
    expect(stopCode(splice('Text', `${NEW}\n`, ['--checklist-item', '#7']))).toBe('invalid-argument');
    expect(stopCode(splice('Text', null))).toBe('invalid-argument');
    expect(stopCode(splice(OLD, null, ['--checklist-item', '#7', '--keep-checklist']))).toBe('invalid-argument');
  });

  it('refuses a body outside the OS temp directory and a missing body', () => {
    const missing = cli(['splice', '--project-root', project(), '--body', '/nonexistent/body.md', '--checklist-item', '#7']);
    expect((missing.json['stop'] as { code: string }).code).toBe('path-not-found');
    const outside = cli(['splice', '--project-root', project(), '--body', '/etc/hostname', '--checklist-item', '#7']);
    expect((outside.json['stop'] as { code: string }).code).toBe('path-outside-workspace');
  });
});

describe('splice: a fence opened on a list-item line', () => {
  const example = (open: string, content: string, close: string) =>
    `How the sync marks its block:\n\n${open}\n${content}<!-- tdk:begin -->\n${content}my own example text\n${content}<!-- tdk:end -->\n${content}${close}\n\nThanks`;
  const shapes: Array<[string, string, string, string]> = [['- ```', '  ', '```', '- ```'], ['1. ```', '   ', '```', '1. ```'], ['* ~~~', '  ', '~~~', '* ~~~']];

  for (const [open, content, close] of shapes) {
    it(`keeps an example block inside \`${open}\` and appends the block below it`, () => {
      const body = example(open, content, close);
      const first = splice(body, `${NEW}\n`);
      expect(first.json).toEqual({ schema: 1, mode: 'append', changed: true, checklist_kept: 0 });
      expect(first.body).toBe(`${body}\n\n${NEW}`);
      const second = splice(first.body, `${NEW}\n`);
      expect(second.json['changed']).toBe(false);
      expect(second.body).toBe(first.body);
    });

    it(`replaces only the real block below an example inside \`${open}\``, () => {
      const body = `${example(open, content, close)}\n\n${OLD}`;
      const first = splice(body, `${NEW}\n`);
      expect(first.json['mode']).toBe('replace');
      expect(first.body).toBe(`${example(open, content, close)}\n\n${NEW}`);
      const second = splice(first.body, `${NEW}\n`);
      expect(second.json['changed']).toBe(false);
      expect(second.body).toBe(first.body);
    });
  }

  it('stops when a list fence is never closed, with or without a real block below', () => {
    stopsUnchanged(`- \`\`\`\n  code\n\nAfter\n\n${OLD}`);
    stopsUnchanged('- ```\n  code\n\nAfter');
  });
});

describe('splice: markers between an indented fence opener and its closer', () => {
  const held = (marker: string) => `Intro:\n\n- item\n\n    \`\`\`\n${marker}<!-- tdk:begin -->\n${marker}example\n${marker}<!-- tdk:end -->\n    \`\`\`\n\nThanks`;

  it('stops and leaves the body unchanged with a marker at column 0, with or without a real block', () => {
    for (const body of [held(''), `${held('')}\n\n${OLD}`]) {
      const r = splice(body, `${NEW}\n`);
      expect(stopCode(r)).toBe('markers-damaged');
      expect(r.body).toBe(body);
    }
  });

  it('stops on a marker indented under a fence opener and closer at indent 4', () => {
    stopsUnchanged(held('  '));
    stopsUnchanged(`${held('  ')}\n\n${OLD}`);
  });

  it('still replaces the real block under an unclosed indented fence line in prose', () => {
    const body = `Intro:\n\n    \`\`\`\nsome prose\n\n${OLD}`;
    expect(splice(body, `${NEW}\n`).body).toBe(`Intro:\n\n    \`\`\`\nsome prose\n\n${NEW}`);
  });

  it('leaves an indented code block without markers alone', () => {
    const body = `Intro:\n\n    \`\`\`\n    code\n    \`\`\`\n\n${OLD}`;
    expect(splice(body, `${NEW}\n`).body).toBe(`Intro:\n\n    \`\`\`\n    code\n    \`\`\`\n\n${NEW}`);
  });
});

describe('splice: a fence on a line of its own inside a list item', () => {
  const sample = '1. item\n    ```\n   <!-- tdk:begin -->\n   my example\n   <!-- tdk:end -->\n\nThanks';
  const closed = '1. item\n   ```\n   <!-- tdk:begin -->\n   my example\n   <!-- tdk:end -->\n   ```';

  it('keeps the example and appends, or replaces only the real block, for a fence closed at the item column', () => {
    expect(splice(closed, `${NEW}\n`).body).toBe(`${closed}\n\n${NEW}`);
    expect(splice(`${closed}\n\n${OLD}`, `${NEW}\n`).body).toBe(`${closed}\n\n${NEW}`);
  });

  it('stops on an item fence that is never closed, with or without a real block below', () => {
    stopsUnchanged(sample);
    stopsUnchanged(`${sample}\n\n${OLD}`);
  });

  it('stops on a begin marker at column 0 whose end sits inside an item fence', () => {
    expect(stopCode(splice('example line\n  <!-- tdk:begin -->\n1. item\n    ```\n   <!-- tdk:end -->', `${NEW}\n`))).toBe('markers-damaged');
  });

  it('ends the item context at a less-indented line, so a fence there is a top-level fence', () => {
    const body = '1. item\n\nAfter\n   ```\n   code\n\n' + OLD;
    expect(stopCode(splice(body, `${NEW}\n`))).toBe('markers-damaged');
  });
});

describe('splice: list and HTML shapes whose fence a line-by-line reader cannot confirm', () => {
  const tail = '   <!-- tdk:begin -->\n   my example\n   <!-- tdk:end -->\n\nThanks';
  const ex = '<!-- tdk:begin -->\nmy example\n<!-- tdk:end -->';
  const indented = (n: number) => ex.split('\n').map((line) => ' '.repeat(n) + line).join('\n');
  const stops: Record<string, string> = {
    'five columns after a bullet': `-     x\n    \`\`\`\n${tail}`,
    'five columns after an ordered marker': `1.      x\n     \`\`\`\n${tail}`,
    'a tab after the marker': '-\tx\n    ```\n   <!-- tdk:begin -->\n   my example\n   <!-- tdk:end -->',
    'an ordered item not starting at 1 after a paragraph': `Para\n2. foo\n   \`\`\`\n${ex}\n\nThanks`,
    'a nested ordered item not starting at 1': `- a\n  2. b\n     \`\`\`\n${indented(2)}\n\nThanks`,
    'a lazy continuation line before the fence': `1. item\nlazy\n    \`\`\`\n${indented(3)}\n\nThanks`,
    'a closed fence after a lazy continuation line': `1. item\nlazy\n   \`\`\`\nx\n   \`\`\`\n${ex}`,
    'a fence under an empty item': `-\n  \`\`\`\nx\n  \`\`\`\n${ex}`,
    'a fence on a line of an ordered item not starting at 1': `Para\n2. \`\`\`\n   \`\`\`\n${ex}`,
    'a fence right under a div': `<div>\n\`\`\`\n\n\`\`\`\n${ex}`,
    'a fence inside details without a blank line': `<details>\n<summary>Log</summary>\n\`\`\`\nline\n\nmore\n\`\`\`\n</details>\n\n${ex}`,
    'a fence after an HTML comment': `<!--\n\`\`\`\n-->\n\n\`\`\`\n${ex}\n\`\`\`\``,
    'an ordered fence line on an item line': `1. one\n2. \`\`\`\n   run\n   \`\`\`\n${ex}`,
    'details with no blank line before the fence': `<details>\n<summary>Log</summary>\n\`\`\`\nlog\n\`\`\`\n</details>\n\n${ex}`,
    'a fence right under an img line': `<img src="a.png">\n\`\`\`\nlog\n\`\`\`\n${ex}`,
  };

  for (const [name, body] of Object.entries(stops)) {
    it(`stops with ${name}, with or without a real block below`, () => {
      stopsUnchanged(body);
      stopsUnchanged(`${body}\n\n${OLD}`);
    });
  }
});

const FENCE = '```';
const benign: Record<string, string> = {
  'a list, then a closed top-level fence': `Steps:\n\n1. one\n2. two\n\n${FENCE}sh\nrun\n${FENCE}\n\nThanks`,
  'a fence at the bullet content column': `- item\n\n  ${FENCE}\n  code\n  ${FENCE}\n- next`,
  'a fence under 1. at 3 spaces': `1. step\n   ${FENCE}js\n   code\n   ${FENCE}\n2. next`,
  'a fence under 1. at 4 spaces': `1. step\n\n    ${FENCE}\n    code\n    ${FENCE}\n2. next`,
  'a fence under a bullet at 4 spaces': `- item\n    ${FENCE}\n    code\n    ${FENCE}`,
  'a checklist only': '- [ ] one\n- [x] two\n  - [ ] sub',
  'a nested list with a fence': `- a\n  - b\n\n    ${FENCE}\n    code\n    ${FENCE}\n- c`,
  'a tab-indented fence in an item': `-\titem\n\n\t${FENCE}\n\tcode\n\t${FENCE}`,
  'a lazy line, then an item fence': `- item\ncontinued\n  ${FENCE}\n  code\n  ${FENCE}`,
  'a fence with an info string on the item line': `- ${FENCE}sh\n  run\n  ${FENCE}\n- next`,
  'a fence on the line of a 1. item': `1. ${FENCE}\n   run\n   ${FENCE}`,
  'details, a blank line, then a fence': `<details>\n<summary>Log</summary>\n\n${FENCE}\nlog\n${FENCE}\n\n</details>`,
  'a multi-line comment, then a fence': `<!--\nDescribe the bug\n-->\n\n- a\n\n${FENCE}\nlog\n${FENCE}`,
  'a <?php line inside a fence, then a fence': `${FENCE}php\n<?php\necho 1;\n${FENCE}\n\n- a\n\n${FENCE}\nout\n${FENCE}`,
  'no list: a fence at 3 spaces closed at 0': `Text\n   ${FENCE}\ncode\n${FENCE}`,
  'no list: an unclosed indented fence line': `Intro:\n\n    ${FENCE}\nsome prose`,
};

describe('splice: benign list and HTML shapes', () => {
  for (const [name, body] of Object.entries(benign)) {
    it(`appends after ${name}, replaces only the real block, and is idempotent`, () => {
      const first = splice(body, `${NEW}\n`);
      expect(first.body).toBe(`${body}\n\n${NEW}`);
      expect(splice(first.body, `${NEW}\n`).json['changed']).toBe(false);
      const real = splice(`${body}\n\n${OLD}`, `${NEW}\n`);
      expect(real.body).toBe(`${body}\n\n${NEW}`);
      expect(splice(real.body, `${NEW}\n`).json['changed']).toBe(false);
    });
  }
});

describe('splice: what counts as a blank line, a byte order mark, and a fence that cannot be trusted', () => {
  const ex = '<!-- tdk:begin -->\nperson example\n<!-- tdk:end -->';
  const F = '```';

  /** The person's example is kept: the splice stops with the body unchanged, or the body still holds the example. */
  function keepsExample(body: string): void {
    const r = splice(body, `${NEW}\n`);
    if (stopCode(r) === undefined) expect(r.body).toContain('person example');
    else {
      expect(stopCode(r)).toBe('markers-damaged');
      expect(r.body).toBe(body);
    }
  }

  const blanks: Record<string, string> = { nbsp: ' ', 'ideographic space': '　', 'zero width no-break space': '﻿', 'form feed': '\f' };
  for (const [name, blank] of Object.entries(blanks)) {
    it(`keeps an example under a list fence with a line of only ${name} inside it`, () => {
      keepsExample(`- ${F}\n  code\n${blank}\n  ${F}\n${ex}`);
      keepsExample(`- ${F}\n  code\n${blank}\n  ${F}\n${ex}\n${F}`);
    });

    it(`keeps an example under a fence after raw HTML with a line of only ${name} before the fence`, () => {
      keepsExample(`<div>\n${blank}\n${F}\n\n${F}\n${ex}`);
      keepsExample(`<details>\n<summary>Log</summary>\n${blank}\n${F}\n\n${F}\n${ex}`);
    });
  }

  it('reads a line of only spaces as blank: the item fence still closes, and the markers after it are the block', () => {
    for (const blank of [' ', '  ', ' \t ']) {
      const body = `- ${F}\n  code\n${blank}\n  ${F}\n${ex}`;
      expect(splice(body, `${NEW}\n`).body).toBe(`- ${F}\n  code\n${blank}\n  ${F}\n${NEW}`);
      const html = `<div>\n${blank}\n${F}\n\n${F}\n${ex}`;
      expect(splice(html, `${NEW}\n`).body).toBe(`<div>\n${blank}\n${F}\n\n${F}\n${NEW}`);
    }
  });

  it('reads a line of spaces and tabs as blank, so a block after a closed raw HTML run still counts', () => {
    expect(splice(`<div>\n \t \nsome text\n\n${OLD}`, `${NEW}\n`).body).toBe(`<div>\n \t \nsome text\n\n${NEW}`);
  });

  for (const closing of [true, false]) {
    it(`keeps an example under a fence that follows a byte order mark${closing ? ', closed' : ', unclosed'}`, () => {
      const body = `﻿${F}\n${ex}${closing ? `\n${F}` : ''}`;
      const r = splice(body, `${NEW}\n`);
      expect(r.json['mode']).not.toBe('replace');
      expect(r.body).toContain('person example');
    });
  }

  it('stops when a closer is indented more than the larger of 3 and the fence column', () => {
    stopsUnchanged(`- ${F}\n  code\n      ${F}\n${ex}`);
    stopsUnchanged(`- ${F}\n  code\n      ${F}\n${ex}\n\n${OLD}`);
  });

  const spans: Record<string, string> = {
    '<pre>': '<pre>', '<script>': '<script>', '<style>': '<style>', '<textarea>': '<textarea>', '<?': '<?php', '<!X': '<!DOCTYPE html', '<![CDATA[': '<![CDATA[',
  };
  for (const [name, open] of Object.entries(spans)) {
    it(`stops when a ${name} block spans a blank line, then a fence, then markers`, () => {
      stopsUnchanged(`${open}\na\n\n${F}\nx\n${F}\n${ex}`);
    });
  }

  it('does not let a closed one-line <pre> block hold a later fence', () => {
    const body = `<pre>x</pre>\n${F}\n${ex}\n${F}`;
    expect(splice(body, `${NEW}\n`).body).toBe(`${body}\n\n${NEW}`);
  });
});

describe('splice: a fence whose info string holds U+2028 or U+2029', () => {
  const ex = '<!-- tdk:begin -->\nperson example\n<!-- tdk:end -->';
  const F = '```';
  // CommonMark ends a line only at LF, CR and CRLF, so these characters belong to the info string and the fence is open.
  for (const [name, sep] of [['U+2028', '\u2028'], ['U+2029', '\u2029']] as const) {
    const appended: Record<string, string> = {
      'a backtick fence at the top': `${F}${sep}\n${ex}\n${F}`,
      'a backtick fence with a language': `${F}js${sep}\n${ex}\n${F}`,
      'a fence in a list item': `- ${F}${sep}\n  ${ex.replace(/\n/g, '\n  ')}\n  ${F}`,
    };
    for (const [what, body] of Object.entries(appended)) {
      it(`keeps the example and appends the block after ${what} with ${name} after the fence`, () => {
        const r = splice(body, `${NEW}\n`);
        expect(r.json['mode']).toBe('append');
        expect(r.body).toBe(`${body}\n\n${NEW}`);
      });
    }

    it(`stops and keeps the body for a ~~~ fence that never closes, with ${name} after it`, () => {
      stopsUnchanged(`Intro\n\n~~~${sep}\n${ex}`);
    });

    it(`replaces the real block after the closed fence and keeps the example, with ${name} after the fence`, () => {
      const r = splice(`${F}${sep}\n${ex}\n${F}\n\n${OLD}`, `${NEW}\n`);
      expect(r.json['mode']).toBe('replace');
      expect(r.body).toBe(`${F}${sep}\n${ex}\n${F}\n\n${NEW}`);
    });
  }
});

describe('splice: a --block file that cannot be read back', () => {
  const F = '```';
  const markersAround = (inner: string) => `<!-- tdk:begin -->\n${inner}\ntdk-ref: feature/sample-1\n<!-- tdk:end -->`;
  const bad: Record<string, string> = {
    'raw HTML right above a fence': markersAround(`<details>\n${F}\ncode\n${F}\n</details>`),
    'an item fence with a line at column 0': markersAround(`- ${F}\n  code\nat column 0\n  ${F}`),
    'a backtick fence that never closes': markersAround(`## Notes\n\n${F}\nunclosed\n\nSource: sample`),
    'a ~~~ fence that never closes': markersAround('~~~\nunclosed'),
    'a fence that never closes after a list item line': markersAround(`- item\n\n${F}\nunclosed`),
    'a fence on a 2. line': markersAround(`2. ${F}\n   code\n   ${F}`),
    'a lone end marker line in its content': markersAround('text\n<!-- tdk:end -->\nmore'),
    'a begin marker without an end marker': '<!-- tdk:begin -->\nno end',
    'two blocks': `${NEW}\n\n${NEW}`,
    'a fence inside an HTML comment that has not ended': markersAround(`<!-- note\n\n${F}\ncode\n${F}\n-->`),
  };
  const MESSAGE = 'the --block file cannot be read back as one managed block, for example because its content holds a marker line outside fenced code, a code fence that never closes, or a code fence the marker rules cannot trust after a list item line or raw HTML; close every fence, indent its lines at least as far as the fence and its closing line no deeper, keep a blank line between raw HTML and a fence, put a fence on its own line, and keep a fence out of an HTML comment or a <pre>, <script> or <style> block';

  for (const [name, blockText] of Object.entries(bad)) {
    for (const body of ['Intro', '']) {
      it(`stops with markers-damaged and leaves the body alone for a block with ${name}${body === '' ? ', on an empty body' : ''}`, () => {
        const r = splice(body, `${blockText}\n`);
        expect(stopCode(r)).toBe('markers-damaged');
        expect((r.json['stop'] as { message: string }).message).toBe(MESSAGE);
        expect(r.body).toBe(body);
      });
    }
  }

  it('works for a block with a confirmed list fence', () => {
    const blockText = markersAround(`- ${F}\n  code\n  ${F}`);
    expect(splice('Intro', `${blockText}\n`).body).toBe(`Intro\n\n${blockText}`);
  });

  it('keeps block-invalid for text outside the markers', () => {
    expect(stopCode(splice('Intro', `${NEW}\n\nfooter\n`))).toBe('block-invalid');
  });
});

describe('splice: --keep-checklist with one ref listed twice', () => {
  const twice = (...lines: string[]) => block('feature/sample-1', `\n${lines.join('\n')}\n`);

  it('carries the marked line whichever comes first', () => {
    for (const lines of [['- [ ] #3', '- [x] #3'], ['- [x] #3', '- [ ] #3'], ['- [ ] #3', '- [~] #3']]) {
      const marked = lines.find((line) => line !== '- [ ] #3') ?? '';
      const r = splice(twice(...lines), `${NEW}\n`, ['--keep-checklist']);
      expect(r.body).toBe(withGroup(marked));
      expect(r.json['checklist_kept']).toBe(1);
    }
  });
});

describe('splice through the built bundle', () => {
  const bundle = 'tracker-action-plan.js';

  it('gives the exact same body as the source on append, replace, keep-checklist and checklist', () => {
    const appended = splice('Text', `${NEW}\n`, [], bundle);
    expect(appended.body).toBe(`Text\n\n${NEW}`);
    expect(appended.json).toEqual({ schema: 1, mode: 'append', changed: true, checklist_kept: 0 });
    const kept = splice(block('feature/sample-1', '\n- [x] #3\nEdited by a person\n'), `${NEW}\n`, ['--keep-checklist'], bundle);
    expect(kept.body).toBe(withGroup('- [x] #3'));
    expect(kept.json).toEqual({ schema: 1, mode: 'replace', changed: true, checklist_kept: 1 });
    expect(splice(OLD, null, ['--checklist-item', '#7'], bundle).body).toBe(OLD.replace('\nSource:', '\n- [ ] #7\n\nSource:'));
    expect(stopCode(splice('<!-- tdk:begin -->', `${NEW}\n`, [], bundle))).toBe('markers-damaged');
    expect(stopCode(splice('Intro\n```\ncode', `${NEW}\n`, [], bundle))).toBe('markers-damaged');
    expect(stopCode(splice('Text', `${NEW}\n\nfooter\n`, [], bundle))).toBe('block-invalid');
    expect(splice('Text\n\n\\<!-- tdk:begin -->\nOld\n\\<!-- tdk:end -->', `${NEW}\n`, [], bundle).body).toBe(`Text\n\n${NEW}`);
  });
});
