/** Pages drawn with `drawPage` under `ir-atoms.css`, as a site has them, served for one test file in Chromium. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { chromium } from '../../../../tools/browser/playwright.ts';
import { brandStylesheet } from '../../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../../release/src/css.ts';

const root = resolve(import.meta.dir, '..', '..', '..', '..');

export interface DrawnCases {
  readonly errors: readonly string[];
  open(name: string, options?: { readonly brand?: string; readonly dir?: 'ltr' | 'rtl'; readonly width?: number; readonly height?: number }): Promise<Page>;
  close(): Promise<void>;
}

export async function drawnCases(entry: string, cases: Record<string, unknown>): Promise<DrawnCases> {
  const out = mkdtempSync(join(tmpdir(), 'ir-drawn-'));
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, entry)], outdir: out, target: 'browser', define: { CASES: JSON.stringify(cases), 'process.env.NODE_ENV': '"development"' } });
  if (!built.success) throw new Error(built.logs.join('\n'));
  const definition = loadDefinition(join(root, 'definition'));
  const css = await blocksStylesheet(join(root, 'packages', 'web', 'src'), blockElementNames(definition), []);
  const brands = brandStylesheet(definition);
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      if (url.pathname.endsWith('.js')) return new Response(Bun.file(join(out, url.pathname.slice(1))), { headers: { 'content-type': 'text/javascript' } });
      if (url.pathname === '/atoms.css') return new Response(css, { headers: { 'content-type': 'text/css' } });
      if (url.pathname === '/brands.css') return new Response(brands, { headers: { 'content-type': 'text/css' } });
      const dir = url.searchParams.get('dir') ?? 'ltr';
      return new Response(`<!doctype html><html lang="en" dir="${dir}" data-brand="${url.searchParams.get('brand') ?? 'a'}"><head><meta charset="utf-8"><title>Drawn</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body style="margin:0;background:var(--color-surface)"><script type="module" src="/${entry.replace(/\.ts$/, '.js')}"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  const browser: Browser = await chromium.launch();
  const errors: string[] = [];
  return {
    errors,
    async open(name, { brand = 'a', dir = 'ltr', width = 1232, height = 800 } = {}) {
      const page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })).newPage();
      page.setDefaultTimeout(8000);
      page.on('pageerror', error => errors.push(`${name}: ${error.message}`));
      page.on('console', message => ['error', 'warning'].includes(message.type()) && errors.push(`${name}: ${message.text().slice(0, 300)}`));
      await page.goto(`http://localhost:${server.port}/?case=${name}&brand=${brand}&dir=${dir}`);
      await page.waitForSelector('body[data-ready]', { state: 'attached' }).catch(() => {
        throw new Error(errors.join('\n') || 'The page did not draw.');
      });
      await page.waitForTimeout(100);
      return page;
    },
    async close() {
      await browser.close();
      server.stop(true);
      rmSync(out, { recursive: true, force: true });
    },
  };
}
