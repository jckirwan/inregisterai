/**
 * The release's `blocks.css` on four kinds of host page, in a real browser (#78, record 0016).
 *
 * A site may use no CSS framework, Tailwind 3, Tailwind 4 with its own theme, or a plain reset. This builds the release's
 * stylesheet the way `bun run release` does, and four host stylesheets:
 *
 *   none         nothing at all
 *   tailwind-3   a real Tailwind 3 build, its reset (preflight) on, holding every class name the blocks' stylesheet has
 *   tailwind-4   a real Tailwind 4 build with a theme of its own (other spacing, fonts and colours), the same class names
 *   normalize    modern-normalize
 *
 * Each host page holds two pages drawn by the blocks, and the host's own elements: one with each class name the blocks'
 * stylesheet has, and one with `class="flex hidden"`.
 *
 * - The blocks look exactly the same on all four hosts: every computed property of every element they draw.
 * - The host's own elements look exactly the same with and without `blocks.css`, on every host.
 * - With the scope taken off the blocks' stylesheet, a host's elements do change. So the check can see a clash.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { compile } from '@tailwindcss/node';
import postcss from 'postcss';
import tailwind3 from 'tailwindcss-3';
import type { Browser } from 'playwright';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blocksStylesheet } from '../../packages/release/src/css.ts';
import { productBlocks } from '../../packages/release/src/library.ts';

const root = resolve(import.meta.dir, '..', '..');
const WEB_SOURCE = join(root, 'packages', 'web', 'src');
/** The pages drawn by the blocks. Between them they use most of the blocks. */
const PAGES = ['atoms-page', 'home-page'];
/** The host element the brief names: two utilities a host's own framework may have, or may not. */
const FLEX_HIDDEN = '<div id="flex-hidden" class="flex hidden"><span>Host</span></div>';

/** Every class name a stylesheet's selectors use, unescaped. */
function classNames(css: string): string[] {
  const names = new Set<string>();
  postcss.parse(css).walkRules(rule => {
    for (const match of rule.selector.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+)/g)) {
      names.add((match[1] ?? '').replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16))).replace(/\\(.)/g, '$1'));
    }
  });
  return [...names];
}

async function tailwind3Host(content: readonly string[]): Promise<string> {
  const plugin = tailwind3({ content: [{ raw: content.join(' '), extension: 'html' }] });
  return (await postcss([plugin]).process('@tailwind base;\n@tailwind components;\n@tailwind utilities;', { from: undefined })).css;
}

/** Tailwind 4 with a theme of the host's own: other spacing, other fonts, other colours. */
async function tailwind4Host(content: readonly string[]): Promise<string> {
  const input = [
    '@import "tailwindcss";',
    '@theme {',
    '  --spacing: 0.3rem;',
    '  --font-sans: Georgia, "Times New Roman", serif;',
    '  --default-font-family: var(--font-sans);',
    '  --color-gray-900: #301010;',
    '  --radius-lg: 1.5rem;',
    '}',
    'body { color: var(--color-gray-900); }',
  ].join('\n');
  const compiler = await compile(input, { base: root, onDependency: () => undefined });
  return compiler.build([...content]);
}

function documentFor(sheets: readonly string[], hostMarkup: string): string {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Blocks on a host page</title>',
    ...sheets.map(sheet => `<style>${sheet}</style>`),
    '</head><body data-brand="a">',
    // The host's own boxes. Each has its own containing block and a fixed width, so a host's margins and the other part's height
    // move nothing inside it. A host's layout choices are not what is measured.
    `<main style="width: 1200px; contain: layout">${PAGES.map(page => `<div data-draw="${page}"></div>`).join('')}</main>`,
    `<section id="host" style="width: 1200px; contain: layout">${FLEX_HIDDEN}${hostMarkup}</section>`,
    '</body></html>',
  ].join('\n');
}

/** Every computed property of every element under `selector`, keyed by its place in the document. Custom properties are left out. */
const MEASURE = (selector: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const all = [...document.querySelectorAll(selector)].flatMap(top => [top, ...top.querySelectorAll('*')]);
  all.forEach((element, index) => {
    for (const pseudo of [null, '::before', '::after']) {
      const style = getComputedStyle(element, pseudo);
      const values: string[] = [];
      for (let i = 0; i < style.length; i += 1) {
        const name = style.item(i);
        if (!name.startsWith('--')) values.push(`${name}:${style.getPropertyValue(name)}`);
      }
      out[`${index} ${element.localName}.${[...element.classList].join('.')}${pseudo ?? ''}`] = values.join(';');
    }
  });
  return out;
};

/** Tailwind 3's `.sr-only` adds the old `clip`. The block's own `.sr-only` hides the element the same way, with `clip-path`. */
const leftByTailwind3 = (property: string, box: string): boolean => property === 'clip' && box.includes('.sr-only');

function differences(a: Record<string, string>, b: Record<string, string>, ignore: (property: string, box: string) => boolean = () => false): string[] {
  const found: string[] = [];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const left = (a[key] ?? '').split(';');
    const right = new Set((b[key] ?? '').split(';'));
    const changed = left.filter(one => !right.has(one)).map(one => one.split(':')[0] ?? '').filter(property => !ignore(property, key));
    if (changed.length > 0 || a[key] === undefined || b[key] === undefined) found.push(`${key}: ${changed.slice(0, 4).join(', ') || 'missing'}`);
  }
  return found;
}

/** Runs the check in the browser it is given. Returns the failures, and prints what it measured. */
export async function checkStylesheet(browser: Browser, script: string): Promise<string[]> {
  const definition = loadDefinition(join(root, 'definition'));
  const tags = [...productBlocks(definition).map(card => `ir-${card.name}`), 'ir-page'];
  const blocks = await blocksStylesheet(WEB_SOURCE, tags);
  const brand = readFileSync(join(root, 'generated', 'web', 'brands.css'), 'utf8');
  const ours = classNames(blocks).sort();
  const content = [...ours, 'flex', 'hidden'];
  const hosts: Readonly<Record<string, string>> = {
    none: '',
    'tailwind-3': await tailwind3Host(content),
    'tailwind-4': await tailwind4Host(content),
    normalize: readFileSync(join(root, 'node_modules', 'modern-normalize', 'modern-normalize.css'), 'utf8'),
  };
  // The host's own elements: a box and a button with each class name the blocks' stylesheet has.
  const hostMarkup = ours.map(name => `<div class="${name.replaceAll('"', '&quot;')}"><span>Host</span><button class="${name.replaceAll('"', '&quot;')}">Host</button></div>`).join('\n');
  const unscoped = blocks.replace(/^(\s*):where\(ir-[^)]*\) \{$/gm, '$1:where(html) {');

  const failures: string[] = [];
  if (unscoped === blocks) failures.push('could not find the scope rule of the blocks stylesheet');
  if (!/^@layer inregister \{$/m.test(blocks)) failures.push('the blocks stylesheet is not in the inregister layer');

  const measure = async (sheets: readonly string[], selectors: readonly string[]): Promise<Record<string, string>[]> => {
    // Reduced motion, so nothing is caught half way through an animation.
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    try {
      page.on('pageerror', error => failures.push(`page error: ${error.message}`));
      await page.setContent(documentFor(sheets, hostMarkup));
      await page.addScriptTag({ content: script, type: 'module' });
      await page.waitForFunction(() => Reflect.get(window, 'drawn') === true, undefined, { timeout: 30_000 });
      const out: Record<string, string>[] = [];
      for (const selector of selectors) out.push(await page.evaluate(MEASURE, selector));
      return out;
    } finally {
      await page.close();
    }
  };

  let reference: Record<string, string> | undefined;
  const lines: string[] = [];
  for (const [name, host] of Object.entries(hosts)) {
    const [hostAlone = {}] = await measure([host, brand], ['#host']);
    const [hostWithBlocks = {}, drawn = {}] = await measure([host, blocks, brand], ['#host', '[data-ir-page]']);
    reference ??= drawn;
    const hostChanged = differences(hostAlone, hostWithBlocks);
    const blocksChanged = differences(reference, drawn, name === 'tailwind-3' ? leftByTailwind3 : undefined);
    for (const one of hostChanged.slice(0, 10)) failures.push(`${name}: the blocks' stylesheet changed a host element: ${one}`);
    for (const one of blocksChanged.slice(0, 10)) failures.push(`${name}: a block looks different than on a page with no CSS: ${one}`);
    if (Object.keys(drawn).length < 1000) failures.push(`${name}: expected the pages to draw many elements, saw ${Object.keys(drawn).length}`);
    lines.push(`${name}: ${Object.keys(hostAlone).length} host and ${Object.keys(drawn).length} block boxes, ${hostChanged.length} host and ${blocksChanged.length} block changes`);
  }
  for (const [name, host] of Object.entries(hosts)) failures.push(...(await checkLeading(browser, script, [host, blocks, brand], name)));
  lines.push(`leading: ${LEADING_RANKS.length} ranks and a lede, each with ${LEADING_STEPS.length - 1} steps and none, in ${LEADING_BRANDS.length} brands, on ${Object.keys(hosts).length} hosts`);
  const [hostAlone = {}] = await measure([hosts['none'] ?? '', brand], ['#host']);
  const [hostWithUnscoped = {}] = await measure([hosts['none'] ?? '', unscoped, brand], ['#host']);
  const controlChanged = differences(hostAlone, hostWithUnscoped);
  if (controlChanged.length === 0) failures.push('with the scope taken off, the host should change, and it did not: the check cannot see a clash');
  lines.push(`control: ${controlChanged.length} host changes with the scope taken off`);
  console.log(`Stylesheet on four hosts, ${ours.length} class names:\n  ${lines.join('\n  ')}`);
  return failures;
}

const LEADING_RANKS = ['1', '2', '3', '4'];
/** The steps of the leading scale, and none (''), which draws a heading at its own tight leading. */
const LEADING_STEPS = ['', 'tight', 'snug', 'normal', 'loose'];
const LEADING_BRANDS = ['a', 'b', 'c'];

/**
 * A leading step set on one use wins over the block's own line height, for every rank of heading and for a lede, in every
 * brand, on the host it is given (#124). Each line height is held to the brand's own setting for the step, read in the page.
 */
async function checkLeading(browser: Browser, script: string, sheets: readonly string[], host: string): Promise<string[]> {
  const step = (leading: string): string => (leading === '' ? '' : ` leading="${leading}"`);
  const headings = LEADING_RANKS.flatMap(rank => LEADING_STEPS.map(leading => `<ir-heading data-want="${leading || 'tight'}" rank="${rank}"${step(leading)} text="Aa"></ir-heading>`));
  // With no step a heading is drawn tight and a lede snug.
  const ledes = LEADING_STEPS.map(leading => `<ir-text data-want="${leading || 'snug'}" size="lede"${step(leading)} text="Aa"></ir-text>`);
  const failures: string[] = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  try {
    for (const brand of LEADING_BRANDS) {
      await page.setContent(
        [
          '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Leading steps</title>',
          ...sheets.map(sheet => `<style>${sheet}</style>`),
          `</head><body data-brand="${brand}"><main style="width: 1200px">${[...headings, ...ledes].join('')}</main></body></html>`,
        ].join('\n'),
      );
      await page.addScriptTag({ content: script, type: 'module' });
      await page.waitForFunction(() => Reflect.get(window, 'drawn') === true, undefined, { timeout: 30_000 });
      const seen = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-want]')].map(block => {
          const drawn = block.firstElementChild ?? block;
          const style = getComputedStyle(drawn);
          const want = Number.parseFloat(getComputedStyle(document.body).getPropertyValue(`--leading-${block.dataset['want'] ?? ''}`));
          return { what: `${block.localName} rank ${block.getAttribute('rank') ?? '-'} leading ${block.getAttribute('leading') ?? 'none'}`, line: Number.parseFloat(style.lineHeight), size: Number.parseFloat(style.fontSize), want };
        }),
      );
      if (seen.length !== headings.length + ledes.length) failures.push(`${host}: leading: expected ${headings.length + ledes.length} blocks, saw ${seen.length}`);
      for (const one of seen) {
        if (!Number.isFinite(one.want) || !(Math.abs(one.line - one.size * one.want) <= 0.5)) {
          failures.push(`${host}, brand ${brand}: ${one.what} draws a line height of ${one.line}px on ${one.size}px words, the brand's step is ${one.want}`);
        }
      }
    }
  } finally {
    await page.close();
  }
  return failures;
}

/** The script each document runs: define the blocks and draw each page into its element. Bundled from `stylesheet-entry.ts`. */
export async function stylesheetScript(outDir: string): Promise<string> {
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'stylesheet-entry.ts')], outdir: outDir, target: 'browser', naming: 'stylesheet.js' });
  if (!built.success) throw new AggregateError(built.logs, 'The stylesheet page did not build.');
  return readFileSync(join(outDir, 'stylesheet.js'), 'utf8');
}
