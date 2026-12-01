// Value rules of the push redaction: what counts as a credential value, what a URL with a password or a signature is,
// and how a span ends. No pattern here looks for a key; `tracker-push-redaction.ts` finds those.

const SECRET_NAME = /(?:password|passwd|secret|token|credentials?|api[_-]?key|authorization)$|[_.-]key$/i;
const CAMEL_KEY = /[a-z]Key$/;
// A query name follows the same suffix rule as a key, plus the signature names that only a URL uses.
const QUERY_NAME = /(?:^|[-_.])(?:sig|signature|auth)$/i;
const DB_SCHEME = /^(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?)$/;

/** True when a key ends in a secret word: `password`, `…_token`, `api-key`, `…Key` and the like. */
export const isSecretKeyName = (key: string): boolean => SECRET_NAME.test(key) || CAMEL_KEY.test(key);

/** A base64 token of at least 8 characters: the credential after `Basic`, even with no digit. */
export const base64Credential = (value: string): boolean => /^[A-Za-z0-9+/]{8,}={0,2}$/.test(value);

export type ValueForm = 'config' | 'prose' | 'quoted';

/**
 * A single value that reads as a credential. Never a placeholder, variable, marker, path, route or URL.
 * `config` (`KEY=value`): a digit or a symbol other than `-`, `_`, `.` is enough. `prose` (`Key: value`): at least
 * 8 characters with a letter and a digit. `quoted` (`Key: "value"`): a letter and a symbol or digit, since the quotes
 * already say it is one value.
 */
export function credentialLike(value: string, form: ValueForm = 'prose'): boolean {
  if (/\s/.test(value) || /^(?:[<$[{%*~]|\.{0,2}\/)/.test(value) || value.includes('://') || /\$[{(]/.test(value) || /^[A-Za-z_][\w.]*\[[^\]]*\]$/.test(value)) return false;
  if (form === 'config') return /[^A-Za-z._-]/.test(value);
  if (form === 'quoted') return /[A-Za-z]/.test(value) && /[^A-Za-z._-]/.test(value);
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);
}

/** True when the span opens a bracket it does not close: the start of an expression, not of a value. */
export const opensBracket = (span: string): boolean => [['(', ')'], ['[', ']'], ['{', '}']].some(([open = '', close = '']) => span.includes(open) && !span.includes(close));

export function tokenKind(token: string): string {
  if (/^(?:AKIA|ASIA)/i.test(token)) return 'aws-key-id';
  if (/^(?:gh[pousr]_|github_pat_)/i.test(token)) return 'github-token';
  if (/^xox/i.test(token)) return 'slack-token';
  return /^sk-/i.test(token) ? 'api-key' : 'jwt';
}

/** Length of the sentence punctuation and unbalanced closing brackets at the end of a span. */
export function trailerLength(span: string): number {
  let end = span.length;
  for (;;) {
    const last = span[end - 1] ?? '';
    const opener = ({ ')': '(', ']': '[', '}': '{' } as Record<string, string>)[last];
    if (/[.,;!?'*]/.test(last) || (opener !== undefined && !span.slice(0, end).includes(opener))) end--;
    else return span.length - end;
  }
}

/** The category of a URL that carries a password or a signed query value, or null. */
export function urlKind(url: string): string | null {
  const parts = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)(.*)/is.exec(url);
  if (!parts) return null;
  const [, scheme = '', authority = '', rest = ''] = parts;
  const password = /^[^@:]*:([^@]+)@/.exec(authority)?.[1];
  if (password && !password.startsWith('$') && !authority.includes('[REDACTED:')) return DB_SCHEME.test(scheme.toLowerCase()) ? 'db-url' : /^https?$/i.test(scheme) ? 'basic-auth-url' : 'credential-url';
  // The pairs of the query and of the fragment are read alike.
  const pairs = rest.replace(/^[^?#]*[?#]?/, '').split(/[&?#]/);
  const signed = pairs.some((pair) => {
    const at = pair.indexOf('=');
    const name = pair.slice(0, at);
    return at > 0 && (isSecretKeyName(name) || QUERY_NAME.test(name)) && credentialLike(pair.slice(at + 1));
  });
  return signed ? 'signed-url' : null;
}
