// `splice`: put the managed block into an issue body, or add one checklist line to the block already there. The text
// outside the block is kept, with line endings folded to LF, and the block file is only read, so what is sent is the
// file that `redact` rewrote and the preview showed. The marker form follows the provider of the tracker config.

import { readFileSync, writeFileSync } from 'node:fs';
import { stop } from './tracker-errors';
import { locateManagedBlock, type MarkerForm } from './tracker-managed-block';
import { resolveTempFile } from './tracker-path-guard';

const CHECKLIST_LINE = /^[-*+] \[[ xX~]\] (#[0-9]+)[ \t]*$/;
const CHECKLIST_REF = /^#[0-9]+$/;

export interface SpliceOptions {
  form: MarkerForm;
  body: string;
  block?: string;
  keepChecklist: boolean;
  checklistItem?: string;
}

const fold = (text: string): string => text.replace(/\r\n?/g, '\n');

/**
 * The block with `items` added to its checklist: the checklist lines form one group right before the last `Source:`
 * line above the `tdk-ref:` line (else the `tdk-ref:` line, else the last line), with exactly one blank line between
 * the group and that line, because a `Source:` line straight after a list item would be read as part of the item. A
 * item whose ref (`#<n>`, trailing spaces and tabs ignored) the block already lists is not added again; with `replace`
 * it takes the place of that line instead, so the carried mark wins. Items are kept as written. With nothing to add or
 * replace the block is returned as it is.
 */
function withChecklist(block: string, items: string[], replace: boolean): { text: string; added: number } {
  const lines = block.split('\n');
  const refOf = (line: string): string | undefined => CHECKLIST_LINE.exec(line)?.[1];
  // Items sharing a ref collapse to one; the one with a mark (`x`, `X`, `~`) wins, else the first.
  const marked = (item: string): boolean => /^[-*+] \[[xX~]\]/.test(item);
  const unique: string[] = [];
  for (const item of items) {
    const ref = refOf(item) ?? item;
    const at = unique.findIndex((kept) => (refOf(kept) ?? kept) === ref);
    if (at === -1) unique.push(item);
    else if (!marked(unique[at] ?? '') && marked(item)) unique[at] = item;
  }
  let touched = 0;
  const fresh: string[] = [];
  for (const item of unique) {
    const ref = refOf(item);
    const at = lines.map((line) => refOf(line)).indexOf(ref);
    if (ref === undefined || at === -1) fresh.push(item);
    else if (replace) {
      let changedLine = false;
      lines.forEach((line, i) => {
        if (refOf(line) === ref && line !== item) { lines[i] = item; changedLine = true; }
      });
      if (changedLine) touched++;
    }
  }
  if (fresh.length === 0) return { text: lines.join('\n'), added: touched };
  const ref = lines.findIndex((line) => line.startsWith('tdk-ref:'));
  const above = ref === -1 ? lines.length : ref;
  const source = lines.slice(0, above).map((line) => line.startsWith('Source:')).lastIndexOf(true);
  const anchor = source !== -1 ? source : ref !== -1 ? ref : lines.length - 1;
  let end = anchor;
  while (end > 0 && lines[end - 1] === '') end--;
  let start = end;
  while (start > 0 && CHECKLIST_LINE.test(lines[start - 1] ?? '')) start--;
  const group = start < end ? [...lines.slice(start, end), ...fresh, ''] : ['', ...fresh, ''];
  lines.splice(start, anchor - start, ...group);
  return { text: lines.join('\n'), added: fresh.length + touched };
}

/**
 * The new block: the block file from its begin marker line to its end marker line. Only whitespace (spaces, tabs,
 * newlines, a leading BOM) may stand outside the markers; any other text there is not part of one block.
 */
function readBlock(path: string, form: MarkerForm): string {
  const text = fold(readFileSync(path, 'utf8')).replace(/^\uFEFF/, '');
  const found = locateManagedBlock(text, form);
  if (found.status === 'damaged') {
    stop('markers-damaged', 'the --block file cannot be read back as one managed block, for example because its content holds a marker line outside fenced code, a code fence that never closes, or a code fence the marker rules cannot trust after a list item line or raw HTML; close every fence, indent its lines at least as far as the fence and its closing line no deeper, keep a blank line between raw HTML and a fence, put a fence on its own line, and keep a fence out of an HTML comment or a <pre>, <script> or <style> block', { label: '--block' });
  }
  if (found.status !== 'one' || !/^[ \t\n]*$/.test(text.slice(0, found.start)) || !/^[ \t\n]*$/.test(text.slice(found.end))) {
    stop('block-invalid', '--block must be exactly one managed block, from its begin marker line to its end marker line, with only whitespace outside them', { label: '--block' });
  }
  return text.slice(found.start, found.end);
}

export function runSplice(projectRoot: string, options: SpliceOptions): Record<string, unknown> {
  const bodyPath = resolveTempFile(projectRoot, options.body, '--body');
  // The new block is read first, so a block that cannot be read back stops the same way on any body, an empty one included.
  const block = options.checklistItem === undefined ? readBlock(resolveTempFile(projectRoot, options.block ?? '', '--block'), options.form) : '';
  const raw = readFileSync(bodyPath, 'utf8');
  const body = fold(raw);
  const found = locateManagedBlock(body, options.form);
  if (found.status === 'damaged') stop('markers-damaged', 'the body has managed block markers that do not make exactly one block, or a marker line past a code fence that cannot be confirmed (one after a list item line, or under raw HTML)');
  let next: string;
  let inserted: string;
  let mode: 'replace' | 'append' | 'checklist';
  let kept = 0;

  if (options.checklistItem !== undefined) {
    if (!CHECKLIST_REF.test(options.checklistItem)) stop('invalid-argument', '--checklist-item must look like #12');
    if (found.status !== 'one') return stop('block-missing', 'the body has no managed block to add the checklist line to');
    mode = 'checklist';
    const old = body.slice(found.start, found.end);
    inserted = withChecklist(old, [`- [ ] ${options.checklistItem}`], false).text;
    next = body.slice(0, found.start) + inserted + body.slice(found.end);
  } else {
    if (found.status === 'none') {
      mode = 'append';
      inserted = block;
      next = body === '' ? block : `${body}${body.endsWith('\n') ? '' : '\n'}\n${block}`;
    } else {
      mode = 'replace';
      const carried = options.keepChecklist ? body.slice(found.start, found.end).split('\n').filter((line) => CHECKLIST_LINE.test(line)) : [];
      const merged = withChecklist(block, carried, true);
      kept = merged.added;
      inserted = merged.text;
      next = body.slice(0, found.start) + merged.text + body.slice(found.end);
    }
  }
  const after = locateManagedBlock(next, options.form);
  if (after.status !== 'one' || next.slice(after.start, after.end) !== inserted) {
    stop('markers-damaged', 'the body would not hold exactly one managed block after the splice (for example, an unclosed code fence before it, or a code fence that cannot be confirmed after a list item line or under raw HTML)');
  }
  const changed = next !== raw;
  if (changed) writeFileSync(bodyPath, next);
  return { schema: 1, mode, changed, checklist_kept: kept };
}
