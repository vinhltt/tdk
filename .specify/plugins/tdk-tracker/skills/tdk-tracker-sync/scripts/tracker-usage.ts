// `--help` text of the commands. It is the only stdout of this helper that is not one JSON document.

export const USAGE: Record<string, string> = {
  plan: 'plan --project-root <dir> (--id <task-id> | --all) [--access <readonly|comment|write>] [--observed <file> --expect-hash <hash>] [--accept-drift] [--force]\n'
    + '  Pass 1 (no --observed) prints the lookups to run; pass 2 prints the actions. --all plans every epic and spec outside archive/. --access can only lower the configured level.',
  record: 'record --project-root <dir> --feature-dir <rel> --key <epic|spec|seed:<slice_key>> --entry <file> [--replace]\n'
    + '  Writes one entry of <feature-dir>/tracker-sync.json under the ledger lock.',
  'pull-seed': 'pull-seed --project-root <dir> --issue <file> [--with-comments] [--diff-against <task-id>]\n'
    + '  Turns a fetched issue into a seed for /tdk-specify. Not used by /tdk-tracker-sync. Also prints managed_ref, the tdk-ref value of a TDK managed block in the issue body, or null.',
  redact: 'redact --project-root <dir> --file <path>\n'
    + '  Rewrites <path>, which must be under the OS temp directory, and prints the redaction count. `redact` replaces credentials only: private key blocks, recognizable tokens (such as `ghp_…`), URLs that carry a password or a signature, and secret-named assignments whose value is a single credential-like token. It leaves paths, routes and hosts unchanged, so keep local machine paths out of composed text yourself. It runs only on text the skill composed (titles, managed blocks and comments), never on a body read from the tracker.',
  splice: 'splice --project-root <dir> --body <path> (--block <path> [--keep-checklist] | --checklist-item <#n>)\n'
    + '  Rewrites <path> (under the OS temp directory) with the managed block of --block put in: it replaces the one block already in the body, or is appended when there is none. Markers count only alone on their line, outside fenced code, in the form of the configured provider; the lines between them are replaced as whole lines. --keep-checklist carries the old block\'s checklist lines (`- [ ] #n`) into it; --checklist-item adds one. --block is only read. A body that would not hold exactly one block afterwards, or whose markers are damaged, is a stop and nothing is written. The text outside the block is kept, with line endings folded to LF.',
};

/** The usage text when `argv` asks for help, else undefined. */
export function helpText(argv: string[]): string | undefined {
  const [command, ...rest] = argv;
  const asked = argv.includes('--help') || argv.includes('-h');
  if (!asked) return undefined;
  if (command && USAGE[command] && rest.length > 0) return `usage: tracker-action-plan ${USAGE[command]}\n`;
  return `usage: tracker-action-plan <command> [flags]\n${Object.values(USAGE).map((text) => `\n${text}`).join('\n')}\n`;
}
