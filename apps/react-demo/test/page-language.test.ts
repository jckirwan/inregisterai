import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';

/** The site writes the document's language and direction only when they change (issue 441): the same `lang` again styles the whole page anew. */
setDefaultTimeout(60_000);

let browser: Browser;
let site: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const out = mkdtempSync(join(tmpdir(), 'page-language-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'page-language-entry.tsx'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { cwd: join(import.meta.dir, '..'), stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const app = readFileSync(join(out, 'app.js'), 'utf8');
  rmSync(out, { recursive: true, force: true });
  // The site's own page, as its build starts from.
  const shell = readFileSync(join(import.meta.dir, '..', 'index.html'), 'utf8').replace('<%= headTags %>', '').replace('</body>', '<script type="module" src="/app.js"></script></body>');
  site = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === '/app.js') return new Response(app, { headers: { 'content-type': 'text/javascript' } });
      return pathname === '/' ? new Response(shell, { headers: { 'content-type': 'text/html' } }) : new Response('', { status: 404 });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  site?.stop(true);
});

test('drawing a page writes neither, and another language writes only the language', async () => {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', problem => void errors.push(problem.message));
  await page.goto(`http://localhost:${site.port}/`);
  await page.waitForSelector('[data-ir-page]:not([data-ir-drawing]) h1', { state: 'attached', timeout: 10_000 }).catch(() => {
    throw new Error(`The page was not drawn: ${errors.join('; ')}`);
  });
  const written = (): Promise<(string | null)[]> => page.evaluate(() => Reflect.get(window, 'written') as (string | null)[]);
  expect(await written()).toEqual([]);
  await page.selectOption('select[name=language]', 'fr');
  await page.waitForFunction(() => document.documentElement.lang === 'fr');
  expect(await written()).toEqual(['lang']);
  await page.close();
});
