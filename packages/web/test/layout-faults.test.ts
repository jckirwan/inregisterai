import { describe, expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** Four things the layout atoms and behaviours got wrong, each seen in Chromium. */
const { open, errors } = layoutHarness();

const words = (text: string) => ({ text: { text } });
const card = (text: string) => ({ card: { boxwidth: 'lg', body: [words(text)] } });

describe('a focus ring round a row, a stack or a card', () => {
  for (const name of ['row', 'stack'] as const) {
    test(`is drawn round a ${name} while something in it has focus`, async () => {
      const { page } = await open([{ [name]: { react: 'ring', children: [{ button: { label: 'a' } }] } }]);
      const ring = () => page.$eval(`main ir-${name}`, one => { const style = getComputedStyle(one); return [style.outlineStyle, Number.parseFloat(style.outlineWidth) > 0 && style.outlineStyle !== 'none']; });
      expect((await ring())[1]).toBe(false);
      await page.keyboard.press('Tab');
      expect(await ring()).toEqual(['solid', true]);
      await page.close();
    });
  }
});

describe('a marquee over a row that wraps', () => {
  for (const narrow of ['wrap', 'keep'] as const) {
    test(`is one line that moves, with narrow ${narrow}`, async () => {
      const { page } = await open(
        [
          { stack: { boxwidth: '4xl', children: [{ row: { narrow, handle: 'logos', behaviours: [{ marquee: { playing: true, play: '@handle.play' } }], children: ['a', 'b', 'c', 'd', 'e', 'f'].map(one => card(one)) } }] } },
          { button: { label: 'pause', handle: 'play' } },
        ],
        { motion: true, width: 1200 },
      );
      await page.waitForTimeout(300);
      const seen = await page.$eval('main ir-row', row => ({ wrap: getComputedStyle(row).flexWrap, tops: [...new Set([...row.children].map(one => Math.round(one.getBoundingClientRect().top)))].length, widths: [...new Set([...row.children].map(one => Math.round((one as HTMLElement).offsetWidth)))], moving: row.firstElementChild!.getAnimations().length }));
      expect(seen.wrap).toBe('nowrap');
      expect(seen.tops).toBe(1);
      expect(seen.widths.length).toBe(1);
      expect(seen.moving).toBe(1);
      await page.close();
    });
  }
});

describe('drag on a scroll strip', () => {
  const blocks = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(one => card(one));
  const buttons = [{ button: { label: 'back', handle: 'back' } }, { button: { label: 'next', handle: 'next' } }];
  const drag = async (box: boolean) => {
    const strip = { 'scroll-strip': { ...(box ? { box: '@handle.row' } : {}), previous: '@handle.back', next: '@handle.next', drag: true } };
    const drawn = box
      ? [{ row: { handle: 'row', children: blocks } }, { row: { behaviours: [strip], children: buttons } }]
      : [{ 'scroll-box': { behaviours: [strip], children: [{ row: { children: blocks } }] } }, ...buttons];
    const { page } = await open(drawn, { width: 900 });
    const rowAt = (await page.locator('main ir-row').first().boundingBox())!;
    const first = () => page.$eval('main ir-card', one => Math.round(one.getBoundingClientRect().left));
    const before = await first();
    await page.mouse.move(rowAt.x + 500, rowAt.y + 10);
    await page.mouse.down();
    await page.mouse.move(rowAt.x + 300, rowAt.y + 10, { steps: 5 });
    await page.mouse.up();
    return { page, moved: before - (await first()) };
  };

  test('moves the strip the behaviour is on', async () => {
    const { page, moved } = await drag(false);
    expect(moved).toBeGreaterThan(150);
    await page.close();
  });

  test('moves a wrapping row named as its box, and the buttons work it too', async () => {
    const { page, moved } = await drag(true);
    expect(moved).toBeGreaterThan(150);
    await page.getByRole('button', { name: 'back' }).click();
    expect(await page.$eval('main ir-row', one => one.scrollLeft)).toBeLessThan(150);
    await page.close();
  });
});

describe('the light round a card', () => {
  test('shows along each of its four edges', async () => {
    const { page } = await open([{ card: { motion: 'beam', boxwidth: 'lg', body: [words('a'), words('b'), words('c')] } }], { motion: true });
    const box = (await page.locator('main ir-card').boundingBox())!;
    // Held at the middle of each side in turn, with the same picture taken with the light off to compare.
    const lit = async (at: number) => {
      await page.$eval('main ir-card', (one, time) => { for (const run of one.getAnimations({ subtree: true })) { run.pause(); run.currentTime = time; } }, at);
      return page.screenshot({ clip: box });
    };
    const dark = await page.addStyleTag({ content: 'ir-card::before { visibility: hidden }' });
    const off = await page.screenshot({ clip: box });
    await dark.evaluate(tag => (tag as Element).remove());
    const counts: number[] = [];
    for (const at of [300, 900, 1500, 2100]) {
      const shot = await lit(at);
      counts.push(await page.evaluate(async ([one, other]) => {
        const read = async (data: string) => { const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()); const canvas = new OffscreenCanvas(image.width, image.height); const context = canvas.getContext('2d')!; context.drawImage(image, 0, 0); return context.getImageData(0, 0, image.width, image.height).data; };
        const [a, b] = [await read(one!), await read(other!)];
        let changed = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > 30) changed += 1;
        return changed;
      }, [shot.toString('base64'), off.toString('base64')]));
    }
    for (const count of counts) expect(count).toBeGreaterThan(30);
    await page.close();
  });
});

test('nothing went wrong on the page', () => {
  expect(errors).toEqual([]);
});
