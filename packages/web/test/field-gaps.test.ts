import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The field looks of issue 375, in Chromium. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'field-gaps-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'field-gaps-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Fields</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

describe('a switch whose label is not seen', () => {
  test('is named by it and draws only the switch', async () => {
    const page = await open();
    await expect(page.getByRole('switch', { name: 'Notify Ada' }).count()).resolves.toBe(1);
    const words = await page.$eval('#quiet-switch span', element => element.getBoundingClientRect().width);
    expect(words).toBeLessThanOrEqual(1);
    await page.close();
  });
});

const mark = (page: Page, selector: string): Promise<string> => page.$eval(selector, element => {
  const span = element.querySelector('[data-ir-required]');
  return span === null ? 'no span' : getComputedStyle(span, '::after').content;
});

describe('the mark on a required field', () => {
  test('is drawn only when the brand asks, and is never part of the name', async () => {
    const page = await open();
    expect(await mark(page, '#needed label')).toBe('none');
    await page.evaluate(() => document.documentElement.style.setProperty('--ir-required-mark', '"*"'));
    for (const id of ['#needed label', '#terms label', '#named label']) expect(await mark(page, id), id).toBe('"*"');
    expect(await mark(page, '#optional label')).toBe('no span');
    await expect(page.getByRole('textbox', { name: 'Email', exact: true }).count()).resolves.toBe(1);
    await expect(page.getByRole('checkbox', { name: 'Accept the terms', exact: true }).count()).resolves.toBe(1);
    await page.close();
  });
});

/** Whether a label is up on the edge of its control: its middle is above the control's text. */
const raised = (page: Page, label: string, control: string): Promise<boolean> =>
  page.evaluate(([label, control]) => {
    const a = document.querySelector(label!)!.getBoundingClientRect();
    const b = document.querySelector(control!)!.getBoundingClientRect();
    return a.top + a.height / 2 < b.top + b.height / 4;
  }, [label, control]);

describe('a select with its label inside', () => {
  test('rests while nothing is picked and rises with a value', async () => {
    const page = await open();
    expect(await raised(page, '#unpicked label', '#unpicked select')).toBe(false);
    expect(await raised(page, '#picked label', '#picked select')).toBe(true);
    expect(await raised(page, '#plain label', '#plain select')).toBe(true);
    await page.selectOption('#unpicked select', 'nz');
    await page.locator('#unpicked select').blur();
    expect(await raised(page, '#unpicked label', '#unpicked select')).toBe(true);
    await expect(page.getByRole('combobox', { name: 'Country', exact: true }).count()).resolves.toBe(1);
    await page.close();
  });

  test('the two stack looks place a name on a button', async () => {
    const page = await open();
    expect(await raised(page, '#resting-stack-name > *', '#resting-stack button')).toBe(false);
    expect(await raised(page, '#raised-stack-name > *', '#raised-stack button')).toBe(true);
    const words = (id: string): Promise<string> => page.$eval(`#${id} button span`, element => getComputedStyle(element).opacity);
    expect(await words('resting-stack')).toBe('0');
    expect(await words('raised-stack')).toBe('1');
    await page.close();
  });
});
