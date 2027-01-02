import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { INVERSE_SETTINGS } from './dark-area-settings.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const DARK = 'rgb(16, 20, 24)';
const LIGHT = 'rgb(247, 247, 245)';

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'chosen-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'chosen-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(SOURCE, blockElementNames(definition), []);
  const dark = structuredClone(definition);
  Object.assign(dark.brands['a'] ?? {}, { '--chosen-surface': '#101418', '--chosen-text': '#f7f7f5', '--chosen-line': '#101418' });
  const sheets: Record<string, string> = { '/unset.css': brandStylesheet(definition), '/set.css': brandStylesheet(dark), '/atoms.css': atoms };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brand = url.searchParams.get('set') === null ? 'unset' : 'set';
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Chosen</title><link rel="stylesheet" href="/${brand}.css"><link rel="stylesheet" href="/atoms.css"><style>ir-term-list{width:40rem}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(query: string): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/${query}`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

const style = (page: Page, selector: string, property: string): Promise<string> => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);

/** What each chosen thing draws: its words, fill and edge. */
async function chosen(page: Page): Promise<Record<string, string>> {
  const of = {
    pressedWords: ['#pressed button span', 'color'],
    pressedFill: ['#pressed button', 'background-color'],
    pressedEdge: ['#pressed button', 'border-top-color'],
    restWords: ['#rest button span', 'color'],
    segmentWords: ['#segments ir-radio:first-child label span', 'color'],
    segmentFill: ['#segments ir-radio:first-child label', 'background-color'],
    segmentEdge: ['#segments ir-radio:first-child label', 'box-shadow'],
    otherSegmentWords: ['#segments ir-radio:last-child label span', 'color'],
    cardWords: ['#card > ir-text p', 'color'],
    cardQuiet: ['#card > ir-text:nth-of-type(2) p', 'color'],
    cardFill: ['#card', 'background-color'],
    cardEdge: ['#card', 'border-top-color'],
    cardButtonWords: ['#card button', 'color'],
    cardButtonFill: ['#card button', 'background-color'],
    cardTickFill: ['#card input', 'background-color'],
    plainWords: ['#plain p', 'color'],
  } as const;
  const seen: Record<string, string> = {};
  for (const [name, [selector, property]] of Object.entries(of)) seen[name] = await style(page, selector, property);
  return seen;
}

describe('the colours of a chosen control (#360)', () => {
  test('unset, a chosen control takes the words, fill and edge it had', async () => {
    const seen = await chosen(await open(''));
    expect(seen['pressedWords']).toBe(seen['restWords'] ?? '');
    expect(seen['segmentWords']).toBe(seen['otherSegmentWords'] ?? '');
    expect(seen['cardWords']).toBe(seen['plainWords'] ?? '');
    expect(seen['cardQuiet']).not.toBe(seen['cardWords']);
    expect([seen['pressedFill'], seen['segmentFill'], seen['cardFill']]).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)', 'rgb(255, 255, 255)']);
  }, 30_000);

  test('set, a pressed toggle, a chosen segment and a picked card are dark with light words and a matching edge', async () => {
    const seen = await chosen(await open('?set'));
    for (const name of ['pressedWords', 'segmentWords', 'cardWords', 'cardQuiet']) expect([name, seen[name]]).toEqual([name, LIGHT]);
    for (const name of ['pressedFill', 'pressedEdge', 'segmentFill', 'cardFill', 'cardEdge']) expect([name, seen[name]]).toEqual([name, DARK]);
    expect(seen['segmentEdge']).toContain(DARK);
    // What is not chosen is left alone.
    expect(seen['restWords']).not.toBe(LIGHT);
    expect(seen['otherSegmentWords']).not.toBe(LIGHT);
    expect(seen['plainWords']).not.toBe(LIGHT);
    // A button with no fill of its own inside the card is still read: not light words on a light fill.
    expect(seen['cardButtonWords']).not.toBe(seen['cardButtonFill']);
  }, 30_000);

  test('a picked card swaps the settings an inverse panel swaps', async () => {
    const styles = await Bun.file(join(SOURCE, 'styles.css')).text();
    // The card's element takes both: the words' colours every chosen control shares, and what only a card needs.
    expect(await Bun.file(join(SOURCE, 'blocks', 'card.ts')).text()).toContain('ir:ir-chosen-words ir:ir-chosen-card');
    const utility = ['ir-chosen-words', 'ir-chosen-card'].map(name => {
      const start = styles.indexOf(`@utility ${name} {`);
      return styles.slice(start, styles.indexOf('\n@utility ', start + 1));
    }).join('\n');
    // These stay the brand's own: the pick box keeps its colours, and the rest are a panel's alone. A filled field takes
  // the card's own fill (--ir-chosen-fill, in field.ts) before --field-filled-surface. An inverse panel gives the disabled grey back.
    const kept = ['--card-top-color', '--pick-surface', '--pick-line', '--button-surface', '--button-text', '--button-border-color', '--chosen-surface', '--chosen-text', '--chosen-line', '--ir-area-ring', '--ir-area-words', '--ir-area-fill', '--ir-under', '--field-filled-surface', '--focus-ring-softness', '--color-disabled', ...Object.keys(INVERSE_SETTINGS).filter(one => /^--(?:button-quiet|nav-current|side-link)-/.test(one))];
    for (const name of Object.keys(INVERSE_SETTINGS).filter(one => !kept.includes(one))) expect([name, utility.includes(`  ${name}: var(`) || utility.includes(`  ${name}: initial;`)]).toEqual([name, true]);
  });

  test('inside an inverse panel a chosen control is drawn in the panel\'s pair, not the chosen one', async () => {
    const page = await open('?set');
    expect(await style(page, '#inverse button span', 'color')).not.toBe(LIGHT);
    expect(await style(page, '#inverse button', 'background-color')).not.toBe(DARK);
  }, 30_000);
});

describe('a list of terms can put each name above its value (#360)', () => {
  const places = async (page: Page, id: string) => page.$eval(`#${id}`, list => [...list.children].map(child => ({ role: child.getAttribute('role'), x: child.getBoundingClientRect().x, y: child.getBoundingClientRect().y })));

  test('beside is the default on a wide list, and above stacks them with the same roles', async () => {
    const page = await open('');
    const [name, value] = await places(page, 'beside');
    expect(value?.x).toBeGreaterThan(name?.x ?? 0);
    const [top, under] = await places(page, 'above');
    expect(under?.x).toBe(top?.x ?? -1);
    expect(under?.y).toBeGreaterThan(top?.y ?? 0);
    expect([top?.role, under?.role]).toEqual(['term', 'definition']);
  }, 30_000);
});
