import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '../../../packages/definition/src/index.ts';
import type { Browser } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { brandStylesheet } from '../../../packages/generate/src/web.ts';

/**
 * A brand that arrives over `/live` is read by the site's theme picker once, in one style pass (#418). The site's own code
 * for following and for picking runs in Chromium, with a socket in the page that says what the test hands it.
 */
setDefaultTimeout(60_000);

const ROOT = join(import.meta.dir, '..', '..', '..');
const sample = loadDefinition(join(ROOT, 'definition'));
/** The same brands with brand A's dark side taken away, so the picker's answer changes. */
const { a: _dark, ...otherSides } = sample.sides?.dark ?? {};
const oneSided = brandStylesheet({ ...sample, sides: { ...sample.sides, dark: otherSides } } as typeof sample);

let browser: Browser;
let out: string;
let site: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'brand-reads-'));
  const built = Bun.spawnSync(
    ['bun', 'build', join(import.meta.dir, 'dom', 'brand-reads-entry.tsx'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'],
    { cwd: join(import.meta.dir, '..'), stdout: 'pipe', stderr: 'pipe' },
  );
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Brand</title><style>${brandStylesheet(sample)}</style></head><body><div id="root"></div>${'<p>Words</p>'.repeat(1200)}<script type="module" src="/app.js"></script></body></html>`;
  site = Bun.serve({
    port: 0,
    fetch: request =>
      new URL(request.url).pathname === '/app.js' ? new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } }) : new Response(html, { headers: { 'content-type': 'text/html' } }),
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  site?.stop(true);
  if (out !== undefined) rmSync(out, { recursive: true, force: true });
});

describe('the brands the site was built with, sent again as it connects (#445)', () => {
  test('are not put on the page, and a newer sheet is', async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${site.port}/`);
    await page.waitForSelector('select[name=scheme]');
    const send = (css: string): Promise<string | undefined> =>
      page.evaluate(async css => {
        (window as unknown as { sendBrands(css: string, way: string): void }).sendBrands(css, 'whole');
        await new Promise(resolve => setTimeout(resolve, 100));
        return document.getElementById('ir-live-brands')?.textContent ?? undefined;
      }, css);
    const built = brandStylesheet(sample);
    expect(await send(built)).toBeUndefined();
    expect(await send(oneSided)).toBe(oneSided);
    // Taken back in the registry: what is on the page is the newer one, so the first is put there again.
    expect(await send(built)).toBe(built);
    await page.close();
  });
});

describe('the theme picker and a live brand', () => {
  // A registry with parts, and an older one that sends the whole sheet: each raises the event from a place of its own.
  for (const way of ['parts', 'whole'] as const) {
    test(`reads a brand sent as ${way} in one forced style pass`, async () => {
      const page = await browser.newPage();
      const errors: string[] = [];
      page.on('pageerror', problem => void errors.push(problem.message));
      await page.goto(`http://localhost:${site.port}/`);
      await page.waitForSelector('select[name=scheme]', { timeout: 10_000 }).catch(() => {
        throw new Error(`The theme picker was not drawn: ${errors.join('; ')}`);
      });
      expect(await page.evaluate(() => document.querySelector<HTMLSelectElement>('select[name=scheme]')!.disabled)).toBe(false);

      const session = await page.context().newCDPSession(page);
      let forced = 0;
      session.on('Tracing.dataCollected', ({ value }) => {
        for (const event of value as { name: string; args?: { beginData?: { stackTrace?: unknown[] } } }[]) {
          // A pass that script asked for carries the script's stack. One the browser does for a frame has none.
          if (event.name === 'UpdateLayoutTree' && (event.args?.beginData?.stackTrace?.length ?? 0) > 0) forced += 1;
        }
      });
      await session.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.stack'] } });
      const events = await page.evaluate(
        async ({ css, way }) => {
          let raised = 0;
          document.addEventListener('ir-brand', () => void (raised += 1));
          (window as unknown as { sendBrands(css: string, way: string): void }).sendBrands(css, way);
          await new Promise(resolve => setTimeout(resolve, 300));
          return raised;
        },
        { css: oneSided, way },
      );
      const complete = new Promise<void>(resolve => session.once('Tracing.tracingComplete', () => resolve()));
      await session.send('Tracing.end');
      await complete;

      expect(events).toBe(1);
      // One read of both sides. How much that pass covers depends on whether a frame came first, so only the count is held.
      expect(forced).toBe(1);
      // And the picker took the answer: this brand now has one side.
      expect(await page.evaluate(() => [document.querySelector<HTMLSelectElement>('select[name=scheme]')!.disabled, document.querySelector<HTMLSelectElement>('select[name=scheme]')!.textContent])).toEqual([true, 'Always light']);
      expect(errors).toEqual([]);
      await page.close();
    });
  }
});
