import { expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** A part that unfolds sideways and says when it has, the line a list of contents reads by, and what was there already. */
const { open, errors } = layoutHarness();
const words = (text: string) => ({ text: { text } });

const across = {
  name: 'across-panel',
  level: 'block',
  kind: 'composition',
  purpose: 'Test block.',
  local: { open: { shape: 'boolean', start: false, purpose: 'Shown.' } },
  composition: [
    {
      button: {
        label: 'More',
        behaviours: [{ disclose: { open: '@local.open', panel: '@handle.panel', motion: 'unfold-across', pace: 'slow' } }],
        'on expand': { set: { 'local.open': '@event.open' } },
      },
    },
    { stack: { handle: 'panel', children: [words('inside')] } },
  ],
};

for (const rtl of [false, true]) {
  test(`a part unfolds across from the start side and says when it ends, ${rtl ? 'right to left' : 'left to right'}`, async () => {
    const { page, problems } = await open([{ 'across-panel': {} }], { motion: true, rtl, cards: [across] });
    expect(problems.filter(one => /across|disclose/.test(one) && !/IR712|IR201/.test(one))).toEqual([]);
    await page.evaluate(() => {
      const told: boolean[] = [];
      (window as unknown as { told: boolean[] }).told = told;
      document.addEventListener('settled', event => told.push((event as CustomEvent<{ open: boolean }>).detail.open), true);
    });
    const panel = page.locator('main ir-stack').last();
    await page.getByRole('button', { name: 'More' }).click();
    // Held half way, it is narrower than it will be and starts at the start side.
    const half = await panel.evaluate(one => {
      for (const run of one.getAnimations()) {
        run.pause();
        run.currentTime = 40;
      }
      return { width: one.getBoundingClientRect().width, left: one.getBoundingClientRect().left, right: one.getBoundingClientRect().right };
    });
    const full = await panel.evaluate(one => {
      for (const run of one.getAnimations()) run.finish();
      return { width: one.getBoundingClientRect().width, left: one.getBoundingClientRect().left, right: one.getBoundingClientRect().right };
    });
    expect(half.width).toBeLessThan(full.width * 0.8);
    expect(Math.abs(rtl ? half.right - full.right : half.left - full.left)).toBeLessThan(2);
    await page.waitForFunction(() => (window as unknown as { told: boolean[] }).told.length === 1);
    await page.getByRole('button', { name: 'More' }).click();
    await page.waitForFunction(() => (window as unknown as { told: boolean[] }).told.length === 2);
    expect(await page.evaluate(() => (window as unknown as { told: boolean[] }).told)).toEqual([true, false]);
    await page.close();
  });
}

test('the entry is marked once its part has passed the named line', async () => {
  const marked = async (line: string) => {
    const parts = ['a', 'b'].map(name => ({ region: { kind: 'section', anchor: name, label: name, children: [{ stack: { height: 'screen', children: [words(name)] } }] } }));
    const { page } = await open([{ stack: { behaviours: [{ 'mark-in-view': { line } }], children: ['a', 'b'].map(name => ({ link: { to: `\\#${name}`, label: name } })) } }, ...parts], { height: 600 });
    await page.evaluate(() => {
      const at = document.getElementById('b')!.getBoundingClientRect().top;
      window.scrollBy(0, at - window.innerHeight * 0.4);
    });
    await page.waitForTimeout(300);
    const now = await page.$eval('[aria-current=location]', one => one.textContent);
    await page.close();
    return now;
  };
  expect([await marked('top'), await marked('third'), await marked('middle')]).toEqual(['a', 'a', 'b']);
});

test('nothing went wrong on the page', () => {
  expect(errors).toEqual([]);
});
