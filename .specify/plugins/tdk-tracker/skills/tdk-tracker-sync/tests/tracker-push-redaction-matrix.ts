// Generated cross-product of the push redaction: every combination of key quoting, separator, value quoting, scheme,
// value class, key name and carrier. A case ends in one of three outcomes, and the accepted classes are predicates over
// the dimensions, each with its reason. The contract names every class.

import { TOKEN } from './tracker-push-redaction-cases';

export type ValueClass = 'digits' | 'letters' | 'base64' | 'base64-padded' | 'placeholder' | 'known-prefix';
// `held` is a second secret the carrier already holds: the raw text and the text it becomes after the push.
export type Carrier = { name: string; template: string; outer: string; after: boolean; query: boolean; held?: [string, string] };
export type Case = {
  input: string; value: string; keyName: string; secretKey: boolean; keyQuote: string; separator: string; valueQuote: string;
  scheme: string; valueClass: ValueClass; carrier: Carrier;
};

export const KEY_QUOTES = ['', '"', "'", '\\"'];
export const SEPARATORS = ['=', ' = ', ': ', ':', ':='];
// The value quote is rendered exactly as listed, whatever the key quoting; `\"` and `\'` are escaped quotes.
export const VALUE_QUOTES = ['', '"', "'", '`', '\\"', "\\'"];
export const SCHEMES = ['', 'Bearer', 'Basic', 'Token'];
export const VALUES: Array<[ValueClass, string]> = [
  ['digits', 'abc123def456ghi'], ['letters', 'abcdefghijklmnop'], ['base64', 'dXNlcjpwYXNz'], ['base64-padded', 'c2FtcGxlOjEyMzQ='],
  ['placeholder', '<token>'], ['placeholder', '${TOKEN}'], ['placeholder', 'YOUR_TOKEN'], ['known-prefix', TOKEN],
];
const SECRET_KEYS = ['password', 'API_KEY', 'refresh_token', 'Authorization'];
const CONTROL_KEYS = ['title', 'author'];
const QUERY_SECRET_KEYS = ['private_token', 'client_secret', 'refresh_token', 'access_key', 'id_token', 'access_token', 'sig', 'signature', 'auth'];
const QUERY_CONTROL_KEYS = ['page', 'author', 'sort'];

const carrier = (name: string, template: string, outer = '', after = false, query = false, held?: [string, string]): Carrier => (
  held ? { name, template, outer, after, query, held } : { name, template, outer, after, query }
);
export const CARRIERS: Carrier[] = [
  carrier('bare line', '§'), carrier('inline code', '`§`', '`'), carrier('table cell', '| a | § | b |'),
  carrier('json object', '{ § }'), carrier('js headers object', 'fetch(u, { headers: { § } })'),
  carrier('curl -H', 'curl -H "§" https://api.sample.com/x', '"'), carrier('curl -d', 'curl -d "{§}" https://api.sample.com/x', '"'),
  carrier('prose around', 'note § end', '', true),
  carrier('inline code, escaped quotes', '`curl -H \\"§\\" u`', '`'),
  carrier('sh -c, escaped quotes', 'sh -c "curl -H \\"§\\" u"', '"'),
  carrier("curl -H single-quoted", "curl -H '§' https://api.sample.com/x", "'"),
  carrier('crlf lines', 'x\r\n§\r\ny'), carrier('quote line', '> §'), carrier('bold', '**§**'), carrier('parenthesis', '(§)'),
  carrier('list item trailing spaces', '- §  '),
  carrier('line with a second secret', '`DB_PASSWORD=Sup3rS3cret9x` then §', '', false, false, ['Sup3rS3cret9x', '[REDACTED:env-value]']),
  carrier('secret-named key before', 'Token: § (expires 2026-12)', '', true), carrier('secret-named key prose', 'Password: see § for details', '', true),
  carrier('url query', 'https://h/x?§', '', false, true), carrier('url query middle', 'https://h/x?a=1&§&b=2', '', false, true),
  carrier('url fragment', 'https://h/cb#§&token_type=bearer', '', false, true),
];

function assignment(keyName: string, keyQuote: string, separator: string, valueQuote: string, scheme: string, value: string): string {
  const quote = valueQuote;
  const body = `${scheme ? `${scheme} ` : ''}${value}`;
  return `${keyQuote}${keyName}${keyQuote}${separator}${quote}${body}${quote}`;
}

/** Every case of the cross-product; a query carrier takes only the plain `name=value` form. */
export function* generateCases(): Generator<Case> {
  for (const place of CARRIERS) {
    const keys = place.query ? [...QUERY_SECRET_KEYS.map((k) => [k, true] as const), ...QUERY_CONTROL_KEYS.map((k) => [k, false] as const)]
      : [...SECRET_KEYS.map((k) => [k, true] as const), ...CONTROL_KEYS.map((k) => [k, false] as const)];
    for (const [keyName, secretKey] of keys) {
      for (const keyQuote of place.query ? [''] : KEY_QUOTES) {
        for (const separator of place.query ? ['='] : SEPARATORS) {
          for (const valueQuote of place.query ? [''] : VALUE_QUOTES) {
            for (const scheme of keyName === 'Authorization' ? SCHEMES : ['']) {
              for (const [valueClass, value] of VALUES) {
                const input = place.template.replace('§', assignment(keyName, keyQuote, separator, valueQuote, scheme, value));
                yield { input, value, keyName, secretKey, keyQuote, separator, valueQuote, scheme, valueClass, carrier: place };
              }
            }
          }
        }
      }
    }
  }
}

/** A generated case holds a credential when its value is a secret-looking one under a secret key, or a recognizable token. */
export const holdsCredential = (c: Case): boolean => c.valueClass === 'known-prefix' || (c.secretKey && c.valueClass !== 'placeholder');

/**
 * The accepted fail-open classes: a credential-looking case the push keeps on purpose. Each is a predicate over the
 * dimensions with a one-line reason, and the contract names it.
 */
export const ACCEPTED_CLASSES: Array<{ name: string; reason: string; applies: (c: Case) => boolean }> = [
  {
    name: 'letters-only',
    reason: 'a value of letters only reads as a word or a placeholder (YOUR_TOKEN); only a base64 token of 8 or more characters after Basic is a credential',
    applies: (c) => /^[A-Za-z]+$/.test(c.value) && !(c.scheme === 'Basic' && c.value.length >= 8),
  },
  { name: 'colon-without-space', reason: 'key:value with no space and no quote has no separator the rule reads', applies: (c) => c.separator === ':' && c.valueQuote === '' },
  {
    name: 'colon-then-prose',
    reason: 'after `: ` an unquoted value must be the only token left on its line, or more words after it make the line prose',
    applies: (c) => c.separator === ': ' && c.valueQuote === '' && c.carrier.after,
  },
  {
    name: 'carrier-quote-reuse',
    reason: 'a key or value quoted with the quote of the string around it: the carrier quote closes the span',
    applies: (c) => c.carrier.outer !== '' && (c.valueQuote === c.carrier.outer || c.keyQuote === c.carrier.outer),
  },
];
