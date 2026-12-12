import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';
import type { Definition } from '@inregister/definition';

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
function scopedSelector(selector: string): string[] {
  const trimmed = selector.trim();
  // The theme's names (`--spacing`) are set on each scope, not on the page's root, so a site's own names of the same spelling are left alone.
  if (trimmed === ':root' || trimmed === ':host') return ['&'];
  const [before, pseudo] = splitPseudoElement(trimmed);
  // `.a ::marker` is the marker of anything inside `.a`. Inside `:is()` that needs a `*` to stand on.
  const base = /[\s>+~]$/.test(before) ? `${before.trimEnd()} *` : before;
  if (base === '' || base === '*') return [`&${pseudo}`, `& *${pseudo}`];
  return [`&:is(${base})${pseudo}`, `& :is(${base})${pseudo}`];
}

/**
 * Makes the blocks' stylesheet unable to touch anything but the blocks.
 *
 * The utilities have Tailwind's names (`.flex`, `.hidden`, `.shadow`), and a site may have its own Tailwind with the same names
 * and other meanings. So every rule is put inside one rule for the blocks' own elements (`ir-button`, `ir-card` and the rest) and
 * the element a page is drawn into (`[data-ir-page]`), and matches only those and what is inside them. The scope is written with
 * `:where()`, so each rule keeps the specificity it had and the brand stylesheet still wins where it did.
 *
 * Tailwind's own custom properties (`--tw-shadow`) and animation names (`spin`) are renamed with `ir-tw-`, because a site's
 * Tailwind sets the same ones on every element (`*`). What only names a thing (`@property`, `@keyframes`) stays at the top, and so
 * does the one rule for `html`, which reads only the blocks' own settings.
 *
 * It is not put in a cascade layer. A site's own styles are mostly in no layer, and a style in no layer beats every style in a
 * layer, so a site's reset (`button { background: transparent }`) would beat the blocks' look. A site whose own styles are all in
 * layers can put this file in one of its own: `@import url(blocks.css) layer(inregister);`.
 */
export function scopedToBlocks(css: string, tags: readonly string[]): string {
  const root = postcss.parse(withTailwindNamesRenamed(css));
  const scopes = [...new Set(tags)].sort().concat('[data-ir-page]');
  const scope = postcss.rule({ selector: `:where(${scopes.join(', ')})` });
  for (const node of [...(root.nodes ?? [])]) {
    if (node.type === 'atrule' && NAMING_RULES.has(node.name.toLowerCase())) continue;
    if (node.type === 'rule' && node.selectors.every(selector => selector.trim() === 'html')) continue;
    if (node.type === 'comment') {
      node.remove();
      continue;
    }
    scope.append(node);
  }
  scope.walkRules(rule => {
    const parent = rule.parent;
    if (parent?.type === 'atrule' && /keyframes$/i.test((parent as postcss.AtRule).name)) return;
    if (rule === scope) return;
    rule.selectors = [...new Set(rule.selectors.flatMap(scopedSelector))];
  });
  scope.walkAtRules(rule => {
    if (NAMING_RULES.has(rule.name.toLowerCase())) throw new Error(`The blocks stylesheet has @${rule.name} inside another rule. It must be at the top, so it cannot be scoped to the blocks.`);
  });
  // Tailwind 3 moves, turns and scales with `transform`, Tailwind 4 with `translate`, `rotate` and `scale`. A site's `.rotate-180`
  // on a block's element would add its turn to the block's, and turn it twice. Where a block moves, turns or scales, `transform` is
  // set to none, so only the block's own move counts. No rule of the blocks sets `transform` outside an animation.
  scope.walkRules(rule => {
    const moves = rule.nodes.some(node => node.type === 'decl' && ['translate', 'rotate', 'scale'].includes(node.prop));
    const transforms = rule.nodes.some(node => node.type === 'decl' && node.prop === 'transform');
    if (moves && !transforms) rule.append({ prop: 'transform', value: 'none' });
  });
  root.append(scope);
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
 * Compiles the blocks' one stylesheet to plain CSS, with Tailwind v4, without its page reset and without any brand.
 * Brand settings arrive separately, from the site's own `generate`, so one release serves every brand.
 * `extraSources` are folders of a company's own coded blocks, for the service to compile along with the product's.
 * `tags` are the blocks' element names (`ir-button`). Every rule is scoped to them, see `scopedToBlocks`.
 */
export async function blocksStylesheet(webSource: string, tags: readonly string[], extraSources: readonly string[] = []): Promise<string> {
  const source = readFileSync(join(webSource, 'styles.css'), 'utf8')
    .replace('@import "tailwindcss";', '@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);')
    // The sample's brands and the folders of the sample company's own blocks are not part of a release.
    .replace(/^@import "[^"]*generated\/web\/(?:brands|sources)\.css";\n/gm, '');
  if (source.includes('generated/')) throw new Error('The blocks stylesheet still names a generated file. The release builder must be told about it.');
  // A company's own coded blocks write their classes the same way. Their folders are read too, when they are given.
  const withExtra = `${source}\n${extraSources.map(folder => `@source ${JSON.stringify(folder)};`).join('\n')}`;
  const compiler = await compile(withExtra, { base: webSource, onDependency: () => undefined });
  const scanner = new Scanner({ sources: compiler.sources.map(entry => ({ base: entry.base, pattern: entry.pattern, negated: entry.negated })) });
  const built = compiler.build(scanner.scan());
  if (tags.length === 0) throw new Error("The blocks stylesheet needs the blocks' element names, so its rules can be kept to the blocks.");
  const css = scopedToBlocks(withoutLayers(optimize(built, { minify: false }).code), tags);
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
    .replace(/^@import "[^"]*";\n/gm, '')
    .replace(/^@source "[^"]*";\n/gm, '')
    .replace(/^\/\* The blocks write their utility classes[^\n]*\n/m, '')
    .replace(/^\/\* Blocks registered from outside[^\n]*\n/m, '')
    .replace(/^\/\*\n \* The one stylesheet for the web blocks\.[\s\S]*?\*\/\n/, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimStart();
  if (preset.includes('generated/') || /^@import/m.test(preset)) throw new Error('The Tailwind preset still names a file of the product. The release builder must be told about it.');
  return preset;
}
