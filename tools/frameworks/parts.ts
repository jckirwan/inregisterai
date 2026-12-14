/**
 * Several separately built parts on one page (#153, record 0051). MUST PASS.
 *
 * A page made of parts built apart (micro-frontends, islands, widgets) can carry one compiled blocks stylesheet per part.
 * Every copy uses the same class names (`ir:flex`) in the same cascade layer (`inregister`), so for each class the copy that
 * loaded last wins. This holds that in a real browser, with two parts on one page:
 *
 *   part A   draws `atoms-page`
 *   part B   draws `home-page`, and its own bundle may bring its own copy of a sheet: one built by its own Tailwind from narrow
 *            content globs (fewer classes), a copy of an older release, or a brand stylesheet from an older definition
 *
 * Every box both parts draw is held to how it looks with one whole stylesheet on the page:
 *
 *   fewer-last    part B's smaller copy loaded after part A mounted
 *   fewer-first   part B's smaller copy loaded first (the control)
 *   older-last    a copy of an older release loaded after part A mounted. A stand-in: the same copy with two theme names mapped
 *                 to other settings and an older release written in, as a release that mapped them differently would be
 *   part-gone     part A unloads, and part B stays. Part B's boxes are the ones held: part A's are gone with it
 *   brand-fight   part B's brand stylesheet, generated from an older definition of brand `a`, loaded after part A mounted
 *   shadow-part   part A inside a shadow root on its own section, with `data-brand` on the host and with none, and no sheet on
 *                 the page: rules anchored on the document and `@property` must not be lost at the boundary
 *
 * Each case runs twice. **Before** is the page as it was before 0051: each part's sheets are `<style>` elements on the page, and
 * a shadow part adopts its own copies. It is printed, so the hazard stays in view; it does not fail the run. **After** is the
 * page with the fix: each part mounts with `mountPart`, which installs the one shared sheet (`installBlocksStylesheet`). In
 * production a second copy is warned once and left alone, so a live part never goes blank. So a case whose part brings its own
 * copy runs three ways after the fix:
 *
 *   after       the site as fixed: part B mounts on the shared sheet and brings no copy. Must change 0 boxes.
 *   stray       production with part B's copy still on the page: must keep drawing, must warn, and must leave the copy on.
 *               The boxes it changes are printed, not failed: development refuses that page before it ships.
 *   development the same stray page must be refused: part B's mount throws, naming both releases where they differ.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';
import type { Browser } from 'playwright';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blockElementNames, blocksStylesheet, scopedToBlocks, withoutLayers } from '../../packages/release/src/css.ts';
import { RELEASE_VERSION } from '../../packages/web/src/release.ts';
import type { PartStep, PartsPlan } from './parts-entry.ts';

const root = resolve(import.meta.dir, '..', '..');
const WEB_SOURCE = join(root, 'packages', 'web', 'src');

/** The files part B's own Tailwind reads: a few blocks and the page drawer, as a part's narrow content globs would. */
const PART_B_GLOBS = ['blocks/base.ts', 'blocks/button.ts', 'blocks/heading.ts', 'blocks/text.ts', 'blocks/stack.ts', 'blocks/row.ts', 'render/render-page.ts'];

/** The release an older copy carries. Any release other than the runtime's. */
const OLDER_RELEASE = '0.6.0';

/**
 * A part's own copy of the blocks' stylesheet, built the way the release builds it, but reading only `files` for class names.
 * This is what a part that compiles the blocks' CSS in its own build ends up with. It carries the release mark, as any copy
 * made the product's way does.
 */
async function partStylesheet(tags: readonly string[], files: readonly string[]): Promise<string> {
  const source = readFileSync(join(WEB_SOURCE, 'styles.css'), 'utf8')
    .replace('@import "tailwindcss" prefix(ir);', '@import "tailwindcss/theme.css" layer(theme) prefix(ir);\n@import "tailwindcss/preflight.css" layer(base);\n@import "tailwindcss/utilities.css" layer(utilities);')
    .replace(/^@import "[^"]*generated\/web\/(?:brands|sources)\.css";\n/gm, '')
    .replace(/^@source "[^"]*";\n/gm, '');
  const compiler = await compile(source, { base: WEB_SOURCE, onDependency: () => undefined });
  const candidates = new Scanner({ sources: [] }).scanFiles(files.map(file => ({ content: readFileSync(join(WEB_SOURCE, file), 'utf8'), extension: 'ts' })));
  return scopedToBlocks(withoutLayers(optimize(compiler.build(candidates), { minify: false }).code), tags);
}

/**
 * The brand stylesheet as generated from an older definition: brand `a` with some settings changed, and the mark such a sheet
 * carries, a fingerprint of the rest of it, so the runtime can tell it from the installed one.
 */
function olderBrands(brands: string, changes: Readonly<Record<string, string>>): string {
  const parsed = postcss.parse(brands);
  parsed.walkRules(rule => {
    if (!rule.selectors.includes('[data-brand="a"]')) return;
    rule.walkDecls(decl => {
      const value = changes[decl.prop];
      if (value !== undefined) decl.value = value;
    });
  });
  const text = parsed.toString();
  const name = /--ir-brands:\s*"(.*) [0-9a-f]+"/.exec(brands)?.[1] ?? 'older';
  return text.replace(/--ir-brands:\s*"[^"]*"/, `--ir-brands: "${name} ${createHash('sha256').update(text).digest('hex').slice(0, 12)}"`);
}

function utilityCount(css: string): number {
  const names = new Set<string>();
  postcss.parse(css).walkRules(rule => {
    for (const match of rule.selector.matchAll(/\.ir\\:((?:\\.|[\w-])+)/g)) names.add(match[1] ?? '');
  });
  return names.size;
}

/** Every computed property of every element under the two parts, keyed by part and place. Custom properties are left out. */
const MEASURE = (): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const part of document.querySelectorAll<HTMLElement>('[data-part]')) {
    const all = [...(part.shadowRoot ?? part).querySelectorAll('[data-ir-page], [data-ir-page] *')];
    all.forEach((element, index) => {
      const style = getComputedStyle(element);
      const values: string[] = [];
      for (let i = 0; i < style.length; i += 1) {
        const name = style.item(i);
        if (!name.startsWith('--')) values.push(`${name}:${style.getPropertyValue(name)}`);
      }
      out[`part ${part.dataset['part'] ?? ''} ${index} ${element.localName}${element.id === '' ? '' : `#${element.id}`}`] = values.join(';');
    });
  }
  return out;
};

/** Properties that change only because a box moved or grew, not because its own rules changed. */
const FOLLOWS = new Set(['block-size', 'height', 'inline-size', 'width', 'perspective-origin', 'transform-origin', 'top', 'bottom', 'left', 'right', 'inset-block-start', 'inset-block-end', 'inset-inline-start', 'inset-inline-end']);

/** What changed between two measures: one entry per box, with the first few properties that differ. */
function changes(reference: Record<string, string>, seen: Record<string, string>): { boxes: string[]; properties: Map<string, number> } {
  const boxes: string[] = [];
  const followers: string[] = [];
  const properties = new Map<string, number>();
  for (const key of Object.keys(reference)) {
    const before = new Map((reference[key] ?? '').split(';').map(one => [one.slice(0, one.indexOf(':')), one.slice(one.indexOf(':') + 1)] as const));
    const after = new Map((seen[key] ?? '').split(';').map(one => [one.slice(0, one.indexOf(':')), one.slice(one.indexOf(':') + 1)] as const));
    const changed = [...before].filter(([name, value]) => after.get(name) !== value).map(([name, value]) => `${name} ${value} -> ${after.get(name) ?? 'missing'}`);
    for (const one of changed) properties.set(one.split(' ')[0] ?? '', (properties.get(one.split(' ')[0] ?? '') ?? 0) + 1);
    if (changed.length === 0) continue;
    // A box whose own look changed is shown before one that only moved or grew because something inside it did.
    const own = changed.filter(one => !FOLLOWS.has(one.split(' ')[0] ?? ''));
    (own.length > 0 ? boxes : followers).push(`${key}: ${(own.length > 0 ? own : changed).slice(0, 3).join('; ')}`);
  }
  return { boxes: [...boxes, ...followers], properties };
}

const only = (measure: Record<string, string>, part: 'A' | 'B'): Record<string, string> => Object.fromEntries(Object.entries(measure).filter(([key]) => key.startsWith(`part ${part} `)));

interface Sheet {
  readonly id: string;
  readonly css: string;
}

/** The page: each part is its own box with a fixed width, on brand `a`, as two parts mounted side by side on one host page. */
function documentFor(sheets: readonly Sheet[]): string {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Two parts on one page</title>',
    ...sheets.map(sheet => `<style id="${sheet.id}">${sheet.css}</style>`),
    '</head><body>',
    '<section data-part="A" data-brand="a" style="width: 1200px; contain: layout"><div data-draw="atoms-page"></div></section>',
    '<section data-part="B" data-brand="a" style="width: 1200px; contain: layout"><div data-draw="home-page"></div></section>',
    '</body></html>',
  ].join('\n');
}

/**
 * Before 0051: moves part A into a shadow root on its section with the given stylesheets adopted, one `CSSStyleSheet` each.
 * The section carries `data-brand` or, with `brand: null`, none.
 */
const SHADOW_PART = ({ brand, adopt }: { brand: string | null; adopt: readonly string[] }): void => {
  const part = document.querySelector<HTMLElement>('[data-part="A"]');
  if (part === null) throw new Error('no part A');
  if (brand === null) part.removeAttribute('data-brand');
  else part.dataset['brand'] = brand;
  const shadow = part.attachShadow({ mode: 'open' });
  shadow.adoptedStyleSheets = adopt.map(css => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return sheet;
  });
  shadow.append(...part.childNodes);
};

interface Seen {
  readonly measure: Record<string, string>;
  readonly errors: readonly string[];
  readonly said: readonly string[];
  /** The ids of the `<style>` elements on the page that are switched off. Production must leave a stray copy on (0051). */
  readonly off: readonly string[];
}

/** Builds the script that runs a plan (`parts-entry.ts`). */
export async function partsScript(outDir: string): Promise<string> {
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'parts-entry.ts')], outdir: outDir, target: 'browser', naming: 'parts.js' });
  if (!built.success) throw new AggregateError(built.logs, 'The parts page did not build.');
  return readFileSync(join(outDir, 'parts.js'), 'utf8');
}

/** Runs the check. `script` draws the page as it was before 0051 (`stylesheet-entry.ts`); `planScript` runs a plan with the fix. */
export async function checkParts(browser: Browser, script: string, planScript: string): Promise<{ lines: string[]; failures: string[] }> {
  const definition = loadDefinition(join(root, 'definition'));
  const tags = blockElementNames(definition);
  const whole = await blocksStylesheet(WEB_SOURCE, tags, (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const fewer = await partStylesheet(tags, PART_B_GLOBS);
  // The theme maps a utility straight onto a setting (`@theme inline`), so remapping in the built copy is the same as an older theme.
  const older = whole
    .replaceAll('var(--space-4)', 'var(--space-3)')
    .replaceAll('var(--radius-control)', 'var(--radius-card)')
    .replace(`--ir-release: "${RELEASE_VERSION}"`, `--ir-release: "${OLDER_RELEASE}"`);
  if (older === whole || !older.includes(OLDER_RELEASE)) throw new Error('Could not make the older copy: the theme names or the release mark were not found in the blocks stylesheet.');
  const brands = readFileSync(join(root, 'generated', 'web', 'brands.css'), 'utf8');
  const brandB = olderBrands(brands, { '--radius-control': '12px', '--color-action': 'var(--palette-magenta)', '--space-4': '12px' });
  if (brandB === brands) throw new Error('Could not find brand a in the brand stylesheet.');
  // Before 0051 the brand stylesheet had no twin for a shadow root's host with no data-brand, and no mark.
  const brandsBefore = brands.replaceAll(':host(:not([data-brand])),\n', '').replace(/\/\* Its mark \(0051\)\. \*\/\n:where\(:root, :host\) \{\n {2}--ir-brands: "[^"]*";\n\}\n/, '');
  if (brandsBefore.includes(':host(:not([data-brand]))') || brandsBefore.includes('--ir-brands')) throw new Error('Could not write the brand stylesheet as it was before 0051.');
  const brandBBefore = olderBrands(brandsBefore, { '--radius-control': '12px', '--color-action': 'var(--palette-magenta)', '--space-4': '12px' });

  const open = async (html: string, run: (page: import('playwright').Page) => Promise<void>): Promise<Seen> => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const said: string[] = [];
    try {
      page.on('console', message => (message.type() === 'error' || message.type() === 'warning') && said.push(message.text()));
      page.on('pageerror', error => said.push(error.message));
      await page.setContent(html);
      await run(page);
      await page.waitForFunction(() => Reflect.get(window, 'drawn') === true, undefined, { timeout: 30_000 });
      const errors = ((await page.evaluate(() => Reflect.get(window, 'partsErrors'))) ?? []) as string[];
      const off = await page.evaluate(() => [...document.querySelectorAll('style')].filter(one => one.sheet?.disabled === true).map(one => one.id));
      return { measure: await page.evaluate(MEASURE), errors, said, off };
    } finally {
      await page.close();
    }
  };

  /** Before 0051: the sheets as `<style>` elements, drawn by the page as it was. */
  const before = (sheets: readonly Sheet[], remove?: string, shadow?: { brand: string | null; adopt: readonly string[] }): Promise<Seen> =>
    open(documentFor(sheets), async page => {
      if (shadow !== undefined) await page.evaluate(SHADOW_PART, shadow);
      await page.addScriptTag({ content: script, type: 'module' });
      if (remove !== undefined) {
        await page.waitForFunction(() => Reflect.get(window, 'drawn') === true, undefined, { timeout: 30_000 });
        await page.evaluate(id => document.getElementById(id)?.remove(), remove);
        // Measured once the page has settled again without the sheet, not after a set time.
        await page.evaluate(() => (Reflect.get(window, 'whenStill') as () => Promise<void>)());
      }
    });

  const SHEETS = { whole, fewer, older, brands, brandB };
  /** With the fix: each part mounts through the runtime. */
  const after = (mode: PartsPlan['mode'], steps: readonly PartStep[]): Promise<Seen> =>
    open(documentFor([]), async page => {
      const plan: PartsPlan = { mode, sheets: SHEETS, steps };
      await page.evaluate(given => Reflect.set(window, 'partsPlan', given), plan);
      await page.addScriptTag({ content: planScript, type: 'module' });
    });

  const A = { mount: 'A', css: 'whole', brands: 'brands' } as const;
  const B = { mount: 'B' } as const;
  interface Case {
    readonly name: string;
    /** What is held: both parts, or only part B (part A is gone). */
    readonly held: 'both' | 'B';
    readonly before: () => Promise<Seen>;
    readonly after: readonly PartStep[];
    /** What development mode must say when part B mounts. */
    readonly refused?: readonly string[];
  }
  const blocksSheet = (id: string, css: string): Sheet => ({ id, css });
  const cases: Case[] = [
    { name: 'fewer-last', held: 'both', before: () => before([blocksSheet('part-a', whole), blocksSheet('part-b', fewer), blocksSheet('brands', brandsBefore)]), after: [A, { add: 'fewer' }, B], refused: ['a second copy of the blocks stylesheet'] },
    { name: 'fewer-first', held: 'both', before: () => before([blocksSheet('part-b', fewer), blocksSheet('part-a', whole), blocksSheet('brands', brandsBefore)]), after: [{ add: 'fewer' }, A, B] },
    {
      name: 'older-last',
      held: 'both',
      before: () => before([blocksSheet('part-a', whole), blocksSheet('older', older), blocksSheet('brands', brandsBefore)]),
      after: [A, { add: 'older' }, B],
      refused: ['from another release', `release ${OLDER_RELEASE}`, `release ${RELEASE_VERSION}`],
    },
    { name: 'part-gone', held: 'B', before: () => before([blocksSheet('part-a', whole), blocksSheet('part-b', fewer), blocksSheet('brands', brandsBefore)], 'part-a'), after: [A, B, { dispose: 'A' }] },
    { name: 'brand-fight', held: 'both', before: () => before([blocksSheet('part-a', whole), blocksSheet('brands', brandsBefore), blocksSheet('brand-b', brandBBefore)]), after: [A, { add: 'brandB' }, B], refused: ['a second brand stylesheet'] },
  ];
  const shadowCases = [
    { name: 'shadow-part', brand: 'a', after: [{ ...A, shadow: true, brand: 'a' }] as PartStep[] },
    { name: 'shadow-part, no data-brand on the host', brand: null, after: [{ ...A, shadow: true, brand: null }] as PartStep[] },
  ];

  const lines: string[] = [];
  const failures: string[] = [];
  const reference = await after('production', [A, B]);
  const aboutSheets = (said: readonly string[]): string[] => said.filter(text => /stylesheet|InRegisterAi: this element/.test(text));
  if (reference.errors.length > 0 || aboutSheets(reference.said).length > 0) failures.push(`reference: one sheet on the page said something: ${[...reference.errors, ...aboutSheets(reference.said)].join(' | ')}`);
  const total = Object.keys(reference.measure).length;
  lines.push(`part A's copy: ${utilityCount(whole)} utilities; part B's copy: ${utilityCount(fewer)} utilities; ${total} block boxes across both parts`);
  const describe = (name: string, held: Record<string, string>, seen: Record<string, string>): { line: string; boxes: string[] } => {
    const { boxes, properties } = changes(held, seen);
    const top = [...properties].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([property, count]) => `${property} x${count}`).join(', ');
    const byPart = ['A', 'B'].map(part => `${boxes.filter(box => box.startsWith(`part ${part} `)).length} in part ${part}`).join(', ');
    return { line: `${name}: ${boxes.length} of ${Object.keys(held).length} boxes changed (${byPart})${top === '' ? '' : `; most changed: ${top}`}`, boxes };
  };

  const warnings: string[] = [];
  for (const one of cases) {
    const held = one.held === 'B' ? only(reference.measure, 'B') : reference.measure;
    const was = await one.before();
    lines.push(`before ${describe(one.name, held, was.measure).line}`);
    const clean = one.after.filter(step => !('add' in step));
    const now = await after('production', clean);
    const fixed = describe(one.name, held, now.measure);
    lines.push(`after  ${fixed.line}`);
    for (const box of fixed.boxes.slice(0, 3)) lines.push(`    ${one.name}: ${box}`);
    for (const box of fixed.boxes.slice(0, 10)) failures.push(`${one.name}: ${box}`);
    if (now.errors.length > 0 || aboutSheets(now.said).length > 0) failures.push(`${one.name}: the fixed page said something: ${[...now.errors, ...aboutSheets(now.said)].join(' | ')}`);
    if (clean.length !== one.after.length) {
      const stray = await after('production', one.after);
      const left = describe(one.name, held, stray.measure);
      const told = stray.said.filter(text => /second copy|another release|second brand stylesheet/.test(text));
      lines.push(`       ${one.name} in production with the stray copy: ${left.line.slice(left.line.indexOf(': ') + 2)}; ${told.length} warning${told.length === 1 ? '' : 's'}; copy ${stray.off.length === 0 ? 'left on' : `switched off (${stray.off.join(', ')})`}`);
      if (stray.errors.length > 0) failures.push(`${one.name}: production must keep drawing, but a mount threw: ${stray.errors.join(' | ')}`);
      if (told.length === 0) failures.push(`${one.name}: production must warn about the stray copy, and said nothing`);
      if (stray.off.length > 0) failures.push(`${one.name}: production must only warn, and leave the stray copy on; it switched off ${stray.off.join(', ')}`);
      warnings.push(...stray.said);
    }
    if (one.refused !== undefined) {
      const dev = await after('development', one.after);
      const refusal = dev.errors.find(error => error.startsWith('{"mount":"B"'));
      const missing = one.refused.filter(words => refusal === undefined || !refusal.includes(words));
      lines.push(`       ${one.name} in development: ${refusal === undefined ? 'not refused' : `refused: ${refusal.slice(refusal.indexOf(': ') + 2).split('\n')[0]}`}`);
      if (missing.length > 0) failures.push(`${one.name}: development must refuse part B's mount with ${missing.map(words => JSON.stringify(words)).join(', ')}; it said ${refusal === undefined ? 'nothing' : JSON.stringify(refusal)}`);
    }
  }

  // Part A in a shadow root, the page itself carrying no sheet. Only part A is held: part B was never mounted.
  const partA = only(reference.measure, 'A');
  const atProperty = (whole.match(/@property /g) ?? []).length;
  for (const one of shadowCases) {
    const was = await before([], undefined, { brand: one.brand, adopt: [whole, brandsBefore] });
    lines.push(`before ${describe(one.name, partA, was.measure).line}`);
    const now = await after('production', one.after);
    const fixed = describe(one.name, partA, now.measure);
    const registered = ['translate', 'rotate', 'scale', 'box-shadow', 'background-image', 'transform'].map(name => `${name} x${fixed.boxes.filter(box => box.includes(`: ${name} `) || box.includes(`; ${name} `)).length}`).join(', ');
    lines.push(`after  ${fixed.line}; read @property names (${atProperty} in the sheet): ${registered}`);
    for (const box of fixed.boxes.slice(0, 3)) lines.push(`    ${one.name}: ${box}`);
    for (const box of fixed.boxes.slice(0, 10)) failures.push(`${one.name}: ${box}`);
    if (now.errors.length > 0 || aboutSheets(now.said).length > 0) failures.push(`${one.name}: a shadow part with one sheet said something: ${[...now.errors, ...aboutSheets(now.said)].join(' | ')}`);
  }

  const warned = warnings.filter(text => /second copy|another release|second brand stylesheet/.test(text));
  lines.push(`second-copy warning in production: ${warned.length === 0 ? 'none said in the console' : `${warned.length} said, the first: ${warned[0]?.split('\n')[0] ?? ''}`}`);
  if (warned.length === 0) failures.push('no warning about a second copy of the blocks stylesheet in production');
  return { lines, failures };
}
