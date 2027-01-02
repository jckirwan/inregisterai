/** The plot's list rows, bullet marks, banded cells, hatched fall and listed note, in a real browser with the released stylesheet (0261). */
import { AxeBuilder } from '@axe-core/playwright';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import type { Page } from 'playwright';
import { atomPages, type AtomPages } from './dom/atom-page.ts';

let pages: AtomPages;
beforeAll(async () => {
  pages = await atomPages('plots-entry.ts');
}, 90_000);
afterAll(async () => {
  await pages?.close();
});

const open = async (settings: Record<string, unknown>): Promise<Page> => {
  const page = await pages.open();
  await page.evaluate(async given => { (Reflect.get(window, 'put') as (tag: string, settings: unknown) => void)('ir-plot', given); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); }, settings);
  await page.waitForSelector('ir-plot svg');
  return page;
};
const axeFinds = async (page: Page): Promise<string[]> => (await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(one => one.id);
const ROWS = [{ name: 'Search', v: 52, w: 10 }, { name: 'Direct', v: 31, w: 40 }, { name: 'News', v: 18, w: 25 }];
const plot = (more: Record<string, unknown>): Record<string, unknown> => ({ label: 'Sources', x: 'name', rows: ROWS, series: [{ value: 'v' }], nameone: 'Visits', ...more });

describe('a plot', () => {
  test('says a line for each series in its note, over the released stylesheet', async () => {
    const page = await open(plot({ series: [{ value: 'v' }, { value: 'w' }], nametwo: 'Sales', note: 'list' }));
    await page.locator('ir-plot [role="application"]').focus();
    await page.keyboard.press('ArrowRight');
    const note = page.locator('ir-plot [role="status"]');
    expect(await note.evaluate(element => getComputedStyle(element).whiteSpace)).toBe('pre');
    expect(await note.innerText()).toBe('Search\nVisits: 52\nSales: 10');
    await page.close();
  }, 30_000);

  test('across, is as tall as its rows, with words straight on light bars and no key', async () => {
    const page = await open(plot({ across: true, barfill: 'soft', valueplace: 'inside', values: 'both', axes: 'none', grid: 'none', nokey: true, rowheight: '6' }));
    const read = await page.evaluate(() => {
      const box = document.querySelector('ir-plot > [role="application"]')!;
      const step = Number.parseFloat(getComputedStyle(box).getPropertyValue('--space-6')) * 16;
      return { rows: box.getBoundingClientRect().height / step, key: document.querySelector('ir-plot > ul'), plates: box.querySelectorAll('svg rect').length, words: [...box.querySelectorAll('svg text')].map(text => text.textContent) };
    });
    expect(read.rows).toBeCloseTo(3, 1);
    expect(read.key).toBeNull();
    expect(read.plates).toBe(3);
    expect(read.words).toEqual(['Search', '52', 'Direct', '31', 'News', '18']);
    expect(await axeFinds(page)).toEqual([]);
    await page.close();
  }, 30_000);

  test('draws a narrow value over stacked ranges and a mark for the target', async () => {
    const page = await open(plot({ across: true, rows: [{ name: 'Revenue', poor: 150, good: 150, v: 220, t: 250 }], series: [{ value: 'poor', stack: 'r' }, { value: 'good', stack: 'r' }, { value: 'v', narrow: true }, { value: 't', kind: 'mark' }] }));
    const read = await page.evaluate(() => {
      const bars = [...document.querySelectorAll<SVGRectElement>('ir-plot > [role="application"] > svg > rect:not([fill^=url])')].map(rect => rect.getBBox()).map(box => [box.y + box.height / 2, box.height] as const);
      return { bars, marks: document.querySelectorAll('ir-plot .ir-plot-mark').length };
    });
    const [range, , value] = read.bars;
    expect(value![1]).toBeLessThan(range![1] / 2);
    expect(value![0]).toBeCloseTo(range![0], 0);
    expect(read.marks).toBe(1);
    await page.close();
  }, 30_000);

  test('gives banded cells one size, a pattern for each band and a key of the bands', async () => {
    const page = await open(plot({ look: 'cells', shade: 'bands', cellsize: 'small', series: [{ value: 'v' }] }));
    const read = await page.evaluate(() => {
      const cells = [...document.querySelectorAll<SVGRectElement>('ir-plot > [role="application"] > svg > rect')];
      return { sizes: new Set(cells.map(cell => cell.getAttribute('width'))).size, patterned: cells.some(cell => cell.getAttribute('fill')?.startsWith('url(')), key: document.querySelectorAll('ir-plot li').length };
    });
    expect(read).toEqual({ sizes: 1, patterned: true, key: 4 });
    expect(await axeFinds(page)).toEqual([]);
    await page.close();
  }, 30_000);

  test('fills a falling body and hatches it, and gives its wick the same colour', async () => {
    const page = await open(plot({ rows: [{ name: '1', low: 90, high: 125, open: 115, close: 100 }], series: [{ value: 'high', from: 'low', thin: true, stack: 'c', fall: 'data-2' }, { value: 'close', from: 'open', stack: 'c', fall: 'data-2', fallfill: 'hatched' }] }));
    const fills = await page.evaluate(() => [...document.querySelectorAll<SVGRectElement>('ir-plot > [role="application"] > svg > rect')].map(rect => rect.style.fill || rect.getAttribute('fill')));
    expect(fills[0]).toBe('var(--data-2)');
    expect(fills[1]).toBe('var(--data-2)');
    expect(fills[2]).toStartWith('url(');
    await page.close();
  }, 30_000);

  test('round a centre, draws thin rings past half a turn and keeps every name inside', async () => {
    const page = await open(plot({ look: 'radial', across: true, max: 82, rows: [{ name: 'Email', v: 82 }, { name: 'Search', v: 64 }] }));
    expect(await page.evaluate(() => document.querySelector('ir-plot > [role="application"] > svg > path')!.getAttribute('d'))).toMatch(/A[\d.]+ [\d.]+ 0 1 0 /);
    await page.close();
    const round = await open(plot({ look: 'radial', rows: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Nov'].map((name, at) => ({ name, v: at + 1 })) }));
    await round.setViewportSize({ width: 332, height: 700 });
    // A font wider than the brand's, as a visitor's own may be before the brand's has loaded.
    await round.addStyleTag({ content: 'ir-plot svg text { font-family: Verdana, "DejaVu Sans", sans-serif !important }' });
    await round.waitForTimeout(200);
    const cut = await round.evaluate(() => {
      const box = document.querySelector('ir-plot > [role="application"]')!.getBoundingClientRect();
      return [...document.querySelectorAll('ir-plot > [role="application"] > svg > text')].filter(text => text.getBoundingClientRect().left < box.left || text.getBoundingClientRect().right > box.right).map(text => text.textContent);
    });
    expect(cut).toEqual([]);
    await round.close();
  }, 30_000);
});
