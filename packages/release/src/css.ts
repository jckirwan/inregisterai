import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';
import type { Definition } from '@inregister/definition';
import { anchorProblems } from '../../generate/src/anchors.ts';
import { BLOCKS_LAYER, madeImportant } from '../../generate/src/layer.ts';
import { RELEASE_VERSION } from '../../web/src/release.ts';
import { ATOM_ATTRIBUTE, NO_RESET_ATTRIBUTE, OWN_ELEMENTS } from '../../web/src/atoms.ts';

/**
 * Takes the cascade layers out of a stylesheet, keeping what is inside them in the same order.
 *
 * A release's stylesheet goes into sites that were not built with it. Their own styles are mostly not in a layer,
 * and a style in no layer beats every style in a layer, whatever its selector. A reset such as
 * `button { background: transparent }` would then beat a block's own classes. With no layers, the usual rule
 * holds again: a block's class beats a bare element selector. Some site build tools also refuse a stylesheet
 * whose layers have the names they use themselves.
 */
export function withoutLayers(css: string): string {
  let out = '';
  let index = 0;
  // How deep we are in braces, and which of those braces opened a layer that is being taken out.
  const opened: boolean[] = [];
  while (index < css.length) {
    const char = css.charAt(index);
    // An escaped character is part of a name, such as the class `before\:content-\[\'x\'\]`. Its quote does not open a string.
    if (char === '\\') {
      out += css.slice(index, index + 2);
      index += 2;
      continue;
    }
    if (char === '"' || char === "'") {
      let end = index + 1;
      while (end < css.length && css.charAt(end) !== char) end += css.charAt(end) === '\\' ? 2 : 1;
      out += css.slice(index, end + 1);
      index = end + 1;
      continue;
    }
    if (css.startsWith('/*', index)) {
      const end = css.indexOf('*/', index + 2);
      index = end === -1 ? css.length : end + 2;
      continue;
    }
    if (css.startsWith('@layer', index)) {
      const statementEnd = css.indexOf(';', index);
      const blockStart = css.indexOf('{', index);
      if (statementEnd !== -1 && (blockStart === -1 || statementEnd < blockStart)) {
        // `@layer a, b;` only names layers. It goes.
        index = statementEnd + 1;
        continue;
      }
      if (blockStart !== -1) {
        opened.push(true);
        index = blockStart + 1;
        continue;
      }
    }
    if (char === '{') opened.push(false);
    if (char === '}') {
      if (opened.pop() === true) {
        index += 1;
        continue;
      }
    }
    out += char;
    index += 1;
  }
  return out.replace(/\n{3,}/g, '\n\n');
}

/** Throws when the stylesheet is not whole CSS: an unmatched brace, an open string or comment. The same parser site builds use. */
export function assertParses(css: string, name = 'The atoms stylesheet'): void {
  try {
    postcss.parse(css);
  } catch (problem) {
    throw new Error(`${name} is not valid CSS, so a site's build would refuse it: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
}

/** The element names of a definition's coded blocks (`ir-button`), and the `ir-page` element. What `scopedToBlocks` keeps the stylesheet to. */
export function blockElementNames(definition: Definition): string[] {
  const coded = Object.values(definition.entries).filter(card => card.kind === 'coded').map(card => `ir-${card.name}`);
  return [...new Set([...coded, 'ir-page'])].sort();
}

/** At-rules that stay at the top of the stylesheet. They name things (a property, an animation, a font) and match no element. */
const NAMING_RULES = new Set(['property', 'keyframes', 'font-face', 'charset', 'import', 'layer', 'namespace']);

/** Pseudo-elements written with one colon, an older spelling browsers still take. */
const OLD_PSEUDO_ELEMENTS = ['before', 'after', 'first-line', 'first-letter'];

/**
 * Splits a selector where its pseudo-element starts (`::marker`, `:before`), so the part before it can go inside `:is()`,
 * which does not take a pseudo-element. Escapes, brackets, strings and brackets of a function are read past, not split.
 */
export function splitPseudoElement(selector: string): [string, string] {
  let depth = 0;
  for (let index = 0; index < selector.length; index += 1) {
    const char = selector.charAt(index);
    if (char === '\\') {
      // A hex escape (`\32 `) may end with one space, which belongs to the name.
      const hex = /^[0-9a-fA-F]{1,6}\s?/.exec(selector.slice(index + 1));
      index += hex === null ? 1 : hex[0].length;
      continue;
    }
    if (char === '"' || char === "'") {
      let end = index + 1;
      while (end < selector.length && selector.charAt(end) !== char) end += selector.charAt(end) === '\\' ? 2 : 1;
      index = end;
      continue;
    }
    if (char === '(' || char === '[') depth += 1;
    if (char === ')' || char === ']') depth -= 1;
    if (char !== ':' || depth !== 0) continue;
    const rest = selector.slice(index);
    const old = OLD_PSEUDO_ELEMENTS.some(name => new RegExp(`^:${name}(?![\\w-])`).test(rest));
    if (rest.startsWith('::') || old) return [selector.slice(0, index), rest];
  }
  return [selector, ''];
}


export { NO_RESET_ATTRIBUTE };

/**
 * What a rule for a class asks of its element: the atoms' mark on it or above it, or `&`, a page or a company's own block.
 * `scopedSelector` writes it after the class, and `folded` looks for it there.
 */
const MARK_OF_A_CLASS = `:where([${ATOM_ATTRIBUTE}],[${ATOM_ATTRIBUTE}] *,&,& *)`;

/**
 * Whether a selector names one of the product's own names outside `:not()`: a class with the `ir:` prefix, an `ir-` class, a
 * `data-ir` attribute or an `ir-` element. Only the product writes those, so such a selector needs no mark to keep it to the
 * atoms (record 0219).
 */
function namesTheProducts(selector: string): boolean {
  let rest = selector;
  for (let last = ''; last !== rest; ) {
    last = rest;
    rest = rest.replace(/:not\((?:\\.|[^()\\]|\((?:\\.|[^()\\])*\))*\)/g, '');
  }
  return /\.ir(?:\\:|-)|\[data-ir|(?:^|[\s>+~(,])ir-[a-z]/.test(rest);
}

/** A selector about the document. It keeps its mark and is not folded, so the gate reads it as written (`anchorProblems`). */
const DOCUMENT_ANCHOR = /^(?::root|:host|html|body)(?![\w-])/;

const NOT_IN_NO_RESET = `:not(:where([${NO_RESET_ATTRIBUTE}] *))`;

/** Also leaves out what is inside an atom, for a selector that would only reach it a second time. One `:not` for both. */
const NOT_IN_AN_ATOM_OR_NO_RESET = `:not(:where([${ATOM_ATTRIBUTE}] *,[${NO_RESET_ATTRIBUTE}] *))`;

/**
 * `:is(.a>*):last-child` as `.a>*:last-child`, which matches the same and weighs the same. Tailwind writes a utility for a
 * block's children this way, and a browser does not look inside `:is()` for the class it could pass over the rule by.
 * Left alone when the brackets hold a list, or when more than one compound follows.
 */
function withoutLoneIs(selector: string): string {
  if (!selector.startsWith(':is(')) return selector;
  let depth = 0;
  for (let index = 0; index < selector.length; index += 1) {
    const char = selector.charAt(index);
    if (char === '\\') index += 1;
    else if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') {
      depth -= 1;
      if (depth > 0) continue;
      const after = selector.slice(index + 1);
      return after === '' || /^:[^\s>+~]*$/.test(after) ? `${selector.slice(4, index)}${after}` : selector;
    } else if (char === ',' && depth === 1) return selector;
  }
  return selector;
}

/**
 * One selector of the stylesheet, made to match only the scope and what is inside it, with the same specificity.
 *
 * A browser tries a rule on an element when the rule's rightmost part (a class, an attribute, an element name) could be the
 * element's, and it can pass over the rule at once when the rule needs one named thing above the element. It can do neither
 * when what is above is a list. So (record 0076):
 *
 * - A rule that names a class or a `data-ir` attribute is tried only on elements the atoms put it on. Such selectors are
 *   `nested`: they sit inside the one rule for the scopes other than the atoms' mark (`&`), and ask about the scope of those
 *   elements alone. The mark is asked about first and by its name: it is nearly always the answer, a step or two up, and a
 *   browser reads a name faster than `&`.
 * - Every other rule is the reset's or a whole page's, and would be tried on a host's own elements. Each is written out in
 *   `flat` once for each scope, with that one scope above it (`:where([data-ir-atom]) button`), and for the scope element
 *   itself. These rules stay off what is inside `[data-ir-no-reset]`.
 * - The scope element itself has nothing to be above it, so a selector that names an element says all the scopes once
 *   (`button:where([data-ir-atom],[data-ir-page])`). One for any element keeps one for each scope: a browser passes over
 *   `:where([data-ir-atom])` at once on an element with no such attribute, and cannot do that for a list.
 * - Nearly every element of a drawn page is inside an atom, and the mark's own selector reaches it a step or two up. The other
 *   selectors leave it out first, or each would climb from it to the top of the page to match it again (issue 364).
 */
function scopedSelector(selector: string, scopes: readonly string[]): { nested: string[]; flat: string[] } {
  const trimmed = selector.trim();
  const each = (write: (scope: string) => string[]): { nested: string[]; flat: string[] } => ({ nested: [], flat: scopes.flatMap(write) });
  // The theme's names (`--spacing`) are set on each scope, not on the page's root, so a site's own names of the same spelling are left alone.
  if (trimmed === ':root' || trimmed === ':host') return each(scope => [`:where(${scope})`]);
  // The reset's settings for the whole page (font, line height) go on the outermost block instead, so a page's own are not read.
  if (trimmed === 'html') return each(scope => [`:where(${scope}):not(:where(${scopes.join(', ')}) *)`]);
  const [before, pseudo] = splitPseudoElement(trimmed);
  // `.a ::marker` is the marker of anything inside `.a`. The scope needs a `*` to stand on.
  const base = /[\s>+~]$/.test(before) ? `${before.trimEnd()} *` : before;
  if (namesTheProducts(base) && !DOCUMENT_ANCHOR.test(base)) return { nested: [], flat: [`${withoutLoneIs(base)}${pseudo}`] };
  if (/\.|\[data-ir/.test(base)) return { nested: [`${withoutLoneIs(base)}${MARK_OF_A_CLASS}${pseudo}`], flat: [] };
  const off = `${NOT_IN_AN_ATOM_OR_NO_RESET}${pseudo}`;
  const any = base === '' || base === '*';
  // A pseudo-class only one engine knows stays inside `:is()`, which drops it elsewhere instead of dropping the whole rule.
  const own = any ? '' : /(?<!:):-(?:moz|webkit)-/.test(base) ? `:is(${base})` : base;
  const self = (own === '' ? scopes : [scopes.join(',')]).map(scope => `${own}:where(${scope})${off}`);
  const inside = scopes.map(scope => `:where(${scope}) ${any ? '*' : own}${scope === `[${ATOM_ATTRIBUTE}]` ? `${NOT_IN_NO_RESET}${pseudo}` : off}`);
  return { nested: [], flat: [...self, ...inside] };
}

/**
 * Takes the rules written out for each scope from inside the one rule for the scopes, where they cannot be written. What is
 * before and after them stays in a rule for the scopes of its own, so every rule keeps its place in the order.
 */
function hoisted(scope: postcss.Rule, flat: ReadonlyMap<postcss.Rule, string[]>): postcss.ChildNode[] {
  const out: postcss.ChildNode[] = [];
  let nested: postcss.Rule | undefined;
  const visit = (node: postcss.ChildNode, wrappers: readonly postcss.AtRule[]): void => {
    if (node.type === 'atrule' && node.nodes !== undefined) {
      for (const child of [...node.nodes]) visit(child, [...wrappers, node]);
      return;
    }
    const wrap = (inner: postcss.ChildNode): postcss.ChildNode => wrappers.reduceRight<postcss.ChildNode>((held, at) => postcss.atRule({ name: at.name, params: at.params, nodes: [held], raws: { ...at.raws } }), inner);
    const spread = node.type === 'rule' ? flat.get(node) : undefined;
    if (node.type === 'rule' && spread !== undefined) {
      out.push(wrap(postcss.rule({ selectors: spread, nodes: node.nodes.map(child => child.clone()), raws: { ...node.raws } })));
      nested = undefined;
      if (node.selector === '') return;
    }
    if (nested === undefined) {
      nested = postcss.rule({ selector: scope.selector });
      out.push(nested);
    }
    nested.append(wrap(node.clone()));
  };
  for (const node of [...(scope.nodes ?? [])]) visit(node, []);
  return out;
}

/** Takes out the space nobody reads: line ends between rules, and the spaces in a selector list and before `!important`. */
function unspaced(layer: postcss.AtRule): void {
  layer.walk(node => {
    if (node.type === 'decl') {
      if (node.important) node.raws.important = '!important';
      return;
    }
    if (node.type === 'rule') node.selector = node.selectors.map(one => one.trim()).join(',');
    node.raws.before = '';
  });
}

/**
 * Makes the atoms' stylesheet self-contained: it touches nothing but the blocks, and nothing a page brings can undo it.
 *
 * - **Kept to the blocks.** Every rule matches only the atoms' own elements, which carry `data-ir-atom`, the element a page
 *   is drawn into (`[data-ir-page]`), and what is inside them. A company's own block built into the sheet is named by its
 *   element. A page's own `.flex` or `.hidden` is never matched. The scope is written with `:where()`, so each rule keeps the
 *   weight it had against the others.
 * - **Cheap on a host's page.** The rules are written so a browser tries them only where they can match (`scopedSelector`, 0076).
 * - **Names a site's tools do not know.** Every utility is written with `ir:` in front (`.ir\:flex`), from Tailwind's `prefix(ir)`,
 *   so a site whose Tailwind reads the blocks' code makes no rule of its own for a block's class (record 0045).
 * - **Its own reset.** Tailwind's reset is built in and kept to the blocks too, so a block looks the same on a page with no reset,
 *   with Tailwind 3's or 4's, or with modern-normalize. Its settings for the whole page (font, line height) go on the outermost block.
 * - **In its own layer, and important.** It all sits in the `inregister` cascade layer. A page's styles in no layer beat every
 *   layered style, so a page's reset (`button { background: transparent }`) would win. So each declaration is `!important`, which
 *   in a layer beats any style in no layer. Custom properties, and the few properties `layer.ts` in the generator names, are left as they are.
 * - **Tailwind's own names renamed.** Its custom properties (`--tw-shadow`, written `--ir_shadow`) and animation names (`spin`,
 *   written `ir-tw-spin`) are the product's.
 *   Where a block moves, turns or scales, `transform` is set to none: Tailwind 3 moves with `transform`, and a page's `.rotate-180`
 *   on a block's element would turn it twice.
 *
 * - **Its release, written in.** The scope carries `--ir-release: "<version>"`, first in the layer, so the runtime can tell a second
 *   copy or a copy of another release on the page (record 0051).
 *
 * What only names a thing (`@property`, `@keyframes`) stays at the top. The one rule for the page's `html` is kept to a page with a
 * sticky bar (the bar writes its height on `html`, and a rule that asked `html` whether it holds a bar would have the whole page styled again at
 * every small change, issue 375), and reads only the blocks' own settings.
 */
export function scopedToBlocks(css: string, tags: readonly string[], release: string = RELEASE_VERSION): string {
  const root = postcss.parse(withTailwindNamesRenamed(css));
  // The product's own atoms mark themselves. Only a company's blocks, built into a registry's sheet, are named one by one.
  const scopes = [`[${ATOM_ATTRIBUTE}]`, '[data-ir-page]', ...[...new Set(tags)].filter(tag => !OWN_ELEMENTS.has(tag)).sort()];
  // What `&` is inside the rule for the classes: every scope but the atoms' mark, which each class names itself (`scopedSelector`).
  const scope = postcss.rule({ selector: `:where(${scopes.slice(1).join(', ')})` });
  const layer = postcss.atRule({ name: 'layer', params: BLOCKS_LAYER });
  for (const node of [...(root.nodes ?? [])]) {
    if (node.type === 'atrule' && NAMING_RULES.has(node.name.toLowerCase())) continue;
    if (node.type === 'comment') {
      node.remove();
      continue;
    }
    if (node.type === 'rule' && node.selectors.every(selector => selector.trim() === 'html')) {
      node.selectors = ["html[style*='--ir-bar-']"];
      layer.append(node);
      continue;
    }
    scope.append(node);
  }
  const flat = new Map<postcss.Rule, string[]>();
  scope.walkRules(rule => {
    const selectors = rule.selectors.map(selector => selector.trim());
    // `html, :host` is the reset's rule for the whole page. It is for the outermost block only, not for every block inside it.
    const own = selectors.includes('html') ? selectors.filter(selector => selector !== ':host') : selectors;
    const written = own.map(selector => scopedSelector(selector, scopes));
    const spread = [...new Set(written.flatMap(one => one.flat))];
    if (spread.length > 0) flat.set(rule, spread);
    // postcss cannot hold a rule with no selector for long: an empty one is only ever hoisted, never written.
    rule.selector = [...new Set(written.flatMap(one => one.nested))].join(',');
  });
  scope.walkAtRules(rule => {
    if (NAMING_RULES.has(rule.name.toLowerCase())) throw new Error(`The atoms stylesheet has @${rule.name} inside another rule. It must be at the top, so it cannot be scoped to the atoms.`);
  });
  // What was important already (the reset's `[hidden]`, a `!` utility) must still beat the rest, now that the rest is important
  // too. Important styles in an earlier layer win, so those go in a first layer inside the blocks' own.
  const first = scope.clone();
  // The clone's rules are new objects: each keeps the selectors written out for its own original.
  const originals: postcss.Rule[] = [];
  scope.walkRules(rule => void originals.push(rule));
  let index = 0;
  first.walkRules(rule => {
    const spread = flat.get(originals[index++] as postcss.Rule);
    if (spread !== undefined) flat.set(rule, spread);
  });
  first.walkDecls(decl => {
    if (!decl.important) decl.remove();
  });
  scope.walkDecls(decl => {
    if (decl.important) decl.remove();
  });
  for (const part of [first, scope]) {
    // A rule left with nothing in it goes, and then the at-rule around it, so it is done until nothing more goes.
    let emptied = true;
    while (emptied) {
      emptied = false;
      part.walk(node => {
        if ((node.type === 'rule' || node.type === 'atrule') && node.nodes !== undefined && node.nodes.length === 0) {
          node.remove();
          emptied = true;
        }
      });
    }
  }
  scope.walkDecls(decl => {
    if (madeImportant(decl.prop)) decl.important = true;
  });
  scope.walkRules(rule => {
    const moves = rule.nodes.some(node => node.type === 'decl' && ['translate', 'rotate', 'scale'].includes(node.prop));
    const transforms = rule.nodes.some(node => node.type === 'decl' && node.prop === 'transform');
    if (moves && !transforms) rule.append({ prop: 'transform', value: 'none', important: true });
  });
  if ((first.nodes ?? []).length > 0) layer.prepend(postcss.atRule({ name: 'layer', params: 'first', nodes: hoisted(first, flat) }));
  layer.prepend(postcss.rule({ selectors: scopes.map(one => `:where(${one})`), nodes: [postcss.decl({ prop: '--ir-release', value: JSON.stringify(release) })] }));
  layer.append(...hoisted(scope, flat));
  unspaced(layer);
  root.append(layer);
  return root.toString();
}

/** Tailwind's custom properties and animation names, renamed so they cannot meet a site's own Tailwind. */
function withTailwindNamesRenamed(css: string): string {
  const root = postcss.parse(css.replace(/--tw-/g, '--ir_'));
  const animations = new Set<string>();
  root.walkAtRules(/keyframes$/i, rule => {
    if (rule.params.startsWith('ir-')) return;
    animations.add(rule.params);
    rule.params = `ir-tw-${rule.params}`;
  });
  if (animations.size > 0) {
    const names = new RegExp(`(^|[\\s,])(${[...animations].map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?=$|[\\s,])`, 'g');
    root.walkDecls(decl => {
      if (decl.prop === 'animation' || decl.prop === 'animation-name' || decl.prop.startsWith('--animate')) decl.value = decl.value.replace(names, '$1ir-tw-$2');
    });
  }
  return root.toString();
}

/**
 * Takes out each animation nothing plays, and each setting for one that nothing reads. `styles.css` has some for a company's own
 * atoms, and those atoms are in a registry's sheet and not in a release's. `code` is the text of every atom the sheet is for, since
 * an atom may play one from its script. A site's own build still gets them all, from `tailwind.css` (0284).
 */
export function withoutUnplayed(css: string, code: string): string {
  const root = postcss.parse(css);
  const said = new Set<string>(code.match(/[\w-]+/g) ?? []);
  root.walkDecls(decl => {
    for (const name of decl.value.match(/[\w-]+/g) ?? []) said.add(name);
  });
  root.walkAtRules('keyframes', at => {
    if (at.params.startsWith('ir-') && !said.has(at.params)) at.remove();
  });
  const animated = new Set<string>();
  root.walkAtRules('keyframes', at => at.walkDecls(decl => void animated.add(decl.prop)));
  root.walkAtRules('property', at => {
    if (at.params.startsWith('--ir-') && !said.has(at.params) && !animated.has(at.params)) at.remove();
  });
  root.walkDecls('--ir-spring', decl => {
    if (said.has(decl.prop)) return;
    const rule = decl.parent;
    decl.remove();
    if (rule?.nodes?.length === 0) rule.remove();
  });
  return root.toString();
}

/** A name only the sheet itself says: one Tailwind made (`--ir_…`), or one `styles.css` writes with two dashes (`--ir--…`). */
const ONLY_THE_SHEETS = /--ir(?:_|--)[\w-]+/g;

/**
 * Writes each name only the sheet says as a short one, such as `--ir_a`. No atom, brand or page ever writes one, so nothing
 * else has to know it: that is what the two dashes promise, and a test holds (0284).
 */
export function withShortNames(css: string): string {
  const short = new Map<string, string>();
  return css.replace(ONLY_THE_SHEETS, name => {
    const known = short.get(name) ?? `--ir_${short.size.toString(36)}`;
    short.set(name, known);
    return known;
  });
}

/** The Tailwind tests that every browser the product supports passes (Chrome 111, Firefox 128, Safari 16.4). */
const ALWAYS_SUPPORTED = new Set(['(color:color-mix(in lab, red, red))', '(background-image:linear-gradient(in lab, red, red))']);

/** Tailwind's stand-in for `@property`, for Safari before 16.4 and Firefox before 128. No supported browser passes its test. */
const NEVER_SUPPORTED = new Set(['(((-webkit-hyphens:none)) and (not (margin-trim:block))) or ((-moz-orient:inline) and (not (color:rgb(from red r g b))))']);

/**
 * Takes out what no supported browser reads: Tailwind's stand-in for `@property`, the test around `color-mix()`, and the
 * value written before that test for a browser that fails it.
 */
function withoutOldBrowsers(root: postcss.Root): void {
  root.walkAtRules('supports', at => {
    if (NEVER_SUPPORTED.has(at.params)) at.remove();
    else if (ALWAYS_SUPPORTED.has(at.params)) {
      for (const inner of [...(at.nodes ?? [])]) {
        const before = at.prev();
        if (inner.type === 'rule' && before?.type === 'rule' && before.selector === inner.selector) {
          const set = new Set(inner.nodes.map(node => (node.type === 'decl' ? `${node.prop} ${node.important === true}` : '')));
          for (const node of [...before.nodes]) if (node.type === 'decl' && set.has(`${node.prop} ${node.important === true}`)) node.remove();
          if (before.nodes.length === 0) before.remove();
        }
        at.before(inner);
        inner.raws.before = '';
      }
      at.remove();
    }
  });
}

/**
 * Takes out what Tailwind's custom properties say to nobody. `font-bold` also sets one for a later utility to read, and
 * `tabular-nums` reads four that only other utilities set. With no such utility in the sheet, neither does anything. So a
 * name that is read but never set, and has no first value, is written as its fallback, and a name nothing reads goes, with
 * its `@property`.
 */
function withoutUnusedNames(root: postcss.Root): void {
  const set = new Set<string>();
  root.walkDecls(/^--ir_/, decl => void set.add(decl.prop));
  root.walkAtRules('property', at => {
    if (at.nodes?.some(node => node.type === 'decl' && node.prop === 'initial-value')) set.add(at.params);
  });
  const read = new Set<string>();
  root.walkDecls(decl => {
    // A fallback with no bracket of its own, such as the empty one of `var(--x, )`.
    if (decl.value.includes('var(--ir_')) decl.value = decl.value.replace(/var\((--ir_[\w-]+),([^()]*)\)/g, (whole, name: string, fallback: string) => (set.has(name) ? whole : fallback.trim())).trim();
    for (const [name] of decl.value.matchAll(/--ir_[\w-]+/g)) read.add(name);
  });
  const unread = (name: string): boolean => name.startsWith('--ir_') && !read.has(name);
  root.walkDecls(decl => {
    if (unread(decl.prop) || (decl.value === '' && !decl.prop.startsWith('--'))) decl.remove();
  });
  root.walkAtRules('property', at => {
    if (unread(at.params)) at.remove();
  });
  root.walkRules(rule => {
    if (rule.nodes.length === 0) rule.remove();
  });
}

/** At-rules whose neighbours with the same words say the same as one of them holding both. */
const GROUPING_RULES = new Set(['media', 'supports', 'container', 'starting-style']);

/** `@media x{a}@media x{b}` as `@media x{a b}`, all the way down. Only neighbours are joined, so every rule keeps its place. */
function joinNeighbours(node: postcss.Container): void {
  let last: postcss.ChildNode | undefined;
  for (const child of [...(node.nodes ?? [])]) {
    if (child.type === 'atrule' && GROUPING_RULES.has(child.name) && last?.type === 'atrule' && last.name === child.name && last.params === child.params) {
      for (const inner of [...(child.nodes ?? [])]) {
        last.append(inner);
        inner.raws.before = '';
      }
      child.remove();
      continue;
    }
    if (last !== undefined && 'nodes' in last) joinNeighbours(last as postcss.Container);
    last = child;
  }
  if (last !== undefined && 'nodes' in last) joinNeighbours(last as postcss.Container);
}

/** Whether a selector is one compound: no space or combinator outside its brackets, strings and escapes. */
function isCompound(selector: string): boolean {
  return !/[\s>+~]/.test(selector.replace(/\\[0-9a-fA-F]{1,6}\s?|\\.|"[^"]*"|'[^']*'/g, '').replace(/\[[^\]]*\]|\([^()]*(?:\([^()]*(?:\([^()]*\))?[^()]*\))?[^()]*\)/g, ''));
}

/**
 * The rule a selector can be written inside, and what is then left to write: `.ir\:x:where(…)` and `:hover` for
 * `.ir\:x:hover:where(…)`, whose mark is the class's own, and `.ir\:x` and `>a:where(…)` for `.ir\:x>a:where(…)`, whose mark
 * is another element's. Nothing for a selector that does not start with a class or a `data-ir` attribute and have the mark.
 */
function foldedUnder(selector: string): { parent: string; rest: string } | undefined {
  const [before, pseudo] = splitPseudoElement(selector.trim());
  const mark = before.endsWith(MARK_OF_A_CLASS) ? MARK_OF_A_CLASS : '';
  const compound = before.slice(0, before.length - mark.length);
  const head = /^(?:\.(?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+|\[data-ir[\w-]*(?:=[\w-]+)?\])/.exec(compound)?.[0];
  if (head === undefined || (mark === '' && !namesTheProducts(head))) return undefined;
  // With a mark, `&` inside the parent would ask for the mark too, so only a selector about the same element is folded.
  return mark === '' || isCompound(compound) ? { parent: `${head}${mark}`, rest: `${compound.slice(head.length)}${pseudo}` } : undefined;
}

/**
 * The list a rule for one pseudo-element can be written inside: the reset says each of `::placeholder` and the like once per
 * scope, with the same four selectors before it. Only for selectors that weigh nothing (`*`, `:where()`, `:not(:where())`), since
 * `&` weighs what the heaviest of its list does.
 */
function pseudoElementUnder(selector: string): { parent: string; rest: string } | undefined {
  const [before, pseudo] = splitPseudoElement(selector.trim());
  if (!pseudo.startsWith('::') || before === '') return undefined;
  const weighed = before.replace(/:not\(:where\([^()]*\)\)|:where\([^()]*\)/g, '').replace(/[\s>*]/g, '');
  return weighed === '' ? { parent: before, rest: pseudo } : undefined;
}

/** The one rule every selector of a rule can be written inside, when there is one. */
function parentOfRule(rule: postcss.Rule): string | undefined {
  const parents = new Set(rule.selectors.map(one => foldedUnder(one)?.parent));
  if (parents.size === 1 && !parents.has(undefined)) return [...parents][0];
  // A list of scopes before one pseudo-element: the parent is the whole list, and each rule says the pseudo-element alone.
  const under = rule.selectors.map(pseudoElementUnder);
  if (under.length < 2 || under.some(one => one === undefined) || new Set(under.map(one => one!.rest)).size !== 1) return undefined;
  return under.map(one => one!.parent).join(',');
}

/** The one rule every rule in a node can be written inside, when there is one. */
function parentOf(node: postcss.ChildNode): string | undefined {
  if (node.type === 'rule') return parentOfRule(node);
  if (node.type !== 'atrule' || !GROUPING_RULES.has(node.name) || node.nodes === undefined) return undefined;
  const parents = new Set(node.nodes.map(parentOf));
  return parents.size === 1 ? [...parents][0] : undefined;
}

/** Writes each rule of a node from inside its parent: `&:hover`, `&>a`, and `&` alone for the parent itself. */
function fromParent(node: postcss.ChildNode): void {
  if (node.type === 'rule') {
    const under = node.selectors.map(foldedUnder);
    node.selector = under.every(one => one !== undefined) ? under.map(one => `&${one!.rest}`).join(',') : `&${pseudoElementUnder(node.selectors[0]!)!.rest}`;
  }
  else if (node.type === 'atrule') for (const inner of node.nodes ?? []) fromParent(inner);
}

/**
 * Writes what neighbouring rules start with once: `.x:where(M){…}.x:hover:where(M){…}` as `.x:where(M){…&:hover{…}}`, and
 * `.x>a:where(M){…}.x>b:where(M){…}` as `.x{&>a:where(M){…}&>b:where(M){…}}`. `&` is that one selector, so each rule matches
 * and weighs the same, and the browser still finds it by the same part. Only neighbours are folded, so every rule keeps its
 * place in the order.
 */
function nestNeighbours(node: postcss.Container): void {
  const children = [...(node.nodes ?? [])];
  const parents = children.map(parentOf);
  for (let from = 0, to = 1; from < children.length; from = to, to += 1) {
    const selector = parents[from];
    while (selector !== undefined && parents[to] === selector) to += 1;
    const run = children.slice(from, to);
    const [first] = run as [postcss.ChildNode];
    if (selector === undefined || run.length < 2) {
      if (selector === undefined && 'nodes' in first) nestNeighbours(first as postcss.Container);
      continue;
    }
    const parent = postcss.rule({ selector, raws: { between: '', after: '', semicolon: false } });
    first.before(parent);
    for (const [index, child] of run.entries()) {
      // The first rule for the parent itself gives it its declarations. A later one stays where it is, as `&`.
      if (index === 0 && child.type === 'rule' && child.selector === selector) {
        for (const decl of [...child.nodes]) parent.append(decl);
        child.remove();
        continue;
      }
      fromParent(child);
      parent.append(child);
    }
    // postcss gives a node put into another the space of its new neighbours, so it is taken out after.
    parent.raws.before = '';
    parent.walk(inner => void (inner.raws.before = ''));
  }
}

/** Which properties can write over each other: a shorthand, its longhands, and a logical name and its physical one. */
function family(property: string): string {
  if (property.startsWith('--')) return property;
  const name = property.replace(/^-(?:webkit|moz|ms)-/, '');
  if (/^(?:min-|max-)?(?:width|height|inline-size|block-size)$/.test(name)) return 'size';
  const first = name.split('-')[0]!;
  return FAMILIES.get(first) ?? first;
}

const FAMILIES: ReadonlyMap<string, string> = new Map(
  Object.entries({ inset: 'top right bottom left', align: 'place justify', font: 'line', grid: 'gap row column columns', text: 'white word' }).flatMap(([name, others]) => others.split(' ').map(other => [other, name] as const))
);

/**
 * Says a block of declarations once: a rule with the same ones as an earlier rule beside it gives that rule its selector.
 * The later rule moves up, so this is done only when no rule in between declares anything of the same family, and then no
 * element can be drawn otherwise. A selector some browser may not know (a pseudo-element, a vendor name) is left alone, as
 * one unknown selector drops the whole list.
 */
function joinSameBodies(node: postcss.Container): void {
  const seen = new Map<string, { rule: postcss.Rule; index: number }>();
  // The last child in which each family was declared.
  const declared = new Map<string, number>();
  for (const [index, child] of [...(node.nodes ?? [])].entries()) {
    const decls: postcss.Declaration[] = [];
    if (child.type === 'rule' || child.type === 'atrule') child.walkDecls(decl => void decls.push(decl));
    if (child.type === 'atrule') joinSameBodies(child);
    if (child.type === 'rule' && child.nodes.every(one => one.type === 'decl') && !/::|:before|:after|:-/.test(child.selector)) {
      const body = decls.map(String).join(';');
      const first = seen.get(body);
      if (first !== undefined && decls.every(decl => (declared.get(family(decl.prop)) ?? -1) <= first.index) && (declared.get('all') ?? -1) <= first.index) {
        first.rule.selector = `${first.rule.selector},${child.selector}`;
        child.remove();
        continue;
      }
      seen.set(body, { rule: child, index });
    }
    for (const decl of decls) declared.set(family(decl.prop), index);
  }
}

/**
 * Where a selector can be cut, so that what is before the cut can be the parent of what is after: before a combinator, a
 * class, an attribute or a pseudo-class, outside every bracket and string, and never past a pseudo-element.
 */
function cutsOf(selector: string): number[] {
  const out: number[] = [];
  let depth = 0;
  const [before] = splitPseudoElement(selector);
  for (let index = 0; index <= before.length; index += 1) {
    const char = selector.charAt(index);
    if (depth === 0 && index > 0 && /[\s>+~.[:]/.test(char) && !/[\s>+~:]/.test(selector.charAt(index - 1))) out.push(index);
    if (index === before.length) break;
    if (char === '\\') {
      const hex = /^[0-9a-fA-F]{1,6}\s?/.exec(selector.slice(index + 1));
      index += hex === null ? 1 : hex[0].length;
    } else if (char === '"' || char === "'") {
      index += 1;
      while (index < before.length && selector.charAt(index) !== char) index += selector.charAt(index) === '\\' ? 2 : 1;
    } else if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth -= 1;
  }
  return out;
}

/** The selectors of every rule a node holds: its own, or those of the rules in a test such as `@media`. */
function selectorsOf(node: postcss.ChildNode): string[] | undefined {
  if (node.type === 'rule') return node.selectors;
  if (node.type !== 'atrule' || !GROUPING_RULES.has(node.name) || node.nodes === undefined) return undefined;
  const all = node.nodes.map(selectorsOf);
  return all.length === 0 || all.includes(undefined) ? undefined : (all as string[][]).flat();
}

/** Writes each rule of a node from inside a parent that says the first `length` characters of its selectors. */
function cutFrom(node: postcss.ChildNode, length: number): void {
  if (node.type === 'rule') node.selector = node.selectors.map(one => `&${one.slice(length)}`).join(',');
  else if (node.type === 'atrule') for (const inner of node.nodes ?? []) cutFrom(inner, length);
}

/**
 * Writes what neighbouring rules start with once, however long it is: `.a>b:hover{…}.a>b:focus{…}` as
 * `.a>b{&:hover{…}&:focus{…}}`, and again inside. `&` is that one selector, so each rule matches and weighs the same, and the
 * order stays. A selector with the atoms' mark or with `&` past its start is left as it is.
 */
function nestPrefixes(node: postcss.Container): void {
  const children = [...(node.nodes ?? [])];
  const usable = (selectors: string[] | undefined): selectors is string[] => selectors !== undefined && selectors.every(one => !one.includes(MARK_OF_A_CLASS) && !one.slice(1).includes('&') && !DOCUMENT_ANCHOR.test(one));
  const prefixesOf = (selectors: string[]): string[] => {
    const [first, ...others] = selectors as [string, ...string[]];
    return cutsOf(first).map(cut => first.slice(0, cut)).filter(prefix => others.every(one => one.startsWith(prefix) && cutsOf(one).concat(one.length).includes(prefix.length)));
  };
  const all = children.map(selectorsOf);
  for (let from = 0, to = 1; from < children.length; from = to, to = from + 1) {
    const first = all[from];
    let best: { prefix: string; end: number; saved: number } | undefined;
    if (usable(first)) {
      for (const prefix of prefixesOf(first)) {
        if (prefix === '&') continue;
        let end = from;
        let said = 0;
        while (end < children.length) {
          const selectors = all[end];
          if (!usable(selectors) || !selectors.every(one => one.startsWith(prefix) && (one.length === prefix.length || cutsOf(one).includes(prefix.length)))) break;
          said += selectors.length;
          end += 1;
        }
        const saved = said * (prefix.length - 1) - prefix.length - 2;
        if (end - from > 1 && saved > (best?.saved ?? 0)) best = { prefix, end, saved };
      }
    }
    const child = children[from]!;
    if (best === undefined) {
      if ('nodes' in child) nestPrefixes(child as postcss.Container);
      continue;
    }
    to = best.end;
    const parent = postcss.rule({ selector: best.prefix, raws: { between: '', after: '', semicolon: false } });
    child.before(parent);
    for (const [index, inner] of children.slice(from, to).entries()) {
      // The first rule for the parent itself gives it its declarations. A later one stays where it is, as `&`.
      if (index === 0 && inner.type === 'rule' && inner.selector === best.prefix) {
        for (const decl of [...inner.nodes]) parent.append(decl);
        inner.remove();
        continue;
      }
      cutFrom(inner, best.prefix.length);
      parent.append(inner);
    }
    parent.raws.before = '';
    parent.walk(inner => void (inner.raws.before = ''));
    nestPrefixes(parent);
  }
}

/**
 * Writes the scoped stylesheet in fewer bytes, drawing the same in every supported browser. It works on whatever rules the
 * atoms bring, and keeps their order.
 */
export function folded(css: string): string {
  const root = postcss.parse(css);
  withoutOldBrowsers(root);
  withoutUnusedNames(root);
  joinNeighbours(root);
  root.walkAtRules('layer', layer => joinSameBodies(layer));
  nestNeighbours(root);
  // Folded rules of one class often each sat in the same test, which are neighbours now.
  joinNeighbours(root);
  nestPrefixes(root);
  joinNeighbours(root);
  // A prefixed twin is sometimes written twice in one rule. The same line said again later in it says nothing.
  root.walkDecls(decl => {
    for (let next = decl.next(); next?.type === 'decl'; next = next.next()) if (next.toString() === decl.toString()) return void decl.remove();
  });
  // A space after a comma says nothing in a property's own value. In a custom property it is part of the value, so it stays.
  root.walkDecls(decl => {
    if (!decl.prop.startsWith('--') && !/["']/.test(decl.value)) decl.value = decl.value.replace(/, (?=[^)\s])/g, ',');
  });
  return root.toString();
}

/**
 * Compiles the blocks' one stylesheet to plain CSS, with Tailwind v4 and its reset, kept to the blocks, and without any brand.
 * Brand settings arrive separately, from the site's own `generate`, so one release serves every brand.
 * `extraSources` are folders of a company's own coded blocks, for the service to compile along with the product's.
 * `tags` are the blocks' element names (`ir-button`). Every rule is scoped to them, see `scopedToBlocks`.
 */
export async function blocksStylesheet(webSource: string, tags: readonly string[], extraSources: readonly string[] = []): Promise<string> {
  const source = readFileSync(join(webSource, 'styles.css'), 'utf8')
    // Tailwind's reset is built in and kept to the blocks (see `scopedToBlocks`), so the blocks do not lean on a page's reset.
    .replace('@import "tailwindcss" prefix(ir);', '@import "tailwindcss/theme.css" layer(theme) prefix(ir);\n@import "tailwindcss/preflight.css" layer(base);\n@import "tailwindcss/utilities.css" layer(utilities);')
    // The sample's brands and the folders of the sample company's own blocks are not part of a release.
    .replace(/^@import "[^"]*generated\/web\/(?:brands|sources)\.css";\n/gm, '');
  if (source.includes('generated/')) throw new Error('The atoms stylesheet still names a generated file. The release builder must be told about it.');
  // A company's own coded blocks write their classes the same way. Their folders are read too, when they are given.
  const withExtra = `${source}\n${extraSources.map(folder => `@source ${JSON.stringify(folder)};`).join('\n')}`;
  const compiler = await compile(withExtra, { base: webSource, onDependency: () => undefined });
  const scanner = new Scanner({ sources: compiler.sources.map(entry => ({ base: entry.base, pattern: entry.pattern, negated: entry.negated })) });
  const built = compiler.build(scanner.scan());
  const code = scanner.files.filter(file => /\.[jt]sx?$/.test(file)).map(file => readFileSync(file, 'utf8')).join('\n');
  if (tags.length === 0) throw new Error("The atoms stylesheet needs the atoms' element names, so its rules can be kept to the atoms.");
  const css = withShortNames(folded(scopedToBlocks(withoutUnplayed(withoutLayers(optimize(built, { minify: true }).code), code), tags)));
  assertParses(css);
  return css;
}

/**
 * The preset with every `@apply` written out as the plain CSS it stands for (#558). Tailwind reads the names after `@apply` with the
 * site's own prefix in front (`@import "tailwindcss" prefix(tw)`), which no file made here can know. Plain CSS needs no name.
 */
async function withoutApply(preset: string, base: string): Promise<string> {
  const APPLY = /@apply ([^;]+);/g;
  const lists = [...new Set([...preset.matchAll(APPLY)].map(match => match[1] ?? ''))];
  const probe = (index: number): string => `.ir-applied-${index}`;
  // The theme's values are written in, since a prefix renames Tailwind's own variables too. No polyfill: the site's build adds its own.
  const source = `@import "tailwindcss/theme.css" theme(inline);\n${preset}\n${lists.map((list, index) => `${probe(index)} { @apply ${list}; }`).join('\n')}`;
  const sheet = postcss.parse((await compile(source, { base, onDependency: () => undefined, polyfills: 0 })).build([]));
  const bodies = lists.map((list, index) => {
    const parts: string[] = [];
    sheet.walkRules(probe(index), rule => {
      let body = rule.nodes.map(node => `${node.toString()}${node.type === 'decl' ? ';' : ''}`).join('\n');
      for (let at: postcss.Node | undefined = rule.parent; at?.type === 'atrule'; at = at.parent) body = `@${(at as postcss.AtRule).name} ${(at as postcss.AtRule).params} {\n${body}\n}`;
      parts.push(body);
    });
    if (parts.length === 0) throw new Error(`The Tailwind preset applies "${list}", which came out as nothing.`);
    return parts.join('\n');
  });
  // Tailwind declares a variable of its own, such as `--tw-font-weight`, only where a class of the site's sets it. So these are declared here.
  const declared: string[] = [];
  sheet.walkAtRules('property', rule => {
    if (rule.params.startsWith('--tw-') && bodies.some(body => body.includes(`${rule.params}:`))) declared.push(rule.toString());
  });
  return `${preset.replace(APPLY, (_, list: string) => bodies[lists.indexOf(list)] ?? '').trimEnd()}\n${declared.length === 0 ? '' : `\n${declared.join('\n')}\n`}`;
}

/**
 * The blocks' look as a Tailwind v4 preset: the `ir-` theme names, the utilities and the animations, with no brand in it.
 *
 * A site's own coded blocks write classes such as `gap-ir-4` or `bg-ir-surface`. The release's `blocks.css` holds only the
 * classes the product's own blocks use, so the site's build makes the rest, with this file. Every utility here still reads a
 * brand setting (`var(--space-4)`), so a site's blocks take their looks from brand settings and no value is typed anywhere.
 * It is the same text the product's own stylesheet is built from, so a name means the same in both.
 */
export async function tailwindPreset(webSource: string): Promise<string> {
  const source = readFileSync(join(webSource, 'styles.css'), 'utf8');
  const preset = source
    // What the product itself needs and a site brings its own: Tailwind, the brand stylesheets, and where to look for classes.
    .replace(/^@import "[^"]*"[^;\n]*;\n/gm, '')
    .replace(/^@source "[^"]*";\n/gm, '')
    // The product's own blocks write `ir:` before each utility (#135). A site's own blocks are built by the site's Tailwind, so they do not.
    .replace(/^\/\*\n \* Every utility the blocks write starts with[\s\S]*?\*\/\n/m, '')
    .replace(/^\/\* The blocks write their utility classes[^\n]*\n/m, '')
    .replace(/^\/\* Blocks registered from outside[^\n]*\n/m, '')
    .replace(/^\/\*\n \* The one stylesheet for the web blocks\.[\s\S]*?\*\/\n/, '')
    // The same holds where a utility is made from another one.
    .replace(/^(\s*@apply )([^;]*);/gm, (_, apply: string, names: string) => `${apply}${names.replace(/(^|\s)ir:/g, '$1')};`)
    .replace(/\n{3,}/g, '\n\n')
    .trimStart();
  if (preset.includes('generated/') || /^@import/m.test(preset)) throw new Error('The Tailwind preset still names a file of the product. The release builder must be told about it.');
  return withoutApply(preset, webSource);
}

/**
 * The most the atoms stylesheet may weigh, in bytes, before the release build fails. Every block's look comes through it, and
 * a page made of parts loads it once, so it is held to a budget rather than left to grow. It is measured as shipped, minified.
 * Raise it on purpose, in review. It went from 200 to 216 KiB when each class rule began to name the atoms' mark (issue 364):
 * about 42 KB of one repeated phrase, which is about 1 KB more to download once compressed.
 * To 217 KiB for the room on a page (issue 375): under 1 KB of rules, where 337 bytes were left.
 * To 218 KiB for showing a node at some screen widths only (0100): ten rules, about 1.2 KB.
 * To 229 KiB for what five rebuilt apps could not say (issue 375): a look of its own for the chosen tab, a table's head, a link
 * card and a button's corner, places by screen width (0102), things inside a field's box, labels inside a select, and dashes.
 * About 10 KB of rules, each with the same repeated phrase, which is about 1 KB more to download once compressed.
 * To 231 KiB for choices an app could not draw (issue 375): a radio drawn as a card, a control at the end of its line, and a
 * side column of the sidebar width. About 2 KB of rules, where about 1 KB was left.
 * To 233 KiB for a label on the edge of a see-through field, which needs to know what is behind it (issue 375): about 0.8 KB of
 * rules, where 301 bytes were left.
 * Down to 226 KiB when the reset's selectors and the sheet's spaces were written shorter (issue 375): the sheet fell by about
 * 9.5 KB to 221.4 KiB, and about 4.5 KiB is left. The mark each class rule names is the rest of what repeats: every shorter way of
 * writing it made some style work slower, so it stays.
 * To 227 KiB for a press that spreads from its point and one halo for a drawn and a native box (#478): 1,081 bytes where 426
 * were left. The press is 587, the halo 373 more than the drawn box's own was, and the words between a trail's steps 121.
 * Down to 224 KiB when the atoms' small sets of inline styles became classes and the rules that repeated were folded into one
 * each (#530): the sheet fell by 4,403 bytes to 227,676, and about 1.7 KB is left.
 * `folded` then made about 20 KB of room in a sheet of 229,159 bytes, with no change to the budget: it works on whatever
 * rules are added after.
 * The sheet was 242,246 bytes once 18 changes had met in it, and no release could be built. It fell to 218,093 with the budget as
 * it was: a look an atom writes as a set is one utility, and names and animations nobody else reads are short or left out (0284).
 */
export const STYLESHEET_BUDGET = 224 * 1024;

/**
 * What stops a atoms stylesheet from shipping (record 0051): an `@import` (the sheet is one file, parsed once per page, and a
 * constructed sheet refuses `@import`), a document anchor outside the closed list or with no `:host` twin, no release mark,
 * or a size over the budget. Empty when it may ship.
 */
export function stylesheetGate(css: string, release: string, budget: number = STYLESHEET_BUDGET): string[] {
  const out: string[] = [];
  let imports = 0;
  postcss.parse(css).walkAtRules('import', () => void (imports += 1));
  if (imports > 0) out.push(`The atoms stylesheet has ${imports} @import rule${imports === 1 ? '' : 's'}. It must be one file: a constructed sheet refuses @import, and each one is another request before the page can draw.`);
  out.push(...anchorProblems(css, 'The atoms stylesheet'));
  const mark = /--ir-release:\s*"([^"]*)"/.exec(css)?.[1];
  if (mark !== release) out.push(`The atoms stylesheet carries the release ${mark === undefined ? 'nowhere' : `"${mark}"`}, not "${release}". The runtime reads it to tell a copy of another release.`);
  const bytes = new TextEncoder().encode(css).length;
  if (bytes > budget) out.push(`The atoms stylesheet is ${bytes} bytes, over its budget of ${budget}. Find what grew (an atom writing many one-off classes, a theme name made into many utilities) before raising STYLESHEET_BUDGET in packages/release/src/css.ts.`);
  return out;
}
