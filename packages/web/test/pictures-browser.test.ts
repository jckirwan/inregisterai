/** Pictures, code, headings, marks and rings, drawn by `drawPage` in Chromium with the release's stylesheet. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import type { Page } from 'playwright';
import { atomPages, type AtomPages } from './dom/atom-page.ts';

let pages: AtomPages;
beforeAll(async () => {
  pages = await atomPages('pictures-entry.ts');
}, 90_000);
afterAll(async () => {
  await pages?.close();
});

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#696"/></svg>';

/** A page with the composition on it, written as a definition writes one. */
async function draw(composition: readonly object[], options: Parameters<AtomPages['open']>[0] & { readonly cards?: Record<string, object> } = {}): Promise<Page> {
  const page = await pages.open(options);
  await page.route(/\.(png|jpe?g|webp|avif)$|\/[0-9a-f]{40,}|\/assets\//, route => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await page.evaluate(([list, cards]) => (Reflect.get(window, 'put') as (list: unknown, cards: unknown) => void)(list, cards), [composition, options.cards ?? {}] as const);
  return page;
}

const rect = (page: Page, selector: string): Promise<{ x: number; y: number; width: number; height: number }> => page.locator(selector).first().evaluate(element => element.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number });

describe('faults that showed only on a site', () => {
  test('numbered code keeps a line each, and a balanced heading is balanced, with the release stylesheet', async () => {
    const page = await draw([{ 'code-sample': { code: 'a\n\nb', linenumbers: true } }, { heading: { text: 'one two three', wrap: 'balance' } }, { divider: { label: 'Start', align: 'start' } }]);
    const tops = await page.locator('ir-code-sample code > span').evaluateAll(rows => rows.map(row => Math.round(row.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(3);
    expect(await page.locator('h2').evaluate(element => getComputedStyle(element).textWrapStyle)).toBe('balance');
    // The line before the words is the short one.
    expect(await page.locator('ir-divider').evaluate(element => Number.parseFloat(getComputedStyle(element, '::before').width) < Number.parseFloat(getComputedStyle(element, '::after').width))).toBe(true);
    await page.close();
  });

  test('a bar with no track draws none', async () => {
    const page = await draw([{ progress: { label: 'x', value: 40, max: 100, track: 'none' } }]);
    expect(await page.locator('progress').evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    await page.close();
  });

  test('words in the middle of a ring wrap inside it', async () => {
    const page = await draw([{ progress: { label: 'y', look: 'ring', value: 65, max: 100, width: 'thumb', words: 'Storage in use', size: 'small' } }]);
    const ring = await rect(page, 'ir-progress');
    const words = await page.locator('ir-progress > span').evaluate(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return [...range.getClientRects()].map(one => [one.left, one.right]);
    });
    for (const [left, right] of words) {
      expect(left).toBeGreaterThan(ring.x + ring.width * 0.12);
      expect(right).toBeLessThan(ring.x + ring.width * 0.88);
    }
    await page.close();
  });

  test('a picture turned a quarter stays in the room it keeps', async () => {
    const page = await draw([{ image: { name: 'landscape', ratio: 'wide', fit: 'contain', turn: 'quarter', boxwidth: 'lg' } }, { row: { children: [{ image: { name: 'landscape', ratio: 'wide', turn: 'three-quarters' } }, { text: { text: 'Beside' } }] } }]);
    for (const at of [0, 1]) {
      const host = await page.locator('ir-image').nth(at).evaluate(element => element.getBoundingClientRect().toJSON() as DOMRect);
      const picture = await page.locator('ir-image img').nth(at).evaluate(element => element.getBoundingClientRect().toJSON() as DOMRect);
      expect(host.width).toBeGreaterThan(100);
      expect(Math.round(picture.width)).toBe(Math.round(host.width));
      expect(Math.round(picture.height)).toBe(Math.round(host.height));
    }
    await page.close();
  });

  test('what comes after a stretched picture in a layer is drawn over it', async () => {
    const page = await draw([{ layer: { fill: [{ image: { name: 'landscape', width: 'full', fit: 'cover', stretch: true } }, { stack: { padding: 4, children: [{ text: { text: 'Words over the picture' } }] } }] } }]);
    const words = await rect(page, 'ir-text p');
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('ir-text') !== null, [words.x + 5, words.y + words.height / 2])).toBe(true);
    await page.close();
  });
});
