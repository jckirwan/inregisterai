/** Rings and plots in a real browser (0180, 0181): the colour, the drawing, the keys, the table and axe in every brand. */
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

type Settings = Record<string, unknown>;
/** A plot is drawn just before the browser paints, so what a person sees is there after a frame. */
const put = (page: Page, tag: string, settings: Settings): Promise<void> => page.evaluate(async ([name, given]) => { (Reflect.get(window, 'put') as (tag: string, settings: unknown) => void)(name as string, given); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); }, [tag, settings] as const);
const axeFinds = async (page: Page): Promise<string[]> => (await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(one => `${one.id}: ${one.nodes[0]?.html}`);

const ROWS = [
  { month: 'Jan', sales: 12, costs: 8, low: 3 },
  { month: 'Feb', sales: 18, costs: 11, low: 5 },
  { month: 'Mar', sales: 9, costs: 14, low: 2 },
];
const CHART: Settings = { label: 'Sales and costs', rows: ROWS, x: 'month', series: [{ value: 'sales' }, { value: 'costs', kind: 'line' }], nameone: 'Sales', nametwo: 'Costs' };

describe('a meter and a ring', () => {
  test('a meter draws the data colour its fill names', async () => {
    const page = await pages.open();
    await put(page, 'ir-meter', { label: 'Used', value: '1', fill: 'data-2' });
    const box = (await page.locator('ir-meter meter').boundingBox())!;
    const shot = await page.screenshot({ clip: { x: box.x + box.width / 2, y: box.y + 2, width: 1, height: 1 } });
    const [wanted, got] = await page.evaluate(async png => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const canvas = new OffscreenCanvas(1, 1).getContext('2d')!;
      canvas.drawImage(picture, 0, 0);
      const got = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
      canvas.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--data-2').trim();
      canvas.fillRect(0, 0, 1, 1);
      return [[...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3), got];
    }, shot.toString('base64'));
    expect(got).toEqual(wanted);
    await page.close();
  }, 30_000);

  test('a ring keeps the progress element, says its words and goes back to a bar', async () => {
    const page = await pages.open();
    await put(page, 'ir-progress', { label: 'Upload', value: '0.3', look: 'ring', words: '30%' });
    const read = () =>
      page.evaluate(() => {
        const block = document.querySelector('ir-progress')!;
        const bar = block.querySelector('progress')!;
        return { children: [...block.children].map(child => child.localName), text: bar.getAttribute('aria-valuetext'), middle: block.querySelector(':scope > span')?.textContent ?? null, lines: [...block.querySelectorAll('path')].map(path => path.getAttribute('d')?.slice(0, 1)), wide: block.getBoundingClientRect().width };
      });
    expect(await read()).toEqual({ children: ['progress', 'svg', 'span'], text: '30%', middle: '30%', lines: ['M', 'M'], wide: 96 });
    expect(await axeFinds(page)).toEqual([]);
    const same = await page.evaluate(() => {
      const block = document.querySelector('ir-progress')!;
      const before = block.querySelector('progress');
      block.setAttribute('look', 'bar');
      const bar = block.querySelector('progress') === before && block.childElementCount === 1;
      block.setAttribute('look', 'arc');
      return { bar, arc: block.querySelector('progress') === before };
    });
    expect(same).toEqual({ bar: true, arc: true });
    await page.close();
  }, 30_000);

  test('a meter as an arc warns where its bar would', async () => {
    const page = await pages.open();
    const colour = async (value: string): Promise<string> => {
      await put(page, 'ir-meter', { label: 'Disk', value, min: '0', max: '100', low: '20', high: '80', optimum: '10', look: 'arc', fill: 'data-1' });
      return page.evaluate(() => (document.querySelectorAll('ir-meter path')[1] as SVGPathElement).style.stroke);
    };
    expect(await colour('50')).toContain('--ir-bar');
    expect(await colour('90')).toBe('var(--color-danger)');
    await page.close();
  }, 30_000);
});

describe('a plot', () => {
  test('it draws from the rows, keeps a table of the figures, and axe finds nothing in any brand', async () => {
    for (const brand of ['a', 'b', 'c']) {
      for (const look of [{}, { look: 'donut', middle: '39' }, { look: 'cells' }, { across: 'true' }]) {
        const page = await pages.open({ brand, width: 320 });
        await put(page, 'ir-plot', { ...CHART, ...look });
        expect(await axeFinds(page)).toEqual([]);
        await page.close();
      }
    }
    const page = await pages.open();
    await put(page, 'ir-plot', { ...CHART, lines: [{ at: 15 }], lineone: 'Target' });
    const told = await page.evaluate(() => {
      const plot = document.querySelector('ir-plot')!;
      return { rows: [...plot.querySelectorAll('tr')].map(row => [...row.children].map(cell => cell.textContent)), bars: plot.querySelectorAll('svg rect').length, drawing: plot.querySelector('[role=application] > svg')!.getAttribute('aria-hidden'), size: plot.querySelector('[role=application]')!.getBoundingClientRect().height };
    });
    expect(told.rows).toEqual([['Sales and costs', 'Sales', 'Costs'], ['Jan', '12', '8'], ['Feb', '18', '11'], ['Mar', '9', '14'], ['Target', '15']]);
    expect(told.bars).toBeGreaterThanOrEqual(3);
    expect(told).toMatchObject({ drawing: 'true', size: 400 });
    await page.close();
  }, 120_000);

  test('each kind of series and each other setting draws its own marks', async () => {
    const page = await pages.open();
    const count = async (settings: Settings): Promise<Record<string, unknown>> => {
      await put(page, 'ir-plot', settings);
      return page.evaluate(() => {
        const plot = document.querySelector('ir-plot')!;
        const all = (selector: string): number => plot.querySelectorAll(`[role=application] > svg > ${selector}`).length;
        return { paths: all('path'), bars: all('rect'), words: [...plot.querySelectorAll('svg text')].map(text => text.textContent) };
      });
    };
    const one = { label: 'Figures', rows: ROWS, x: 'month', nameone: 'Sales', nametwo: 'Costs' };
    // An area is filled and has an edge; points are marks alone.
    expect((await count({ ...one, series: [{ value: 'sales', kind: 'area' }, { value: 'costs', kind: 'point' }] }))['bars']).toBe(0);
    // Stacked bars stand on each other.
    await put(page, 'ir-plot', { ...one, series: [{ value: 'sales', stack: 'a' }, { value: 'costs', stack: 'a' }] });
    expect(await page.evaluate(() => new Set([...document.querySelectorAll('ir-plot [role=application] > svg > rect')].map(rect => rect.getAttribute('x'))).size)).toBe(3);
    // A second axis writes its own figures, as money.
    expect((await count({ ...one, series: [{ value: 'sales' }, { value: 'costs', kind: 'line', axis: 'end' }], endkind: 'money', endcurrency: 'EUR' }))['words']).toContain('€8.00');
    // A range starts at another field, and a size from another field grows a point.
    const heights = async (series: unknown): Promise<number[]> => {
      await put(page, 'ir-plot', { ...one, series });
      return page.evaluate(() => [...document.querySelectorAll('ir-plot [role=application] > svg > rect')].map(rect => Number(rect.getAttribute('height'))));
    };
    const whole = await heights([{ value: 'sales' }]);
    const range = await heights([{ value: 'sales', from: 'low' }]);
    expect(range.every((height, at) => height < whole[at]!)).toBe(true);
    await put(page, 'ir-plot', { ...one, series: [{ value: 'sales', kind: 'point', size: 'low' }] });
    expect(await page.locator('ir-plot [role=application] > svg > path[transform*="scale(5)"]').count()).toBe(1);
    expect(await axeFinds(page)).toEqual([]);
    // Bare draws no words. A pie has a slice for each row, and months are written for the language.
    expect((await count({ ...one, bare: 'true', series: [{ value: 'sales', kind: 'line' }] }))['words']).toEqual([]);
    expect((await count({ ...one, look: 'pie', series: [{ value: 'sales' }] }))['paths']).toBeGreaterThanOrEqual(3);
    expect((await count({ ...one, rows: [{ month: '2026-01', sales: 2 }], xkind: 'month', series: [{ value: 'sales' }] }))['words']).toContain('Jan 2026');
    expect(pages.errors).toEqual([]);
    await page.close();
  }, 60_000);

  test('the keys and the pointer give each row, and Escape takes the note away', async () => {
    for (const lang of ['en', 'ar']) {
      const page = await pages.open({ lang });
      await put(page, 'ir-plot', CHART);
      await page.keyboard.press('Tab');
      const note = page.locator('ir-plot [role=status]');
      const next = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight';
      await page.keyboard.press(next);
      const first = lang === 'ar' ? await note.textContent() : 'Jan, Sales: 12, Costs: 8';
      expect(await note.textContent()).toBe(first as string);
      await page.keyboard.press(next);
      expect(await note.textContent()).toContain('Feb');
      await page.keyboard.press('End');
      expect(await note.textContent()).toContain('Mar');
      await page.keyboard.press('Home');
      expect(await note.textContent()).toContain('Jan');
      await page.keyboard.press('Escape');
      expect(await note.isHidden()).toBe(true);
      const box = (await page.locator('ir-plot [role=application]').boundingBox())!;
      // The last row is at the far end, which is the left in a language read right to left.
      await page.mouse.move(box.x + box.width * (lang === 'ar' ? 0.1 : 0.9), box.y + box.height / 2);
      expect(await note.textContent()).toContain('Mar');
      await page.close();
    }
  }, 60_000);

  test('a box of another width is drawn again at it', async () => {
    const page = await pages.open();
    await put(page, 'ir-plot', CHART);
    await page.setViewportSize({ width: 400, height: 700 });
    await page.waitForFunction(() => document.querySelector('ir-plot [role=application] > svg')?.getAttribute('viewBox') === '0 0 368 400');
    expect(pages.errors).toEqual([]);
    await page.close();
  }, 30_000);
});

describe('the faults and settings of 0203', () => {
  test('a bare plot takes the height it is given, and a plot in a row has width', async () => {
    const page = await pages.open();
    await put(page, 'ir-plot', { ...CHART, bare: 'true', minheight: 'tall' });
    expect(await page.locator('ir-plot [role="application"]').evaluate(box => box.clientHeight)).toBeGreaterThan(56);
    await page.evaluate(() => {
      const plot = document.querySelector('ir-plot')!;
      const row = document.createElement('ir-row');
      plot.replaceWith(row);
      row.append(plot);
    });
    expect((await page.locator('ir-plot').boundingBox())!.width).toBeGreaterThan(200);
    await page.close();
  }, 30_000);

  test('the axis ends at its most, and the key of cells has no pattern', async () => {
    const page = await pages.open();
    await put(page, 'ir-plot', { ...CHART, min: '0', max: '120' });
    const words = await page.locator('ir-plot [role="application"] > svg text').allTextContents();
    expect(words).toContain('120');
    expect(words).not.toContain('150');
    await put(page, 'ir-plot', { ...CHART, look: 'cells' });
    expect(await page.locator('ir-plot > ul pattern').count()).toBe(0);
    await page.close();
  }, 30_000);

  for (const look of ['radar', 'radial', 'funnel', 'pyramid', 'tree', 'waffle', 'flows', 'map']) {
    test(`${look} is drawn, moved through by keys and passes axe`, async () => {
      const page = await pages.open();
      const rows = ROWS.map((row, at) => ({ ...row, to: 'Total', shape: { type: 'Polygon', coordinates: [[[at, 0], [at + 1, 0], [at + 1, 1], [at, 0]]] } }));
      const own = look === 'flows' ? { source: 'month', target: 'to' } : look === 'map' ? { shape: 'shape' } : {};
      await put(page, 'ir-plot', { ...CHART, rows, look, ...own });
      expect(await page.locator('ir-plot [role="application"] > svg > *').count()).toBeGreaterThan(1);
      await page.locator('ir-plot [role="application"]').focus();
      await page.keyboard.press('ArrowRight');
      expect(await page.locator('ir-plot [role="status"]').textContent()).toContain('Jan');
      expect(await axeFinds(page)).toEqual([]);
      await page.close();
    }, 30_000);
  }

  test('a note can list its series, and a zoomed plot shows some rows and keeps them all in its table', async () => {
    const page = await pages.open();
    await put(page, 'ir-plot', { ...CHART, note: 'list', zoom: 'true' });
    await page.locator('ir-plot [role="application"]').focus();
    await page.keyboard.press('ArrowRight');
    expect(await page.locator('ir-plot [role="status"]').textContent()).toBe('Jan\nSales: 12\nCosts: 8');
    await page.keyboard.press('+');
    expect(await page.locator('ir-plot [role="status"]').textContent()).toContain(' – ');
    expect(await page.locator('ir-plot tbody tr').count()).toBe(3);
    await page.close();
  }, 30_000);
});

describe('the ends of a funnel and a pyramid (0203)', () => {
  test('each stage is as wide, and each layer as tall, as its figure says', async () => {
    const page = await pages.open();
    const rows = [{ month: 'Jan', sales: 180 }, { month: 'Feb', sales: 90 }];
    const chart = { label: 'Stages', rows, x: 'month', series: [{ value: 'sales' }], nameone: 'Sales' };
    const boxes = (): Promise<{ width: number; height: number }[]> => page.locator('ir-plot [role="application"] > svg > path:not([fill])').evaluateAll(paths => paths.map(path => { const box = (path as SVGPathElement).getBBox(); return { width: box.width, height: box.height }; }));
    await put(page, 'ir-plot', { ...chart, look: 'funnel' });
    const stages = await boxes();
    expect(stages[1]!.width / stages[0]!.width).toBeCloseTo(0.5, 3);
    await put(page, 'ir-plot', { ...chart, look: 'pyramid' });
    const layers = await boxes();
    expect(layers[0]!.height / layers[1]!.height).toBeCloseTo(2, 3);
    await page.close();
  }, 30_000);

  test('a sunburst says every slice by its path', async () => {
    const page = await pages.open();
    const rows = [{ name: 'Food', under: [{ name: 'Fruit', spent: 3 }, { name: 'Bread', spent: 1 }] }, { name: 'Rent', spent: 6 }];
    await put(page, 'ir-plot', { label: 'Spending', rows, x: 'name', within: 'under', look: 'sunburst', series: [{ value: 'spent' }], nameone: 'Spent' });
    expect(await page.locator('ir-plot tbody th').allTextContents()).toEqual(['Food', 'Food – Fruit', 'Food – Bread', 'Rent']);
    expect(await page.locator('ir-plot > ul li').allTextContents()).toEqual(['Food', 'Rent']);
    expect(await axeFinds(page)).toEqual([]);
    await page.close();
  }, 30_000);
});

describe('names inside upright bars', () => {
  const texts = (page: Page): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('ir-plot svg text')].map(one => one.textContent ?? ''));

  test('a name that fits is written in its bar, and not again under the axis', async () => {
    const page = await pages.open();
    await put(page, 'ir-plot', { label: 'Sales', rows: ROWS, x: 'month', series: [{ value: 'sales' }], nameone: 'Sales', values: 'both', valueplace: 'inside' });
    const seen = await texts(page);
    expect(seen.filter(one => one.includes('Jan'))).toHaveLength(1);
    expect(seen).not.toContain('Jan');
    expect(await axeFinds(page)).toEqual([]);
    await page.close();
  }, 30_000);

  test('a bar too small for its name keeps the name under the axis', async () => {
    const page = await pages.open();
    const rows = [{ month: 'A very long name that no bar of this height could ever hold in any direction at all, however it is turned', sales: 1 }, { month: 'Feb', sales: 100 }];
    await put(page, 'ir-plot', { label: 'Sales', rows, x: 'month', series: [{ value: 'sales' }], nameone: 'Sales', values: 'both', valueplace: 'inside' });
    expect(await texts(page)).toContain(rows[0]!.month);
    await page.close();
  }, 30_000);
});

describe('many plots at once', () => {
  // Read in turn with the drawing, each plot has the browser style and lay out the whole page again.
  test('are all measured before any is drawn: a change of size costs the same layouts for eight as for one', async () => {
    const page = await pages.open();
    const session = await page.context().newCDPSession(page);
    await session.send('Performance.enable');
    const counts = async (): Promise<{ styles: number; layouts: number }> => {
      const { metrics } = await session.send('Performance.getMetrics');
      const of = (name: string): number => metrics.find(one => one.name === name)!.value;
      return { styles: of('RecalcStyleCount'), layouts: of('LayoutCount') };
    };
    const narrowed = async (plots: number): Promise<{ styles: number; layouts: number }> => {
      await page.evaluate(async ([count, settings]) => {
        const main = document.querySelector('main')!;
        main.style.width = '';
        main.replaceChildren(
          ...Array.from({ length: count as number }, () => {
            const plot = document.createElement('ir-plot');
            for (const [name, value] of Object.entries(settings as Record<string, unknown>)) plot.setAttribute(name, typeof value === 'string' ? value : JSON.stringify(value));
            return plot;
          }),
        );
        await new Promise(done => setTimeout(done, 300));
      }, [plots, { ...CHART, series: [{ value: 'sales' }], look: 'donut', thickness: 'thin' }] as const);
      const before = await counts();
      await page.evaluate(async () => {
        document.querySelector('main')!.style.width = '420px';
        await new Promise(done => setTimeout(done, 300));
      });
      const after = await counts();
      // Each was drawn again at its new width.
      const drawn = await page.evaluate(() => [...document.querySelectorAll('ir-plot [role="application"]')].map(box => box.querySelector(':scope > svg')?.getAttribute('viewBox') === `0 0 ${box.clientWidth} ${box.clientHeight}`));
      expect(drawn).toEqual(Array.from({ length: plots }, () => true));
      return { styles: after.styles - before.styles, layouts: after.layouts - before.layouts };
    };
    const one = await narrowed(1);
    expect(await narrowed(8)).toEqual(one);
    expect(pages.errors).toEqual([]);
    await page.close();
  }, 60_000);

  test('one alone still draws in a shadow root, right to left, once a hidden panel is shown, and when a setting changes', async () => {
    const page = await pages.open({ lang: 'ar' });
    const result = await page.evaluate(async settings => {
      const wait = (): Promise<unknown> => new Promise(done => setTimeout(done, 200));
      const panel = document.createElement('div');
      panel.hidden = true;
      const root = panel.attachShadow({ mode: 'open' });
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(`${await (await fetch('/brands.css')).text()}\n${await (await fetch('/atoms.css')).text()}`);
      root.adoptedStyleSheets = [sheet];
      const plot = document.createElement('ir-plot');
      for (const [name, value] of Object.entries(settings)) plot.setAttribute(name, typeof value === 'string' ? value : JSON.stringify(value));
      root.append(plot);
      document.querySelector('main')!.replaceChildren(panel);
      await wait();
      panel.hidden = false;
      await wait();
      const box = plot.querySelector<HTMLElement>('[role="application"]')!;
      const size = (): boolean => box.querySelector(':scope > svg')?.getAttribute('viewBox') === `0 0 ${box.clientWidth} ${box.clientHeight}`;
      const first = box.querySelector(':scope > svg')!.outerHTML;
      const shown = box.clientWidth > 0 && size();
      plot.setAttribute('thickness', 'heavy');
      await wait();
      return { shown, changed: size() && box.querySelector(':scope > svg')!.outerHTML !== first, probes: box.querySelectorAll(':scope > span').length };
    }, { ...CHART, series: [{ value: 'sales' }], look: 'donut', thickness: 'thin' });
    expect(result).toEqual({ shown: true, changed: true, probes: 0 });
    expect(pages.errors).toEqual([]);
    await page.close();
  }, 30_000);

  test('a thickness step says how wide a ring is, in a donut and in radial bars that run across', async () => {
    const page = await pages.open();
    const widths: Record<string, number[]> = {};
    for (const settings of [{ look: 'donut' }, { look: 'radial', across: 'true' }]) {
      for (const thickness of ['thin', 'heavy', undefined]) {
        await put(page, 'ir-plot', { ...CHART, series: [{ value: 'sales' }], ...settings, ...(thickness === undefined ? {} : { thickness }) });
        // A ring's sector runs out along one radius and back along a smaller one.
        const radii = await page.evaluate(() => [...document.querySelector('ir-plot svg path[d*="A"]')!.getAttribute('d')!.matchAll(/A([\d.]+) /g)].map(found => Number(found[1])));
        (widths[settings.look] ??= []).push(Math.round(radii[0]! - radii[1]!));
      }
    }
    const steps = await page.evaluate(() => ['thin', 'heavy'].map(step => {
      const probe = document.body.appendChild(document.createElement('span'));
      probe.className = `ir-thickness-${step}`;
      probe.style.cssText = 'position:absolute;inline-size:var(--ir-thickness)';
      return probe.offsetWidth;
    }));
    for (const [thin, heavy, unsaid] of Object.values(widths)) {
      expect([thin, heavy]).toEqual(steps);
      expect([thin, heavy]).not.toContain(unsaid!);
    }
    await page.close();
  }, 60_000);
});

describe('many tables that keep their heads', () => {
  test('are all measured before any is written: a change of size costs the same layouts for six as for one', async () => {
    const page = await pages.open();
    const session = await page.context().newCDPSession(page);
    await session.send('Performance.enable');
    const layouts = async (): Promise<number> => (await session.send('Performance.getMetrics')).metrics.find(one => one.name === 'LayoutCount')!.value;
    const narrowed = async (tables: number): Promise<number> => {
      await page.evaluate(async count => {
        const main = document.querySelector('main')!;
        main.style.width = '';
        main.replaceChildren(
          ...Array.from({ length: count }, () => {
            const table = document.createElement('ir-table');
            table.setAttribute('caption', 'Sales');
            table.setAttribute('stickyheads', 'true');
            table.setAttribute('stickycolumns', '1');
            for (const [slot, words] of [['headers', 'Month of the year'], ['headers', 'Sales in the month'], ['cells', 'January'], ['cells', 'Twelve']]) {
              const cell = table.appendChild(document.createElement('span'));
              cell.dataset.irSlot = slot;
              cell.textContent = words!;
            }
            return table;
          }),
        );
        await new Promise(done => setTimeout(done, 300));
      }, tables);
      const before = await layouts();
      // Narrow enough that each head takes another line and no column has room to stay.
      await page.evaluate(async () => {
        document.querySelector('main')!.style.width = '120px';
        await new Promise(done => setTimeout(done, 300));
      });
      const cost = (await layouts()) - before;
      const fitted = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('ir-table > div')].map(box => box.style.getPropertyValue('--ir-table-head') === `${box.querySelector('thead')!.offsetHeight}px`));
      expect(fitted).toEqual(Array.from({ length: tables }, () => true));
      return cost;
    };
    const one = await narrowed(1);
    expect(await narrowed(6)).toBe(one);
    expect(pages.errors).toEqual([]);
    await page.close();
  }, 60_000);
});
