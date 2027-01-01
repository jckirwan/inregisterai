import { describe, expect, test } from 'bun:test';
import AxeBuilder from '@axe-core/playwright';
import { layoutHarness } from './layout-harness.ts';

/** What rows, columns and walls of blocks gained (0228): direction and shares by screen, lists, and actions shown on hover. */
const { open, errors } = layoutHarness();

const words = (text: string) => ({ text: { text } });
const boxes = (page: import('playwright').Page, selector: string) => page.$$eval(selector, all => all.map(one => one.getBoundingClientRect()).map(({ x, y, width }) => ({ x: Math.round(x), y: Math.round(y), width: Math.round(width) })));

describe('a row whose direction changes by screen size', () => {
  const row = [{ row: { direction: 'down md:along', gap: '2 md:5', children: [{ button: { label: 'one' } }, { button: { label: 'two' } }] } }];

  test('runs down on a small screen, each item the whole width', async () => {
    const { page, problems } = await open(row, { width: 500 });
    expect(problems.filter(one => /row/.test(one))).toEqual([]);
    const [one, two] = await boxes(page, 'main ir-button');
    expect(two!.y).toBeGreaterThan(one!.y);
    expect(two!.x).toBe(one!.x);
    await page.close();
  });

  test('runs along on a wide one, with the wider gap', async () => {
    const { page } = await open(row, { width: 1000 });
    const [one, two] = await boxes(page, 'main ir-button');
    expect(two!.y).toBe(one!.y);
    expect(two!.x - (one!.x + one!.width)).toBeGreaterThanOrEqual(20);
    await page.close();
  });

  test('in a right to left page the first stays first', async () => {
    const { page } = await open(row, { width: 1000, rtl: true });
    const [one, two] = await boxes(page, 'main ir-button');
    expect(one!.x).toBeGreaterThan(two!.x);
    await page.close();
  });
});

describe('columns spans with auto and grow', () => {
  const three = [{ columns: { spans: 'auto grow 3', gap: 4, children: [words('short'), words('middle'), words('end')] } }];

  test('auto is as wide as its words, a number keeps its twelfths and grow takes the rest', async () => {
    const { page } = await open(three, { width: 1000 });
    const [auto, grow, quarter] = await boxes(page, 'main ir-columns > *');
    const all = (await boxes(page, 'main ir-columns'))[0]!;
    expect(auto!.width).toBeLessThan(80);
    const gap = grow!.x - auto!.x - auto!.width;
    expect(Math.abs(quarter!.width - ((all.width + gap) / 4 - gap))).toBeLessThanOrEqual(1);
    expect(Math.abs(auto!.width + grow!.width + quarter!.width + gap * 2 - all.width)).toBeLessThanOrEqual(1);
    expect(new Set([auto!.y, grow!.y, quarter!.y]).size).toBe(1);
    await page.close();
  });

  test('changes by screen size', async () => {
    const node = [{ columns: { spans: '12,md:auto 12,md:grow', children: [words('short'), words('rest')] } }];
    const narrow = await open(node, { width: 500 });
    const [one, two] = await boxes(narrow.page, 'main ir-columns > *');
    expect(two!.y).toBeGreaterThan(one!.y);
    expect(two!.width).toBe(one!.width);
    await narrow.page.close();
    const wide = await open(node, { width: 1000 });
    const [first, second] = await boxes(wide.page, 'main ir-columns > *');
    expect(second!.y).toBe(first!.y);
    expect(second!.width).toBeGreaterThan(first!.width * 5);
    await wide.page.close();
  });
});

test('nothing went wrong on the page', () => {
  expect(errors).toEqual([]);
});

describe('a wall of blocks read as a list', () => {
  for (const [name, more] of [['masonry', { columns: '3' }], ['columns', { spans: '6 6 12' }]] as const) {
    test(`${name} with list is a list of its blocks`, async () => {
      const { page } = await open([{ [name]: { ...more, list: true, children: [words('a'), words('b'), words('c')] } }]);
      expect(await page.getByRole('list').count()).toBe(1);
      expect(await page.getByRole('listitem').allTextContents()).toEqual(['a', 'b', 'c']);
      const found = await new AxeBuilder({ page }).include('main').withRules(['list', 'listitem', 'aria-allowed-role', 'aria-required-children', 'aria-required-parent']).analyze();
      expect(found.violations).toEqual([]);
      await page.close();
    });
  }
});

describe('actions shown on hover', () => {
  const card = [{ card: { body: [words('code'), { row: { shown: 'hover', children: [{ button: { label: 'copy' } }] } }] } }];
  const seen = (page: import('playwright').Page) => page.$eval('main ir-row', row => getComputedStyle(row).opacity);

  test('are unseen until a mouse is over what holds them, and seen while focus is in them', async () => {
    const { page, problems } = await open(card);
    expect(problems.filter(one => /shown/.test(one))).toEqual([]);
    await page.mouse.move(1, 700);
    expect(await seen(page)).toBe('0');
    await page.hover('main ir-text');
    expect(await seen(page)).toBe('1');
    await page.mouse.move(1, 700);
    await page.keyboard.press('Tab');
    expect(await seen(page)).toBe('1');
    await page.close();
  });

  test('are always seen where there is nothing to hover with', async () => {
    const { page } = await open(card, { touch: true, width: 500 });
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(false);
    expect(await seen(page)).toBe('1');
    await page.close();
  });
});
