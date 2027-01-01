import { expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** Layout needs that the atoms already met, each seen in Chromium so it stays met. */
const { open, errors } = layoutHarness();
const words = (text: string) => ({ text: { text } });

test('a wall of blocks takes a gap each way, by screen size, and says when blocks change places', async () => {
  const wall = [{ masonry: { columns: '2 md:3', gapinline: '1 md:6', gapblock: '2', motion: 'move', children: ['a', 'b', 'c', 'd', 'e'].map(words) } }];
  const { page } = await open(wall, { width: 1000, motion: true });
  const gap = () => page.$eval('main ir-masonry', one => Number.parseFloat(getComputedStyle(one).columnGap));
  const wide = await gap();
  await page.evaluate(() => {
    const told: number[] = [];
    (window as unknown as { told: number[] }).told = told;
    document.addEventListener('arrange', event => told.push((event as CustomEvent<{ columns: number }>).detail.columns), true);
  });
  await page.setViewportSize({ width: 500, height: 700 });
  await page.waitForFunction(() => (window as unknown as { told: number[] }).told.length > 0);
  expect(await page.evaluate(() => (window as unknown as { told: number[] }).told[0])).toBe(2);
  expect(await page.$eval('main ir-masonry', one => [...one.children].some(child => child.getAnimations().length > 0))).toBe(true);
  expect(await gap()).toBeLessThan(wide);
  await page.close();
});

test('every item of a row grows from the width of what it holds', async () => {
  const { page } = await open([{ row: { grow: 'all', children: [words('a'), words('a much longer piece of text')] } }]);
  const widths = await page.$$eval('main ir-row > *', all => all.map(one => one.getBoundingClientRect().width));
  const row = await page.$eval('main ir-row', one => one.getBoundingClientRect().width);
  expect(widths[1]!).toBeGreaterThan(widths[0]!);
  expect(widths[0]! + widths[1]!).toBeGreaterThan(row - 30);
  await page.close();
});

test('a navigation beside the page is resized by dragging or by a press, as a share of the row', async () => {
  const nav = { region: { kind: 'navigation', label: 'Section', look: 'side', children: [{ link: { to: '/orders', label: 'Orders' } }] } };
  const { page } = await open([{ 'split-view': { label: 'Width of the navigation', narrowerlabel: 'Narrower', widerlabel: 'Wider', start: [nav], end: [words('page')] } }], { width: 1100 });
  const width = () => page.$eval('main nav', one => one.getBoundingClientRect().width);
  const before = await width();
  const handle = page.getByRole('separator');
  const at = (await handle.boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + 150, at.y + at.height / 2, { steps: 5 });
  await page.mouse.up();
  const dragged = await width();
  expect(dragged).toBeGreaterThan(before + 60);
  await page.getByRole('button', { name: 'Narrower' }).click();
  expect(await width()).toBeLessThan(dragged);
  await page.close();
});

test('nothing went wrong on the page', () => {
  expect(errors).toEqual([]);
});
