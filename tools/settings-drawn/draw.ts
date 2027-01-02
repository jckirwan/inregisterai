/**
 * Draws every atom with and without each of its settings in Chromium and says which settings change nothing.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import type { BlockCard, Schema } from '../../packages/definition/src/index.ts';
import { brandStylesheet } from '../../packages/generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../packages/release/src/css.ts';
import { chromium } from '../browser/playwright.ts';
import { CASES } from './cases.ts';
import type { AtomCase, Context, Node } from './cases.ts';

const ROOT = join(import.meta.dir, '..', '..');
const definition = loadDefinition(join(ROOT, 'definition'));
// Some rules are written only where a composition asks for them (0270), so the sheet is made as if one did.
const asking = { ...definition, entries: { ...definition.entries, 'drawn-asks': { name: 'drawn-asks', level: 'block', kind: 'composition', file: 'compositions/drawn-asks.json', purpose: 'Asks.', composition: [{ use: 'button', props: { ownlook: true } }, { use: 'overlay', props: { bare: true } }, { use: 'checkbox', props: { chosenwash: 'plain' } }] } } } as unknown as typeof definition;

export const ATOMS: readonly BlockCard[] = Object.values(definition.entries)
  .filter(card => card.level === 'atom' && card.kind === 'coded')
  .sort((a, b) => a.name.localeCompare(b.name));

/** The atoms of one part of `of`. Dealt in turn, so the parts take about as long as each other. */
export const part = (at: number, of: number): readonly BlockCard[] => ATOMS.filter((_card, index) => index % of === at - 1);

export interface Dead {
  readonly atom: string;
  readonly setting: string;
  readonly tried: readonly unknown[];
}

// The same wall clock on every machine, whatever zone the tool is run in.
const NOW = new Date('2026-06-01T09:30:00Z');
const STILL = '*,*::before,*::after{transition:none!important;animation-play-state:paused!important;animation-delay:0s!important;caret-color:transparent!important}body{margin:0}';

export async function opened(): Promise<{ page(width: number): Promise<Page>; close(): Promise<void> }> {
  const out = mkdtempSync(join(tmpdir(), 'settings-drawn-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="production"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const atoms = await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Readonly<Record<string, string>> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(asking) };
  const server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (pathname === '/shown.svg') return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3" width="4" height="3"><rect width="4" height="3"/></svg>', { headers: { 'content-type': 'image/svg+xml' } });
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Settings</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>${STILL}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  let browser: Browser | undefined = await chromium.launch();
  const pages = new Map<number, Page>();
  return {
    async page(width) {
      let page = pages.get(width);
      if (page === undefined) {
        page = await (browser as Browser).newPage({ viewport: { width, height: 700 }, timezoneId: 'UTC', locale: 'en-US' });
        // No other site is asked for anything: a frame or a picture elsewhere stays empty.
        // A picture at never.png is never answered, as on a slow connection.
        await page.route('**/*', route => (route.request().url().endsWith('/never.png') ? undefined : new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.fulfill({ status: 200, body: '' })));
        await page.clock.install({ time: NOW });
        await page.goto(`http://localhost:${server.port}/`);
        await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
        pages.set(width, page);
      }
      return page;
    },
    async close() {
      await browser?.close();
      browser = undefined;
      server.stop(true);
      rmSync(out, { recursive: true, force: true });
    },
  };
}

type Rules = NonNullable<BlockCard['together']>;

/** The values tried for a setting, until one of them changes what is drawn. */
function valuesFor(card: BlockCard, name: string): unknown[] {
  const schema = (card.props?.properties ?? {})[name] as (Schema & { format?: string }) | undefined;
  if (schema === undefined) return ['The label and more', 'Other words'];
  if (schema.format === 'image') return ['landscape', 'portrait'];
  if (schema.format === 'icon') return ['close', 'next'];
  if (schema.format === 'address') return ['https://example.org/', '/somewhere'];
  if (schema.enum !== undefined) return [...schema.enum].reverse();
  if (schema.type === 'boolean') return [true, false];
  if (schema.type === 'number' || schema.type === 'integer') return [2, 7, 40];
  return ['Words', 'Other words'];
}

/** Adds what a setting needs, as its card says, so it is tried in a use the check accepts. */
function companions(card: BlockCard, name: string, value: unknown, props: Record<string, unknown>, text: Record<string, unknown>, depth = 0): void {
  if (depth > 3) return;
  const words = card.text ?? {};
  for (const rule of (card.together ?? []) as Rules) {
    const [on, wanted] = typeof rule.if === 'string' ? [rule.if, undefined] : (Object.entries(rule.if)[0] as [string, unknown]);
    if (on !== name) continue;
    if (wanted !== undefined && !(Array.isArray(wanted) ? wanted : [wanted]).map(String).includes(String(value))) continue;
    if (rule.needs !== undefined) {
      const needs = Array.isArray(rule.needs) ? rule.needs : [rule.needs];
      const met = needs.some(one => {
        const [need, values] = typeof one === 'string' ? [one, undefined] : (Object.entries(one)[0] as [string, unknown]);
        const given = props[need] ?? text[need];
        return given !== undefined && (values === undefined || (Array.isArray(values) ? values : [values]).map(String).includes(String(given)));
      });
      if (met) continue;
      const first = needs[0] as string | Record<string, unknown>;
      const [need, values] = typeof first === 'string' ? [first, undefined] : (Object.entries(first)[0] as [string, unknown]);
      const given = values === undefined ? valuesFor(card, need)[0] : Array.isArray(values) ? values[0] : values;
      if (Object.hasOwn(words, need) && !Object.hasOwn(card.props?.properties ?? {}, need)) text[need] = 'Needed words';
      else props[need] = given;
      companions(card, need, given, props, text, depth + 1);
    }
  }
}

/** Takes off the base what the setting being tried is refused beside. */
function withoutFights(card: BlockCard, name: string, value: unknown, props: Record<string, unknown>, text: Record<string, unknown>): void {
  for (const rule of (card.together ?? []) as Rules) {
    if (rule.refuses === undefined) continue;
    const sides = [rule.if, rule.refuses].map(one => (typeof one === 'string' ? [one, undefined] : (Object.entries(one)[0] as [string, unknown])));
    sides.forEach(([side, wanted], at) => {
      const [other, otherValues] = sides[1 - at] as [string, unknown];
      if (side !== name || (wanted !== undefined && !(Array.isArray(wanted) ? wanted : [wanted]).map(String).includes(String(value)))) return;
      const given = props[other] ?? text[other];
      if (given !== undefined && (otherValues === undefined || (Array.isArray(otherValues) ? otherValues : [otherValues]).map(String).includes(String(given)))) {
        delete props[other];
        delete text[other];
      }
    });
  }
}

/** A key set to nothing is taken off, so a context can drop what the base gives. */
const given = (all: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined));

const merged = (base: Context, more: Context): Context => ({
  ...base,
  ...more,
  props: given({ ...base.props, ...more.props }),
  text: { ...base.text, ...more.text },
  slots: { ...base.slots, ...more.slots },
});

const CONTENT_SLOTS = ['body', 'items', 'content', 'fill', 'cells', 'headers', 'names', 'values', 'options'];

const words = (said: string): Node => ({ use: 'text', text: { text: said } });

/** The use of an atom in one context, as the composition of a page. */
function composed(card: BlockCard, context: Context, props: Record<string, unknown>, text: Record<string, unknown>): Node[] {
  const slots: Record<string, Node[]> = {};
  // The slots that are the block's own content. A slot for something beside it, such as a field's start, is filled by a context.
  for (const slot of card.slots ?? []) if (CONTENT_SLOTS.includes(slot)) slots[slot] = [words(`${slot} one`), words(`${slot} two is longer than one`)];
  const node: Node = { use: card.name, props, text, slots: { ...slots, ...context.slots }, ...context.node };
  return context.wrap === undefined ? [node] : context.wrap(node);
}

async function draw(page: Page, composition: Node[], context: Context, brand: string, slow: boolean): Promise<void> {
  await page.mouse.move(0, 699);
  // Every drawing is made at the same time of day, however many were drawn before it.
  await page.clock.setSystemTime(NOW);
  await page.evaluate(
    ([nodes, rtl, brand, set]) => {
      // The brand's own figures first: a block may read one as it draws.
      const sheet = document.getElementById('brand-set') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'brand-set' }));
      sheet.textContent = set;
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      (Reflect.get(window, 'draw') as (nodes: unknown, brand: string) => void)(nodes, brand);
    },
    [composition, context.rtl === true, brand, context.brandSets === undefined ? '' : `[data-brand][data-brand][data-brand]{${context.brandSets.replaceAll(';', ' !important;')} !important}`] as const,
  );
  await settle(page, slow);
  if (context.act !== undefined) {
    await context.act(page);
    await settle(page, slow);
  }
}

/** Lets what is drawn a turn later be drawn. The page's clock is still, so it is moved on by hand. */
async function settle(page: Page, slow: boolean): Promise<void> {
  await page.clock.runFor(1000);
  if (!slow) return;
  await page.waitForTimeout(60);
  await page.clock.runFor(100);
}

/** Every setting of these atoms that changes nothing where it is tried. */
export async function deadSettings(open: Awaited<ReturnType<typeof opened>>, atoms: readonly BlockCard[], only?: string): Promise<Dead[]> {
  const dead: Dead[] = [];
  for (const card of atoms) {
    const of: AtomCase = CASES[card.name] ?? {};
    const required: Record<string, unknown> = {};
    for (const name of card.props?.required ?? []) required[name] = valuesFor(card, name)[0];
    const said: Record<string, unknown> = {};
    for (const [name, slot] of Object.entries(card.text ?? {})) if (slot.required === true) said[name] = `The ${name}`;
    const base = merged({ props: required, text: said }, of.base ?? {});
    const settings = [...Object.keys(card.props?.properties ?? {}), ...Object.keys(card.text ?? {}).filter(name => card.text?.[name]?.required !== true)];
    const baselines = new Set<string>();
    for (const setting of settings) {
      if (only !== undefined && setting !== only) continue;
      if (of.unseen?.[setting] !== undefined) continue;
      // Why something is off is said only while it is off.
      const off: Context = setting === 'reason' && card.props?.properties?.['disabled'] !== undefined ? { props: { disabled: true } } : {};
      const contexts = [of.when?.[setting] ?? {}].flat().map(more => merged(merged(base, off), more));
      let live = false;
      const tried: unknown[] = [];
      const isWord = Object.hasOwn(card.text ?? {}, setting) && !Object.hasOwn(card.props?.properties ?? {}, setting);
      // A step may be the same as its default in one brand and not in another, so each brand is asked before it is called dead.
      for (const brand of definition.manifest.brands) {
        for (const context of contexts) {
          for (const value of context.values ?? valuesFor(card, setting)) {
            if (brand === definition.manifest.defaultBrand) tried.push(value);
            const props = { ...context.props };
            const text = { ...context.text };
            delete props[setting];
            delete text[setting];
            withoutFights(card, setting, value, props, text);
            companions(card, setting, value, props, text);
            const page = await open.page(context.width ?? 900);
            const key = `${brand}:${context.width ?? 900}:${context.rtl === true}:${JSON.stringify(composed(card, context, props, text))}:${String(context.act)}:${String(context.wrap)}:${context.brandSets ?? ''}`;
            if (!baselines.has(key)) {
              for (const name of ['a', 'b']) {
                await draw(page, composed(card, context, props, text), context, brand, of.slow === true);
                await page.evaluate(([kept]) => (Reflect.get(window, 'keep') as (name: string, setting: string) => void)(`${kept}`, ''), [`${name}${key}`] as const);
              }
              baselines.add(key);
            }
            if (isWord) text[setting] = value;
            else props[setting] = value;
            await draw(page, composed(card, context, props, text), context, brand, of.slow === true);
            live = await page.evaluate(([a, b, name]) => (Reflect.get(window, 'differs') as (a: string, b: string, setting: string) => boolean)(a, b, name), [`a${key}`, `b${key}`, setting] as const);
            if (live) break;
          }
          if (live) break;
        }
        if (live) break;
      }
      if (!live) dead.push({ atom: card.name, setting, tried });
    }
  }
  return dead;
}
