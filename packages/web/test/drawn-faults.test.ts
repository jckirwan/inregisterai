/**
 * Faults of drawing, each seen in Chromium: a page is drawn as a site draws it, with the atoms' own stylesheet.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import type { Page } from 'playwright';
import { opened } from '../../../tools/settings-drawn/draw.ts';

let open: Awaited<ReturnType<typeof opened>>;
beforeAll(async () => {
  open = await opened();
}, 60_000);
afterAll(async () => {
  await open.close();
});

const words = (said: string) => ({ use: 'text', text: { text: said } });

async function drawn(nodes: readonly unknown[], width = 900): Promise<Page> {
  const page = await open.page(width);
  await page.evaluate(given => (Reflect.get(window, 'draw') as (nodes: unknown, brand: string) => void)(given, 'a'), nodes);
  await page.clock.runFor(1000);
  return page;
}

describe('what a fill holds can be seen', () => {
  test('the plate that slides under raised segments has the chosen fill, so the chosen words keep their contrast', async () => {
    const items = [1, 2].map(n => ({ use: 'radio', props: { name: 'r', value: `${n}`, checked: n === 1 }, text: { label: `Choice ${n}` } }));
    const page = await drawn([{ use: 'row', props: { look: 'segments', raised: true, chosentone: 'action' }, behaviours: [{ use: 'slide-mark' }], slots: { items } }]);
    await page.waitForFunction(() => document.querySelector('ir-row')?.hasAttribute('data-ir-mark') === true);
    const plate = await page.evaluate(() => getComputedStyle(document.querySelector('ir-row') as Element, '::after').backgroundColor);
    expect(plate).not.toBe('rgb(255, 255, 255)');
  });
});

describe('a setting draws what it says', () => {
  test('a card with a named width keeps it in a one-line row inside a narrow box', async () => {
    const page = await drawn(
      [{ use: 'row', props: { narrow: 'keep' }, slots: { items: [{ use: 'card', props: { boxwidth: 'md' }, slots: { body: [words('Card')] } }, words('A long run of words beside the card that has to give up room first in one line')] } }],
      320,
    );
    expect(await page.evaluate(() => Math.round((document.querySelector('ir-card') as Element).getBoundingClientRect().width))).toBe(128);
  });

  test('a plot draws only the series named in "shown", handed as a list', async () => {
    const page = await drawn([{ use: 'plot', props: { rows: [{ m: 'April', a: 1, b: 2 }], x: 'm', series: [{ value: 'a' }, { value: 'b' }], shown: ['b'] }, text: { label: 'S', nameone: 'Alpha', nametwo: 'Beta' } }]);
    const said = (await page.evaluate(() => document.querySelector('ir-plot')?.textContent)) ?? '';
    expect(said).toContain('Beta');
    expect(said).not.toContain('Alpha');
  });

  test('a tree with a boxheight scrolls inside it', async () => {
    const page = await drawn([{ use: 'data-tree', props: { boxheight: 'sm', items: Array.from({ length: 30 }, (_one, at) => ({ label: `Row ${at}` })) }, text: { label: 'Files' } }]);
    const [shows, holds] = await page.evaluate(() => {
      const panel = document.querySelector('[data-ir-part="panel"]') as Element;
      return [panel.clientHeight, panel.scrollHeight] as const;
    });
    expect(shows).toBeLessThan(holds);
  });

  test('a thickness step reaches the line between steps', async () => {
    const line = async (props: Record<string, unknown>): Promise<string> => {
      const page = await drawn([{ use: 'list', props: { look: 'steps', ...props }, slots: { items: [1, 2].map(n => ({ use: 'button', text: { label: `Step ${n}` } })) } }]);
      return page.evaluate(() => getComputedStyle((document.querySelector('ir-list') as Element).firstElementChild as Element, '::after').height);
    };
    expect(await line({ thickness: 'thick' })).not.toBe(await line({}));
  });

  test("a tap step sizes a disclosure's summary", async () => {
    const tall = async (props: Record<string, unknown>): Promise<number> => {
      const page = await drawn([{ use: 'disclosure', props, text: { summary: 'More' }, slots: { body: [words('Body')] } }]);
      return page.evaluate(() => (document.querySelector('summary') as Element).getBoundingClientRect().height);
    };
    const own = await tall({});
    expect(await tall({ tap: 'roomy' })).toBeGreaterThan(own);
    expect(await tall({ tap: 'compact' })).toBeLessThan(own);
  });

  test('a dashed badge is dashed', async () => {
    const page = await drawn([{ use: 'badge', props: { dashed: true }, text: { label: 'New' } }]);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('ir-badge > span') as Element).borderTopStyle)).toBe('dashed');
  });

  test("a late avatar waits as long as the brand says before it shows initials", async () => {
    const page = await open.page(900);
    await page.evaluate(() => void document.head.appendChild(Object.assign(document.createElement('style'), { id: 'brand-set', textContent: '[data-brand][data-brand][data-brand]{--motion-wait: 5000ms !important}' })));
    await drawn([{ use: 'avatar', props: { src: '/never.png', initials: 'AB', late: true }, text: { name: 'Ann' } }]);
    expect(await page.evaluate(() => document.querySelector('ir-avatar')?.textContent)).toBe('');
    await page.clock.runFor(5000);
    expect(await page.evaluate(() => document.querySelector('ir-avatar')?.textContent)).toBe('AB');
    await page.evaluate(() => document.getElementById('brand-set')?.remove());
  });
});
