import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sanitizeTrackerText } from '../scripts/tracker-redaction';
import { sanitizeHandoffText } from '../../../../tdk-utils/skills/tdk-handoff/scripts/handoff-redaction';
import {
  ACCEPTED_FAIL_OPEN,
  ACCEPTED_OVER_REDACTION,
  KEPT_FILE_POINTERS,
  LEAK_CASES,
} from '../../../../tdk-utils/skills/tdk-handoff/tests/file-pointer-cases';

// The tracker sanitizer is a copy of the handoff detectors with one deliberate difference: a single-segment path such
// as a slash command (`/tdk-plan`, also quoted with arguments) is kept, so the path rules need a second segment before
// the first whitespace. The source comparison is the drift
// guard: sample inputs alone miss a detector edited in one copy only.
const PLUGINS = resolve(import.meta.dir, '../../../..');
const TRACKER_SOURCE = resolve(PLUGINS, 'tdk-tracker/skills/tdk-tracker-sync/scripts/tracker-redaction.ts');
const HANDOFF_SOURCE = resolve(PLUGINS, 'tdk-utils/skills/tdk-handoff/scripts/handoff-redaction.ts');

const awsId = `AKIA${'Q'.repeat(16)}`;
const githubToken = `ghp_${'T'.repeat(36)}`;
const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.ZmFicmljYXRlZFNpZ25hdHVyZQ';

describe('tracker and handoff sanitizer parity', () => {
  it('is the handoff source with only the exported names changed', () => {
    const tracker = readFileSync(TRACKER_SOURCE, 'utf8')
      .replaceAll('sanitizeTrackerText', 'sanitizeHandoffText')
      .replaceAll('containsSensitiveTrackerText', 'containsSensitiveHandoffText')
      .replace('\\/(?=[^"\'\\x60\\r\\n/\\s]*\\/))', '\\/)')
      .replace('${pathCharacter}*\\/${pathCharacter}+)`;', '${pathCharacter}*)`;');
    expect(tracker).toBe(readFileSync(HANDOFF_SOURCE, 'utf8'));
  });

  it('keeps a slash command and still redacts a path of two or more segments', () => {
    for (const command of ['/tdk-plan', '/tdk-specify']) {
      for (const input of [command, `\`${command}\``, `"${command}"`, `run ${command} next`, `run ${command}.`,
      `\`${command} sample-1\``, `"${command} sample-1 --interview"`, `run \`${command} sample-1\` now`]) {
        expect(sanitizeTrackerText(input).text, input).toBe(input);
      }
    }
    for (const input of ['/home/sample-user/x', '`/home/sample-user/x`', '"/home/sample-user/x"', 'at /home/sample-user/x.', '`/home/sample-user/`', '`//sample-host/share`', '`/tmp/sample dir/x`']) {
      expect(sanitizeTrackerText(input).text, input).toContain('[REDACTED:absolute-path]');
    }
    expect(sanitizeTrackerText('/home/sample-user/x and /tdk-plan').text).toBe('[REDACTED:absolute-path] and /tdk-plan');
  });

  it('redacts secrets and private hosts identically', () => {
    const inputs = [
      awsId, githubToken, jwt, `Authorization: Bearer ${jwt}`, 'api_key: tiny-fake', 'export DATABASE_PASSWORD=another-fake-value',
      '-----BEGIN RSA PRIVATE KEY-----\nfake\n-----END RSA PRIVATE KEY-----', 'postgres://fake-user:fake-pass@db.example.com/app',
      'https://example.com/file?sig=fake-signature', 'http://192.168.1.10/status', '/home/fake-person/x',
    ];
    for (const input of inputs) expect(sanitizeTrackerText(input)).toEqual(sanitizeHandoffText(input));
  });

  it('treats every file-pointer case identically', () => {
    const inputs = [...KEPT_FILE_POINTERS, ...LEAK_CASES.map(({ input }) => input), ...ACCEPTED_FAIL_OPEN, ...ACCEPTED_OVER_REDACTION];
    for (const input of inputs) expect(sanitizeTrackerText(input), input).toEqual(sanitizeHandoffText(input));
  });

  it('actually redacts in the tracker copy itself', () => {
    expect(sanitizeTrackerText(`token ${githubToken}`).text).not.toContain(githubToken);
  });
});
