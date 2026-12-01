// CLI entry: `plan`, `record`, `pull-seed`, `redact`, `splice`. Stdout is one JSON document with `"schema": 1` (only `--help` prints text);
// a deterministic stop prints `{"schema":1,"stop":{...}}` and exits 1.

import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { isWithin } from '../../../../../scripts/ts/src/utils/path-within';
import { loadTrackerConfig } from './tracker-config';
import { StopError, stop } from './tracker-errors';
import { LedgerEntrySchema, recordEntry } from './tracker-ledger';
import { realProjectRoot, resolveInside, toPosixRelative } from './tracker-path-guard';
import { runPlan } from './tracker-plan';
import { runRedact } from './tracker-redact-file';
import { runPullSeed } from './tracker-pull-seed';
import { markerFormOf } from './tracker-managed-block';
import { runSplice } from './tracker-splice';
import { helpText } from './tracker-usage';

const SKILL_ROOT = resolve(dirname(import.meta.path), '..');

const OPTIONS = {
  'project-root': { type: 'string' },
  id: { type: 'string' },
  all: { type: 'boolean' },
  access: { type: 'string' },
  observed: { type: 'string' },
  'expect-hash': { type: 'string' },
  'accept-drift': { type: 'boolean' },
  force: { type: 'boolean' },
  'feature-dir': { type: 'string' },
  key: { type: 'string' },
  entry: { type: 'string' },
  replace: { type: 'boolean' },
  issue: { type: 'string' },
  'with-comments': { type: 'boolean' },
  'diff-against': { type: 'string' },
  file: { type: 'string' },
  body: { type: 'string' },
  block: { type: 'string' },
  'keep-checklist': { type: 'boolean' },
  'checklist-item': { type: 'string' },
} as const;

const ALLOWED: Record<string, string[]> = {
  plan: ['project-root', 'id', 'all', 'access', 'observed', 'expect-hash', 'accept-drift', 'force'],
  record: ['project-root', 'feature-dir', 'key', 'entry', 'replace'],
  'pull-seed': ['project-root', 'issue', 'with-comments', 'diff-against'],
  redact: ['project-root', 'file'],
  splice: ['project-root', 'body', 'block', 'keep-checklist', 'checklist-item'],
};

function required(value: string | undefined, flag: string): string {
  return value ?? stop('invalid-argument', `missing required flag --${flag}`);
}

function run(argv: string[]): Record<string, unknown> {
  const [command, ...rest] = argv;
  if (!command || !ALLOWED[command]) stop('invalid-argument', `expected one of: ${Object.keys(ALLOWED).join(', ')}`);
  let values: ReturnType<typeof parseArgs<{ options: typeof OPTIONS }>>['values'];
  try {
    values = parseArgs({ args: rest, options: OPTIONS, strict: true, allowPositionals: false }).values;
  } catch (error) {
    return stop('invalid-argument', error instanceof Error ? error.message : String(error));
  }
  for (const flag of Object.keys(values)) {
    if (!ALLOWED[command]!.includes(flag)) stop('invalid-argument', `--${flag} is not valid for ${command}`);
  }
  const projectRoot = realProjectRoot(required(values['project-root'], 'project-root'));
  const loaded = loadTrackerConfig(projectRoot);

  if (command === 'plan') {
    if (values.all && values.id !== undefined) stop('invalid-argument', '--all and --id cannot be combined');
    if (!values.all) required(values.id, 'id or --all');
    return runPlan({
      projectRoot, loaded, skillRoot: SKILL_ROOT, id: values.all ? undefined : values.id,
      access: values.access, observed: values.observed, expectHash: values['expect-hash'],
      acceptDrift: values['accept-drift'] ?? false, force: values.force ?? false,
    });
  }
  if (command === 'redact') return runRedact(projectRoot, required(values.file, 'file'));
  if (command === 'splice') {
    const block = values.block;
    const item = values['checklist-item'];
    if ((block === undefined) === (item === undefined)) stop('invalid-argument', 'pass exactly one of --block and --checklist-item');
    if (values['keep-checklist'] && block === undefined) stop('invalid-argument', '--keep-checklist is only valid with --block');
    return runSplice(projectRoot, { form: markerFormOf(loaded.tracker.provider), body: required(values.body, 'body'), block, keepChecklist: values['keep-checklist'] ?? false, checklistItem: item });
  }
  if (command === 'record') {
    const featureDir = resolveInside(projectRoot, required(values['feature-dir'], 'feature-dir'), { label: '--feature-dir' });
    const specsDir = join(projectRoot, loaded.specsRoot);
    if (!existsSync(specsDir) || !isWithin(realpathSync.native(specsDir), featureDir)) {
      stop('path-outside-workspace', `--feature-dir must be inside the specs root ${loaded.specsRoot}`, { label: '--feature-dir' });
    }
    const entryPath = resolveInside(projectRoot, required(values.entry, 'entry'), { allowTmp: true, label: '--entry' });
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(entryPath, 'utf8'));
    } catch (error) {
      return stop('invalid-argument', `--entry is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    const entry = LedgerEntrySchema.safeParse(json);
    if (!entry.success) {
      return stop('invalid-argument', `--entry is not a ledger entry: ${entry.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    }
    const recorded = recordEntry(featureDir, loaded.tracker, required(values.key, 'key'), entry.data, values.replace ?? false);
    return { schema: 1, recorded, ledger: `${toPosixRelative(projectRoot, featureDir)}/tracker-sync.json` };
  }
  const issuePath = resolveInside(projectRoot, required(values.issue, 'issue'), { allowTmp: true, label: '--issue' });
  return runPullSeed({
    ctx: { projectRoot, loaded }, issuePath,
    withComments: values['with-comments'] ?? false, diffAgainst: values['diff-against'],
  });
}

const help = helpText(process.argv.slice(2));
try {
  process.stdout.write(help ?? `${JSON.stringify(run(process.argv.slice(2)))}\n`);
} catch (error) {
  const stopped = error instanceof StopError
    ? { code: error.code, message: error.message, ...error.detail }
    : { code: 'internal-error', message: error instanceof Error ? error.message : String(error) };
  process.stdout.write(`${JSON.stringify({ schema: 1, stop: stopped })}\n`);
  process.exitCode = 1;
}
