// Small Markdown readers shared by the skill, recipe and template contract tests.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const SKILL_ROOT = resolve(import.meta.dir, '..');

export function readSkillFile(relative: string): string {
  return readFileSync(resolve(SKILL_ROOT, relative), 'utf8');
}

/** YAML frontmatter text and the body after it. */
export function splitFrontmatter(markdown: string): { frontmatter: string; body: string } {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(markdown);
  return { frontmatter: match?.[1] ?? '', body: match?.[2] ?? markdown };
}

/** Text under the heading line `<hashes> <title>` up to the next heading of the same or a higher level. */
export function section(markdown: string, title: string, level = 2): string {
  const lines = markdown.split('\n');
  const hashes = '#'.repeat(level);
  const start = lines.findIndex((line) => line === `${hashes} ${title}`);
  if (start < 0) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => new RegExp(`^#{1,${level}} `).test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

/** The text with every whitespace run, line breaks and list indentation included, folded to one space. */
export function prose(text: string): string {
  return text.replace(/\s+/g, ' ');
}

/** Fenced code blocks only: the commands a reader would run. */
export function fencedCode(markdown: string): string[] {
  return [...markdown.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1]!);
}

/** Every heading title of the given level, in order. */
export function headings(markdown: string, level = 2): string[] {
  const prefix = `${'#'.repeat(level)} `;
  return markdown.split('\n').filter((line) => line.startsWith(prefix)).map((line) => line.slice(prefix.length));
}

/** Fenced code blocks and inline code spans: the text a reader would run or copy. */
export function codeText(markdown: string): string[] {
  const fenced = fencedCode(markdown);
  const withoutFences = markdown.replace(/```[a-z]*\n[\s\S]*?```/g, '');
  const inline = [...withoutFences.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]!);
  return [...fenced, ...inline];
}

/** Relative Markdown link targets, without anchors. */
export function relativeLinks(markdown: string): string[] {
  return [...markdown.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)].map((m) => m[1]!).filter((target) => !/^[a-z]+:/.test(target));
}
