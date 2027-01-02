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

  test('a wash that is not a step adds no class', async () => {
    const page = await draw([{ highlight: { text: 'A cafe.', terms: ['cafe'], washes: ['1 ir:fixed ir:inset-0'] } }]);
    expect(await page.locator('mark').getAttribute('class')).toContain('ir:bg-ir-mark-surface');
    expect(await page.locator('mark').getAttribute('class')).not.toContain('ir:fixed');
    await page.close();
  });

  test('a bar in parts writes each name inside its part', async () => {
    const page = await draw([{ progress: { label: 'Storage', max: 100, shownames: true, sections: [{ value: 50, name: 'Photos' }, { value: 30, name: 'Video' }] } }]);
    const bar = await rect(page, '[data-ir-parts]');
    const parts = await page.locator('[data-ir-parts] > span').evaluateAll(all => all.map(one => [one.getBoundingClientRect().width, one.textContent] as const));
    expect(parts.map(one => one[1])).toEqual(['Photos', 'Video']);
    expect(Math.round((parts[0]![0] / bar.width) * 10)).toBe(5);
    expect(bar.height).toBeGreaterThan(16);
    const colours = await page.locator('[data-ir-parts] > span').evaluateAll(all => all.map(one => getComputedStyle(one).backgroundColor));
    expect(new Set(colours).size).toBe(2);
    expect(colours).not.toContain('rgba(0, 0, 0, 0)');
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

describe('the recipes', () => {
  const picture = { src: '/assets/one.png', alt: 'One', width: 320, height: 180 };

  test('compare-picture: the handle is on the divider over the pictures, and moves by pointer and key', async () => {
    const page = await draw([{ 'compare-picture': { before: picture, after: picture, ratio: 'wide', onpicture: true, label: 'Show more of the old picture' } }]);
    const pictures = await rect(page, 'ir-layer');
    const line = (): Promise<number> => page.locator('[data-ir-reveal]').evaluate(element => element.getBoundingClientRect().x + element.getBoundingClientRect().width / 2);
    await page.locator('[data-ir-reveal]').waitFor();
    expect(Math.abs((await line()) - (pictures.x + pictures.width / 2))).toBeLessThan(3);
    await page.mouse.move(pictures.x + pictures.width * 0.5, pictures.y + pictures.height / 2);
    await page.mouse.down();
    await page.mouse.move(pictures.x + pictures.width * 0.2, pictures.y + pictures.height / 2, { steps: 4 });
    await page.mouse.up();
    expect(Math.abs((await line()) - (pictures.x + pictures.width * 0.2))).toBeLessThan(4);
    const slider = page.getByRole('slider', { name: 'Show more of the old picture' });
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(await slider.inputValue()).toBe('22');
    expect(await page.locator('[data-ir-reveal] > span').evaluate(element => getComputedStyle(element).outlineStyle)).toBe('solid');
    await page.close();
  });

  test('tooltip: a key stands after the words in the note colours', async () => {
    const page = await draw([{ tooltip: { text: 'Search', keylabel: 'K', trigger: [{ button: { label: 'Find' } }] } }]);
    await page.getByRole('button', { name: 'Find' }).focus();
    const key = page.locator('kbd');
    await key.waitFor();
    const [ink, words] = await key.evaluate(element => [getComputedStyle(element).color, getComputedStyle(element.closest('ir-card')!).color, getComputedStyle(element.closest('ir-card')!.querySelector('p')!).color].slice(0, 3).filter((_, at) => at !== 1));
    expect(ink).toBe(words);
    await page.close();
  });

  test('calendar: the month is a heading of the rank asked for', async () => {
    const page = await draw([{ calendar: { titlerank: 3, start: '2026-06-10', previouslabel: 'Previous month', nextlabel: 'Next month', label: 'Dates' } }]);
    await page.getByRole('heading', { level: 3, name: 'June 2026' }).waitFor();
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('heading', { level: 3, name: 'July 2026' }).waitFor();
    await page.close();
  });

  test('zoom-picture: a turned picture stays turned while larger', async () => {
    const page = await draw([{ 'zoom-picture': { name: 'landscape', ratio: 'wide', turn: 'quarter', label: 'Plan', inlabel: 'In', outlabel: 'Out', resetlabel: 'All' } }]);
    await page.getByRole('button', { name: 'In' }).click();
    expect(await page.locator('ir-image img').evaluate(element => getComputedStyle(element).rotate)).toBe('90deg');
    await page.close();
  });

  test('moment-clock: counts down to a moment and up from one', async () => {
    const soon = new Date(Date.now() + 90_000).toISOString();
    const ago = new Date(Date.now() - 3_605_000).toISOString();
    const page = await draw([{ 'moment-clock': { until: soon, label: 'Ends in' } }, { 'moment-clock': { since: ago, label: 'Open for' } }]);
    await page.waitForFunction(() => /01:2\d/.test(document.body.textContent ?? '') && /1:00:0\d/.test(document.body.textContent ?? ''));
    const before = await page.locator('main').textContent();
    await page.waitForTimeout(1200);
    expect(await page.locator('main').textContent()).not.toBe(before);
    await page.close();
  });

  test('marked-code: the picture stands in the middle of the code', async () => {
    const page = await draw([{ 'marked-code': { value: 'https://example.com', picture: 'logo', label: 'Open the ticket' } }]);
    const code = await rect(page, 'ir-qr-code');
    const mark = await rect(page, 'ir-image');
    expect(Math.abs(mark.x + mark.width / 2 - (code.x + code.width / 2))).toBeLessThan(2);
    expect((mark.width * mark.height) / (code.width * code.height)).toBeLessThan(0.15);
    await page.close();
  });
});

describe('a carousel', () => {
  const SLIDES = [
    { key: 'a', title: 'One', body: 'First words' },
    { key: 'b', title: 'Two', body: 'Second words' },
    { key: 'c', title: 'Three', body: 'Third words' },
  ];
  const carousel = { carousel: { slides: SLIDES, label: 'Highlights', previouslabel: 'Back', nextlabel: 'On', playlabel: 'Play', pauselabel: 'Pause' } };

  for (const lang of ['en', 'ar']) {
    test(`the slides follow a dragging pointer, with the next beside them (${lang})`, async () => {
      const page = await draw([carousel]);
      // The sample has no language read from right to left, so the page is turned round as one would be.
      if (lang === 'ar') await page.locator('[data-ir-page]').evaluate(element => element.setAttribute('dir', 'rtl'));
      const heading = page.getByRole('heading', { name: 'One' });
      await heading.waitFor();
      const start = (await heading.boundingBox())!;
      // Toward the start of the reading direction brings the next.
      const way = lang === 'ar' ? 1 : -1;
      const x = 400;
      const y = start.y + start.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + way * 120, y, { steps: 5 });
      const held = (await heading.boundingBox())!;
      expect(Math.round(held.x - start.x)).toBe(way * 120);
      const next = (await page.getByText('Two', { exact: true }).boundingBox())!;
      expect(next.y).toBe(start.y);
      expect(Math.sign(next.x - held.x)).toBe(-way);
      await page.mouse.up();
      await page.getByRole('heading', { name: 'Two' }).waitFor();
      expect((await page.getByRole('heading', { name: 'Two' }).boundingBox())!.x).toBe(start.x);
      expect(await page.getByRole('heading').count()).toBe(1);
      expect(await page.locator('[style*="translate"]').count()).toBe(0);
      await page.close();
    });
  }

  test('a short drag runs back, and changes nothing', async () => {
    const page = await draw([carousel]);
    const heading = page.getByRole('heading', { name: 'One' });
    await heading.waitFor();
    const start = (await heading.boundingBox())!;
    await page.mouse.move(400, start.y + 5);
    await page.mouse.down();
    await page.mouse.move(380, start.y + 5, { steps: 3 });
    await page.mouse.up();
    expect((await heading.boundingBox())!.x).toBe(start.x);
    expect(await page.getByRole('heading').count()).toBe(1);
    expect(await page.locator('[style*="translate"]').count()).toBe(0);
    await page.close();
  });
});
