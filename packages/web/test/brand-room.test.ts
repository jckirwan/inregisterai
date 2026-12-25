import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Room and lines a brand sets where today's look is the default (#375), in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const PAGE = '<ir-table id="plain" caption="Plans"><span data-ir-slot="headers">Name</span><span data-ir-slot="cells">One</span></ir-table><ir-region id="side" kind="navigation" look="side" label="Menu"><ir-link to="/a" label="Reports" icon="house"></ir-link></ir-region><ir-stack id="stack" gap="2 lg:6"><ir-text text="One"></ir-text><ir-text text="Two"></ir-text></ir-stack>';

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'brand-room-'));
  const entry = join(out, 'entry.ts');
  writeFileSync(entry, `import { defineBlocks } from '${join(SOURCE, 'index.ts')}';\ndefineBlocks();\ndocument.body.innerHTML = ${JSON.stringify(PAGE)};\ndocument.body.dataset['ready'] = '';\n`);
  const built = Bun.spawnSync(['bun', 'build', entry, '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const set = (settings: Record<string, string>): Definition => {
    const changed = structuredClone(definition);
    Object.assign(changed.brands['a']!, settings);
    return changed;
  };
  const sheets: Record<string, string> = {
    '/today.css': brandStylesheet(definition),
    '/set.css': brandStylesheet(set({ '--table-head-line-width': '1px', '--side-item-room': '16px' })),
    '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []),
  };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Room</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${url.searchParams.get('brand')}.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(brand: 'today' | 'set', width = 1280): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  await page.waitForSelector('th');
  return page;
}

const style = (page: Page, selector: string, property: string): Promise<string> => page.locator(selector).first().evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

describe('the line under a table head', () => {
  test('is as thick as --table-head-line-width, the tier edge width unless a brand sets it', async () => {
    const today = await open('today');
    expect(await style(today, '#plain th', 'border-bottom-width')).toBe('2px');
    const set = await open('set');
    expect(await style(set, '#plain th', 'border-bottom-width')).toBe('1px');
    await today.close();
    await set.close();
  });
});

describe('the room inside an item of a side navigation', () => {
  const start = (page: Page): Promise<number> => page.locator('#side a').evaluate(link => (link.firstElementChild as Element).getBoundingClientRect().left - link.getBoundingClientRect().left);
  test('is --side-item-room, the step 2 it always was unless a brand sets it', async () => {
    const today = await open('today');
    expect(await start(today)).toBe(8);
    const set = await open('set');
    expect(await start(set)).toBe(16);
    await today.close();
    await set.close();
  });
});

describe('the gap of a stack', () => {
  test('takes a step for each screen size', async () => {
    const narrow = await open('today', 600);
    const wide = await open('today', 1280);
    const step = (page: Page, name: string): Promise<string> => page.evaluate(one => {
      const probe = document.body.appendChild(document.createElement('div'));
      probe.style.width = `var(${one})`;
      const width = getComputedStyle(probe).width;
      probe.remove();
      return width;
    }, name);
    expect(await style(narrow, '#stack', 'row-gap')).toBe(await step(narrow, '--space-2'));
    expect(await style(wide, '#stack', 'row-gap')).toBe(await step(wide, '--space-6'));
    await narrow.close();
    await wide.close();
  });
});
