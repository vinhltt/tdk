// `redact`: rewrite a scratch file (title, body or comment text about to be pushed) with its credentials replaced.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolveTempFile } from './tracker-path-guard';
import { redactComposedText } from './tracker-push-redaction';

/** Only a file under the OS temp directory is rewritten, so a project file is never overwritten by this command. */
export function runRedact(projectRoot: string, file: string): Record<string, unknown> {
  const path = resolveTempFile(projectRoot, file, '--file');
  const { text, redactions } = redactComposedText(readFileSync(path, 'utf8'));
  writeFileSync(path, text);
  return { schema: 1, redactions };
}
