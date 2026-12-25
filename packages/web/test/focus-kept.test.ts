import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { generate } from '../../generate/src/index.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A part shown by `when` or `each` that goes while it holds focus (issue 375), in Chromium, where removing it fires `blur`. */
const ROOT = join(import.meta.dir, '..', '..', '..');

const press = (label: string, on: unknown, more: object = {}) => ({ button: { label, 'on press': on, ...more } });
const shown = { set: { 'local.gone': true } };
// A list replaced by the open item, with a way back. Wide screens keep the list beside it, so the item is drawn once.
const list = (more: object) => ({ stack: { children: [{ button: { each: '@local.rows', key: '@item', label: '@item', 'on press': { set: { 'local.open': '@item' } } } }], ...more } });
const listShown = { '@local.open': 'equals', to: '' };
const openShown = { '@local.open': 'match', to: '', then: false, else: true };
const rows = (to: string[]) => ({ set: { 'local.rows': to } });

const views = {
  'focus-open-view': {
    local: { open: { shape: 'string', start: '' }, rows: { shape: ['string'], start: ['one', 'two', 'three'] } },
    composition: [
      {
        stack: {
          children: [
            list({ screens: 'lg' }),
            list({ screens: 'max-lg', when: listShown }),
            {
              stack: {
                when: openShown,
                children: [press('Back', { set: { 'local.open': '' } }, { screens: 'max-lg' }), { 'text-field': { name: 'message', label: 'Message' } }, press('Reorder', rows(['three', 'two', 'one'])), press('Drop', rows(['one', 'three']))],
              },
            },
          ],
        },
      },
    ],
  },
  'focus-row-view': {
    local: { open: { shape: 'string', start: '' } },
    composition: [
      {
        stack: {
          children: [
            { stack: { when: listShown, children: [{ 'focus-item-view': { each: ['one', 'two'], key: '@item', name: '@item', 'on pick': { set: { 'local.open': '@event.name' } } } }] } },
            { stack: { when: openShown, children: [press('Back', { set: { 'local.open': '' } })] } },
          ],
        },
      },
    ],
  },
  'focus-item-view': { props: { name: 'string' }, events: { pick: { name: 'string' } }, composition: [{ button: { label: '@props.name', 'on press': { raise: 'pick', args: { name: '@props.name' } } } }] },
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
  const definition = loadDefinition(dir);
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (pathname === '/definition.json') return new Response(bundle, { headers: { 'content-type': 'application/json' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Focus</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(name: string, width = 1280): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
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

const PHONE = 390;
const click = async (page: Page, name: string): Promise<void> => {
  await page.getByRole('button', { name, exact: true }).click();
  await page.waitForTimeout(100);
};
const ringed = (page: Page): Promise<boolean> => page.evaluate(() => document.activeElement?.matches(':focus-visible') ?? false);
const again = async (page: Page): Promise<void> => {
  await page.evaluate(() => (window as unknown as { again: () => void }).again());
  await page.waitForTimeout(100);
};

describe('a list replaced by the open item', () => {
  for (const [how, act, ring] of [['keyboard', enter, true], ['pointer', click, false]] as const) {
    test(`by ${how}, opening goes into what came and back returns to the item`, async () => {
      const { page, errors } = await open('focus-open-page', PHONE);
      await act(page, 'two');
      expect(await focused(page)).toBe('Back');
      expect(await ringed(page)).toBe(ring);
      await act(page, 'Back');
      expect(await focused(page)).toBe('two');
      expect(await ringed(page)).toBe(ring);
      expect(errors).toEqual([]);
      await page.close();
    });
  }

  test('an item that is a composition of its own is found again too', async () => {
    const { page, errors } = await open('focus-row-page', PHONE);
    await enter(page, 'two');
    expect(await focused(page)).toBe('Back');
    await enter(page, 'Back');
    expect(await focused(page)).toBe('two');
    expect(errors).toEqual([]);
    await page.close();
  });

  test('the item is found again after the list was reordered', async () => {
    const { page } = await open('focus-open-page', PHONE);
    await enter(page, 'two');
    await enter(page, 'Reorder');
    expect(await focused(page)).toBe('Reorder');
    await enter(page, 'Back');
    expect(await focused(page)).toBe('two');
    await page.close();
  });

  test('with the item gone, focus goes to the next one that was with it', async () => {
    const { page } = await open('focus-open-page', PHONE);
    await enter(page, 'two');
    await enter(page, 'Drop');
    await enter(page, 'Back');
    expect(await focused(page)).toBe('three');
    await page.close();
  });

  test('a live update moves nothing, and nothing takes focus on first load', async () => {
    const { page } = await open('focus-open-page', PHONE);
    expect(await focused(page)).toBe('body');
    await again(page);
    expect(await focused(page)).toBe('body');
    await enter(page, 'two');
    await page.getByRole('textbox').focus();
    await page.keyboard.type('half');
    await again(page);
    await page.keyboard.type(' a message');
    expect(await page.getByRole('textbox').inputValue()).toBe('half a message');
    await page.close();
  });

  test('drawn once, typed words and focus stay through a resize across the breakpoint', async () => {
    const { page } = await open('focus-open-page', PHONE);
    await enter(page, 'two');
    await page.getByRole('textbox').focus();
    await page.keyboard.type('half a message');
    for (const width of [1280, PHONE]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.getByRole('textbox').count()).toBe(1);
      expect(await page.getByRole('textbox').inputValue()).toBe('half a message');
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('INPUT');
    }
    await page.close();
  });

  test('where the list stays beside the item, focus stays on it', async () => {
    const { page } = await open('focus-open-page', 1280);
    await enter(page, 'two');
    expect(await focused(page)).toBe('two');
    await page.close();
  });
});
