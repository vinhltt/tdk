// The managed block TDK pushes into an issue body: its begin and end markers and the `tdk-ref:` line inside.
// Two forms exist: HTML comments (GitHub, GitLab), and plain marker lines for trackers that keep no comment (Jira,
// Backlog); `custom` accepts both. A tracker may escape `\`, `[`, `]`, `*` and `_` in a plain line, or wrap it in
// emphasis, so a plain line is matched without them. One classifier reads every line of a body: a marker counts only
// when it is alone on its line (indented at most 3 spaces, no tab; an HTML marker may carry one `\` before `<!--`)
// and outside fenced code; the same text in a sentence, a fence or an indented code block belongs to its writer. List
// items and raw HTML blocks change where a fence ends in ways a line-by-line reader cannot follow, so from the first
// list item line on, a fence is trusted only when its pair is confirmed, and past a fence that is not, every marker
// line counts and the block is damaged.

export type MarkerForm = 'html' | 'plain' | 'both';

/** Which marker forms the provider of the tracker config keeps. */
export function markerFormOf(provider: string): MarkerForm {
  if (provider === 'github' || provider === 'gitlab') return 'html';
  return provider === 'jira' || provider === 'backlog' ? 'plain' : 'both';
}

type LineKind = 'html-begin' | 'html-end' | 'plain-begin' | 'plain-end' | 'text';

interface BodyLine {
  text: string;
  kind: LineKind;
  /** What the line is by its own text, fenced or not. */
  shape: LineKind;
  /** Character offsets of the line in the folded body: start, and end without its newline. */
  start: number;
  end: number;
}

const HTML_MARKER = /^ {0,3}\\?<!--[ \t]*tdk:(begin|end)[ \t]*-->[ \t]*$/;
const MARKER_INDENT = /^ {0,3}[^ \t]/;
// A list item line: a bullet or an ordered marker, at any indent, followed by a space, a tab or the line end.
const LIST_LINE = /^ *(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
// A fence line: indent, list item markers (none for a fence on a line of its own), the fence run, the info string.
// The info string takes every character of the line: `.` and `$` would stop at U+2028 and U+2029, which CommonMark
// does not read as a line end.
const FENCE_LINE = /^( *)((?:(?:[-+*]|\d{1,9}[.)])[ \t]+)*)(`{3,}|~{3,})([^\n]*)$/;
// A line that may start a raw HTML block: `<` first, after any quote or list item markers.
const HTML_LINE = /^[ \t]*(?:(?:>|[-+*]|\d{1,9}[.)])[ \t]*)*</;
// The raw HTML blocks a blank line does not end, each with the text that ends it.
const HTML_SPAN: Array<[RegExp, RegExp]> = [
  [/^<(?:pre|script|style|textarea)(?:[ \t>]|$)/i, /<\/(?:pre|script|style|textarea)>/i], [/^<!--/, /-->/], [/^<\?/, /\?>/], [/^<!\[CDATA\[/, /\]\]>/], [/^<![A-Za-z]/, />/],
];
// A blank line as CommonMark reads it: only spaces and tabs. `trim()` also drops NBSP, U+3000, U+FEFF and form feed.
const BLANK = /^[ \t]*$/;
const ESCAPABLE = /[\s\\[\]*_]/g;

/** A marker line with whitespace and the characters a tracker may add removed, lowercased. */
const bare = (line: string): string => line.replace(ESCAPABLE, '').toLowerCase();

const fold = (text: string): string => text.replace(/\r\n?/g, '\n');

function kindOf(text: string, form: MarkerForm): LineKind {
  if (!MARKER_INDENT.test(text)) return 'text';
  const html = HTML_MARKER.exec(text)?.[1];
  if (html && form !== 'plain') return html === 'begin' ? 'html-begin' : 'html-end';
  const plain = bare(text);
  if (form !== 'html' && (plain === 'tdk:begin' || plain === 'tdk:end')) return plain === 'tdk:begin' ? 'plain-begin' : 'plain-end';
  return 'text';
}

/** The line with its leading tabs widened to the next multiple of 4 columns, as CommonMark counts indent. */
function widenIndent(line: string): string {
  const lead = /^[ \t]*/.exec(line)?.[0] ?? '';
  let column = 0;
  for (const ch of lead) column = ch === '\t' ? column + 4 - (column % 4) : column + 1;
  return ' '.repeat(column) + line.slice(lead.length);
}

/** The column count of a run of spaces, tabs and list markers, a tab reaching the next multiple of 4. */
function columns(run: string): number {
  let column = 0;
  for (const ch of run) column = ch === '\t' ? column + 4 - (column % 4) : column + 1;
  return column;
}

interface OpenFence { mark: string; length: number; at: number; column: number; listed: boolean; firm: boolean }

function classify(text: string, form: MarkerForm): { lines: BodyLine[]; unconfirmed: number } {
  const lines: BodyLine[] = [];
  let fence: OpenFence | null = null;
  let listed = false;
  let unconfirmed = -1;
  // A raw HTML block may hold the line: one started since the last blank line, or one that runs to its end text.
  let htmlRun = false;
  let htmlEnd: RegExp | null = null;
  let start = 0;
  for (const raw of text.split('\n')) {
    // A byte order mark at the start of the body is not text: the first line is read without it.
    const seen = start === 0 ? raw.replace(/^\uFEFF/, '') : raw;
    const line = widenIndent(seen);
    const end = start + raw.length;
    const indent = /^ */.exec(line)?.[0].length ?? 0;
    if (LIST_LINE.test(line)) listed = true;
    const shape = kindOf(seen, form);
    let kind: LineKind = 'text';
    if (fence) {
      if (fence.listed && !BLANK.test(line) && indent < fence.column) fence.firm = false;
      const close = /^ *(`+|~+)[ \t]*$/.exec(line)?.[1];
      if (close && close[0] === fence.mark && close.length >= fence.length && (fence.listed || indent <= 3)) {
        if (fence.listed && !(fence.firm && indent <= Math.max(3, fence.column)) && unconfirmed === -1) unconfirmed = fence.at;
        fence = null;
      }
    } else {
      const open = FENCE_LINE.exec(line);
      const markers = open?.[2] ?? '';
      if (open && !(open[3]?.[0] === '`' && (open[4] ?? '').includes('`')) && (listed || indent <= 3)) {
        if ((htmlRun || htmlEnd) && unconfirmed === -1) unconfirmed = lines.length;
        fence = { mark: open[3]?.[0] ?? '`', length: open[3]?.length ?? 3, at: lines.length, column: columns((open[1] ?? '') + markers), listed, firm: (markers.match(/\d+/g) ?? []).every((n) => n === '1') };
      } else kind = shape;
      if (htmlEnd) { if (htmlEnd.test(line)) htmlEnd = null; }
      else if (BLANK.test(line)) htmlRun = false;
      else if (HTML_LINE.test(line)) {
        const tag = line.slice(line.indexOf('<'));
        const span = HTML_SPAN.find(([from]) => from.test(tag));
        if (!span) htmlRun = true;
        else if (!span[1].test(tag.slice(2))) htmlEnd = span[1];
      }
    }
    lines.push({ text: raw, kind, shape, start, end });
    start = end + 1;
  }
  if (fence?.listed && unconfirmed === -1) unconfirmed = fence.at;
  // Past an unconfirmed fence no fence is trusted: every marker line counts.
  if (unconfirmed !== -1) for (const line of lines.slice(unconfirmed + 1)) line.kind = line.shape;
  return { lines, unconfirmed };
}

/** Index ranges (in `lines`) from a begin marker line to the next end marker line of the same form. */
function blocksOf(lines: BodyLine[]): Array<{ begin: number; end: number }> {
  const blocks: Array<{ begin: number; end: number }> = [];
  for (let index = 0; index < lines.length; index++) {
    const kind = lines[index]?.kind;
    if (kind !== 'html-begin' && kind !== 'plain-begin') continue;
    const wanted = kind === 'html-begin' ? 'html-end' : 'plain-end';
    const end = lines.findIndex((line, at) => at > index && line.kind === wanted);
    if (end === -1) continue;
    blocks.push({ begin: index, end });
    index = end;
  }
  return blocks;
}

/**
 * The managed block TDK pushes into an issue body is TDK's own text, not an issue change: the lines from the begin
 * marker through the end marker are dropped.
 */
export function stripManagedBlock(value: string, form: MarkerForm): string {
  const { lines } = classify(fold(value), form);
  const kept: string[] = [];
  let next = 0;
  for (const { begin, end } of blocksOf(lines)) {
    kept.push(...lines.slice(next, begin).map((line) => line.text), '');
    next = end + 1;
  }
  kept.push(...lines.slice(next).map((line) => line.text));
  return kept.join('\n');
}

/**
 * A ref without the emphasis a tracker added: `*` at either end, the `_` that closes an emphasized label, and `_`
 * that wraps both ends. A `_` at one end only belongs to the id.
 */
function unwrap(raw: string): string {
  const value = raw.replace(/^\*+/, '').replace(/^_+(?=\s)/, '').trim().replace(/^\*+|\*+$/g, '').trim();
  return /^(_+)(.+)\1$/.exec(value)?.[2] ?? value;
}

/**
 * The value of the first `tdk-ref:` line of a block: escapes removed before the `:` is looked up, and the emphasis
 * a tracker wrapped around the line or the value stripped.
 */
function refIn(block: string): string | null {
  for (const line of block.split('\n')) {
    if (!bare(line).startsWith('tdk-ref:')) continue;
    const plain = line.replace(/\\([\\[\]*_])/g, '$1');
    let value = unwrap(plain.slice(plain.indexOf(':') + 1));
    // The whole line wrapped in `_…_`: the closing `_` is not part of the ref. Emphasis on the label alone
    // (`_tdk-ref:_`, `_tdk-ref_:`) closes before the value, so the value keeps its `_`.
    const wrapped = /^[\s*]*(_+)\s*tdk-ref(?!_)\s*:(?!\s*_)/i.exec(plain)?.[1]?.length ?? 0;
    if (wrapped > 0) value = value.replace(new RegExp(`_{1,${wrapped}}$`), '');
    if (value) return value;
  }
  return null;
}

/** The `tdk-ref:` value of a TDK managed block in the raw body, or null; read before the block is stripped. */
export function managedRef(body: string, form: MarkerForm): string | null {
  const { lines } = classify(fold(body), form);
  const first = blocksOf(lines)[0];
  return first ? refIn(lines.slice(first.begin + 1, first.end).map((line) => line.text).join('\n')) : null;
}

export type BlockLocation =
  | { status: 'none' }
  | { status: 'one'; start: number; end: number }
  | { status: 'damaged' };

/**
 * Where the one managed block of a body is, as a character range from the start of the begin marker line to the end
 * of the end marker line. `none` is a body without a counted marker. `damaged` is any other marker layout: a begin
 * without an end, an end before a begin, more than one block, markers of both forms, or a counted marker after a code
 * fence that cannot be trusted.
 */
export function locateManagedBlock(body: string, form: MarkerForm): BlockLocation {
  const { lines, unconfirmed } = classify(fold(body), form);
  if (unconfirmed !== -1 && lines.some((line, at) => at > unconfirmed && line.kind !== 'text')) return { status: 'damaged' };
  const markers = lines.filter((line) => line.kind !== 'text');
  if (markers.length === 0) return { status: 'none' };
  const [begin, end] = markers;
  const pair = markers.length === 2 && begin && end
    && ((begin.kind === 'html-begin' && end.kind === 'html-end') || (begin.kind === 'plain-begin' && end.kind === 'plain-end'));
  return pair ? { status: 'one', start: begin.start, end: end.end } : { status: 'damaged' };
}
