import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { redactComposedText } from '../scripts/tracker-push-redaction';
import { sanitizeTrackerText } from '../scripts/tracker-redaction';
import { cli, project, tmpDir, useTempDirCleanup, write } from './fixtures';
import {
  ACCEPTED_FAIL_OPEN, ACCEPTED_OVER_REDACTION, AWS_ID, ENV, JWT, KEPT, OPEN_CARRIER_KEPT, OPEN_CARRIERS, REDACTED, SECRETS, TOKEN,
} from './tracker-push-redaction-cases';
import { ACCEPTED_CLASSES, generateCases, holdsCredential } from './tracker-push-redaction-matrix';

useTempDirCleanup();

const unchanged = (text: string) => ({ text, redactions: 0 });

describe('push redaction: text that stays', () => {
  it('keeps every line byte for byte, alone and joined by LF or CRLF', () => {
    for (const line of KEPT) expect(redactComposedText(line), line).toEqual(unchanged(line));
    for (const eol of ['\n', '\r\n']) {
      const document = `${KEPT.join(eol)}${eol}`;
      expect(redactComposedText(document)).toEqual(unchanged(document));
    }
  });

  it('keeps the lines of the accepted fail-open table, which the report shows no count for', () => {
    for (const line of ACCEPTED_FAIL_OPEN) expect(redactComposedText(line), line).toEqual(unchanged(line));
  });
});

describe('push redaction: credentials', () => {
  it('replaces each credential with its marker, keeps every other byte and counts it', () => {
    for (const [input, output, count] of REDACTED) expect(redactComposedText(input), input).toEqual({ text: output, redactions: count });
  });

  it('is stable: running it on its own output changes nothing', () => {
    for (const [, output] of REDACTED) expect(redactComposedText(output), output).toEqual(unchanged(output));
    for (const [, output] of ACCEPTED_OVER_REDACTION) expect(redactComposedText(output), output).toEqual(unchanged(output));
  });

  it('replaces what the accepted over-redaction table lists', () => {
    for (const [input, output] of ACCEPTED_OVER_REDACTION) expect(redactComposedText(input), input).toEqual({ text: output, redactions: 1 });
  });

  it('replaces the secret and only the secret behind a quote that never closes', () => {
    const kept = new Set(OPEN_CARRIER_KEPT.map(([carrier, text]) => `${carrier}\0${text}`));
    for (const carrier of OPEN_CARRIERS) {
      for (const secret of SECRETS) {
        const input = carrier.replace('§', secret.text);
        if (kept.has(`${carrier}\0${secret.text}`)) expect(redactComposedText(input), input).toEqual(unchanged(input));
        else expect(redactComposedText(input), input).toEqual({ text: carrier.replace('§', secret.replaced), redactions: 1 });
      }
    }
  });
});

describe('push redaction: a key inside a string nested in another quoted span', () => {
  // `§` stands for a fake credential value; the marker is what it becomes. Every other character stays, the `\` before
  // the closing quote of the nested string included.
  const nested: Array<[string, string]> = [
    ['Header: `curl -H \\"Authorization: Bearer §\\" https://api.sample.com/x`', '[REDACTED:bearer]'],
    ['| cmd | `curl -H \\"password: §\\" u` |', ENV],
    ["ssh host 'echo \\\"password: §\\\" > f'", ENV],
    ["curl -d '{\\\"note\\\": \\\"password: §\\\", \\\"x\\\": 1}' u", ENV],
    ['curl -d "{\\"user\\": \\"x\\", \\"note\\": \\"password: §\\"}" u', ENV],
    ['bash -c "echo \\"password: §\\""', ENV],
    ['`{\\"note\\": \\"token: §\\"}`', ENV],
    ["echo '{\\\"msg\\\": \\\"api_key: §\\\"}' | jq .", ENV],
    ['docker exec c sh -c "curl -H \\"Authorization: Bearer §\\" u"', '[REDACTED:bearer]'],
    ['kubectl exec p -- sh -c "curl -H \\"password: §\\" u"', ENV],
    ['bash -c "echo \\"password: §\\" && run"', ENV],
    ["echo '\\\\\"password: §\\\\\" x'", ENV],
    ["echo '\\\\\\\"password: §\\\\\\\" x'", ENV],
  ];

  it('replaces the value and only the value', () => {
    for (const [template, marker] of nested) {
      const input = template.replace('§', 'abc123def456ghi');
      expect(redactComposedText(input), input).toEqual({ text: template.replace('§', marker), redactions: 1 });
    }
  });

  it('is stable on its own output', () => {
    for (const [template, marker] of nested) {
      const output = template.replace('§', marker);
      expect(redactComposedText(output), output).toEqual(unchanged(output));
    }
  });
});

describe('push redaction: generated cross-product', () => {
  const cases = [...generateCases()];
  const problems: string[] = [];
  const classHits = new Map<string, number>(ACCEPTED_CLASSES.map(({ name }) => [name, 0]));
  let redacted = 0;
  let accepted = 0;
  let sharedOnly = 0;
  for (const c of cases) {
    const out = redactComposedText(c.input);
    // A carrier that already holds a second secret has that one replaced in every case.
    const held = c.carrier.held;
    const stays = held === undefined ? c.input : c.input.replace(held[0], held[1]);
    const base = held === undefined ? 0 : 1;
    if (!holdsCredential(c)) {
      if (out.text !== stays || out.redactions !== base) problems.push(`not kept: ${c.input} => ${out.text}`);
    } else if (out.text.includes(c.value)) {
      const named = ACCEPTED_CLASSES.filter(({ applies }) => applies(c));
      for (const { name } of named) classHits.set(name, (classHits.get(name) ?? 0) + 1);
      accepted++;
      if (named.length === 0) problems.push(`kept, no class: ${c.input}`);
      else if (out.text !== stays || out.redactions !== base) problems.push(`kept but changed: ${c.input} => ${out.text}`);
      // Wherever the shared detector removes the value and the push keeps it, the case sits in a named class.
      if (!sanitizeTrackerText(c.input).text.includes(c.value)) sharedOnly++;
    } else {
      redacted++;
      const again = redactComposedText(out.text);
      const own = held === undefined ? out.text : out.text.replace(held[1], held[0]);
      const marker = /\[REDACTED:[a-z-]+\]/.exec(own)?.[0];
      const restored = marker === undefined ? '' : own.replace(marker, c.value);
      if (out.redactions !== base + 1) problems.push(`count ${out.redactions}: ${c.input} => ${out.text}`);
      if (again.text !== out.text || again.redactions !== 0) problems.push(`not stable: ${out.text}`);
      if (!c.carrier.query && restored !== c.input) problems.push(`more than the value changed: ${c.input} => ${out.text}`);
    }
  }

  it('ends every case as the value gone, an accepted class, or text that stays', () => {
    expect(cases.length).toBeGreaterThan(40000);
    expect(problems.slice(0, 10)).toEqual([]);
    expect(redacted).toBeGreaterThan(10000);
  });

  it('keeps every accepted class alive: each one matches a case the push keeps', () => {
    for (const { name } of ACCEPTED_CLASSES) expect(classHits.get(name), name).toBeGreaterThan(0);
    expect(accepted).toBeGreaterThan(0);
    expect(sharedOnly).toBeGreaterThan(0);
  });
});

describe('push redaction: contract', () => {
  const contract = readFileSync(join(import.meta.dir, '../references/action-plan-contract.md'), 'utf8').replace(/\n\s*/g, ' ');

  it('lists every one-line entry of the two residue tables', () => {
    const lines = [...ACCEPTED_FAIL_OPEN, ...ACCEPTED_OVER_REDACTION.map(([input]) => input)].filter((line) => !line.includes('\n'));
    for (const line of lines) expect(contract, line).toContain(line);
  });
});

describe('push redaction: size', () => {
  it('stays linear on long runs of key and scheme characters and does not overflow the stack', () => {
    const started = Date.now();
    for (const input of ['a-'.repeat(50000), 'word-'.repeat(4000), 'a://'.repeat(5000), `${'a'.repeat(20000)}://x`]) {
      expect(redactComposedText(input), input.slice(0, 12)).toEqual(unchanged(input));
    }
    expect(Date.now() - started).toBeLessThan(3000);
  });
});

describe('push redaction: shared detector', () => {
  const shared = readFileSync(join(import.meta.dir, '../scripts/tracker-redaction.ts'), 'utf8');
  const push = readFileSync(join(import.meta.dir, '../scripts/tracker-push-redaction.ts'), 'utf8');

  it('holds the token list and the private key pattern of the shared detector verbatim', () => {
    const tokenLine = shared.split('\n').find((line) => line.startsWith('const TOKEN_SOURCE = '));
    const keyPattern = /\/-----BEGIN .*PRIVATE KEY-----\|\$\)\/g/.exec(shared)?.[0];
    expect(tokenLine).toBeDefined();
    expect(keyPattern).toBeDefined();
    expect(push).toContain(`${tokenLine}\n`);
    expect(push).toContain(keyPattern ?? '');
  });

  it('replaces the sample secrets the shared detector replaces', () => {
    const samples = [AWS_ID, TOKEN, JWT, '-----BEGIN RSA PRIVATE KEY-----\nfake\n-----END RSA PRIVATE KEY-----', 'postgres://fake-user:fake-pass@db.example.com/app'];
    for (const sample of samples) {
      expect(sanitizeTrackerText(sample).text, sample).toContain('[REDACTED:');
      const pushed = redactComposedText(sample);
      expect(pushed.redactions, sample).toBe(1);
      expect(pushed.text, sample).toMatch(/^\[REDACTED:[a-z-]+\]$/);
    }
  });
});

describe('redact command in push mode', () => {
  const rows = REDACTED.filter(([input]) => !input.includes('\r'));
  const input = `${KEPT.join('\n')}\n\n[REDACTED:token]\n\n${rows.map(([line]) => line).join('\n\n')}\n`;
  const expected = `${KEPT.join('\n')}\n\n[REDACTED:token]\n\n${rows.map(([, output]) => output).join('\n\n')}\n`;
  const count = rows.reduce((sum, [, , rowCount]) => sum + rowCount, 0);

  for (const [name, script] of [['source', undefined], ['built bundle', 'tracker-action-plan.js']] as const) {
    it(`gives the table results on one file through the ${name}`, () => {
      const path = join(tmpDir(), 'block.md');
      write(path, input);
      const r = cli(['redact', '--project-root', project(), '--file', path], script);
      expect(r.code).toBe(0);
      expect(r.json['redactions']).toBe(count);
      const text = readFileSync(path, 'utf8');
      expect(text).toBe(expected);
      for (const [line] of rows) for (const secret of [TOKEN, 'hunter2sample', 'Sup3rS3cret9', 'sampleKeyBytes']) if (line.includes(secret)) expect(text).not.toContain(secret);
    });
  }

  it('reports no replacement for a file that holds none, and keeps it byte for byte', () => {
    const path = join(tmpDir(), 'plain.md');
    write(path, `${KEPT.join('\n')}\n`);
    expect(cli(['redact', '--project-root', project(), '--file', path], 'tracker-action-plan.js').json['redactions']).toBe(0);
    expect(readFileSync(path, 'utf8')).toBe(`${KEPT.join('\n')}\n`);
  });
});

