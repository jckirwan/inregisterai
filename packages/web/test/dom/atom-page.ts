/** A page in Chromium with the atoms, their stylesheet and the sample's brands, served for one test file. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { chromium } from '../../../../tools/browser/playwright.ts';
import { brandStylesheet } from '../../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../../release/src/css.ts';

const root = resolve(import.meta.dir, '..', '..', '..', '..');

export interface AtomPages {
  readonly errors: readonly string[];
  open(options?: { readonly brand?: string; readonly lang?: string; readonly width?: number }): Promise<Page>;
  close(): Promise<void>;
}

export async function atomPages(entry: string): Promise<AtomPages> {
  const out = mkdtempSync(join(tmpdir(), 'ir-atoms-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, entry), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(root, 'definition'));
  const atoms = await blocksStylesheet(join(root, 'packages', 'web', 'src'), blockElementNames(definition));
  const brands = brandStylesheet(definition);
  const script = readFileSync(join(out, 'app.js'), 'utf8');
  const server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(script, { headers: { 'content-type': 'text/javascript' } });
      if (url.pathname === '/atoms.css') return new Response(atoms, { headers: { 'content-type': 'text/css' } });
      if (url.pathname === '/brands.css') return new Response(brands, { headers: { 'content-type': 'text/css' } });
      const lang = url.searchParams.get('lang') ?? 'en';
      const brand = url.searchParams.get('brand') ?? 'a';
      return new Response(`<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-brand="${brand}"><head><meta charset="utf-8"><title>Atoms</title><link rel="stylesheet" href="/brands.css"><link rel="stylesheet" href="/atoms.css"></head><body style="margin:0;background:var(--color-surface)"><main style="padding:16px"></main><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  const browser: Browser = await chromium.launch();
  const errors: string[] = [];
  return {
    errors,
    async open({ brand = 'a', lang = 'en', width = 800 } = {}) {
      const page = await (await browser.newContext({ viewport: { width, height: 700 }, reducedMotion: 'reduce' })).newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => message.type() === 'error' && errors.push(message.text()));
      await page.goto(`http://localhost:${server.port}/?brand=${brand}&lang=${lang}`);
      await page.waitForFunction(() => Reflect.has(window, 'put'));
      return page;
    },
    async close() {
      await browser.close();
      server.stop(true);
      rmSync(out, { recursive: true, force: true });
    },
  };
}
