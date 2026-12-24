import type { PrefixTransformSettings } from './prefix-transform';

// Plugin-root `scripts/**` files are bundles generated from `.specify/scripts/ts/src`.
// distribute.sh --prefix brands that source with a protected rewrite (path-like tokens,
// filename references and JSON keys that contain the source prefix stay untouched). A bundle
// must behave exactly like the branded source it replaces, so it gets the same rewrite;
// the blanket text rewrite used for skills and hooks would rename real payload files
// (for example `plugins/tdk-settings.json`).
const WHITESPACE = '\\u0009-\\u000d\\u001c-\\u0020\\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const WORD = '\\p{L}\\p{N}_';
const BUNDLE_EXTENSIONS = new Set(['.js', '.cjs', '.mjs']);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True for a plugin-relative path that is a generated script bundle file. */
export function isPluginScriptBundlePath(pluginRelativePath: string): boolean {
  if (!pluginRelativePath.startsWith('scripts/')) return false;
  const dot = pluginRelativePath.lastIndexOf('.');
  return dot !== -1 && BUNDLE_EXTENSIONS.has(pluginRelativePath.slice(dot));
}

/** Prefix rewrite with the same protection rules distribute.sh applies to `.specify/scripts/ts`. */
export function rewriteBundleText(input: string, settings: PrefixTransformSettings): string {
  const { sourcePrefix, targetPrefix } = settings;
  if (!sourcePrefix || sourcePrefix === targetPrefix) return input;
  const sourceBrand = sourcePrefix.replace(/-$/, '');
  const targetBrand = targetPrefix.replace(/-$/, '');
  const source = escapeRegExp(sourcePrefix);
  const pathCharacter = `[^${WHITESPACE}"'\`)\\]}]`;
  const protectedText: string[] = [];
  let text = input;

  const protect = (pattern: string): void => {
    text = text.replace(new RegExp(pattern, 'gu'), (match) => {
      protectedText.push(match);
      return `\ue000${protectedText.length - 1}\ue001`;
    });
  };

  protect(`\\.specify/(?:codex-)?plugins/${pathCharacter}+`);
  protect(`\\.specify/cache/${source}${pathCharacter}+`);
  protect(`(?:(?:\\.{1,2}|[A-Za-z0-9_.-]+)/)+${pathCharacter}*${source}${pathCharacter}*`);
  protect(`(?:[A-Za-z0-9_.-]+/)*${source}${pathCharacter}+\\.(?:md|mdx|png|svg|excalidraw|json|yaml|yml|tpl|ts|sh)`);
  protect(`(['"])${source}[A-Za-z0-9_-]+\\1(?=[${WHITESPACE}]*:)`);

  text = text.replace(new RegExp(`(?<![a-z0-9-])${source}`, 'gu'), () => targetPrefix);
  if (sourceBrand && targetBrand) {
    for (const [from, to] of [
      [sourceBrand.toLowerCase(), targetBrand.toLowerCase()],
      [sourceBrand.toUpperCase(), targetBrand.toUpperCase()],
    ] as const) {
      // Consume the preceding code point instead of a lookbehind so astral letters stay whole.
      text = text.replace(
        new RegExp(`(^|[^${WORD}\${-])${escapeRegExp(from)}(?![${WORD}-])`, 'gu'),
        (_match, leading: string) => leading + to,
      );
    }
  }

  for (const [index, value] of protectedText.entries()) {
    text = text.replaceAll(`\ue000${index}\ue001`, () => value);
  }
  return text;
}
