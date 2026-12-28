import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { SOURCE_LIVE } from '../../service/src/cli.ts';
import type { Live } from '../../service/src/live.ts';
import { Registry } from '../../service/src/registry.ts';
import { startLiveFor } from '../../service/src/serve.ts';
import { layerRootSettings } from '../src/brand-layer.ts';

/** A page follows a registry's brand, and nothing else (0099), in Chromium, with a `style-src` that allows nothing inline. */
setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const sample = loadDefinition(join(ROOT, 'definition'));
const COPIED = layerRootSettings(brandStylesheet(sample));
/** `web/brands.css` as `generate` writes it: no layer. */
const WRITTEN = brandStylesheet(sample);
const sheet = (colour: string): string => {
  const changed = structuredClone(sample);
  Object.assign(changed.brands['a']!, { '--color-action': colour });
  Object.assign(changed.sharedTokens, { '--scroll-max': '300px' });
  return brandStylesheet(changed);
};

let browser: Browser;
let site: ReturnType<typeof Bun.serve>;
let fake: ReturnType<typeof Bun.serve>;
let out: string;
let opened = 0;
let live: Live | undefined;
let copy: string | undefined;
const sockets = new Set<Bun.ServerWebSocket<unknown>>();
let first = '';
const send = (value: unknown): void => {
  for (const socket of sockets) socket.send(JSON.stringify({ v: 1, type: 'state', key: 'brands', version: 1, value }));
};

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'follow-brand-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'follow-brand-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  fake = Bun.serve({
    port: 0,
    fetch: (request, server) => (server.upgrade(request, { data: undefined }) ? undefined : new Response('', { status: 404 })),
    websocket: {
      open: socket => void (opened++, sockets.add(socket)),
      message: socket => void socket.send(JSON.stringify({ v: 1, type: 'state', key: 'brands', version: 1, value: first })),
      close: socket => void sockets.delete(socket),
    },
  });
  const files: Record<string, [string, string]> = {
    '/brands.css': [COPIED, 'text/css'],
    '/written.css': [WRITTEN, 'text/css'],
    // A copy built before the brand had a dark side.
    '/plain.css': [brandStylesheet({ ...sample, sides: {} }), 'text/css'],
    // As a bundler joins it with the site's own, and as a stylesheet imports it.
    '/bundle.css': [`:root { --color-action: #333333; }\n${WRITTEN}\n:root { --scroll-max: 99px; }\np { color: var(--color-action) }`, 'text/css'],
    '/import.css': ["@import url('/written.css');", 'text/css'],
    // The site's own name for a setting the brand also sets, and its own use of the brand.
    '/site.css': [':root{--scroll-max:99px}p{color:var(--color-action)}', 'text/css'],
  };
  site = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname: path, search } = new URL(request.url);
      if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const file = files[path];
      if (file !== undefined) return new Response(file[0], { headers: { 'content-type': file[1] } });
      const csp = search === '?old' ? "script-src 'self'" : "default-src 'self'; style-src 'self'; connect-src ws: http:";
      const first = search === '?bare' ? '' : `<link rel="stylesheet" href="/${search.startsWith('?copy=') ? search.slice(6) : 'brands.css'}">`;
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Brand</title>${first}<link rel="stylesheet" href="/site.css"></head><body><p>Words</p><script type="module" src="/app.js"></script></body></html>`, {
        headers: { 'content-type': 'text/html', 'content-security-policy': csp },
      });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  site?.stop(true);
  fake?.stop(true);
  await live?.close();
  for (const folder of [out, copy]) if (folder !== undefined) rmSync(folder, { recursive: true, force: true });
});

async function open(query = ''): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('console', message => void (message.type() === 'error' || message.type() === 'warning' ? errors.push(message.text()) : undefined));
  page.on('pageerror', problem => void errors.push(problem.message));
  await page.goto(`http://localhost:${site.port}/${query}`);
  await page.waitForFunction(() => 'followBrand' in window);
  return { page, errors };
}

const colourOf = (page: Page): Promise<string> => page.evaluate(() => getComputedStyle(document.querySelector('p')!).color);
const becomes = (page: Page, colour: string): Promise<unknown> => page.waitForFunction(want => getComputedStyle(document.querySelector('p')!).color === want, colour);
const follow = (page: Page, url: string): Promise<void> =>
  page.evaluate(url => {
    const w = window as any;
    w.seen = [];
    w.stop = w.followBrand(url, { onBrand: (read: (name: string) => string | undefined) => w.seen.push([read('--color-action'), read('--font-body'), read('--not-there') ?? null]) });
  }, url);

describe('followBrand', () => {
  test('a brand\'s dark side follows too: brought, changed and taken away, in a copy with no layer (0130)', async () => {
    const { sides: _sides, ...rest } = sample;
    const plain = brandStylesheet(rest as typeof sample);
    const darker = structuredClone(sample);
    Object.assign(darker.sides!.dark!['a']!, { '--color-action': '#C0FFC0' });
    for (const [copied, sent] of [['bare-copy', sheet('#ff0000')], ['written', brandStylesheet(darker)]] as const) {
      first = sent;
      const { page, errors } = await open(copied === 'written' ? '?copy=written.css' : '?copy=plain.css');
      await page.emulateMedia({ colorScheme: 'dark' });
      const before = await colourOf(page);
      await follow(page, `http://localhost:${fake.port}/?${copied}`);
      await becomes(page, copied === 'written' ? 'rgb(192, 255, 192)' : 'rgb(225, 227, 230)');
      // The side is taken away: the reader who prefers dark sees the light brand.
      send(plain);
      await becomes(page, 'rgb(36, 71, 249)');
      await page.evaluate(() => (window as any).stop());
      expect(await colourOf(page)).toBe(before);
      expect(errors).toEqual([]);
      await page.close();
    }
  });

  test('a more contrast side follows too, in a copy with no layer, and goes when it is taken away (0130)', async () => {
    const { sides: _sides, ...rest } = sample;
    const stronger = structuredClone(sample);
    Object.assign(stronger.sides!['more-contrast']!['a']!, { '--color-action': '#330066' });
    first = brandStylesheet(stronger);
    const { page, errors } = await open('?copy=plain.css');
    await page.emulateMedia({ contrast: 'more', colorScheme: 'light' });
    const before = await colourOf(page);
    await follow(page, `http://localhost:${fake.port}/?more`);
    await becomes(page, 'rgb(51, 0, 102)');
    send(brandStylesheet(rest as typeof sample));
    await becomes(page, 'rgb(36, 71, 249)');
    await page.evaluate(() => (window as any).stop());
    expect(await colourOf(page)).toBe(before);
    expect(errors).toEqual([]);
    await page.close();
  });

  test('the live brand wins over the copied one, a site setting stays the site\'s, and a bad value changes nothing', async () => {
    first = sheet('#ff0000');
    const { page, errors } = await open();
    const before = await colourOf(page);
    await follow(page, `http://localhost:${fake.port}`);
    await becomes(page, 'rgb(255, 0, 0)');
    const [action, font, missing] = (await page.evaluate(() => (window as any).seen[0])) as [string, string, null];
    expect([action.toLowerCase(), missing]).toEqual(['#ff0000', null]);
    expect(font.length).toBeGreaterThan(0);
    // The registry says --scroll-max is 300px at :root, in the layer: the site's own 99px wins.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--scroll-max'))).toBe('99px');

    // The other load order: the copied sheet arrives after the live one.
    await page.evaluate(() => new Promise(done => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/brands.css?again', onload: done, onerror: done }))));
    expect(await colourOf(page)).toBe('rgb(255, 0, 0)');

    for (const bad of ['', 'p{color:blue}', sheet('#00ff00').slice(0, 4000), 42]) send(bad);
    await page.waitForTimeout(200);
    expect(await colourOf(page)).toBe('rgb(255, 0, 0)');
    send(sheet('#00ff00'));
    await becomes(page, 'rgb(0, 255, 0)');
    expect(await page.evaluate(() => (window as any).seen.length)).toBe(2);
    expect(await page.evaluate(() => [document.adoptedStyleSheets.length, document.querySelectorAll('style').length])).toEqual([1, 0]);

    await page.evaluate(() => (window as any).stop());
    expect(await colourOf(page)).toBe(before);
    expect(await page.evaluate(() => document.adoptedStyleSheets.length)).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });

  for (const [how, query] of [['linked', 'written.css'], ['bundled with the site\'s own', 'bundle.css'], ['imported', 'import.css']] as const) {
    test(`a copy written in no layer follows too: ${how}`, async () => {
      first = sheet('#ff0000');
      const { page, errors } = await open(`?copy=${query}`);
      const before = await colourOf(page);
      await follow(page, `http://localhost:${fake.port}`);
      await becomes(page, 'rgb(255, 0, 0)');
      // The site's own name for a setting is still the site's.
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--scroll-max'))).toBe('99px');
      send(sheet('#00ff00'));
      await becomes(page, 'rgb(0, 255, 0)');
      await page.evaluate(() => (window as any).stop());
      expect(await colourOf(page)).toBe(before);
      expect(errors).toEqual([]);
      await page.close();
    });
  }

  test('a copy that arrives after the change, or is installed by script, follows too', async () => {
    first = sheet('#ff0000');
    const { page, errors } = await open('?bare');
    await follow(page, `http://localhost:${fake.port}`);
    await becomes(page, 'rgb(255, 0, 0)');
    await page.evaluate(() => new Promise(done => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/written.css', onload: done }))));
    await becomes(page, 'rgb(255, 0, 0)');
    await page.evaluate(() => document.head.querySelector('link[href="/written.css"]')!.remove());
    await page.evaluate(written => (window as any).installBlocksStylesheet({ css: ':root{--ir-release:"x"}', brands: written, mode: 'production' }), WRITTEN);
    expect(await colourOf(page)).toBe('rgb(255, 0, 0)');
    expect(errors.filter(text => !text.includes('release x'))).toEqual([]);
    await page.close();
  });

  test('two calls share one connection and one sheet, and the atoms\' runtime takes it for no second copy', async () => {
    first = sheet('#ff0000');
    const { page, errors } = await open('?bare');
    const had = opened;
    const url = `http://localhost:${fake.port}`;
    await follow(page, url);
    await page.evaluate(url => {
      const w = window as any;
      // As React strict mode does: on, off, on.
      w.followBrand(url)();
      w.late = 0;
      w.second = w.followBrand(url, { onBrand: () => w.late++ });
    }, url);
    await becomes(page, 'rgb(255, 0, 0)');
    expect(opened - had).toBe(1);
    // In development a second brand stylesheet throws. The live one is none, and it stays after a sheet installed since.
    await page.evaluate(copied => {
      const w = window as any;
      w.installBlocksStylesheet({ css: ':root{--ir-release:"x"}', brands: copied, mode: 'production' });
      w.checkStylesheets('development');
    }, COPIED);
    expect(await colourOf(page)).toBe('rgb(255, 0, 0)');
    await page.evaluate(() => (window as any).stop());
    send(sheet('#00ff00'));
    await becomes(page, 'rgb(0, 255, 0)');
    expect(await page.evaluate(() => [(window as any).late, (window as any).seen.length, document.adoptedStyleSheets.filter(one => [...one.cssRules].some(rule => rule.cssText.includes('#00ff00') || rule.cssText.includes('0, 255, 0'))).length])).toEqual([2, 1, 1]);
    expect(errors.filter(text => !text.includes('release x'))).toEqual([]);
    await page.close();
  });

  test('a browser without constructed sheets gets one style element of its own', async () => {
    first = sheet('#ff0000');
    const { page, errors } = await open('?old');
    await page.evaluate(() => void delete (CSSStyleSheet.prototype as { replaceSync?: unknown }).replaceSync);
    await follow(page, `http://localhost:${fake.port}`);
    await becomes(page, 'rgb(255, 0, 0)');
    send(sheet('#00ff00'));
    await becomes(page, 'rgb(0, 255, 0)');
    expect(await page.evaluate(() => document.querySelectorAll('style[data-ir-live]').length)).toBe(1);
    await page.evaluate(() => (window as any).stop());
    expect(await page.evaluate(() => document.querySelectorAll('style').length)).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });

  test('a MUI theme takes only what changed since the migration, in its light scheme', async () => {
    // What the brand said at migration is what the registry says first: nothing to lay over.
    first = sheet('#ff0000');
    const { page, errors } = await open('?bare');
    await page.evaluate(url => {
      const w = window as any;
      w.laid = [];
      w.followMuiBrand(url, { '--site-mui-palette-primary-main': '#ff0000', '--site-mui-shape-borderRadius': '8px' }, (theme: any, over: any) => ({ ...theme, over }), (lay: unknown) => w.laid.push(lay));
    }, `http://localhost:${fake.port}`);
    const marked = (colour: string): string => sheet(colour).replace(/\n:where\(:root, :host\) \{/, `\n:root { --site-mui-palette-primary-main: ${colour}; --site-mui-shape-borderRadius: 8px; }$&`);
    send(marked('#ff0000'));
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => (window as any).laid.length)).toBe(0);
    send(marked('oklch(0.6 0.2 140)'));
    await page.waitForFunction(() => (window as any).laid.length === 1);
    const out = await page.evaluate(() => {
      const [lay] = (window as any).laid;
      const augmentColor = ({ color }: any) => ({ main: color.main, light: 'L', dark: 'D', contrastText: 'C' });
      const palette = { mode: 'light', primary: { main: '#ff0000' }, augmentColor };
      const plain = lay({ palette });
      const schemes = lay({ palette, colorSchemes: { light: { palette }, dark: { palette: { primary: { main: '#00f' } } } } });
      return [plain.over.palette.primary.dark, plain.over.palette.primary.main.startsWith('rgba('), schemes.colorSchemes.light.palette.primary.dark, schemes.colorSchemes.dark.palette.primary.main, lay({ palette: { ...palette, mode: 'dark' } }).over ?? null];
    });
    expect(out).toEqual(['D', true, 'D', '#00f', null]);
    send(marked('#ff0000'));
    await page.waitForFunction(() => (window as any).laid.length === 2);
    expect(await page.evaluate(() => (window as any).laid[1])).toBeNull();
    expect(errors).toEqual([]);
    await page.close();
  });

  test('a change accepted by a real registry reaches the page', async () => {
    // Inside the repository, so the cards' code still reaches the product.
    mkdirSync(join(ROOT, 'generated'), { recursive: true });
    copy = join(ROOT, 'generated', `test-brand-${crypto.randomUUID().slice(0, 8)}`);
    for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(copy, folder), { recursive: true });
    for (const [folder, from] of [[join(copy, 'definition', 'atoms'), '"../../packages/'], [join(copy, 'registered'), "'../../packages/"]] as const) {
      for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => /\.(json|ts)$/.test(name))) {
        const text = readFileSync(join(folder, file), 'utf8');
        if (text.includes(from)) writeFileSync(join(folder, file), text.replaceAll(from, `${from[0]}../../../../packages/`));
      }
    }
    const registry = new Registry(realpathSync(join(copy, 'definition')));
    live = await startLiveFor(registry, SOURCE_LIVE, {});
    const { page, errors } = await open();
    await follow(page, live.url);
    await page.waitForFunction(() => (window as any).seen.length === 1);
    const answer = registry.register({ brands: { a: { '--color-action': '#7a0a6e' } } }, { maintainer: true });
    expect(answer).toMatchObject({ accepted: true });
    await becomes(page, 'rgb(122, 10, 110)');
    expect(errors).toEqual([]);
    await page.close();
  });
});
