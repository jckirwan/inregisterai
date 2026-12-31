import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Tables, disclosures, chosen files and sized parts (0185, 0186), used in Chromium as a person uses them. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

setDefaultTimeout(60_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
const errors: string[] = [];

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'tables-gaps-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'tables-gaps-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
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
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Gaps</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><main></main><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 180_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(composition: readonly object[], width = 1000): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', said => void (said.type() === 'warning' || said.type() === 'error' ? errors.push(said.text()) : undefined));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  await page.evaluate(nodes => (window as unknown as { draw: (n: readonly object[]) => void }).draw(nodes), composition);
  await page.waitForTimeout(150);
  return page;
}

const words = (text: string) => ({ use: 'text', text: { text } });
const inSlot = (slot: string) => `ir-table [data-ir-slot="${slot}"]`;

describe('a disclosure with a rank', () => {
  const part = (summary: string, more: object = {}) => ({ use: 'disclosure', props: { rank: 3, group: 'g', ...more }, text: { summary, description: `About ${summary}` }, slots: { body: [words(`Inside ${summary}`)] } });

  test('is found by its heading, opens by key, and closes the others of its group', async () => {
    const page = await open([part('Delivery', { open: true }), part('Returns')]);
    expect(await page.getByRole('heading', { level: 3 }).count()).toBe(2);
    const returns = page.getByRole('button', { name: /^Returns/ });
    const delivery = page.getByRole('button', { name: /^Delivery/ });
    expect(await delivery.getAttribute('aria-expanded')).toBe('true');
    expect(await returns.getAttribute('aria-expanded')).toBe('false');
    expect(await page.getByText('Inside Returns').isVisible()).toBe(false);
    await returns.focus();
    await page.keyboard.press('Enter');
    expect(await returns.getAttribute('aria-expanded')).toBe('true');
    expect(await delivery.getAttribute('aria-expanded')).toBe('false');
    expect(await page.getByText('Inside Returns').isVisible()).toBe(true);
    expect(await page.getByText('Inside Delivery').isVisible()).toBe(false);
    expect((await returns.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    expect(await returns.textContent()).toContain('About Returns');
    const controlled = await returns.getAttribute('aria-controls');
    expect(await page.locator(`[id="${controlled}"]`).count()).toBe(1);
    await page.close();
  });

  test('disabled, it stays in the Tab order, says why and does not open', async () => {
    const page = await open([{ use: 'disclosure', props: { rank: 2, disabled: true }, text: { summary: 'Delivery', reason: 'Not yet' }, slots: { body: [words('Inside')] } }]);
    const button = page.getByRole('button', { name: /^Delivery/ });
    expect(await button.getAttribute('aria-disabled')).toBe('true');
    await button.focus();
    await page.keyboard.press('Enter');
    expect(await button.getAttribute('aria-expanded')).toBe('false');
    await page.close();
  });
});

describe('a table', () => {
  test('spans cells, groups its heads, has a foot and rules its columns', async () => {
    const page = await open([
      {
        use: 'table',
        props: { groupspans: '- 2', footspans: '2 1', lines: 'columns', rowheader: true, spans: [{ row: 1, column: 1, down: 2 }, { row: 3, column: 2, across: 2 }] },
        text: { caption: 'Totals' },
        slots: {
          groups: [words('Sales')],
          headers: [words('Region'), words('Units'), words('Value')],
          cells: ['North', '1', '2', '3', '4', 'South', 'none'].map(words),
          foot: [words('All'), words('9')],
        },
      },
    ]);
    const rows = await page.locator('ir-table tbody tr').evaluateAll(all => all.map(row => [...row.children].map(cell => `${cell.localName}:${(cell as HTMLTableCellElement).colSpan}x${(cell as HTMLTableCellElement).rowSpan}:${cell.textContent}`)));
    expect(rows).toEqual([['th:1x2:North', 'td:1x1:1', 'td:1x1:2'], ['td:1x1:3', 'td:1x1:4'], ['th:1x1:South', 'td:2x1:none']]);
    expect(await page.locator('ir-table thead tr').first().evaluate(row => [...row.children].map(cell => `${cell.localName}:${(cell as HTMLTableCellElement).colSpan}:${cell.getAttribute('scope') ?? ''}`))).toEqual(['td:1:', 'th:2:colgroup']);
    expect(await page.locator('ir-table tfoot tr').evaluateAll(all => all.map(row => [...row.children].map(cell => (cell as HTMLTableCellElement).colSpan)))).toEqual([[2, 1]]);
    expect(await page.locator('ir-table tbody td').first().evaluate(cell => [getComputedStyle(cell).borderBottomWidth, getComputedStyle(cell).borderInlineEndWidth])).toEqual(['0px', '1px']);
    expect(await page.locator(inSlot('foot')).count()).toBe(2);
    await page.close();
  });

  test('opens a row for its detail by a button that says whether it is open', async () => {
    const page = await open([{ use: 'expandable-table', props: { records: [{ key: 'a', name: 'Ada', value: '12', more: 'Joined in May' }, { key: 'b', name: 'Bo', value: '7', more: 'Joined in June' }] }, text: { caption: 'People', togglehead: 'Details', namehead: 'Name', valuehead: 'Score', showlabel: 'Details of' } }]);
    const button = page.getByRole('button', { name: 'Details of Ada' });
    expect(await button.getAttribute('aria-expanded')).toBe('false');
    expect(await page.getByText('Joined in May').isVisible()).toBe(false);
    expect(await page.locator('ir-table tbody tr:visible').count()).toBe(2);
    await button.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(50);
    expect(await button.getAttribute('aria-expanded')).toBe('true');
    expect(await page.getByText('Joined in May').isVisible()).toBe(true);
    expect(await page.getByText('Joined in June').isVisible()).toBe(false);
    expect(await page.locator('ir-table tbody tr:visible').count()).toBe(3);
    await page.close();
  });
});

describe('HTML that was drawn before', () => {
  /** Puts a copy of what is drawn in its place, as a server's page arrives: the blocks in it wake over what is there. */
  const again = async (page: Page): Promise<void> => {
    await page.evaluate(() => {
      const main = document.querySelector('main')!;
      const html = main.innerHTML;
      main.innerHTML = '';
      main.insertAdjacentHTML('afterbegin', html);
    });
    await page.waitForTimeout(150);
  };

  test('a table with groups, spans, a detail row and a foot is taken over, not drawn twice', async () => {
    const page = await open([
      {
        use: 'table',
        props: { groupspans: '2', footspans: '2', detail: true, spans: [{ row: 1, column: 1, across: 2 }] },
        text: { caption: 'Totals' },
        slots: { groups: [words('Sales')], headers: [words('Units'), words('Value')], cells: ['all', 'more', '3', '4', 'less'].map(words), foot: [words('sum')] },
      },
    ]);
    const shape = () => page.locator('ir-table table').evaluate(table => table.outerHTML.replace(/ (class|style|id|lang|data-ir-atom)="[^"]*"/g, ''));
    const before = await shape();
    await again(page);
    expect(await shape()).toBe(before);
    expect(await page.locator('ir-table table').count()).toBe(1);
    await page.close();
  });

  test('a disclosure with a rank has one heading and one button, which works', async () => {
    const page = await open([{ use: 'disclosure', props: { rank: 3 }, text: { summary: 'Delivery' }, slots: { body: [words('Inside')] } }]);
    await again(page);
    expect(await page.getByRole('heading', { level: 3 }).count()).toBe(1);
    const button = page.getByRole('button', { name: 'Delivery' });
    await button.click();
    expect(await button.getAttribute('aria-expanded')).toBe('true');
    expect(await page.getByText('Inside').isVisible()).toBe(true);
    await page.close();
  });
});

describe('several files', () => {
  const file = (name: string, size: number, mimeType = 'text/plain') => ({ name, mimeType, buffer: Buffer.alloc(size, 1) });

  test('are listed, the large one refused, and each taken out by its button', async () => {
    const page = await open([{ use: 'upload-list', props: { name: 'attached', maxsize: 1 }, text: { label: 'Attachments', remove: 'Remove', refused: 'Each file is at most 1 MB' } }]);
    await page.locator('input[type=file]').setInputFiles([file('notes.txt', 10), file('big.txt', 1_000_001), file('dot.png', 20, 'image/png')]);
    await page.waitForTimeout(150);
    const names = () => page.locator('input[type=file]').evaluate(input => [...(input as HTMLInputElement).files!].map(one => one.name));
    expect(await names()).toEqual(['notes.txt', 'dot.png']);
    expect(await page.getByRole('button', { name: /^Remove / }).count()).toBe(2);
    expect(await page.locator('main p', { hasText: 'Each file is at most 1 MB' }).isVisible()).toBe(true);
    expect(await page.locator('main img').getAttribute('src')).toStartWith('blob:');
    expect(await page.locator('main img').count()).toBe(1);
    expect(await page.locator('main img').getAttribute('alt')).toBe('dot.png');
    await page.getByRole('button', { name: 'Remove notes.txt' }).click();
    await page.waitForTimeout(150);
    expect(await names()).toEqual(['dot.png']);
    expect(await page.getByRole('button', { name: /^Remove / }).count()).toBe(1);
    expect(await page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.type)).toBe('file');
    await page.close();
  });

  test('are shown part sent, each in turn by its size', async () => {
    const page = await open([{ use: 'upload-list', props: { name: 'attached', sent: 50 }, text: { label: 'Attachments', remove: 'Remove', refused: 'Too large' } }]);
    await page.locator('input[type=file]').setInputFiles([file('a.txt', 100), file('b.txt', 300)]);
    await page.waitForTimeout(150);
    expect(await page.locator('main progress').evaluateAll(all => all.map(one => (one as HTMLProgressElement).value))).toEqual([100, 33]);
    await page.close();
  });

  test('a field takes them with the camera or a folder, and none while disabled', async () => {
    const page = await open([
      { use: 'file-field', props: { field: 'a', name: 'a', multiple: true, capture: 'back', accept: 'image/*' } },
      { use: 'file-field', props: { field: 'b', name: 'b', folder: true, disabled: true }, text: { reason: 'Sign in first' } },
    ]);
    const [a, b] = [page.locator('input[name=a]'), page.locator('input[name=b]')];
    expect([await a.getAttribute('multiple'), await a.getAttribute('capture')]).toEqual(['', 'environment']);
    expect([await b.getAttribute('webkitdirectory'), await b.getAttribute('aria-disabled')]).toEqual(['', 'true']);
    expect(await page.getByText('Sign in first').isVisible()).toBe(true);
    let chooser = false;
    page.on('filechooser', () => (chooser = true));
    await b.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    expect(chooser).toBe(false);
    await page.close();
  });
});

const threeWords = { firstlabel: 'Size of folders', firstlesslabel: 'Smaller folders', firstmorelabel: 'Larger folders', secondlabel: 'Size of list', secondlesslabel: 'Smaller list', secondmorelabel: 'Larger list', resetlabel: 'Reset sizes' };
const parts = { first: [words('Folders')], second: [words('List')], third: [words('Message')] };

describe('sized parts', () => {
  test('three side by side are each sized by key within limits, and reset', async () => {
    const page = await open([{ use: 'three-panes', text: threeWords, slots: parts }]);
    const handle = page.getByRole('separator', { name: 'Size of list' });
    const now = () => handle.getAttribute('aria-valuenow');
    expect(await handle.getAttribute('aria-orientation')).toBe('vertical');
    await handle.focus();
    await page.keyboard.press('ArrowRight');
    expect(await now()).toBe('35');
    await page.keyboard.press('End');
    expect(await now()).toBe('40');
    await page.keyboard.press('Enter');
    expect(await now()).toBe('30');
    await page.getByRole('button', { name: 'Larger list' }).click();
    expect(await now()).toBe('35');
    await page.getByRole('button', { name: 'Reset sizes' }).click();
    expect(await now()).toBe('30');
    await page.close();
  });

  test('stacked, the Down key and a drag make the part taller', async () => {
    const page = await open([{ use: 'stacked-panes', text: threeWords, slots: parts }]);
    const handle = page.getByRole('separator', { name: 'Size of folders' });
    const height = () => page.getByText('Folders', { exact: true }).evaluate(one => (one.closest('ir-stack') as HTMLElement).getBoundingClientRect().height);
    expect(await handle.getAttribute('aria-orientation')).toBe('horizontal');
    expect(await height()).toBeCloseTo(210, 0);
    await handle.focus();
    await page.keyboard.press('ArrowDown');
    expect(await height()).toBeCloseTo(245, 0);
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 70, { steps: 5 });
    await page.mouse.up();
    expect(await handle.getAttribute('aria-valuenow')).toBe('45');
    await page.close();
  });

  test('a table column is sized by key and button, and given back', async () => {
    const head = { use: 'resizable-head', text: { label: 'Name', handlelabel: 'Width of Name', narrowerlabel: 'Narrower Name', widerlabel: 'Wider Name', resetlabel: 'Reset the width of Name' } };
    const page = await open([{ use: 'table', text: { caption: 'People' }, slots: { headers: [head, words('Score')], cells: [words('Ada'), words('12')] } }]);
    const th = page.locator('ir-table th').first();
    const width = async () => (await th.boundingBox())!.width;
    const before = await width();
    const handle = page.getByRole('separator', { name: 'Width of Name' });
    await handle.focus();
    await page.keyboard.press('Home');
    expect(await handle.getAttribute('aria-valuenow')).toBe('10');
    await page.keyboard.press('End');
    expect(await handle.getAttribute('aria-valuenow')).toBe('80');
    expect(await width()).toBeGreaterThan(before);
    await page.getByRole('button', { name: 'Reset the width of Name' }).click();
    await page.waitForTimeout(50);
    expect(await width()).toBeCloseTo(before, 0);
    await page.close();
  });
});

test('nothing went wrong on any page', () => {
  expect(errors).toEqual([]);
});
