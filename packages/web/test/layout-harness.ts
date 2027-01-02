import { afterAll, beforeAll, setDefaultTimeout } from 'bun:test';
import { cpSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/**
 * Draws one page in Chromium as a site does, through `drawPage` with `ir-atoms.css`. The page is written in the shorthand and
 * may place any recipe: the sample definition, which registers them, is copied, loaded and checked as a site's is.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

export interface Drawn {
  readonly page: Page;
  /** What the check says about the page and its recipes, as `code: message`. */
  readonly problems: readonly string[];
}

export function layoutHarness(): { open(composition: readonly object[], options?: { brand?: Readonly<Record<string, string>>; width?: number; height?: number; rtl?: boolean; motion?: boolean; touch?: boolean; cards?: readonly { name: string }[] }): Promise<Drawn>; errors: string[] } {
  let browser: Browser;
  let server: ReturnType<typeof Bun.serve>;
  let out: string;
  const errors: string[] = [];

  setDefaultTimeout(60_000);

  beforeAll(async () => {
    out = mkdtempSync(join(tmpdir(), 'layout-'));
    const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'layout-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
    if (built.exitCode !== 0) throw new Error(built.stderr.toString());
    const definition = loadDefinition(join(ROOT, 'definition'));
    const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
    server = Bun.serve({
      port: 0,
      fetch: request => {
        const url = new URL(request.url);
        if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript; charset=utf-8' } });
        if (url.pathname.startsWith('/assets/')) return new Response(Bun.file(join(ROOT, 'generated', 'web', url.pathname)));
        const sheet = sheets[url.pathname];
        if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
        return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Layout</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body><main></main><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
      },
    });
    browser = await chromium.launch();
  }, 180_000);

  afterAll(async () => {
    await browser?.close();
    server?.stop(true);
    rmSync(out, { recursive: true, force: true });
  });

  return {
    errors,
    async open(composition, options = {}) {
      // The sample definition names its recipes and registered blocks beside itself, so those sit beside the copy too.
      const beside = mkdtempSync(join(tmpdir(), 'layout-def-'));
      const copy = join(beside, 'definition');
      cpSync(join(ROOT, 'definition'), copy, { recursive: true });
      for (const folder of ['recipes', 'registered', 'packages']) symlinkSync(join(ROOT, folder), join(beside, folder));
      for (const card of options.cards ?? []) writeFileSync(join(copy, 'compositions', `${card.name}.json`), JSON.stringify(card));
      writeFileSync(join(copy, 'pages', 'layout-page.json'), JSON.stringify({ name: 'layout-page', level: 'page', route: '/layout', purpose: 'Test page.', frame: 'plain', composition }));
      const definition = loadDefinition(copy);
      // Settings of brand a for this page alone, which the check reads and the stylesheet is written from.
      if (options.brand !== undefined) {
        Object.assign(definition.brands['a'] as Record<string, string>, options.brand);
        // The sample's dark side (0130) is made for the sample's own settings.
        delete (definition as { sides?: unknown }).sides;
      }
      const problems = check(definition).map(one => `${one.code}: ${one.message}`);
      rmSync(beside, { recursive: true, force: true });
      const page = await (await browser.newContext({ ...(options.touch === true ? { hasTouch: true, isMobile: true } : {}), viewport: { width: options.width ?? 1200, height: options.height ?? 800 }, reducedMotion: options.motion === true ? 'no-preference' : 'reduce' })).newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', said => void (said.type() === 'warning' || said.type() === 'error' ? errors.push(said.text()) : undefined));
      await page.goto(`http://localhost:${server.port}/`);
      await page.waitForSelector('body[data-ready]', { state: 'attached' });
      if (options.brand !== undefined) await page.addStyleTag({ content: brandStylesheet(definition) });
      await page.evaluate(sent => (window as unknown as { draw: (d: unknown) => void }).draw(sent), definition as never);
      // The page is drawn in its language's direction, so a right to left one is turned after.
      if (options.rtl === true) await page.evaluate(() => { for (const one of [document.documentElement, ...document.querySelectorAll('[dir]')]) one.setAttribute('dir', 'rtl'); });
      await page.waitForTimeout(200);
      return { page, problems };
    },
  };
}
