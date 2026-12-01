import type { StepStatus } from '../types';
import type { StepEntry } from '../setup-cli';
import {
  stepHeader, successMsg, warnMsg, failMsg, skipMsg, summaryTable, manualSteps, finalMessage,
} from './output-helpers';
import type { PythonAvailability } from './output-helpers';

export interface SetupOutcomeInput {
  results: StepEntry[];
  python: PythonAvailability;
  claudeFound: boolean;
  repomixFound: boolean;
}

export interface SetupOutcome {
  text: string;
  /** 1 only when a step failed; warnings alone exit 0 because Python is optional. */
  exitCode: number;
}

/**
 * Whether any Python 3.8+ exists, from the status setup.sh exported and, when
 * that is absent, from the venv step. Undefined when neither could tell, for
 * example setup.ts run directly with --skip-venv.
 */
export function anyPythonFound(helperStatus: string | undefined, results: StepEntry[]): boolean | undefined {
  if (helperStatus === 'found' || helperStatus === 'no-venv') return true;
  if (helperStatus === 'declined' || helperStatus === 'missing') return false;
  return results.find((entry) => entry.result.pythonFound !== undefined)?.result.pythonFound;
}

function statusLine(status: StepStatus, message: string): string {
  switch (status) {
    case 'pass': return successMsg(message);
    case 'warn': return warnMsg(message);
    case 'fail': return failMsg(message);
    case 'skipped': return skipMsg(message);
    default: {
      const unhandled: never = status;
      throw new Error(`Unhandled step status: ${String(unhandled)}`);
    }
  }
}

/** Builds everything setup prints after the banner, plus its exit code. */
export function renderOutcome(input: SetupOutcomeInput): SetupOutcome {
  const parts: string[] = [];
  for (const entry of input.results) {
    parts.push(`${stepHeader(entry.label)}\n`);
    parts.push(`${statusLine(entry.result.status, entry.result.message ?? entry.result.status)}\n`);
    parts.push('\n');
  }

  parts.push(manualSteps(input.claudeFound, input.repomixFound, input.python));
  parts.push(summaryTable(input.results));

  const hasFails = input.results.some((entry) => entry.result.status === 'fail');
  const hasWarnings = input.results.some((entry) => entry.result.status === 'warn');
  parts.push(`${finalMessage(hasFails, hasWarnings)}\n`);

  return { text: parts.join(''), exitCode: hasFails ? 1 : 0 };
}
