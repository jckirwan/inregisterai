import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';
import type { Definition } from '@inregister/definition';
import { anchorProblems } from '../../generate/src/anchors.ts';
import { BLOCKS_LAYER, madeImportant } from '../../generate/src/layer.ts';
import { RELEASE_VERSION } from '../../web/src/release.ts';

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
export function assertParses(css: string, name = 'The blocks stylesheet'): void {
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


/** One selector of the stylesheet, made to match only the scope (`&`) and what is inside it, with the same specificity. */
function scopedSelector(selector: string, outermost: string): string[] {
  const trimmed = selector.trim();
  // The theme's names (`--spacing`) are set on each scope, not on the page's root, so a site's own names of the same spelling are left alone.
  if (trimmed === ':root' || trimmed === ':host') return ['&'];
  // The reset's settings for the whole page (font, line height) go on the outermost block instead, so a page's own are not read.
  if (trimmed === 'html') return [outermost];
  const [before, pseudo] = splitPseudoElement(trimmed);
  // `.a ::marker` is the marker of anything inside `.a`. Inside `:is()` that needs a `*` to stand on.
  const base = /[\s>+~]$/.test(before) ? `${before.trimEnd()} *` : before;
  if (base === '' || base === '*') return [`&${pseudo}`, `& *${pseudo}`];
  return [`&:is(${base})${pseudo}`, `& :is(${base})${pseudo}`];
}

/**
 * Makes the blocks' stylesheet self-contained: it touches nothing but the blocks, and nothing a page brings can undo it.
 *
 * - **Kept to the blocks.** Every rule is put inside one rule for the blocks' own elements (`ir-button`, `ir-card` and the rest)
 *   and the element a page is drawn into (`[data-ir-page]`), and matches only those and what is inside them. A page's own `.flex`
 *   or `.hidden` is never matched. The scope is written with `:where()`, so each rule keeps the weight it had against the others.
 * - **Names a site's tools do not know.** Every utility is written with `ir:` in front (`.ir\:flex`), from Tailwind's `prefix(ir)`,
 *   so a site whose Tailwind reads the blocks' code makes no rule of its own for a block's class (record 0045).
 * - **Its own reset.** Tailwind's reset is built in and kept to the blocks too, so a block looks the same on a page with no reset,
 *   with Tailwind 3's or 4's, or with modern-normalize. Its settings for the whole page (font, line height) go on the outermost block.
 * - **In its own layer, and important.** It all sits in the `inregister` cascade layer. A page's styles in no layer beat every
 *   layered style, so a page's reset (`button { background: transparent }`) would win. So each declaration is `!important`, which
 *   in a layer beats any style in no layer. Custom properties, and the few properties `layer.ts` in the generator names, are left as they are.
 * - **Tailwind's own names renamed.** Its custom properties (`--tw-shadow`) and animation names (`spin`) start with `ir-tw-`.
 *   Where a block moves, turns or scales, `transform` is set to none: Tailwind 3 moves with `transform`, and a page's `.rotate-180`
 *   on a block's element would turn it twice.
 *
 * - **Its release, written in.** The scope carries `--ir-release: "<version>"`, first in the layer, so the runtime can tell a second
 *   copy or a copy of another release on the page (record 0051).
 *
 * What only names a thing (`@property`, `@keyframes`) stays at the top. The one rule for the page's `html` is kept to a page with a
 * sticky bar (`html:has(ir-bar)`), and reads only the blocks' own settings.
 */
export function scopedToBlocks(css: string, tags: readonly string[], release: string = RELEASE_VERSION): string {
  const root = postcss.parse(withTailwindNamesRenamed(css));
  const scopes = [...new Set(tags)].sort().concat('[data-ir-page]');
  const list = scopes.join(', ');
  const outermost = `&:not(:where(${list}) *)`;
  const scope = postcss.rule({ selector: `:where(${list})` });
  const layer = postcss.atRule({ name: 'layer', params: BLOCKS_LAYER });
  for (const node of [...(root.nodes ?? [])]) {
    if (node.type === 'atrule' && NAMING_RULES.has(node.name.toLowerCase())) continue;
    if (node.type === 'comment') {
      node.remove();
      continue;
    }
    if (node.type === 'rule' && node.selectors.every(selector => selector.trim() === 'html')) {
      node.selectors = ['html:has(ir-bar)'];
      layer.append(node);
      continue;
    }
    scope.append(node);
  }
  scope.walkRules(rule => {
    const selectors = rule.selectors.map(selector => selector.trim());
    // `html, :host` is the reset's rule for the whole page. It is for the outermost block only, not for every block inside it.
    const own = selectors.includes('html') ? selectors.filter(selector => selector !== ':host') : selectors;
    rule.selectors = [...new Set(own.flatMap(selector => scopedSelector(selector, outermost)))];
  });
  scope.walkAtRules(rule => {
    if (NAMING_RULES.has(rule.name.toLowerCase())) throw new Error(`The blocks stylesheet has @${rule.name} inside another rule. It must be at the top, so it cannot be scoped to the blocks.`);
  });
  // What was important already (the reset's `[hidden]`, a `!` utility) must still beat the rest, now that the rest is important
  // too. Important styles in an earlier layer win, so those go in a first layer inside the blocks' own.
  const first = scope.clone();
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
  if ((first.nodes ?? []).length > 0) layer.prepend(postcss.atRule({ name: 'layer', params: 'first', nodes: [first] }));
  layer.prepend(postcss.rule({ selector: `:where(${list})`, nodes: [postcss.decl({ prop: '--ir-release', value: JSON.stringify(release) })] }));
  layer.append(scope);
  root.append(layer);
  return root.toString();
}

/** Tailwind's custom properties and animation names, renamed so they cannot meet a site's own Tailwind. */
function withTailwindNamesRenamed(css: string): string {
  const root = postcss.parse(css.replace(/--tw-/g, '--ir-tw-'));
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
  if (source.includes('generated/')) throw new Error('The blocks stylesheet still names a generated file. The release builder must be told about it.');
  // A company's own coded blocks write their classes the same way. Their folders are read too, when they are given.
  const withExtra = `${source}\n${extraSources.map(folder => `@source ${JSON.stringify(folder)};`).join('\n')}`;
  const compiler = await compile(withExtra, { base: webSource, onDependency: () => undefined });
  const scanner = new Scanner({ sources: compiler.sources.map(entry => ({ base: entry.base, pattern: entry.pattern, negated: entry.negated })) });
  const built = compiler.build(scanner.scan());
  if (tags.length === 0) throw new Error("The blocks stylesheet needs the blocks' element names, so its rules can be kept to the blocks.");
  const css = scopedToBlocks(withoutLayers(optimize(built, { minify: true }).code), tags);
  assertParses(css);
  return css;
}

/**
 * The blocks' look as a Tailwind v4 preset: the `ir-` theme names, the utilities and the animations, with no brand in it.
 *
 * A site's own coded blocks write classes such as `gap-ir-4` or `bg-ir-surface`. The release's `blocks.css` holds only the
 * classes the product's own blocks use, so the site's build makes the rest, with this file. Every utility here still reads a
 * brand setting (`var(--space-4)`), so a site's blocks take their looks from brand settings and no value is typed anywhere.
 * It is the same text the product's own stylesheet is built from, so a name means the same in both.
 */
export function tailwindPreset(webSource: string): string {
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
    .replace(/\n{3,}/g, '\n\n')
    .trimStart();
  if (preset.includes('generated/') || /^@import/m.test(preset)) throw new Error('The Tailwind preset still names a file of the product. The release builder must be told about it.');
  return preset;
}

/**
 * The most the blocks stylesheet may weigh, in bytes, before the release build fails. Every block's look comes through it, and
 * a page made of parts loads it once, so it is held to a budget rather than left to grow. It is measured as shipped, minified.
 * Raise it on purpose, in review.
 */
export const STYLESHEET_BUDGET = 200 * 1024;

/**
 * What stops a blocks stylesheet from shipping (record 0051): an `@import` (the sheet is one file, parsed once per page, and a
 * constructed sheet refuses `@import`), a document anchor outside the closed list or with no `:host` twin, no release mark,
 * or a size over the budget. Empty when it may ship.
 */
export function stylesheetGate(css: string, release: string, budget: number = STYLESHEET_BUDGET): string[] {
  const out: string[] = [];
  let imports = 0;
  postcss.parse(css).walkAtRules('import', () => void (imports += 1));
  if (imports > 0) out.push(`The blocks stylesheet has ${imports} @import rule${imports === 1 ? '' : 's'}. It must be one file: a constructed sheet refuses @import, and each one is another request before the page can draw.`);
  out.push(...anchorProblems(css, 'The blocks stylesheet'));
  const mark = /--ir-release:\s*"([^"]*)"/.exec(css)?.[1];
  if (mark !== release) out.push(`The blocks stylesheet carries the release ${mark === undefined ? 'nowhere' : `"${mark}"`}, not "${release}". The runtime reads it to tell a copy of another release.`);
  const bytes = new TextEncoder().encode(css).length;
  if (bytes > budget) out.push(`The blocks stylesheet is ${bytes} bytes, over its budget of ${budget}. Find what grew (a block writing many one-off classes, a theme name made into many utilities) before raising STYLESHEET_BUDGET in packages/release/src/css.ts.`);
  return out;
}
