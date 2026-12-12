/**
 * The release's `blocks.css` beside a site's own Tailwind 3, in a real browser (#78).
 *
 * A Tailwind 3 site has utilities with the same names as the blocks' (`.flex`, `.hidden`, `.shadow`), and sets Tailwind's own
 * custom properties on every element. This builds the release's stylesheet the way `bun run release` does, builds a real
 * Tailwind 3 stylesheet holding every class name the blocks' stylesheet has, and draws one document three times:
 *
 *   site      the site's Tailwind 3 alone
 *   both      the site's Tailwind 3, then the blocks' stylesheet and the brand
 *   reset     only the site's Tailwind 3 reset (its base), then the blocks' stylesheet and the brand
 *
 * The document holds the site's own elements, one for each shared class name, and two pages drawn by the blocks.
 *
 * - The site's elements look exactly the same in `site` and `both`: the blocks' stylesheet changes nothing of the site's.
 * - The blocks look exactly the same in `reset` and `both`: the site's utilities change nothing of the blocks'.
 * - With the scope taken off the blocks' stylesheet, the site's elements do change. So the check can see a clash.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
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

async function tailwind3Stylesheet(input: string, content: readonly string[]): Promise<string> {
  const plugin = tailwind3({ content: [{ raw: content.join(' '), extension: 'html' }], corePlugins: {} });
  return (await postcss([plugin]).process(input, { from: undefined })).css;
}

function documentFor(sheets: readonly string[], siteMarkup: string): string {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Blocks beside a Tailwind 3 site</title>',
    ...sheets.map(sheet => `<style>${sheet}</style>`),
    '</head><body data-brand="a">',
    // The pages first, so the size of the site part, which differs between the documents, does not move them.
    ...PAGES.map(page => `<div data-draw="${page}"></div>`),
    // Its own containing block, so a fixed or absolute box of the site is placed the same whatever the pages above it measure.
    `<section id="site" style="contain: layout">${siteMarkup}</section>`,
    '</body></html>',
  ].join('\n');
}

/** Every computed property of every element under `selector`, keyed by its place in the document. */
const MEASURE = (selector: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const all = [...document.querySelectorAll(selector)].flatMap(top => [top, ...top.querySelectorAll('*')]);
  all.forEach((element, index) => {
    for (const pseudo of [null, '::before', '::after']) {
      const style = getComputedStyle(element, pseudo);
      const values: string[] = [];
      for (let i = 0; i < style.length; i += 1) {
        const name = style.item(i);
        values.push(`${name}:${style.getPropertyValue(name)}`);
      }
      out[`${index} ${element.localName}.${[...element.classList].join('.')}${pseudo ?? ''}`] = values.join(';');
    }
  });
  return out;
};

/**
 * What a site's Tailwind 3 may leave on a block without changing how it looks or reads:
 * - its own custom properties (`--tw-shadow`), which it sets on every element. The blocks read only theirs (`--ir-tw-shadow`);
 * - the old `clip` its `.sr-only` adds. The block's `.sr-only` already hides the element the same way, with `clip-path`.
 */
const leftByTheSite = (property: string, box: string): boolean => property.startsWith('--tw-') || (property === 'clip' && box.includes('.sr-only'));

/** The blocks' own settings (`--ir-bar-top`, set on the page by a sticky bar) are `ir-` names, which a site does not have. */
const blocksOwn = (property: string): boolean => property.startsWith('--ir-');

type Ignore = (property: string, box: string) => boolean;

function differences(a: Record<string, string>, b: Record<string, string>, ignore: Ignore = () => false): string[] {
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
  const ours = classNames(blocks);
  const site = await tailwind3Stylesheet('@tailwind base;\n@tailwind components;\n@tailwind utilities;', ours);
  const siteReset = await tailwind3Stylesheet('@tailwind base;', ours);
  const theirs = new Set(classNames(site));
  const shared = ours.filter(name => theirs.has(name)).sort();
  // The site's own elements: a box and a button for each class name both stylesheets have, in a row the shared layout classes can act on.
  const siteMarkup = shared.map(name => `<div class="${name}"><span>Site</span><button class="${name}">Site</button></div>`).join('\n');
  const unscoped = blocks.replace(/^:where\(ir-[^)]*\) \{$/m, ':where(html) {');

  const failures: string[] = [];
  if (shared.length < 50) failures.push(`expected many class names shared with Tailwind 3, found ${shared.length}`);
  if (unscoped === blocks) failures.push('could not find the scope rule of the blocks stylesheet');

  const measure = async (sheets: readonly string[], selector: string): Promise<Record<string, string>> => {
    // Reduced motion, so nothing is caught half way through an animation.
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    try {
      page.on('pageerror', error => failures.push(`page error: ${error.message}`));
      await page.setContent(documentFor(sheets, siteMarkup));
      await page.addScriptTag({ content: script, type: 'module' });
      await page.waitForFunction(() => Reflect.get(window, 'drawn') === true, undefined, { timeout: 30_000 });
      return await page.evaluate(MEASURE, selector);
    } finally {
      await page.close();
    }
  };

  const siteAlone = await measure([site, brand], '#site');
  const siteWithBlocks = await measure([site, blocks, brand], '#site');
  const siteWithUnscoped = await measure([site, unscoped, brand], '#site');
  const blocksBesideReset = await measure([siteReset, blocks, brand], '[data-ir-page]');
  const blocksBesideSite = await measure([site, blocks, brand], '[data-ir-page]');

  const siteChanged = differences(siteAlone, siteWithBlocks, blocksOwn);
  const blocksChanged = differences(blocksBesideReset, blocksBesideSite, leftByTheSite);
  const controlChanged = differences(siteAlone, siteWithUnscoped, blocksOwn);
  for (const one of siteChanged.slice(0, 20)) failures.push(`the blocks' stylesheet changed a site element: ${one}`);
  for (const one of blocksChanged.slice(0, 20)) failures.push(`the site's Tailwind 3 changed a block: ${one}`);
  if (Object.keys(blocksBesideSite).length < 200) failures.push(`expected the pages to draw many elements, saw ${Object.keys(blocksBesideSite).length}`);
  if (controlChanged.length === 0) failures.push('with the scope taken off, the site should change, and it did not: the check cannot see a clash');
  console.log(
    `${shared.length} class names shared with Tailwind 3; ${Object.keys(siteAlone).length} site and ${Object.keys(blocksBesideSite).length} block boxes measured; ` +
      `${siteChanged.length} site and ${blocksChanged.length} block changes; ${controlChanged.length} site changes with the scope taken off`,
  );
  return failures;
}

/** The script each document runs: define the blocks and draw each page into its element. Bundled from `stylesheet-entry.ts`. */
export async function stylesheetScript(outDir: string): Promise<string> {
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'stylesheet-entry.ts')], outdir: outDir, target: 'browser', naming: 'stylesheet.js' });
  if (!built.success) throw new AggregateError(built.logs, 'The stylesheet page did not build.');
  return readFileSync(join(outDir, 'stylesheet.js'), 'utf8');
}
