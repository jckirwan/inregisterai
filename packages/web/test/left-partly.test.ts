/** What was left partly done, each drawn in Chromium as a site draws it. */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import dialog from '../../../recipes/dialog/blocks/dialog.json';
import { drawnCases, type DrawnCases } from './dom/drawn-cases.ts';

setDefaultTimeout(90_000);

const block = (name: string, composition: readonly unknown[]) => ({ name, level: 'block', kind: 'composition', purpose: 'A test block.', composition });
const opens = { button: { label: 'Open', 'on press': { open: 'w' } } };
const words = { title: 'Ask', closelabel: 'Close', body: [{ text: { text: 'Words' } }] };
const rows = ['One', 'Two', 'Three'].map((label, at) => ({ label, a: at + 1, b: 3 - at }));
const grid = (props: object) => ({ plot: { x: 'label', look: 'cells', series: [{ value: 'a' }, { value: 'b' }], rows, label: 'Grid', nameone: 'Mon', nametwo: 'Tue', ...props } });

let pages: DrawnCases;
beforeAll(async () => {
  pages = await drawnCases('schedule-drawn-entry.ts', {
    nested: { cards: [dialog, block('x-ask', [{ dialog: words }]), block('x-asked', [{ 'x-ask': {} }])], composition: [opens, { 'x-asked': { handle: 'w' } }] },
    grid: { composition: [grid({ cellsize: 'small' })] },
    turned: { composition: [grid({ cellsize: 'small', turnlabels: true })] },
  });
}, 120_000);
afterAll(async () => {
  await pages?.close();
});

describe('a page’s handle on a composition of compositions', () => {
  test('opens the window however deep it is, and its own button closes it', async () => {
    const page = await pages.open('nested');
    await page.getByRole('button', { name: 'Open' }).click();
    await page.getByRole('button', { name: 'Close' }).click();
    expect(await page.locator('dialog[open]').count()).toBe(0);
    await page.close();
  });
});

describe('a grid of a set cell size', () => {
  for (const name of ['grid', 'turned']) {
    test(`is only as tall as its lines of cells (${name})`, async () => {
      const page = await pages.open(name);
      expect((await page.locator('ir-plot [role=application]').boundingBox())!.height).toBeLessThan(100);
      await page.close();
    });
  }
});
