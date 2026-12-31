/** The schedule's views, its row of whole days, the present time and the events that follow others (0205). */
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

const EVENTS = [
  { id: 'a', title: 'Planning', start: '2026-06-01T09:00', end: '2026-06-01T10:00', resource: 'one' },
  { id: 'b', title: 'Build', start: '2026-06-02T09:00', end: '2026-06-04T10:00', resource: 'two', after: ['a'] },
  { id: 'c', title: 'Holiday', start: '2026-06-02', end: '2026-06-03', allday: true, resource: 'one' },
];

async function open(settings: Record<string, unknown>): Promise<Page> {
  const page = await pages.open();
  await page.evaluate(
    given => (Reflect.get(window, 'put') as (tag: string, settings: unknown, events: string[]) => void)('ir-schedule', given, ['move', 'make']),
    { label: 'Bookings', start: '2026-06-01', edit: 'true', hint: 'Alt and arrows move it.', follows: 'Follows', events: EVENTS, ...settings },
  );
  return page;
}

const heard = (page: Page): Promise<unknown[]> => page.evaluate(() => (Reflect.get(window, 'heard') as unknown[]).splice(0));
const clean = async (page: Page): Promise<void> => expect((await new AxeBuilder({ page }).include('ir-schedule').analyze()).violations).toEqual([]);

describe('a schedule', () => {
  test('a whole-day event stands in a row over the time grid, and Alt with an arrow moves it a day', async () => {
    const page = await open({ days: '7' });
    const bar = page.locator('[data-ir-part="allday"] [data-ir-event="c"]');
    await bar.focus();
    await page.keyboard.press('Alt+ArrowRight');
    expect(JSON.stringify(await heard(page))).toContain('2026-06-03T00:00');
    await clean(page);
    await page.close();
  });

  for (const view of ['timeline', 'days', 'month']) {
    test(`the ${view} view draws its events, and the arrows along it move them in time`, async () => {
      const page = await open({ view, ...(view === 'month' ? {} : { resources: [{ id: 'one', name: 'Room one' }, { id: 'two', name: 'Room two' }] }) });
      await page.locator('[data-ir-event="a"]').first().focus();
      await page.keyboard.press('Alt+ArrowRight');
      expect((await heard(page)).length).toBeGreaterThan(0);
      await clean(page);
      await page.close();
    });
  }

  test('an event that follows another has a line to it in the days view, says so, and moves when it does', async () => {
    const page = await open({ view: 'days' });
    expect(await page.locator('[data-ir-links] line').count()).toBe(2);
    expect(await page.locator('[data-ir-event="b"]').getAttribute('aria-description')).toStartWith('Follows Planning');
    await page.locator('[data-ir-event="a"]').focus();
    await page.keyboard.press('Alt+ArrowRight');
    expect(JSON.stringify(await heard(page))).toContain('"b"');
    await page.close();
  });

  test('now draws a line on today, and hourcycle chooses the clock', async () => {
    // The day the page's own clock is on: a test run keeps another time zone than the browser.
    const page = await open({ start: '', events: [], now: 'true', hourcycle: '24', from: '0', to: '24' });
    expect(await page.locator('[data-ir-now]').count()).toBe(1);
    expect(await page.locator('[data-ir-part="scale"]').textContent()).toContain('13:00');
    await page.close();
  });
});
