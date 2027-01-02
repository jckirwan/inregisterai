import { describe, expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** Words inside a line, in Chromium: a "more" after the ellipsis, and words only heard that are no paragraph. */
const h = layoutHarness();

const long = 'A passage that runs on for long enough to be cut. '.repeat(12);

const more = {
  name: 't-more',
  level: 'block',
  kind: 'composition',
  purpose: 'Test passage.',
  props: { words: 'string' },
  local: { open: { shape: 'boolean', start: false, purpose: 'Shown.' } },
  composition: [
    {
      stack: {
        gap: 2,
        align: 'start',
        children: [
          { text: { text: '@props.words', clamp: 3, handle: 'words' } },
          {
            button: {
              emphasis: 'text',
              label: 'more',
              behaviours: [{ 'unfold-cut': { open: '@local.open', panel: '@handle.words', inline: true } }],
              'on expand': { set: { 'local.open': '@event.open' } },
            },
          },
        ],
      },
    },
  ],
};

/** Where the words, their last line and the button are. */
const places = (page: import('playwright').Page) =>
  page.evaluate(() => {
    const words = document.querySelector('main p')!;
    const button = document.querySelector<HTMLElement>('main button')!;
    const [box, at] = [words.getBoundingClientRect(), button.getBoundingClientRect()];
    const range = document.createRange();
    range.selectNodeContents(words);
    // The lines drawn inside the box, and whether any of them runs under the button.
    const under = [...range.getClientRects()].some(one => one.bottom <= box.bottom + 1 && one.bottom > at.top + at.height / 2 && one.right > at.left + 1 && one.left < at.right - 1);
    return { lines: Math.round(box.height / Number.parseFloat(getComputedStyle(words).lineHeight)), inLine: at.top + at.height / 2 > box.bottom - Number.parseFloat(getComputedStyle(words).lineHeight) && at.top + at.height / 2 < box.bottom, atEnd: Math.round(box.right - at.right), atStart: Math.round(at.left - box.left), under, height: at.height, room: words.hasAttribute('data-ir-more-room') };
  });

describe('unfold-cut inline', () => {
  test('the button stands in the last line after the words, and under them once open', async () => {
    const { page } = await h.open([{ 't-more': { words: long } }], { cards: [more], width: 420 });
    const shut = await places(page);
    expect(shut).toMatchObject({ lines: 3, inLine: true, atEnd: 0, under: false, room: true });
    // No taller than a line, so it covers none of the line above, and never under 24px.
    expect(shut.height).toBeGreaterThanOrEqual(24);
    expect(shut.height).toBeLessThanOrEqual(25);
    await page.getByRole('button', { name: 'more' }).click();
    await page.waitForTimeout(100);
    expect(await places(page)).toMatchObject({ inLine: false, atStart: 0, room: false });
    await page.getByRole('button', { name: 'more' }).press('Enter');
    await page.waitForTimeout(100);
    expect(await places(page)).toMatchObject({ lines: 3, inLine: true, atEnd: 0 });
    // Narrower, it follows.
    await page.setViewportSize({ width: 330, height: 800 });
    await page.waitForTimeout(200);
    expect(await places(page)).toMatchObject({ inLine: true, atEnd: 0, under: false });
    await page.context().close();
  });

  test('turns round right to left, and words that fit have no button', async () => {
    const { page } = await h.open([{ 't-more': { words: long } }], { cards: [more], width: 420, rtl: true });
    await page.setViewportSize({ width: 400, height: 800 });
    await page.waitForTimeout(200);
    expect(await places(page)).toMatchObject({ inLine: true, atStart: 0 });
    await page.context().close();
    const short = await h.open([{ 't-more': { words: 'Short.' } }], { cards: [more] });
    expect(await short.page.getByRole('button', { name: 'more' }).count()).toBe(0);
    expect((await places(short.page)).room).toBe(false);
    await short.page.context().close();
  });
});

describe('words only heard', () => {
  test('are no paragraph, and still name what points at them', async () => {
    const { page } = await h.open([{ text: { text: 'Shown words.' } }, { text: { text: 'Heard only.', unseen: true } }]);
    expect(await page.getByRole('paragraph').allInnerTexts()).toEqual(['Shown words.']);
    expect(await page.locator('main').ariaSnapshot()).toContain('Heard only.');
    await page.context().close();
  });
});
