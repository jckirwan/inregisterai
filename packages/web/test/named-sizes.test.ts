import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Sizes one use names by a step (0206), measured in Chromium in the first sample brand. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'sizes-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'frames-and-sizes-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Sizes</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(html: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => document.body.dataset.ready !== undefined);
  await page.evaluate(drawn => (window as unknown as { draw: (html: string) => void }).draw(drawn), html);
  return page;
}

const measure = (page: Page, selector: string): Promise<{ width: number; height: number }> =>
  page.$eval(selector, element => {
    const { width, height } = element.getBoundingClientRect();
    return { width, height };
  });

describe('a named step for one use', () => {
  test('a step that starts with a digit sizes a card and a scroll box', async () => {
    const page = await open('<ir-card id="card" boxwidth="2xl"></ir-card><ir-scroll-box id="scroll" boxheight="3xl" label="Chats"></ir-scroll-box>');
    expect((await measure(page, '#card')).width).toBe(320);
    expect((await measure(page, '#scroll')).height).toBe(384);
    await page.close();
  });

  test('stacks, rows and framed icons take a box, and a card and a button a least width', async () => {
    const page = await open('<ir-stack id="stack" boxheight="md" boxwidth="lg"></ir-stack><ir-row id="row" boxheight="sm"></ir-row><ir-icon id="icon" name="info" framed="true" boxwidth="sm"></ir-icon><ir-button id="button" label="Go" leastwidth="lg"></ir-button>');
    expect(await measure(page, '#stack')).toEqual({ width: 192, height: 128 });
    expect((await measure(page, '#row')).height).toBe(64);
    expect(await measure(page, '#icon > span')).toEqual({ width: 64, height: 64 });
    expect((await measure(page, '#button button')).width).toBeGreaterThanOrEqual(192);
    await page.close();
  });

  test('an icon button at the small control size is the step each way', async () => {
    const page = await open('<ir-button id="close" label="Close" icon="close" iconframe="square" controlsize="small"></ir-button>');
    expect(await measure(page, '#close button')).toEqual({ width: 32, height: 32 });
    await page.close();
  });

  test('a select at the small control size is the step tall, and a title can be a rank 6 heading', async () => {
    const page = await open('<ir-select id="pick" name="pick" label="Pick" controlsize="small"></ir-select><ir-heading id="six" rank="6" text="Six"></ir-heading>');
    expect((await measure(page, '#pick select')).height).toBe(32);
    expect(await page.$('#six h6')).not.toBeNull();
    await page.close();
  });
});
