/**
 * The release's `ir-atoms.css` on four kinds of host page, in a real browser (#78, record 0016).
 *
 * A site may use no CSS framework, Tailwind 3, Tailwind 4 with its own theme, or a plain reset. This builds the release's
 * stylesheet the way `bun run release` does, and four host stylesheets:
 *
 *   none         nothing at all
 *   tailwind-3   a real Tailwind 3 build, its reset (preflight) on, holding every class name the atoms' stylesheet has
 *   tailwind-4   a real Tailwind 4 build with a theme of its own (other spacing, fonts and colours), the same class names
 *   normalize    modern-normalize
 *
 * Each host page holds two pages drawn by the blocks, and the host's own elements: one with each class name the blocks'
 * stylesheet has, and one with `class="flex hidden"`.
 *
 * - The blocks look exactly the same on all four hosts: every computed property of every element they draw.
 * - The host's own elements look exactly the same with and without `ir-atoms.css`, on every host.
 * - With the scope taken off the atoms' stylesheet, a host's elements do change. So the check can see a clash.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';
import tailwind3 from 'tailwindcss-3';
import type { Browser } from 'playwright';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { OWN_ELEMENTS } from '../../packages/web/src/atoms.ts';
import { blockElementNames, blocksStylesheet } from '../../packages/release/src/css.ts';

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
    // A step of an animation, such as 99.9%, names no class.
    if (rule.parent?.type === 'atrule' && (rule.parent as postcss.AtRule).name === 'keyframes') return;
    for (const match of rule.selector.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+)/g)) {
      names.add((match[1] ?? '').replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16))).replace(/\\(.)/g, '$1'));
    }
  });
  return [...names];
}

/**
 * What a host's Tailwind reads, the way a site's content globs would: its own markup, and the blocks' code it serves
 * (the bundled blocks, the same text as a release's `web/blocks/*.js` and a site's generated `web/blocks.js` reach).
 */
interface HostSources {
  readonly markup: readonly string[];
  readonly code: string;
}

async function tailwind3Host(sources: HostSources): Promise<string> {
  // A theme of the site's own, as many sites have: other breakpoints, so a site's `md:` is not the blocks' `md:`.
  const plugin = tailwind3({
    content: [{ raw: sources.markup.join(' '), extension: 'html' }, { raw: sources.code, extension: 'js' }],
    theme: { extend: { screens: { md: '90rem', lg: '100rem', xl: '110rem' } } },
  });
  return (await postcss([plugin]).process('@tailwind base;\n@tailwind components;\n@tailwind utilities;', { from: undefined })).css;
}

/** Tailwind 4 with a theme of the host's own: other spacing, other fonts, other colours. */
async function tailwind4Host(sources: HostSources): Promise<string> {
  const input = [
    '@import "tailwindcss";',
    '@theme {',
    '  --spacing: 0.3rem;',
    '  --font-sans: Georgia, "Times New Roman", serif;',
    '  --default-font-family: var(--font-sans);',
    '  --color-gray-900: #301010;',
    '  --radius-lg: 1.5rem;',
    '  --breakpoint-md: 90rem;',
    '  --breakpoint-lg: 100rem;',
    '  --breakpoint-xl: 110rem;',
    '}',
    'body { color: var(--color-gray-900); }',
  ].join('\n');
  const compiler = await compile(input, { base: root, onDependency: () => undefined });
  const scanner = new Scanner({ sources: [] });
  const found = scanner.scanFiles([
    { content: sources.markup.join(' '), extension: 'html' },
    { content: sources.code, extension: 'js' },
  ]);
  return compiler.build([...sources.markup, ...found]);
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

/**
 * Every heading with `size: display`, in each brand: the size it drew at, against the brand's display size worked out by
 * the browser itself on a plain element. A step of `size` is how a heading is drawn, whatever its rank, so every rank is held
 * to the display size itself (#135). Gives one line for each heading that is more than half a pixel out.
 */
const DISPLAY_SIZES = (): { seen: number; wrong: string[] } => {
  const wrong: string[] = [];
  let seen = 0;
  for (const brand of ['a', 'b', 'c']) {
    document.body.dataset['brand'] = brand;
    for (const block of document.querySelectorAll<HTMLElement>('[data-ir-page] ir-heading[size="display"]')) {
      const heading = block.querySelector('h1, h2, h3, h4');
      if (heading === null) continue;
      const rank = block.getAttribute('rank') ?? '2';
      const probe = document.createElement('span');
      probe.style.fontSize = 'var(--display-size)';
      block.after(probe);
      const want = Number.parseFloat(getComputedStyle(probe).fontSize);
      probe.remove();
      const got = Number.parseFloat(getComputedStyle(heading).fontSize);
      seen += 1;
      if (!(Math.abs(got - want) <= 0.5)) wrong.push(`brand ${brand}, rank ${rank} "${(heading.textContent ?? '').slice(0, 30)}": drew at ${got}px, the brand's display size is ${want}px`);
    }
  }
  document.body.dataset['brand'] = 'a';
  return { seen, wrong };
};

/**
 * Every class a block put on an element that is not the blocks' own: not a utility written with `ir:` in front, and not a
 * brand or block class starting with `ir-`. A site's Tailwind could make a rule for such a name (#135).
 */
const FOREIGN_CLASSES = (): string[] => {
  const names = new Set<string>();
  for (const element of document.querySelectorAll('[data-ir-page], [data-ir-page] *')) {
    for (const name of element.classList) if (!name.startsWith('ir:') && !name.startsWith('ir-')) names.add(name);
  }
  return [...names].sort();
};

/** Tailwind 3's `.sr-only` adds the old `clip`. The block's own `.sr-only` hides the element the same way, with `clip-path`. */
const leftByTailwind3 = (property: string, box: string): boolean => property === 'clip' && box.includes('.sr-only');

function differences(a: Record<string, string>, b: Record<string, string>, ignore: (property: string, box: string) => boolean = () => false): string[] {
  const found: string[] = [];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const left = (a[key] ?? '').split(';');
    const right = new Set((b[key] ?? '').split(';'));
    const changed = left.filter(one => !right.has(one)).map(one => one.split(':')[0] ?? '').filter(property => !ignore(property, key));
    // The columns of a grid first: a host rule that beats a block's columns stacks them (#135), and that is the change to see.
    changed.sort((x, y) => Number(y === 'grid-template-columns') - Number(x === 'grid-template-columns'));
    if (changed.length > 0 || a[key] === undefined || b[key] === undefined) found.push(`${key}: ${changed.slice(0, 4).join(', ') || 'missing'}`);
  }
  return found;
}

/** Runs the check in the browser it is given. Returns the failures, and prints what it measured. */
/**
 * A site's atom keeps the reset off what another company's script draws by marking an element `data-ir-no-reset` (record 0076).
 * What is inside it looks as it does with no stylesheet of ours, on a bare page and on one that styles that content itself; the
 * same content beside it, inside the atom, is reset. The page's own styles matter: undoing the reset with an important
 * `revert-layer` looks right on a bare page and takes the page's styles away too (issue 364).
 */
async function checkNoReset(browser: Browser, blocks: string): Promise<string[]> {
  const drawn = '<button type="button">Sign in</button><h2>Title</h2><ul><li>One</li></ul><a href="#">Link</a><p hidden>Gone</p>';
  const look = async (css: string): Promise<{ inside: string[]; beside: string[] }> => {
    const page = await browser.newPage();
    try {
      await page.setContent(`<!doctype html><style>${css}</style><div data-ir-atom><div data-ir-no-reset>${drawn}</div><div id="beside">${drawn}</div></div>`);
      return await page.evaluate(() => {
        const read = (selector: string): string[] =>
          [...document.querySelectorAll(`${selector} *`)].map(element => {
            const style = getComputedStyle(element);
            return ['display', 'margin-top', 'padding-left', 'border-top-width', 'font-size', 'background-color', 'list-style-type', 'text-decoration-line'].map(name => `${element.localName} ${name}: ${style.getPropertyValue(name)}`).join('; ');
          });
        return { inside: read('[data-ir-no-reset]'), beside: read('#beside') };
      });
    } finally {
      await page.close();
    }
  };
  const failures: string[] = [];
  const own = 'button { padding: 7px; border: 3px solid; background: pink } h2 { font-size: 33px; margin: 9px } a { text-decoration: overline } ul { list-style: square } [hidden] { display: inline }';
  for (const [page, host] of [['a bare page', ''], ['a page with its own styles', own]] as const) {
    const without = await look(host);
    const styled = await look(`${host}\n${blocks}`);
    failures.push(...without.inside.flatMap((one, index) => (one === styled.inside[index] ? [] : [`no-reset: on ${page}, inside [data-ir-no-reset] the stylesheet changed: ${styled.inside[index]} (without it: ${one})`])));
    if (without.beside.join() === styled.beside.join()) failures.push(`no-reset: on ${page} the control did not change, so the check cannot see the reset`);
  }
  return failures;
}

export async function checkStylesheet(browser: Browser, script: string): Promise<string[]> {
  const definition = loadDefinition(join(root, 'definition'));
  // As the registry serves it: the product's blocks and the sample company's own (`registerFrom`), so a block of the company's
  // is styled on a page with no CSS too, and a host that makes its classes is seen.
  const blocks = await blocksStylesheet(WEB_SOURCE, blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const brand = readFileSync(join(root, 'generated', 'web', 'brands.css'), 'utf8');
  const ours = classNames(blocks).sort();
  // The names a host would write for the same looks, which read none of the product's own settings. One of the product's own is not a host's to use, and is styled (record 0219).
  const theirs = [...new Set(ours.map(name => name.replace(/^ir[:-]/, '')))].filter(name => !/^ir[:-]|var\(--/.test(name)).sort();
  const unprefixed = ours.filter(name => !/^ir[:-]/.test(name));
  const sources: HostSources = { markup: [...ours, ...theirs, 'flex', 'hidden'], code: script };
  const hosts: Readonly<Record<string, string>> = {
    none: '',
    'tailwind-3': await tailwind3Host(sources),
    'tailwind-4': await tailwind4Host(sources),
    normalize: readFileSync(join(root, 'node_modules', 'modern-normalize', 'modern-normalize.css'), 'utf8'),
  };
  // The host's own elements: a box and a button with each class name the atoms' stylesheet has, as a host would write it.
  const hostMarkup = theirs.map(name => `<div class="${name.replaceAll('"', '&quot;')}"><span>Host</span><button class="${name.replaceAll('"', '&quot;')}">Host</button></div>`).join('\n');
  // A rule that names none of the product's own asks for an atom or a page around its element (see `scopedToBlocks`): any page does here.
  const unscoped = blocks.replaceAll(/\[data-ir-(?:atom|page)\](?=[\s,)])/g, ':root');
  const failures: string[] = [];
  if (unscoped === blocks) failures.push('could not find the scope rule of the atoms stylesheet');
  if (unprefixed.length > 0) failures.push(`the atoms stylesheet has class names with no ir: or ir- before them, which a host may use: ${unprefixed.slice(0, 20).join(' ')}`);
  if (!/@layer inregister\s*\{/.test(blocks)) failures.push('the atoms stylesheet is not in the inregister layer');

  let display: { seen: number; wrong: string[] } = { seen: 0, wrong: [] };
  let foreign: string[] = [];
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
      display = await page.evaluate(DISPLAY_SIZES);
      foreign = await page.evaluate(FOREIGN_CLASSES);
      // An atom that did not mark itself would be unstyled on every host alike, which the comparison cannot see (record 0076).
      const unmarked = await page.evaluate(names => [...new Set([...document.querySelectorAll('*')].filter(element => names.includes(element.localName) && !element.hasAttribute('data-ir-atom')).map(element => element.localName))], [...OWN_ELEMENTS]);
      if (unmarked.length > 0) failures.push(`atoms on the page with no data-ir-atom mark: ${unmarked.join(' ')}`);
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
    if (foreign.length > 0) failures.push(`${name}: the blocks put class names a site's own CSS tools could also make: ${foreign.slice(0, 20).join(' ')}`);
    for (const one of display.wrong.slice(0, 10)) failures.push(`${name}: a size: display heading is not at the brand's display size: ${one}`);
    if (display.seen === 0) failures.push(`${name}: expected headings with size: display on the pages, saw none`);
    const hostChanged = differences(hostAlone, hostWithBlocks);
    const blocksChanged = differences(reference, drawn, name === 'tailwind-3' ? leftByTailwind3 : undefined);
    for (const one of hostChanged.slice(0, 10)) failures.push(`${name}: the atoms' stylesheet changed a host element: ${one}`);
    for (const one of blocksChanged.slice(0, 10)) failures.push(`${name}: a block looks different than on a page with no CSS: ${one}`);
    if (Object.keys(drawn).length < 1000) failures.push(`${name}: expected the pages to draw many elements, saw ${Object.keys(drawn).length}`);
    const columns = blocksChanged.filter(one => one.includes(': grid-template-columns')).length;
    for (const one of blocksChanged.filter(line => line.includes(': grid-template-columns')).slice(0, 5)) failures.push(`${name}: a block's grid has other columns than on a page with no CSS: ${one}`);
    lines.push(`${name}: ${Object.keys(hostAlone).length} host and ${Object.keys(drawn).length} block boxes, ${hostChanged.length} host and ${blocksChanged.length} block changes (${columns} with other grid columns), ${display.seen - display.wrong.length} of ${display.seen} display headings at the brand's display size`);
  }
  for (const [name, host] of Object.entries(hosts)) failures.push(...(await checkLeading(browser, script, [host, blocks, brand], name)));
  lines.push(`leading: ${LEADING_RANKS.length} ranks and a lede, each with ${LEADING_STEPS.length - 1} steps and none, in ${LEADING_BRANDS.length} brands, on ${Object.keys(hosts).length} hosts`);
  const [hostAlone = {}] = await measure([hosts['none'] ?? '', brand], ['#host']);
  const [hostWithUnscoped = {}] = await measure([hosts['none'] ?? '', unscoped, brand], ['#host']);
  const controlChanged = differences(hostAlone, hostWithUnscoped);
  if (controlChanged.length === 0) failures.push('with the scope taken off, the host should change, and it did not: the check cannot see a clash');
  lines.push(`control: ${controlChanged.length} host changes with the scope taken off`);
  const reset = await checkNoReset(browser, blocks);
  failures.push(...reset);
  lines.push(`no-reset: what another script draws inside [data-ir-no-reset] looks as it does without the stylesheet, on a bare page and a styled one, ${reset.length} differences`);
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
