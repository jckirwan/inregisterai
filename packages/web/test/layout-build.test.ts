import { describe, expect, test } from 'bun:test';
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
