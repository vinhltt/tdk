import type { StepStatus, StepResult } from '../types';

const RED = '\x1b[0;31m';
const GREEN = '\x1b[0;32m';
const YELLOW = '\x1b[1;33m';
const CYAN = '\x1b[0;36m';
const WHITE = '\x1b[1;37m';
const BOLD = '\x1b[1m';
const NC = '\x1b[0m';

export function banner(projectRoot: string, force: boolean): string {
  const lines = [
    `${BOLD}${CYAN}`,
    '╔══════════════════════════════════════════════════════╗',
    '║                    TDK Installer                     ║',
    '╚══════════════════════════════════════════════════════╝',
    NC,
    `${WHITE}Project root: ${projectRoot}${NC}`,
  ];
  if (force) lines.push(`${YELLOW}Mode: --force (reinstall all)${NC}`);
  lines.push('');
  return lines.join('\n');
}

export function stepHeader(label: string): string {
  return `${BOLD}${label}${NC}`;
}

export function statusIcon(status: StepStatus): string {
  switch (status) {
    case 'pass': return `${GREEN}✓ PASS${NC}`;
    case 'warn': return `${YELLOW}! WARN${NC}`;
    case 'fail': return `${RED}✗ FAIL${NC}`;
    case 'skipped': return `${YELLOW}⟳ SKIP${NC}`;
  }
}

export function successMsg(msg: string): string {
  return `  ${GREEN}✓ ${msg}${NC}`;
}

export function warnMsg(msg: string): string {
  return `  ${YELLOW}! ${msg}${NC}`;
}

export function failMsg(msg: string): string {
  return `  ${RED}✗ ${msg}${NC}`;
}

export function skipMsg(msg: string): string {
  return `  ${YELLOW}⟳ ${msg}${NC}`;
}

interface StepEntry {
  label: string;
  result: StepResult;
}

export function summaryTable(steps: StepEntry[]): string {
  const lines = [
    `${BOLD}${CYAN}━━━ Installation Summary ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}`,
    '',
  ];
  for (const { label, result } of steps) {
    lines.push(`  ${label}  ${statusIcon(result.status)}`);
  }
  lines.push('');
  return lines.join('\n');
}

/** Skills that run the bare `python` command. */
export const PYTHON_SKILLS = ['brainstorming', 'shard-doc', 'context-engineering', 'tdk-test-api-plan'];

export interface PythonAvailability {
  /** Any Python 3.8+ was found; undefined when neither the helper nor the venv step could tell. */
  anyFound: boolean | undefined;
  /** The bare `python` command runs and is 3.8+. */
  bareOk: boolean;
  /** That `python` can import PyYAML. */
  yamlOk: boolean;
}

function pythonManualSteps(python: PythonAvailability, nextStep: () => number): string[] {
  const lines: string[] = [];
  const skills = PYTHON_SKILLS.join(', ');
  const noPython = python.anyFound === false || (python.anyFound === undefined && !python.bareOk);
  if (noPython) {
    lines.push(`${BOLD}${nextStep()}. Install Python 3.8+ (optional)${NC}`);
    lines.push(`   Needed by these skills: ${skills}`);
    lines.push(`   Re-run ${WHITE}bash .specify/setup.sh${NC} in an interactive terminal to be offered an install,`);
    lines.push('   or install it from https://www.python.org/downloads/ and open a new terminal.');
    lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
    lines.push('');
  } else if (!python.bareOk) {
    lines.push(`${BOLD}${nextStep()}. Make the \`python\` command available${NC}`);
    lines.push(`   These skills call \`python\`: ${skills}`);
    lines.push(`   Debian/Ubuntu: ${WHITE}sudo apt install python-is-python3${NC}`);
    lines.push(`   Fedora: ${WHITE}sudo dnf install python-unversioned-command${NC}`);
    lines.push('   macOS (Homebrew): add "$(brew --prefix python)/libexec/bin" to PATH');
    lines.push('   Windows: re-run the Python installer, enable "Add python.exe to PATH", then open a new terminal');
    lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
    lines.push('');
  }
  if (python.bareOk && !python.yamlOk) {
    lines.push(`${BOLD}${nextStep()}. Install PyYAML for \`python\` (needed by tdk-test-api-plan)${NC}`);
    lines.push(`   ${WHITE}python -m pip install --user pyyaml${NC}   (Debian/Ubuntu: sudo apt install python3-yaml)`);
    lines.push('');
  }
  return lines;
}

export function manualSteps(claudeFound: boolean, repomixFound: boolean, python: PythonAvailability): string {
  const lines = [
    `${BOLD}${CYAN}━━━ Manual Setup Steps ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}`,
    '',
  ];

  let step = 0;
  const nextStep = () => { step += 1; return step; };

  if (!claudeFound) {
    lines.push(`${BOLD}${nextStep()}. Install Claude Code${NC}`);
    lines.push('   Follow: https://docs.anthropic.com/en/docs/claude-code/getting-started');
    lines.push('');
    lines.push(`${BOLD}${nextStep()}. Register Context7 Marketplace (after installing Claude Code)${NC}`);
    lines.push(`   ${WHITE}claude plugin marketplace add https://github.com/upstash/context7${NC}`);
    lines.push('   Local marketplace (.claude-plugin/) is auto-detected at git root.');
    lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
    lines.push('');
  }

  if (!repomixFound) {
    lines.push(`${BOLD}${nextStep()}. Install repomix${NC}`);
    lines.push(`   ${WHITE}npm install -g repomix${NC}`);
    lines.push('   Required for tdk-scout --scope and tdk-sub-workspace-docs.');
    lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
    lines.push('');
  }

  lines.push(...pythonManualSteps(python, nextStep));

  lines.push(`${BOLD}${nextStep()}. Enable Context7 MCP Plugin in settings${NC}`);
  lines.push('   Add to .claude/settings.json → enabledPlugins:');
  lines.push(`   ${WHITE}"context7-plugin@context7-marketplace": true${NC}`);
  lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
  lines.push('');
  lines.push(`${BOLD}${nextStep()}. Install Repomix Explorer & Commands Plugins${NC}`);
  // The marketplace add is printed unconditionally: setup registers it automatically
  // only when the claude CLI is present, --skip-plugins was not passed, and the add
  // itself succeeded. Every other path reaches this block with @repomix unresolvable.
  lines.push('   Register the marketplace first (skip if setup already did):');
  lines.push(`   ${WHITE}claude plugin marketplace add https://github.com/yamadashy/repomix${NC}`);
  lines.push(`   ${WHITE}claude plugin install repomix-explorer@repomix${NC}`);
  lines.push(`   ${WHITE}claude plugin install repomix-commands@repomix${NC}`);
  lines.push('   Add to .claude/settings.json → enabledPlugins:');
  lines.push(`   ${WHITE}"repomix-explorer@repomix": true${NC}`);
  lines.push(`   ${WHITE}"repomix-commands@repomix": true${NC}`);
  lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
  lines.push('');
  lines.push(`${BOLD}${nextStep()}. GitHub MCP Plugin (optional — repo browsing)${NC}`);
  lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
  lines.push('');
  lines.push(`${BOLD}${nextStep()}. Obsidian Plugin Setup (optional)${NC}`);
  lines.push('   Guide: .specify/docs/en/guides/setup/setup-guide.md');
  lines.push('');

  return lines.join('\n');
}

export function finalMessage(hasFails: boolean, hasWarnings = false): string {
  if (hasFails) {
    return `${RED}Some steps failed. Fix issues above and re-run: bash .specify/setup.sh${NC}`;
  }
  if (hasWarnings) {
    return [
      `${YELLOW}Automated setup complete with warnings — see WARN steps and Manual Setup Steps above.${NC}`,
      `${WHITE}Run '/tdk-' commands in Claude Code to verify TDK is ready.${NC}`,
    ].join('\n');
  }
  return [
    `${GREEN}Automated setup complete! Follow manual steps above to finish.${NC}`,
    `${WHITE}Run '/tdk-' commands in Claude Code to verify TDK is ready.${NC}`,
  ].join('\n');
}
