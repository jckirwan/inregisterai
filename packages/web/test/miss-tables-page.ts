import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { expandCardComposition, expandNode } from '../../definition/src/shorthand.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/**
 * A page for the table tests in Chromium, drawn with `drawPage` and `ir-atoms.css` as a site draws it. Recipes are read from
 * their folders and added to the sample definition, and the nodes a test draws are written in the definition's shorthand.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

export interface Drawn {
  open(composition: readonly object[], recipes?: readonly string[], options?: { readonly width?: number; readonly dir?: 'rtl'; readonly holder?: object; readonly cards?: readonly Record<string, unknown>[] }): Promise<Page>;
  readonly errors: string[];
  close(): Promise<void>;
}

export async function drawing(): Promise<Drawn> {
  const out = mkdtempSync(join(tmpdir(), 'miss-tables-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'miss-tables-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  const server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript; charset=utf-8' } });
      if (url.pathname.startsWith('/assets/')) return new Response(Bun.file(join(ROOT, 'generated', 'web', url.pathname)));
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Tables</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><main></main><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  const browser: Browser = await chromium.launch();
  const errors: string[] = [];

  /** A recipe's cards, or those of one folder of cards, as the registry holds them. */
  const cardsOf = (recipe: string): readonly Record<string, unknown>[] => {
    const folder = join(ROOT, 'recipes', recipe, 'blocks');
    return readdirSync(folder).map(file => JSON.parse(readFileSync(join(folder, file), 'utf8')) as Record<string, unknown>);
  };

  return {
    errors,
    async open(composition, recipes = [], options = {}) {
      const written = [...recipes.flatMap(cardsOf), ...(options.cards ?? [])];
      if (options.holder !== undefined) written.push({ name: 'holder-block', level: 'block', kind: 'composition', purpose: 'Holds the state.', ...options.holder, composition });
      const index = { ...definition.entries } as Record<string, unknown>;
      for (const card of written) index[card['name'] as string] = card;
      const problems: string[] = [];
      const entries: Record<string, unknown> = {};
      for (const card of written) entries[card['name'] as string] = expandCardComposition(card as never, index as never, problems);
      const nodes = (options.holder === undefined ? composition : [{ 'holder-block': {} }]).map(node => expandNode(node as never, { ...index, ...entries } as never, problems));
      if (problems.length > 0) throw new Error(problems.join('\n'));
      const page = await browser.newPage({ viewport: { width: options.width ?? 1000, height: 700 }, reducedMotion: 'reduce' });
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', said => void (said.type() === 'warning' || said.type() === 'error' ? errors.push(said.text()) : undefined));
      await page.goto(`http://localhost:${server.port}/`);
      await page.waitForSelector('body[data-ready]', { state: 'attached' });
      if (options.dir !== undefined) await page.evaluate(dir => document.documentElement.setAttribute('dir', dir), options.dir);
      await page.evaluate(([nodes, entries]) => (window as unknown as { draw: (n: unknown, e: unknown) => void }).draw(nodes, entries), [nodes, entries] as const);
      await page.waitForTimeout(250);
      return page;
    },
    async close() {
      await browser.close();
      server.stop(true);
      rmSync(out, { recursive: true, force: true });
    },
  };
}
