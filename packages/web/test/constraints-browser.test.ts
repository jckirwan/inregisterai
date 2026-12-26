/** Constraints in a real browser (0125): where focus goes, what is said on the field, and in which language. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-constraints-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;
const errors: string[] = [];

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'constraints-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  server = Bun.serve({
    port: 0,
    fetch: request =>
      new URL(request.url).pathname === '/app.js'
        ? new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } })
        : new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Constraints</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } }),
  });
  browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(language: string): Promise<Page> {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}/?lang=${language}`);
  await page.waitForSelector('ir-page input[name="email"]', { timeout: 30_000 });
  return page;
}

const focused = (page: Page): Promise<{ name: string; says: string; invalid: boolean }> =>
  page.evaluate(() => {
    const input = document.activeElement as HTMLInputElement;
    return { name: input.name, says: input.validationMessage, invalid: input.matches(':invalid') };
  });
const submit = (page: Page): Promise<void> => page.locator('ir-page ir-form button').click();
const sent = (page: Page): Promise<number> => page.evaluate(() => (Reflect.get(window, 'test') as { sent(): unknown[] }).sent().length);

describe('constraints in a real browser', () => {
  test('a refused field has the focus and says why, and the next try is judged afresh', async () => {
    const page = await open('en');
    await submit(page);
    expect(await focused(page)).toEqual({ name: 'name', says: 'Tell us your name.', invalid: true });
    expect(await sent(page)).toBe(0);
    await page.fill('input[name="name"]', 'Ada');
    await page.fill('input[name="company"]', 'Analytical Engines');
    await page.fill('input[name="email"]', 'ada@example.com');
    await submit(page);
    await page.waitForFunction(() => (Reflect.get(window, 'test') as { sent(): unknown[] }).sent().length === 1, undefined, { timeout: 5000 });
    await page.close();
  }, 30_000);

  test('a field-error on the page shows the words, is tied to the field and is announced once', async () => {
    const page = await open('en');
    await page.evaluate(() => {
      const input = document.querySelector('ir-page input[name="name"]') as HTMLInputElement;
      const note = document.createElement('ir-field-error');
      note.setAttribute('for', input.id);
      input.closest('ir-text-field')?.after(note);
    });
    await submit(page);
    const read = (): Promise<unknown> =>
      page.evaluate(() => {
        const input = document.activeElement as HTMLInputElement;
        const note = document.querySelector('ir-field-error p') as HTMLElement;
        return { name: input.name, invalid: input.getAttribute('aria-invalid'), described: (input.getAttribute('aria-describedby') ?? '').split(' ').includes(note.id), words: note.textContent, seen: note.getBoundingClientRect().height > 0, role: note.getAttribute('role') };
      });
    expect(await read()).toEqual({ name: 'name', invalid: 'true', described: true, words: 'Tell us your name.', seen: true, role: null });
    // The field's description, as a screen reader gets it.
    const session = await page.context().newCDPSession(page);
    const { nodes } = (await session.send('Accessibility.getFullAXTree')) as { nodes: { role?: { value: string }; description?: { value: string }; focused?: unknown; properties?: { name: string; value: { value: unknown } }[] }[] };
    const focusedNode = nodes.find(node => node.role?.value === 'textbox' && node.properties?.some(one => one.name === 'focused' && one.value.value === true));
    expect(focusedNode?.description?.value).toBe('Tell us your name.');
    await page.keyboard.type('Ada');
    expect(await read()).toEqual({ name: 'name', invalid: null, described: true, words: '', seen: false, role: 'alert' });
    await page.close();
  }, 30_000);

  test('the words follow the reader\'s language', async () => {
    const page = await open('fr');
    await submit(page);
    expect(await focused(page)).toEqual({ name: 'name', says: 'Indiquez votre nom.', invalid: true });
    await page.close();
    expect(errors).toEqual([]);
  }, 30_000);
});
