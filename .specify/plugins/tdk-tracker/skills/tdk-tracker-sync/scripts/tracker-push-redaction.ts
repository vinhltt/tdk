// Push-side redaction: credentials only. It has its own short list of credential patterns and never restores
// anything: each rule replaces the credential span and nothing around it. A `[REDACTED:<kind>]` marker the author
// wrote is kept as written and is not counted. The token and private key patterns are copies of the shared detector
// (`tracker-redaction.ts`); a test keeps them equal.

import { base64Credential, credentialLike, isSecretKeyName, opensBracket, tokenKind, trailerLength, urlKind } from './tracker-push-values';

type Redacted = { text: string; redactions: number };

const TOKEN_SOURCE = String.raw`(?:AKIA|ASIA)[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,}|xox[abprs]-[A-Za-z0-9-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`;
// `sk-` followed by a run of 20 word characters: a branch slug such as `sk-fix-login-redirect-flow` is not a key.
const SK_SOURCE = String.raw`sk-(?=[A-Za-z0-9_-]*[A-Za-z0-9_]{20})[A-Za-z0-9_-]+`;
const KEY_BLOCK = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----|$)/g;
const PGP_KEY_BLOCK = /-----BEGIN PGP PRIVATE KEY BLOCK-----[\s\S]*?(?:-----END PGP PRIVATE KEY BLOCK-----|$)/g;
const MARKER_SOURCE = String.raw`\[REDACTED:[a-z][a-z0-9-]*\]`;
// The scheme starts where no scheme character precedes it, so a long run of scheme characters is not rescanned at every offset.
const URL_SOURCE = String.raw`(?<![a-z0-9+.-])[a-z][a-z0-9+.-]*:\/\/[^\s<>"\x60]+`;
const CONTEXT_FREE = new RegExp(`${MARKER_SOURCE}|${URL_SOURCE}|(?<!\\w)(?:${TOKEN_SOURCE}|${SK_SOURCE})(?![\\w-])`, 'gi');
// A key: an identifier, not after a word character or a dot, with optional quotes and Markdown `**` around it.
// The quotes around the key may be escaped (`\"key\"` inside a shell string or a JSON string).
// The separator is `=` or `:=` (not `==`, `=>`, `=~`), or `:` followed by a space, a quote, a backtick or the line end.
const ASSIGNMENT = new RegExp(
  `${URL_SOURCE}|${MARKER_SOURCE}|(?<![\\w.])(?<![\\w.]-)(\\\\?["']|)([A-Za-z_][\\w.-]*)\\1\\*{0,2}`
  + String.raw`(?:[ \t]*(:?=)(?![=>~])[ \t]*|:\*{0,2}(?:[ \t]+|(?=\\?["'\x60])|(?=\r?\n|$)))`,
  'gi',
);
type Mark = (kind: string) => string;

/**
 * Credentials that need no context: a URL with a password or a signature, and recognizable tokens. A URL that is not
 * a credential is kept, and the scan goes on inside it for a nested URL or a token.
 */
function replaceContextFree(text: string, mark: Mark): string {
  const scan = new RegExp(CONTEXT_FREE.source, CONTEXT_FREE.flags);
  let out = '';
  let copied = 0;
  for (let match = scan.exec(text); match !== null; match = scan.exec(text)) {
    const found = match[0];
    if (found.startsWith('[REDACTED:')) continue;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(found)) {
      out += text.slice(copied, match.index) + mark(tokenKind(found));
      copied = match.index + found.length;
      continue;
    }
    const cut = found.length - trailerLength(found);
    const kind = urlKind(found.slice(0, cut));
    if (kind) {
      out += text.slice(copied, match.index) + mark(kind);
      copied = scan.lastIndex = match.index + cut;
    } else {
      scan.lastIndex = match.index + found.indexOf('://') + 3;
    }
  }
  return out + text.slice(copied);
}

function isSecretName(name: string, before: string): boolean {
  const key = name.replace(/^_+|_+$/g, '');
  if (isSecretKeyName(key)) return true;
  return /^key$/i.test(key) && /\b(?:api|access|secret|private)[ \t]$/i.test(before);
}

// A quote mark: a backtick, a `"`, or a `'` that does not sit between two letters (so `it's` is not one).
const QUOTE_MARKS: Array<[string, RegExp]> = [['`', /`/g], ['"', /"/g], ["'", /(?<!\w)'|'(?!\w)/g]];

/**
 * Where an assignment value may end on its line: at the closing quote of the quoted span the key sits in, and, in a
 * table row, at the next `|`.
 */
function lineLimit(text: string, keyAt: number, from: number): number {
  const lineStart = text.lastIndexOf('\n', keyAt) + 1;
  let end = text.indexOf('\n', from);
  if (end === -1) end = text.length;
  const before = text.slice(lineStart, keyAt);
  // An escaped quote (`\"`, `\'`) belongs to a string inside the span: only an unescaped quote opens or closes it.
  for (const [, plain] of QUOTE_MARKS) {
    const mark = new RegExp(`(?<!\\\\)(?:${plain.source})`, 'g');
    if ((before.match(mark)?.length ?? 0) % 2 === 0) continue;
    const next = new RegExp(mark.source, 'g');
    next.lastIndex = from;
    const close = next.exec(text)?.index ?? -1;
    if (close !== -1 && close < end) end = close;
  }
  // A key after an odd number of escaped quotes of one kind sits in an inner string (`'echo \"password: v\"'`): the
  // value ends at the next escaped quote of that kind. A value that itself opens with one (`\"v\"`) is skipped, with
  // the escaped quote that closes it. An escaped quote is the whole run of backslashes before the quote, so the value
  // ends where the run starts and a `\` of an escaped backslash (`\\"`) stays outside it.
  for (const [, plain] of QUOTE_MARKS) {
    const inner = new RegExp(`\\\\+(?:${plain.source})`, 'g');
    if ((before.match(inner)?.length ?? 0) % 2 === 0) continue;
    inner.lastIndex = from;
    const ahead = [...text.slice(0, end).matchAll(inner)].filter((m) => m.index >= from).map((m) => m.index);
    const opens = ahead[0] !== undefined && /^[ \t]*$/.test(text.slice(from, ahead[0]));
    const close = ahead[opens ? 2 : 0];
    if (close !== undefined) end = close;
  }
  if (before.trimStart().startsWith('|')) {
    const cell = text.indexOf('|', from);
    if (cell !== -1 && cell < end) end = cell;
  }
  return end;
}

/** The credential of one assignment match as `{ at, secret, kind }`, or null when the value is not a credential. */
function assignmentSecret(text: string, match: RegExpExecArray): { at: number; secret: string; kind: string } | null {
  const [whole = '', quoteBefore = '', key = '', equals] = match;
  const keyAt = match.index + quoteBefore.length;
  if (!isSecretName(key, text.slice(Math.max(0, keyAt - 8), keyAt))) return null;
  let start = match.index + whole.length;
  let end = lineLimit(text, match.index, start);
  let rest = text.slice(start, end);
  // `key:` with nothing after it (or only `|` / `>`): the value is the line right after, and it is one token.
  if (!equals && /^[ \t]*[|>]?[+-]?[ \t]*\r?$/.test(rest) && text[end] === '\n') {
    start = end + 1;
    end = text.indexOf('\n', start);
    if (end === -1) end = text.length;
    rest = text.slice(start, end);
  }
  const lead = /^[ \t]*/.exec(rest)?.[0].length ?? 0;
  let body = rest.slice(lead);
  let kind = 'env-value';
  // A scheme word (`Bearer`, `Basic`, `Token`) follows the opening quote of a quoted value and is read without it.
  const opening = /^\\?["'\x60]/.exec(body)?.[0] ?? '';
  const scheme = /authorization$/i.test(key) ? /^(Bearer|Basic|Token)[ \t]+/i.exec(body.slice(opening.length)) : null;
  if (scheme) {
    kind = /^basic/i.test(scheme[1] ?? '') ? 'basic-auth' : 'bearer';
    start += scheme[0].length;
    body = opening + body.slice(opening.length + scheme[0].length);
  }
  const quote = opening;
  // After `=` an unquoted value ends at `;`, `&` or `,` too: it sits in a connection string, a query or an argument list.
  const stop = quote === '' && equals ? /^[^\s"'\x60;&,]+/ : quote.startsWith('\\') ? /^[^\s"'\x60\\]+/ : /^[^\s"'\x60]+/;
  const word = stop.exec(body.slice(quote.length))?.[0] ?? '';
  const closed = quote !== '' && body.startsWith(quote, quote.length + word.length);
  if (quote && !closed) return null;
  const secret = closed ? word : word.slice(0, word.length - trailerLength(word));
  const basic = kind === 'basic-auth' && base64Credential(secret);
  if (opensBracket(secret) || !(basic || credentialLike(secret, equals ? 'config' : closed ? 'quoted' : 'prose'))) return null;
  // After `:` an unquoted value must be the only token left: more words after it make the line prose.
  const after = body.slice(quote.length + secret.length + (closed ? quote.length : 0));
  if (!equals && !closed && !/^[\s.,;!?)\]}*'"\x60]*$/.test(after)) return null;
  return { at: start + lead + quote.length, secret, kind };
}

/** Secret-named assignments. URLs and markers are skipped whole; a value never extends past its line. */
function replaceAssignments(text: string, mark: Mark): string {
  const scan = new RegExp(ASSIGNMENT.source, ASSIGNMENT.flags);
  let out = '';
  let copied = 0;
  for (let match = scan.exec(text); match !== null; match = scan.exec(text)) {
    const found = assignmentSecret(text, match);
    if (!found) continue;
    out += text.slice(copied, found.at) + mark(found.kind);
    copied = found.at + found.secret.length;
    scan.lastIndex = Math.max(scan.lastIndex, copied);
  }
  return out + text.slice(copied);
}

/** Replaces credentials in text the skill composed: private key blocks, then context-free credentials, then assignments. */
export function redactComposedText(value: string): Redacted {
  let redactions = 0;
  const mark: Mark = (kind) => { redactions++; return `[REDACTED:${kind}]`; };
  const keyless = value.replace(KEY_BLOCK, () => mark('private-key-block')).replace(PGP_KEY_BLOCK, () => mark('private-key-block'));
  return { text: replaceAssignments(replaceContextFree(keyless, mark), mark), redactions };
}
