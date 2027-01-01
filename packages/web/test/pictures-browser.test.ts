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

describe('words, marks and bars', () => {
  test('a caption may end in heavier words, and a divider with words is one separator named by them', async () => {
    const page = await draw([{ figure: { caption: 'Photo by', captiontail: 'Ada Vale', children: [{ image: { name: 'landscape' } }] } }, { divider: { label: 'Today' } }]);
    expect(await page.locator('figcaption').textContent()).toBe('Photo by Ada Vale');
    expect(await page.locator('figcaption strong').evaluate(element => Number(getComputedStyle(element).fontWeight))).toBeGreaterThanOrEqual(600);
    expect(await page.getByRole('separator', { name: 'Today' }).count()).toBe(1);
    await page.close();
  });

  test('a decorative dot is passed over by a screen reader', async () => {
    const page = await draw([{ 'status-dot': { state: 'online', label: 'Online', decorative: true } }, { 'status-dot': { state: 'away', label: 'Away' } }]);
    expect(await page.getByRole('img').count()).toBe(1);
    expect(await page.getByRole('img', { name: 'Away' }).count()).toBe(1);
    await page.close();
  });

  test('terms are found whatever their accents, each in its own colour', async () => {
    const page = await draw([{ highlight: { text: 'A Café and a crème, cafe\u0301 again.', terms: ['cafe', 'creme'], washes: ['success', 'danger'], noaccents: true } }]);
    const marks = await page.locator('mark').evaluateAll(all => all.map(one => [one.textContent, one.className]));
    expect(marks.map(one => one[0]!.normalize('NFC'))).toEqual(['Café', 'crème', 'café']);
    expect(marks.map(one => /ir-wash-[a-z0-9-]+/.exec(one[1]!)?.[0])).toEqual(['ir-wash-success', 'ir-wash-danger', 'ir-wash-success']);
    await page.close();
  });

  test('a bar in parts writes each name inside its part', async () => {
    const page = await draw([{ progress: { label: 'Storage', max: 100, shownames: true, sections: [{ value: 50, name: 'Photos' }, { value: 30, name: 'Video' }] } }]);
    const bar = await rect(page, '[data-ir-parts]');
    const parts = await page.locator('[data-ir-parts] > span').evaluateAll(all => all.map(one => [one.getBoundingClientRect().width, one.textContent] as const));
    expect(parts.map(one => one[1])).toEqual(['Photos', 'Video']);
    expect(Math.round((parts[0]![0] / bar.width) * 10)).toBe(5);
    expect(bar.height).toBeGreaterThan(16);
    expect(await page.getByRole('progressbar', { name: 'Storage' }).getAttribute('aria-valuetext')).toBe('Photos 50, Video 30');
    await page.close();
  });

  test('avatar letters fit the circle, and a registered picture in it names the person once', async () => {
    const page = await draw([{ avatar: { name: 'A User', initials: 'USER', size: 'small' } }, { avatar: { name: 'Team Four', image: 'logo' } }]);
    const circle = await rect(page, 'ir-avatar > span');
    const letters = await rect(page, 'ir-avatar > span > span');
    expect(letters.width).toBeLessThanOrEqual(circle.width);
    expect(await page.getByRole('img').count()).toBe(2);
    expect(await page.getByRole('img', { name: 'Team Four' }).locator('img').first().getAttribute('alt')).toBe('');
    await page.close();
  });

  test('a picture at an address says that it is loading, once', async () => {
    const page = await pages.open();
    await page.route('**/face.png', async route => {
      await new Promise(done => setTimeout(done, 300));
      await route.fulfill({ contentType: 'image/svg+xml', body: PICTURE });
    });
    await page.evaluate(() => {
      const heard: string[] = [];
      Reflect.set(window, 'said', heard);
      const avatar = document.createElement('ir-avatar');
      for (const name of ['loading', 'load']) avatar.addEventListener(name, () => heard.push(name));
      avatar.setAttribute('name', 'A User');
      avatar.setAttribute('src', '/face.png');
      document.querySelector('main')!.append(avatar);
      avatar.setAttribute('fill', 'secondary');
    });
    await page.waitForFunction(() => (Reflect.get(window, 'said') as string[]).includes('load'));
    expect(await page.evaluate(() => Reflect.get(window, 'said'))).toEqual(['loading', 'load']);
    await page.close();
  });

  test('a watermark takes a second line, an angle, a size, spacing and a picture', async () => {
    const page = await draw([{ watermark: { words: 'Draft', more: 'Ada Vale', angle: 'level', spacing: 'wide', size: 'heading', picture: 'logo' } }]);
    expect(await page.locator('ir-watermark text').allTextContents()).toEqual(['Draft', 'Ada Vale']);
    expect(await page.locator('ir-watermark g').getAttribute('transform')).toBe('rotate(0)');
    expect(await page.locator('ir-watermark image').getAttribute('href')).toBeTruthy();
    await page.close();
  });
});

describe('a QR code', () => {
  /** How far apart the code's dark and light are, as a ratio of their luminance. */
  const contrast = (page: Page): Promise<number> =>
    page.locator('ir-qr-code svg').evaluate(svg => {
      const light = (element: Element): number => {
        const canvas = document.createElement('canvas').getContext('2d')!;
        canvas.fillStyle = getComputedStyle(element).fill;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map(one => (one / 255 <= 0.04045 ? one / 255 / 12.92 : ((one / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      return (light(svg.firstElementChild!) + 0.05) / (light(svg.lastElementChild!) + 0.05);
    });

  test('a tone and a ground stay dark on light in every brand, and a higher level draws more', async () => {
    for (const brand of ['a', 'b', 'c']) {
      for (const tone of ['action', 'danger', 'accent', 'muted']) {
        const page = await draw([{ 'qr-code': { label: 'x', value: 'https://example.com/a', tone, ground: tone } }], { brand });
        expect(await contrast(page)).toBeGreaterThan(3);
        await page.close();
      }
    }
    const page = await draw([{ 'qr-code': { label: 'x', value: 'https://example.com/a-longer-address-to-hold' } }, { 'qr-code': { label: 'y', value: 'https://example.com/a-longer-address-to-hold', correction: 'high' } }]);
    const sizes = await page.locator('ir-qr-code svg').evaluateAll(all => all.map(one => Number(one.getAttribute('viewBox')!.split(' ')[2])));
    expect(sizes[1]).toBeGreaterThan(sizes[0]!);
    await page.close();
  });
});
