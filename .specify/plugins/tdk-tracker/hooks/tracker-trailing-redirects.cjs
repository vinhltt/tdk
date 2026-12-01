'use strict';
// Strips the redirects that follow the closing bracket of a subshell or group stage, in one pass from the end of the text.

// States of `withoutTrailingRedirects`, which reads the text from its end: the blanks after a target, the target, the
// blanks between an operator and its target, the operator, the fd number before it, and the blanks before the first one.
const AFTER_TARGET = 1;
const TARGET = 2;
const BEFORE_TARGET = 4;
const OPERATOR = 8;
const FD = 16;
const LEADING = 32;
const REDIRECTS_READ = OPERATOR | FD | LEADING;

/** The states reached from `states` by reading `c`, right to left, through redirects such as ` 2>&1 >/dev/null`. */
function redirectStep(states, c) {
  const blank = /\s/.test(c);
  const operator = c === '<' || c === '>' || c === '&';
  const word = !blank && !operator && c !== ')';
  let next = 0;
  if (states & AFTER_TARGET) next |= blank ? AFTER_TARGET : operator ? OPERATOR : word ? TARGET : 0;
  if (states & TARGET) next |= word ? TARGET : blank ? BEFORE_TARGET : operator ? OPERATOR : 0;
  if (states & BEFORE_TARGET) next |= blank ? BEFORE_TARGET : operator ? OPERATOR : 0;
  // Before an operator: its fd number, the target of the redirect before it, or the blanks that start the redirects.
  if (states & (OPERATOR | FD)) {
    if (operator) next |= OPERATOR;
    else if (c >= '0' && c <= '9') next |= FD | TARGET;
    else if (word) next |= TARGET;
    else if (blank) next |= LEADING | AFTER_TARGET;
  }
  if (states & LEADING && blank) next |= LEADING;
  return next;
}

/**
 * The text without the redirects after the closing `)` or `}` of a subshell or group: `(bash) 2>/dev/null`,
 * `(bash)>/dev/null`. One pass from the end, so a long run such as `>&2 >&2 …` costs linear time.
 */
function withoutTrailingRedirects(text) {
  let states = AFTER_TARGET;
  let cut = -1;
  for (let i = text.length - 1; i >= 0 && states; i--) {
    if (states & REDIRECTS_READ && (text[i] === ')' || text[i] === '}')) cut = i;
    states = redirectStep(states, text[i]);
  }
  return cut < 0 ? text : text.slice(0, cut + 1);
}

module.exports = { withoutTrailingRedirects };
