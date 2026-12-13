/**
 * Several separately built parts on one page, each with its own copy of the blocks' stylesheet (#153). REPORT ONLY.
 *
 * A page made of parts built apart (micro-frontends, islands, widgets) can carry one compiled blocks stylesheet per part.
 * Every copy uses the same class names (`ir:flex`) in the same cascade layer (`inregister`), so for each class the copy that
 * loaded last wins. This reproduces that in a real browser, with two parts on one page:
 *
 *   part A   draws `atoms-page`, built with the release's whole blocks stylesheet
 *   part B   draws `home-page`, built by its own Tailwind with its own content globs, which read only a few block files,
 *            so its copy holds fewer classes
 *
 * and holds every box both parts draw to how it looks with one whole stylesheet on the page:
 *
 *   fewer-last    A's whole copy, then B's smaller copy loaded last
 *   fewer-first   B's smaller copy, then A's whole copy last (the control: expected to look the same as one copy)
 *   older-last    A's copy, then a copy of an older release loaded last. A stand-in: the same copy with two theme names
 *                 mapped to other settings, as a release that mapped them differently would be
 *   part-gone     both copies, then part A's copy taken out, as when part A unloads and part B stays. Part B's boxes are the
 *                 ones that matter: they drew right only because part A's whole copy was on the page
 *   brand-fight   one stylesheet, then part B's brand stylesheet for brand `a`, generated from an older definition, loaded last
 *   shadow-part   part A inside a shadow root on its own section, the blocks and brand stylesheets adopted there and none on
 *                 the page: what an isolated part looks like today, with `data-brand` on the host and with none. It shows
 *                 what does not cross the boundary: rules anchored on the document (`:root`, `html`, `body`) and `@property`
 *
 * Nothing warns about a second copy today, so the check also notes whether anything was said in the console.
 *
 * Today each case but the control is expected to change boxes. The lines are printed and the run stays green, until the
 * product fix (record 0051) lands. Set `IR_PARTS_STRICT=1` to make every changed box a failure, which is how the fix is proved.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import postcss from 'postcss';
import type { Browser } from 'playwright';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blockElementNames, blocksStylesheet, scopedToBlocks, withoutLayers } from '../../packages/release/src/css.ts';

const root = resolve(import.meta.dir, '..', '..');
const WEB_SOURCE = join(root, 'packages', 'web', 'src');

/** The files part B's own Tailwind reads: a few blocks and the page drawer, as a part's narrow content globs would. */
const PART_B_GLOBS = ['blocks/base.ts', 'blocks/button.ts', 'blocks/heading.ts', 'blocks/text.ts', 'blocks/stack.ts', 'blocks/row.ts', 'render/render-page.ts'];

/**
 * A part's own copy of the blocks' stylesheet, built the way the release builds it, but reading only `files` for class names
 * and with `theme` applied to the source first. This is what a part that compiles the blocks' CSS in its own build ends up with.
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

/** Brand `a`'s rule from a brand stylesheet, with some settings changed: what a part generated from an older definition carries. */
function olderBrandA(brands: string, changes: Readonly<Record<string, string>>): string {
  const out = postcss.root();
  postcss.parse(brands).walkRules(rule => {
    if (!rule.selectors.includes('[data-brand="a"]')) return;
    const copy = rule.clone();
    copy.walkDecls(decl => {
      const value = changes[decl.prop];
      if (value !== undefined) decl.value = value;
    });
    out.append(copy);
  });
  return out.toString();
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

interface Sheet {
  readonly id: string;
  readonly css: string;
}

function documentFor(sheets: readonly Sheet[]): string {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Two parts on one page</title>',
    ...sheets.map(sheet => `<style id="${sheet.id}">${sheet.css}</style>`),
    '</head><body>',
    // Each part is its own box with a fixed width, on brand `a`, as two parts mounted side by side on one host page.
    '<section data-part="A" data-brand="a" style="width: 1200px; contain: layout"><div data-draw="atoms-page"></div></section>',
    '<section data-part="B" data-brand="a" style="width: 1200px; contain: layout"><div data-draw="home-page"></div></section>',
    '</body></html>',
  ].join('\n');
}

/**
 * Moves part A into a shadow root on its section, as an isolated part would be, with the given stylesheets adopted: one
 * `CSSStyleSheet` each, shared, not copied. The section carries `data-brand` or, with `brand: null`, none.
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

/** Runs the reproduction. Returns the lines to print and, only when strict, the failures. */
export async function checkParts(browser: Browser, script: string): Promise<{ lines: string[]; failures: string[] }> {
  const definition = loadDefinition(join(root, 'definition'));
  const tags = blockElementNames(definition);
  const whole = await blocksStylesheet(WEB_SOURCE, tags, (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const fewer = await partStylesheet(tags, PART_B_GLOBS);
  // The theme maps a utility straight onto a setting (`@theme inline`), so remapping in the built copy is the same as an older theme.
  const older = whole.replaceAll('var(--space-4)', 'var(--space-3)').replaceAll('var(--radius-control)', 'var(--radius-card)');
  if (older === whole) throw new Error('Could not make the older copy: the theme names were not found in the blocks stylesheet.');
  const brands = readFileSync(join(root, 'generated', 'web', 'brands.css'), 'utf8');
  const brandB = olderBrandA(brands, { '--radius-control': '12px', '--color-action': 'var(--palette-magenta)', '--space-4': '12px' });
  if (brandB.length === 0) throw new Error('Could not find brand a in the brand stylesheet.');

  const said: string[] = [];
  const measure = async (sheets: readonly Sheet[], remove?: string, shadow?: { brand: string | null; adopt: readonly string[] }): Promise<Record<string, string>> => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    try {
      page.on('console', message => (message.type() === 'error' || message.type() === 'warning') && said.push(message.text()));
      await page.setContent(documentFor(sheets));
      if (shadow !== undefined) await page.evaluate(SHADOW_PART, shadow);
      await page.addScriptTag({ content: script, type: 'module' });
      await page.waitForFunction(() => Reflect.get(window, 'drawn') === true, undefined, { timeout: 30_000 });
      if (remove !== undefined) {
        await page.evaluate(id => document.getElementById(id)?.remove(), remove);
        await page.waitForTimeout(100);
      }
      return await page.evaluate(MEASURE);
    } finally {
      await page.close();
    }
  };

  const A: Sheet = { id: 'part-a', css: whole };
  const B: Sheet = { id: 'part-b', css: fewer };
  const brand: Sheet = { id: 'brands', css: brands };
  const reference = await measure([A, brand]);
  const cases: { name: string; expect: 'changes' | 'same'; seen: Record<string, string> }[] = [
    { name: 'fewer-last', expect: 'changes', seen: await measure([A, B, brand]) },
    { name: 'fewer-first', expect: 'same', seen: await measure([B, A, brand]) },
    { name: 'older-last', expect: 'changes', seen: await measure([A, { id: 'older', css: older }, brand]) },
    { name: 'part-gone', expect: 'changes', seen: await measure([A, B, brand], 'part-a') },
    { name: 'brand-fight', expect: 'changes', seen: await measure([A, brand, { id: 'brand-b', css: brandB }]) },
  ];
  // Part A in a shadow root, the page itself carrying no blocks stylesheet. Only part A is compared: part B has no sheet here.
  const partA = Object.fromEntries(Object.entries(reference).filter(([key]) => key.startsWith('part A ')));
  const shadowCases: { name: string; seen: Record<string, string> }[] = [
    { name: 'shadow-part', seen: await measure([], undefined, { brand: 'a', adopt: [whole, brands] }) },
    { name: 'shadow-part, no data-brand on the host', seen: await measure([], undefined, { brand: null, adopt: [whole, brands] }) },
  ];

  const strict = process.env['IR_PARTS_STRICT'] === '1';
  const lines = [`part A's copy: ${utilityCount(whole)} utilities; part B's copy: ${utilityCount(fewer)} utilities; ${Object.keys(reference).length} block boxes across both parts`];
  const failures: string[] = [];
  for (const one of cases) {
    const { boxes, properties } = changes(reference, one.seen);
    const top = [...properties].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([name, count]) => `${name} x${count}`).join(', ');
    const byPart = ['A', 'B'].map(part => `${boxes.filter(box => box.startsWith(`part ${part} `)).length} in part ${part}`).join(', ');
    const known = one.expect === 'changes' && boxes.length > 0 ? ' (known #153, report only)' : '';
    lines.push(`${one.name}: ${boxes.length} of ${Object.keys(reference).length} boxes changed (${byPart})${top === '' ? '' : `; most changed: ${top}`}${known}`);
    for (const box of boxes.slice(0, 3)) lines.push(`    ${one.name}: ${box}`);
    if (one.expect === 'same' && boxes.length > 0) lines.push(`    ${one.name}: the control changed, so the measure itself is unsteady`);
    if (one.expect === 'changes' && boxes.length === 0) lines.push(`    ${one.name}: no box changed. If the fix for #153 has landed, make this check strict.`);
    if (strict) for (const box of boxes.slice(0, 10)) failures.push(`${one.name}: ${box}`);
  }
  // Tailwind registers some of its own custom properties with `@property` (an initial value, a type). Inside a shadow root's
  // sheet those rules are not taken, so a utility that reads one with no fallback (`translate`, `rotate`, `box-shadow`,
  // gradients) draws nothing. The properties that read them are listed first.
  const atProperty = (whole.match(/@property /g) ?? []).length;
  for (const one of shadowCases) {
    const { boxes, properties } = changes(partA, one.seen);
    const top = [...properties].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([name, count]) => `${name} x${count}`).join(', ');
    const registered = ['translate', 'rotate', 'scale', 'box-shadow', 'background-image', 'transform'].map(name => `${name} x${properties.get(name) ?? 0}`).join(', ');
    lines.push(`${one.name}: ${boxes.length} of ${Object.keys(partA).length} part A boxes changed against the light page; most changed: ${top || 'none'}; read @property names (${atProperty} in the sheet): ${registered} (known #153, report only)`);
    for (const box of boxes.slice(0, 3)) lines.push(`    ${one.name}: ${box}`);
    if (strict) for (const box of boxes.slice(0, 10)) failures.push(`${one.name}: ${box}`);
  }
  const warned = said.filter(text => /stylesheet|second copy/i.test(text));
  lines.push(`second-copy warning: ${warned.length === 0 ? 'none said in the console (known #153, report only)' : warned[0]}`);
  if (strict && warned.length === 0) failures.push('no warning about a second copy of the blocks stylesheet');
  return { lines, failures };
}
