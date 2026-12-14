/**
 * Host code that restyles a shared piece, or sets a brand setting, from outside the one place that holds it.
 * The core knows nothing about any one design system: a preset gives it an element prefix, class prefixes and the
 * names of the brand settings, and this file reads stylesheets, style attributes, utility classes and CSS in
 * template strings for them.
 */
import type { AllowRule, OverridesConfig } from './config.ts';
import { matchesAny } from './glob.ts';

export interface HostDeclaration {
  readonly name: string;
  readonly value: string;
  /** Where it starts, from the start of the file. */
  readonly offset: number;
}

/** One rule of host CSS: the selectors it applies to, once nesting is worked out, and the declarations written in it. */
export interface HostRule {
  readonly selectors: readonly string[];
  /** Where the selector starts, from the start of the file. */
  readonly offset: number;
  readonly declarations: readonly HostDeclaration[];
}

/** Rules inside these hold no styles for any element. */
const NOT_STYLES = /^@(?:-webkit-)?(?:keyframes|font-face|property|counter-style|page|font-feature-values)\b/i;

interface Frame {
  readonly selectors: readonly string[];
  readonly offset: number;
  readonly declarations: HostDeclaration[];
  readonly skip: boolean;
}

function normalise(selector: string): string {
  return selector.replace(/\s+/g, ' ').trim();
}

/** Splits `a, b > c` into its selectors, leaving commas inside brackets alone. */
function splitSelectors(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth -= 1;
    else if (char === ',' && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  out.push(text.slice(from));
  return out.map(normalise).filter(selector => selector !== '');
}

/** Works out a nested selector: `&` is the parent, and with no `&` the child sits inside the parent. */
function resolveSelectors(parents: readonly string[], own: readonly string[]): string[] {
  if (parents.length === 0) return [...own];
  return own.flatMap(child => parents.map(parent => normalise(child.includes('&') ? child.split('&').join(parent) : `${parent} ${child}`)));
}

function skipString(css: string, at: number): number {
  const quote = css.charAt(at);
  let i = at + 1;
  while (i < css.length && css.charAt(i) !== quote && css.charAt(i) !== '\n') i += css.charAt(i) === '\\' ? 2 : 1;
  return i;
}

function skipPair(css: string, at: number, open: string, close: string): number {
  let depth = 0;
  for (let i = at; i < css.length; i++) {
    const char = css.charAt(i);
    if (char === '"' || char === "'") i = skipString(css, i);
    else if (char === open) depth += 1;
    else if (char === close && --depth === 0) return i;
  }
  return css.length;
}

/**
 * Reads the rules of a stylesheet, with nesting (Sass, and CSS nesting). `root` is the selector a rule at the top sits
 * under, such as `&` for the styles of one component. `base` is where the text starts in its file.
 */
export function parseHostRules(css: string, base = 0, root: readonly string[] = []): HostRule[] {
  const out: HostRule[] = [];
  const stack: Frame[] = [{ selectors: root, offset: base, declarations: [], skip: false }];
  let start = 0;
  const top = (): Frame => stack[stack.length - 1] as Frame;
  const takeDeclaration = (end: number): void => {
    const text = css.slice(start, end);
    const colon = text.indexOf(':');
    if (colon <= 0 || top().skip) return;
    const name = text.slice(0, colon).trim();
    if (!/^(?:--[\w-]+|-?[a-zA-Z][\w-]*)$/.test(name)) return;
    top().declarations.push({
      name: name.startsWith('--') ? name : name.toLowerCase(),
      value: text.slice(colon + 1).trim(),
      offset: base + start + (text.length - text.trimStart().length),
    });
  };
  const emit = (frame: Frame): void => {
    if (!frame.skip && frame.declarations.length > 0 && frame.selectors.length > 0) {
      out.push({ selectors: frame.selectors, offset: frame.offset, declarations: frame.declarations });
    }
  };
  for (let i = 0; i < css.length; i++) {
    const char = css.charAt(i);
    if (char === '"' || char === "'") i = skipString(css, i);
    else if (char === '(') i = skipPair(css, i, '(', ')');
    else if (char === '#' && css.charAt(i + 1) === '{') i = skipPair(css, i + 1, '{', '}');
    else if (char === '{') {
      const prelude = css.slice(start, i);
      const text = prelude.trim();
      const parent = top();
      const offset = base + start + (prelude.length - prelude.trimStart().length);
      stack.push(
        text.startsWith('@')
          ? { selectors: parent.selectors, offset, declarations: [], skip: parent.skip || NOT_STYLES.test(text) }
          : { selectors: resolveSelectors(parent.selectors, splitSelectors(text)), offset, declarations: [], skip: parent.skip },
      );
      start = i + 1;
    } else if (char === ';') {
      takeDeclaration(i);
      start = i + 1;
    } else if (char === '}') {
      takeDeclaration(i);
      if (stack.length > 1) emit(stack.pop() as Frame);
      start = i + 1;
    }
  }
  takeDeclaration(css.length);
  emit(stack[0] as Frame);
  return out.sort((a, b) => a.offset - b.offset);
}

/** The styles written in tagged templates, such as styled.div`...` and css`...`, with every `${...}` blanked out. */
export function templateStyles(source: string): { readonly css: string; readonly offset: number }[] {
  const found: { css: string; offset: number }[] = [];
  const open = /(?<![\w$.])(?:styled(?:\s*\.\s*[\w$]+|\s*\([^`]*?\))(?:\s*\.\s*attrs\s*\([^`]*?\))?|css|createGlobalStyle|injectGlobal)\s*(?:<[^`>]*>)?\s*`/g;
  for (let match = open.exec(source); match !== null; match = open.exec(source)) {
    const from = match.index + match[0].length;
    let body = '';
    let i = from;
    while (i < source.length && source.charAt(i) !== '`') {
      if (source.charAt(i) === '\\') {
        body += '  ';
        i += 2;
      } else if (source.charAt(i) === '$' && source.charAt(i + 1) === '{') {
        const close = skipPair(source, i + 1, '{', '}');
        body += source.slice(i, close + 1).replace(/[^\n]/g, ' ');
        i = close + 1;
      } else {
        body += source.charAt(i);
        i += 1;
      }
    }
    found.push({ css: body, offset: from });
    open.lastIndex = Math.max(i + 1, open.lastIndex);
  }
  return found;
}

/** The styles in `<style>` elements of a page or a single-file component. */
export function styleElements(source: string): { readonly css: string; readonly offset: number }[] {
  const found: { css: string; offset: number }[] = [];
  const pattern = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  for (let match = pattern.exec(source); match !== null; match = pattern.exec(source)) {
    found.push({ css: match[1] ?? '', offset: match.index + match[0].indexOf('>') + 1 });
  }
  return found;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** What a utility class says about host styling: it sets a brand setting, or it targets a shared piece. */
export type ClassHit = { readonly kind: 'setting'; readonly name: string } | { readonly kind: 'target'; readonly selector: string; readonly block: string | null };

export interface HostMatcher {
  /**
   * The selectors that target a shared piece, as `selector`, and the piece they name, or null. `outer` is every piece the
   * named one sits inside in that selector, nearest first: `dialog` for `ir-dialog ir-close-button`.
   */
  readonly targetOf: (selectors: readonly string[]) => { readonly selector: string; readonly block: string | null; readonly outer: readonly string[] } | null;
  /** The piece a tag name is, such as `close-button` for `ir-close-button`, or null when it is not one. */
  readonly blockOfTag: (tag: string) => string | null;
  readonly isSetting: (name: string) => boolean;
  /** The brand settings and shared selectors a utility class reaches, such as `[--tap-min:44px]`. */
  readonly classHits: (token: string) => ClassHit[];
  readonly skips: (file: string) => boolean;
  /** The allow entry that keeps a finding, if one does. */
  readonly allowedBy: (file: string, selectors: readonly string[], names: readonly string[]) => AllowRule | undefined;
}

/** Builds the matcher for a set of rules, or null when they say nothing is to be found. */
export function hostMatcher(config: OverridesConfig): HostMatcher | null {
  const prefix = config.elementPrefix?.toLowerCase() ?? null;
  const settings = new Set(config.settings);
  if (prefix === null && config.classPrefixes.length === 0 && settings.size === 0) return null;
  const element = prefix === null ? null : new RegExp(`(?<![\\w.#\\\\\\-="'\\[])(${escapeRegExp(prefix)}[a-z][\\w-]*)`, 'gi');
  const classes = config.classPrefixes.flatMap(item => [
    // A class in a selector, where a colon is written \: .
    new RegExp(`\\.${item.split(':').map(escapeRegExp).join('\\\\?:')}`),
    // A class matched by an attribute selector, such as [class*="ir-"].
    new RegExp(`\\[\\s*class\\s*[~|^$*]?=\\s*["']?\\s*${escapeRegExp(item)}`, 'i'),
  ]);
  const targetsOne = (selector: string): { block: string | null; outer: string[] } | null => {
    const blocks: string[] = [];
    let hit = false;
    if (element !== null && prefix !== null) {
      element.lastIndex = 0;
      for (let match = element.exec(selector); match !== null; match = element.exec(selector)) {
        hit = true;
        blocks.push((match[1] ?? '').toLowerCase().slice(prefix.length));
      }
    }
    if (!hit && classes.some(pattern => pattern.test(selector))) hit = true;
    // The last piece named is the one the rule styles. Those before it hold it, nearest first.
    return hit ? { block: blocks[blocks.length - 1] ?? null, outer: blocks.slice(0, -1).reverse() } : null;
  };
  const blockOfTag = (tag: string): string | null => (prefix !== null && tag.toLowerCase().startsWith(prefix) && tag.length > prefix.length ? tag.toLowerCase().slice(prefix.length) : null);
  return {
    targetOf: selectors => {
      const hits = selectors.map(selector => ({ selector, hit: targetsOne(selector) })).filter(item => item.hit !== null);
      if (hits.length === 0) return null;
      const named = hits.find(item => (item.hit?.block ?? null) !== null)?.hit;
      return { selector: hits.map(item => item.selector).join(', '), block: named?.block ?? null, outer: named?.outer ?? [] };
    },
    blockOfTag,
    isSetting: name => settings.has(name),
    classHits: token => {
      const out: ClassHit[] = [];
      for (const match of token.matchAll(/\[(--[\w-]+):/g)) if (settings.has(match[1] ?? '')) out.push({ kind: 'setting', name: match[1] ?? '' });
      for (const match of token.matchAll(/\[&([^\]]*)\]:/g)) {
        const selector = normalise(`& ${(match[1] ?? '').replace(/_/g, ' ')}`);
        const hit = targetsOne(selector);
        if (hit !== null) out.push({ kind: 'target', selector: token.slice(match.index, match.index + match[0].length - 1), block: hit.block });
      }
      return out;
    },
    skips: file => config.skip.length > 0 && matchesAny(file, config.skip),
    allowedBy: (file, selectors, names) => {
      const seen = new Set([...selectors.map(normalise), ...names]);
      return config.allow.find(entry => {
        if (entry.file !== undefined && !matchesAny(file, [entry.file])) return false;
        return entry.selector === undefined || seen.has(normalise(entry.selector));
      });
    },
  };
}

/** The property names an inline style sets, as CSS names. For code (`{{ gap: 4 }}`), the keys it writes out. */
export function styleProperties(value: string, code: boolean): string[] {
  const names: string[] = [];
  if (code) {
    for (const match of value.matchAll(/(?<=^\s*|[{,]\s*)(?:['"](-{0,2}[A-Za-z][\w-]*)['"]|(-{0,2}[A-Za-z][\w]*))\s*:/g)) {
      const name = match[1] ?? match[2] ?? '';
      names.push(name.startsWith('--') ? name : name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`));
    }
  } else {
    for (const part of value.split(';')) {
      const colon = part.indexOf(':');
      if (colon > 0) names.push(part.slice(0, colon).trim());
    }
  }
  return [...new Set(names.filter(name => name !== ''))];
}
