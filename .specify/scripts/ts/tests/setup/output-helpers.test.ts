import { describe, it, expect } from 'bun:test';
import { manualSteps, statusIcon, warnMsg, PYTHON_SKILLS } from '../../src/commands/setup/utils/output-helpers';
import type { PythonAvailability } from '../../src/commands/setup/utils/output-helpers';

const PY_OK: PythonAvailability = { anyFound: true, bareOk: true, yamlOk: true };

function ordinals(output: string): number[] {
  const plain = output.replace(/\x1b\[[0-9;]*m/g, '');
  const matches = [...plain.matchAll(/^(\d+)\./gm)];
  return matches.map((m) => parseInt(m[1] as string, 10));
}

describe('manualSteps()', () => {
  it('gated npm install block present when repomix absent', () => {
    const output = manualSteps(true, false, PY_OK);
    expect(output).toContain('npm install -g repomix');
  });

  it('gated npm install block gone when repomix present', () => {
    const output = manualSteps(true, true, PY_OK);
    expect(output).not.toContain('npm install -g repomix');
  });

  it('/plugin install block present when both claude and repomix found', () => {
    const output = manualSteps(true, true, PY_OK);
    expect(output).toContain('claude plugin install repomix-explorer@repomix');
    expect(output).toContain('claude plugin install repomix-commands@repomix');
  });

  it('/plugin install block present when neither claude nor repomix found', () => {
    const output = manualSteps(false, false, PY_OK);
    expect(output).toContain('claude plugin install repomix-explorer@repomix');
    expect(output).toContain('claude plugin install repomix-commands@repomix');
  });

  it('repomix marketplace add accompanies the install lines in every combination', () => {
    // Without this the printed `claude plugin install …@repomix` cannot resolve, and
    // plugin-register's "see manual steps" warning points at absent remediation.
    for (const claudeFound of [true, false]) {
      for (const repomixFound of [true, false]) {
        const output = manualSteps(claudeFound, repomixFound, PY_OK);
        expect(output).toContain('claude plugin marketplace add https://github.com/yamadashy/repomix');
      }
    }
  });

  it('ordinals sequential with no gaps or duplicates across all four combinations', () => {
    // 4 unconditional blocks + 2 blocks gated on !claudeFound + 1 block gated on !repomixFound
    const expectedCount: Record<string, number> = {
      'true,true': 4,
      'true,false': 5,
      'false,true': 6,
      'false,false': 7,
    };
    for (const claudeFound of [true, false]) {
      for (const repomixFound of [true, false]) {
        const output = manualSteps(claudeFound, repomixFound, PY_OK);
        const nums = ordinals(output);
        expect(nums.length).toBe(expectedCount[`${claudeFound},${repomixFound}`] as number);
        expect(nums).toEqual(Array.from({ length: nums.length }, (_, i) => i + 1));
      }
    }
  });
});

function plain(output: string): string {
  return output.replace(/\x1b\[[0-9;]*m/g, '');
}

describe('warn rendering', () => {
  it('statusIcon(warn) is a yellow WARN', () => {
    expect(statusIcon('warn')).toContain('! WARN');
    expect(statusIcon('warn')).toContain('\x1b[1;33m');
  });

  it('warnMsg prefixes the message with !', () => {
    expect(plain(warnMsg('venv setup failed (exit 4)'))).toBe('  ! venv setup failed (exit 4)');
  });
});

describe('manualSteps() Python items', () => {
  const INSTALL = 'Install Python 3.8+ (optional)';
  const MAKE_BARE = 'Make the `python` command available';
  const PYYAML = 'Install PyYAML for `python`';

  function items(python: PythonAvailability): string {
    return plain(manualSteps(true, true, python));
  }

  it('no Python anywhere → Install Python listing every skill that needs it', () => {
    const output = items({ anyFound: false, bareOk: false, yamlOk: false });
    expect(output).toContain(INSTALL);
    for (const skill of PYTHON_SKILLS) expect(output).toContain(skill);
    expect(output).toContain('bash .specify/setup.sh');
    expect(output).not.toContain(MAKE_BARE);
    expect(output).not.toContain(PYYAML);
  });

  it('unknown Python state and no bare python → Install Python', () => {
    const output = items({ anyFound: undefined, bareOk: false, yamlOk: false });
    expect(output).toContain(INSTALL);
    expect(output).not.toContain(MAKE_BARE);
  });

  it('Python found but no bare python → Make the python command available', () => {
    const output = items({ anyFound: true, bareOk: false, yamlOk: false });
    expect(output).toContain(MAKE_BARE);
    expect(output).toContain('python-is-python3');
    expect(output).not.toContain(INSTALL);
  });

  it('bare python without PyYAML → Install PyYAML only', () => {
    const output = items({ anyFound: true, bareOk: true, yamlOk: false });
    expect(output).toContain(PYYAML);
    expect(output).toContain('python -m pip install --user pyyaml');
    expect(output).not.toContain(INSTALL);
    expect(output).not.toContain(MAKE_BARE);
  });

  it('bare python with PyYAML → no Python item', () => {
    const output = items(PY_OK);
    expect(output).not.toContain(INSTALL);
    expect(output).not.toContain(MAKE_BARE);
    expect(output).not.toContain(PYYAML);
  });

  it('ordinals stay sequential when Python items are added', () => {
    const output = items({ anyFound: false, bareOk: false, yamlOk: false });
    const nums = [...output.matchAll(/^(\d+)\./gm)].map((m) => parseInt(m[1] as string, 10));
    expect(nums).toEqual(Array.from({ length: nums.length }, (_, i) => i + 1));
    expect(nums.length).toBe(5);
  });
});
