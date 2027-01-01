/**
 * In a real browser: a rich text editor on a drawn page is typed in, a part prints when another composition asks, an item is
 * dragged to a place that says it is held over, an edit is saved back onto its item, and a rule holds across two inputs.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { laneStateBundle } from './dom/lane-state-def.ts';

const out = mkdtempSync(join(tmpdir(), 'ir-lane-state-'));
let server: ReturnType<typeof Bun.serve>;
let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'lane-state-entry.ts'), '--target=browser', '--splitting', `--outdir=${out}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const bundle = JSON.stringify(laneStateBundle());
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === '/bundle') return new Response(bundle, { headers: { 'content-type': 'application/json' } });
      if (path.endsWith('.js')) return new Response(Bun.file(join(out, path.slice(1))), { headers: { 'content-type': 'text/javascript' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Lane</title></head><body><script type="module" src="/lane-state-entry.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
  page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('ir-page [role="textbox"][contenteditable="true"]', { timeout: 30_000 });
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

describe('a drawn page', () => {
  test('its rich text editor is typed in, and sets words below the line', async () => {
    const box = page.getByRole('textbox', { name: 'Body' });
    await box.click();
    await page.keyboard.type('H2');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.getByRole('button', { name: 'Below' }).click();
    expect(await box.locator('sub').textContent()).toBe('2');
  }, 30_000);

  test('a button in one composition prints a part of another, and nothing else', async () => {
    await page.evaluate(() => {
      const seen: string[] = [];
      Reflect.set(window, 'printed', seen);
      window.print = () => void seen.push([...document.querySelectorAll('[data-ir-print="part"]')].map(part => part.textContent).join());
    });
    await page.getByRole('button', { name: 'Print' }).click();
    await page.waitForFunction(() => (Reflect.get(window, 'printed') as string[]).length === 1);
    expect(await page.evaluate(() => Reflect.get(window, 'printed'))).toEqual(['Orders table']);
  }, 30_000);

  test('an item dragged to another list is said to be held over it, and lands', async () => {
    const from = (await page.getByText('Apple').boundingBox())!;
    const to = (await page.getByText('basket', { exact: true }).boundingBox())!;
    await page.mouse.move(from.x + 3, from.y + 3);
    await page.mouse.down();
    await page.mouse.move(to.x + 3, to.y + 3, { steps: 5 });
    await page.getByText('Drop here').waitFor();
    await page.mouse.up();
    await page.getByText('Drop here').waitFor({ state: 'detached' });
    expect(await page.locator('ir-stack', { hasText: /^basketApple$/ }).count()).toBe(1);
  }, 30_000);

  test('an edit is saved back onto its item, and the rest of it stays', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Moved 2026-03-11T14:00 Kept').waitFor();
    expect(await page.getByRole('form', { name: 'Lane' }).count()).toBe(1);
  }, 30_000);

  test('an end before its start is refused on the end', async () => {
    await page.getByRole('textbox', { name: 'From' }).fill('2026-03-09');
    await page.getByRole('textbox', { name: 'Until' }).fill('2026-03-08');
    await page.getByRole('button', { name: 'Go' }).click();
    await page.waitForFunction(() => (document.activeElement as HTMLInputElement).validationMessage !== '');
    expect(await page.evaluate(() => [(document.activeElement as HTMLInputElement).name, (document.activeElement as HTMLInputElement).validationMessage])).toEqual(['until', 'Pick a day on or after the start.']);
    expect(errors).toEqual([]);
  }, 30_000);
});
