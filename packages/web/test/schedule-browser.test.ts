/** A schedule in a real browser (0182): lanes, one stop, the keys, the slot buttons, the three drags and axe in every brand. */
import { AxeBuilder } from '@axe-core/playwright';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import type { Page } from 'playwright';
import { atomPages, type AtomPages } from './dom/atom-page.ts';
import { lanesOf, readMoment, writeMoment } from '../src/blocks/schedule-time.ts';

let pages: AtomPages;
beforeAll(async () => {
  pages = await atomPages('plots-entry.ts');
}, 90_000);
afterAll(async () => {
  await pages?.close();
});

const EVENTS = [
  { id: 'a', title: 'Planning', start: '2026-06-01T09:00', end: '2026-06-01T10:00', fill: 'data-1' },
  { id: 'b', title: 'Review', start: '2026-06-01T09:30', end: '2026-06-01T11:00', fill: 'data-2' },
  { id: 'c', title: 'Lunch', start: '2026-06-02T12:00', end: '2026-06-02T13:00', fill: 'data-3' },
];
const SLOTS = ['earlier', 'later', 'back', 'forward', 'shorter', 'longer'];

async function open(options: Parameters<AtomPages['open']>[0] = {}, settings: Record<string, unknown> = {}): Promise<Page> {
  const page = await pages.open(options);
  await page.evaluate(
    ([given, slots]) => {
      (Reflect.get(window, 'put') as (tag: string, settings: unknown, events: string[]) => void)('ir-schedule', given, ['move', 'make', 'open']);
      const schedule = document.querySelector('ir-schedule')!;
      for (const slot of slots as string[]) {
        const button = document.createElement('ir-button');
        button.setAttribute('label', slot);
        button.dataset['irSlot'] = slot;
        schedule.append(button);
      }
    },
    [{ label: 'Bookings', start: '2026-06-01', days: '2', from: '8', to: '18', edit: 'true', hint: 'Alt and arrows move it.', events: EVENTS, ...settings }, SLOTS] as const,
  );
  return page;
}

const heard = (page: Page): Promise<unknown[]> => page.evaluate(() => (Reflect.get(window, 'heard') as unknown[]).splice(0));
const focused = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
const box = async (page: Page, selector: string): Promise<{ x: number; y: number; width: number; height: number }> => (await page.locator(selector).boundingBox())!;

describe('times and lanes', () => {
  test('a wall clock time goes round, and spans that overlap stand side by side', () => {
    expect(writeMoment(readMoment('2026-06-01T09:30')! + 30)).toBe('2026-06-01T10:00');
    expect(readMoment('not a time')).toBeUndefined();
    expect(lanesOf([{ start: 0, end: 60 }, { start: 30, end: 90 }, { start: 60, end: 120 }, { start: 200, end: 210 }])).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 2 },
      { lane: 0, lanes: 1 },
    ]);
  });
});

describe('a schedule', () => {
  test('an event too short for its words shows them all while it has the focus or is pointed at', async () => {
    const page = await open({ width: 320 });
    await page.addStyleTag({ content: '*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important}' });
    const cut = (): Promise<number> => page.$$eval('[data-ir-event]', all => all.filter(one => one.scrollHeight > one.clientHeight + 1).length);
    const before = await cut();
    expect(before).toBeGreaterThan(0);
    const events = page.locator('[data-ir-event]');
    for (let at = 0; at < (await events.count()); at += 1) {
      const event = events.nth(at);
      const whole = (): Promise<boolean> => event.evaluate(one => one.scrollHeight <= one.clientHeight + 1);
      await event.focus();
      expect(await whole()).toBe(true);
      await event.evaluate(one => (one as HTMLElement).blur());
      await event.hover({ force: true });
      expect(await whole()).toBe(true);
    }
    await page.mouse.move(0, 0);
    expect(await cut()).toBe(before);
    await page.close();
  });

  test('an event the first or last hour shown cuts short is still tall enough to press', async () => {
    const events = [
      { id: 'early', title: 'Early', start: '2026-06-01T07:00', end: '2026-06-01T08:05' },
      { id: 'late', title: 'Late', start: '2026-06-01T17:55', end: '2026-06-01T19:00' },
    ];
    const page = await open({}, { events });
    const column = await page.locator('[data-ir-event="early"]').evaluate(one => one.parentElement!.getBoundingClientRect().toJSON() as { top: number; bottom: number });
    for (const id of ['early', 'late']) {
      const event = await box(page, `[data-ir-event="${id}"]`);
      expect(event.height).toBeGreaterThanOrEqual(24);
      expect(event.y).toBeGreaterThanOrEqual(column.top - 1);
      expect(event.y + event.height).toBeLessThanOrEqual(column.bottom + 1);
    }
    await page.close();
  });

  test('it places events by time, keeps one stop for Tab and axe finds nothing in any brand', async () => {
    for (const brand of ['a', 'b', 'c']) {
      for (const lang of ['en', 'ar']) {
        const page = await open({ brand, lang, width: 320 });
        expect((await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(one => `${one.id}: ${one.nodes[0]?.html}`)).toEqual([]);
        await page.close();
      }
    }
    const page = await open();
    const a = await box(page, '[data-ir-event="a"]');
    const b = await box(page, '[data-ir-event="b"]');
    expect(Math.round(b.x - a.x)).toBe(Math.round(a.width));
    expect(Math.round(b.y - a.y)).toBe(Math.round(a.height / 2));
    expect(a.height).toBeGreaterThanOrEqual(24);
    expect(await page.locator('[data-ir-event="a"]').getAttribute('aria-label')).toBe('Planning 9:00 AM – 10:00 AM, Mon, Jun 1');
    expect(await page.locator('ir-schedule [tabindex="0"]').count()).toBe(1);
    // With nothing in hand the buttons are not shown.
    expect(await page.locator('ir-schedule > ir-button:visible').count()).toBe(0);
    await page.close();
  }, 120_000);

  test('the arrows go from event to event, Alt moves one and Shift sets its end', async () => {
    const page = await open();
    await page.keyboard.press('Tab');
    expect(await focused(page)).toContain('Planning');
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).toContain('Review');
    await page.keyboard.press('ArrowRight');
    expect(await focused(page)).toContain('Lunch');
    await page.keyboard.press('Alt+ArrowDown');
    expect(await focused(page)).toBe('Lunch 12:30 PM – 1:30 PM, Tue, Jun 2');
    await page.keyboard.press('Alt+Shift+ArrowDown');
    await page.keyboard.press('Alt+ArrowLeft');
    expect(await focused(page)).toBe('Lunch 12:30 PM – 2:00 PM, Mon, Jun 1');
    expect(await heard(page)).toEqual([
      { move: { id: 'c', start: '2026-06-02T12:30', end: '2026-06-02T13:30', resource: '' } },
      { move: { id: 'c', start: '2026-06-02T12:30', end: '2026-06-02T14:00', resource: '' } },
      { move: { id: 'c', start: '2026-06-01T12:30', end: '2026-06-01T14:00', resource: '' } },
    ]);
    await page.keyboard.press('Enter');
    expect(await heard(page)).toEqual([{ open: { id: 'c' } }]);
    // End goes to a free time: the arrows move it, Shift makes it longer and Enter makes the event.
    await page.keyboard.press('End');
    for (const key of ['ArrowDown', 'ArrowDown', 'Shift+ArrowDown', 'ArrowRight', 'Enter']) await page.keyboard.press(key);
    expect(await heard(page)).toEqual([{ make: { start: '2026-06-02T09:00', end: '2026-06-02T10:30', resource: '' } }]);
    await page.close();
  }, 30_000);

  test('the buttons of the slots do what a drag does, for the event in hand', async () => {
    const page = await open({ lang: 'en' });
    await page.click('[data-ir-event="c"]');
    expect(await page.locator('ir-schedule > ir-button:visible').count()).toBe(6);
    expect(await heard(page)).toEqual([{ open: { id: 'c' } }]);
    for (const name of ['later', 'longer', 'back']) await page.getByRole('button', { name, exact: true }).click();
    expect((await heard(page)).at(-1)).toEqual({ move: { id: 'c', start: '2026-06-01T12:30', end: '2026-06-01T14:00', resource: '' } });
    await page.close();
  }, 30_000);

  test('a drag moves, resizes and makes, and a tap on free time makes too', async () => {
    const page = await open();
    const drag = async (from: readonly [number, number], to: readonly [number, number]): Promise<void> => {
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(...to, { steps: 8 });
      await page.mouse.up();
    };
    const lunch = await box(page, '[data-ir-event="c"]');
    const hour = lunch.height;
    await drag([lunch.x + 20, lunch.y + 10], [lunch.x + 20, lunch.y + 10 + hour]);
    expect(await heard(page)).toEqual([{ move: { id: 'c', start: '2026-06-02T13:00', end: '2026-06-02T14:00', resource: '' } }]);
    const moved = await box(page, '[data-ir-event="c"]');
    await drag([moved.x + 20, moved.y + moved.height - 3], [moved.x + 20, moved.y + hour * 2]);
    expect(await heard(page)).toEqual([{ move: { id: 'c', start: '2026-06-02T13:00', end: '2026-06-02T15:00', resource: '' } }]);
    const column = await box(page, '[data-ir-column="1"]');
    await drag([column.x + 20, column.y + 5], [column.x + 20, column.y + hour * 1.9]);
    expect(await heard(page)).toEqual([{ make: { start: '2026-06-02T08:00', end: '2026-06-02T10:00', resource: '' } }]);
    await page.mouse.click(column.x + 20, column.y + hour * 2 + 5);
    expect(await heard(page)).toEqual([{ make: { start: '2026-06-02T10:00', end: '2026-06-02T11:00', resource: '' } }]);
    // Escape lets go with nothing changed.
    const planning = await box(page, '[data-ir-event="a"]');
    await page.mouse.move(planning.x + 10, planning.y + 10);
    await page.mouse.down();
    await page.mouse.move(planning.x + 10, planning.y + 200, { steps: 4 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await heard(page)).toEqual([]);
    expect((await box(page, '[data-ir-event="a"]')).y).toBe(planning.y);
    expect(pages.errors).toEqual([]);
    await page.close();
  }, 30_000);

  test('a name taken away and given back keeps the grid and the page buttons', async () => {
    const page = await open();
    const kept = await page.evaluate(() => {
      const schedule = document.querySelector('ir-schedule')!;
      const grid = schedule.querySelector('div');
      schedule.setAttribute('label', '');
      const out = schedule.querySelectorAll(':scope > [data-ir-slot]').length;
      schedule.setAttribute('label', 'Bookings');
      return { out, same: schedule.querySelector('div') === grid };
    });
    expect(kept).toEqual({ out: 6, same: true });
    await page.click('[data-ir-event="c"]');
    expect(await page.locator('ir-schedule > ir-button:visible').count()).toBe(6);
    await page.close();
  }, 30_000);

  test('with resources a column is one of them, and without edit nothing moves', async () => {
    const page = await open({}, { days: '1', edit: 'false', resources: [{ id: 'r1', name: 'Room one' }, { id: 'r2', name: 'Room two' }], events: [{ id: 'x', title: 'Talk', start: '2026-06-01T09:00', resource: 'r2' }] });
    expect(await page.locator('[data-ir-column="1"] [data-ir-event]').count()).toBe(1);
    expect(await page.locator('[data-ir-cursor]').count()).toBe(0);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Alt+ArrowDown');
    expect(await heard(page)).toEqual([]);
    await page.close();
  }, 30_000);
});
