import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { generate } from '../../generate/src/index.ts';

/** A part shown by `when` or `each` that goes while it holds focus (issue 375), in Chromium, where removing it fires `blur`. */
const ROOT = join(import.meta.dir, '..', '..', '..');

const press = (label: string, on: unknown, more: object = {}) => ({ button: { label, 'on press': on, ...more } });
const shown = { set: { 'local.gone': true } };
const views = {
  'focus-bar-view': {
    local: { gone: { shape: 'boolean', start: false }, after: { shape: 'boolean', start: false } },
    composition: [
      {
        stack: {
          children: [
            press('Before', []),
            { bar: { stick: 'bottom', when: { '@local.gone': 'equals', to: false }, children: [{ tooltip: { text: 'Export them', children: [press('Export', [shown, { set: { 'local.after': true } }])] } }] } },
            press('Next', []),
            { text: { text: 'Done', when: '@local.after' } },
          ],
        },
      },
    ],
  },
  'focus-list-view': {
    local: { rows: { shape: ['string'], start: ['one', 'two', 'three'] } },
    composition: [{ stack: { children: [{ button: { each: '@local.rows', key: '@item', label: '@item', 'on press': { set: { 'local.rows': ['one', 'three'] } } } }] } }],
  },
  'focus-last-view': {
    local: { gone: { shape: 'boolean', start: false } },
    composition: [{ stack: { children: [press('Before', []), press('Close', shown, { when: { '@local.gone': 'equals', to: false } })] } }],
  },
};

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'focus-kept-'));
  const dir = join(out, 'definition');
  cpSync(join(ROOT, 'definition'), dir, { recursive: true });
  cpSync(join(ROOT, 'recipes', 'tooltip', 'blocks', 'tooltip.json'), join(dir, 'compositions', 'tooltip.json'));
  for (const [name, view] of Object.entries(views)) {
    writeFileSync(join(dir, 'compositions', `${name}.json`), JSON.stringify({ name, level: 'block', kind: 'composition', purpose: 'Test.', props: {}, text: {}, ...view }));
    const page = name.replace('-view', '-page');
    writeFileSync(join(dir, 'pages', `${page}.json`), JSON.stringify({ name: page, level: 'page', kind: 'composition', route: `/${page}`, purpose: 'Test.', composition: [{ [name]: {} }] }));
  }
  const bundle = generate(loadDefinition(dir)).find(file => file.path === 'web/definition.json')?.content as string;
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'focus-kept-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (pathname === '/definition.json') return new Response(bundle, { headers: { 'content-type': 'application/json' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Focus</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(name: string): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${server.port}/${name}`);
  await page.waitForSelector('body[data-ready]');
  return { page, errors };
}

const focused = (page: Page): Promise<string> => page.evaluate(() => (document.activeElement === document.body ? 'body' : (document.activeElement?.textContent?.trim() ?? '')));
const enter = async (page: Page, name: string): Promise<void> => {
  await page.getByRole('button', { name, exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
};

describe('a part that goes while it holds focus', () => {
  test('no error, the rest of the press happens, and focus goes to what comes next', async () => {
    const { page, errors } = await open('focus-bar-page');
    await enter(page, 'Export');
    expect(errors).toEqual([]);
    expect(await page.getByRole('button', { name: 'Export', exact: true }).count()).toBe(0);
    expect(await page.getByText('Done').count()).toBe(1);
    expect(await focused(page)).toBe('Next');
    await page.close();
  });

  test('an item taken out of a list gives focus to the next item', async () => {
    const { page, errors } = await open('focus-list-page');
    await enter(page, 'two');
    expect(errors).toEqual([]);
    expect(await focused(page)).toBe('three');
    await page.close();
  });

  test('with nothing after it, focus goes to what came before', async () => {
    const { page, errors } = await open('focus-last-page');
    await enter(page, 'Close');
    expect(errors).toEqual([]);
    expect(await focused(page)).toBe('Before');
    await page.close();
  });
});
