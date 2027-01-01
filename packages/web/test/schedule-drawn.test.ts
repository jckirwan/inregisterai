/**
 * The schedule and the event editor as a site draws them, with `drawPage` under `ir-atoms.css`: the weekday heads, a month's
 * first day, weekends and day numbers, the tree of resources, a timeline over several days, the names that keep their room,
 * the line for now, and the window that stands beside the event that was pressed.
 */
import { AxeBuilder } from '@axe-core/playwright';
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Page } from 'playwright';
import { drawnCases, type DrawnCases } from './dom/drawn-cases.ts';

setDefaultTimeout(90_000);

const ROOMS = [
  { id: 'plat', name: 'Platform' },
  { id: 'web', name: 'Web', parent: 'plat' },
  { id: 'data', name: 'Data', parent: 'plat' },
  { id: 'des', name: 'Design' },
];
const EVENTS = [
  { id: 'a', title: 'Planning', start: '2026-06-01T09:00', end: '2026-06-01T10:00', resource: 'web', fill: 'data-2' },
  { id: 'b', title: 'Review', start: '2026-06-03T16:00', end: '2026-06-03T18:00', resource: 'des', after: ['a'] },
  { id: 'c', title: 'Holiday', start: '2026-06-04', allday: true, resource: 'des' },
];
const one = (settings: object, extra: object = {}) => ({
  composition: [{ schedule: { label: 'Bookings', start: '2026-06-01', events: EVENTS, ...settings, ...extra } }],
});

const editor = (more: object = {}) => ({
  cards: [
    {
      name: 't-editing',
      level: 'block',
      kind: 'composition',
      purpose: 'A schedule with its editor.',
      local: {
        month: { shape: 'string', start: '2026-06-01', purpose: 'Shown.' },
        allday: { shape: 'boolean', start: false, purpose: 'Whole day.' },
        start: { shape: 'string', start: '2026-06-01T09:00', purpose: 'Start.' },
      },
      composition: [
        {
          stack: {
            gap: 3,
            children: [
              {
                row: {
                  gap: 2,
                  children: [
                    { button: { label: 'Earlier month', 'on press': { set: { 'local.month': { '@local.month': 'date-add', by: -1, unit: 'month' } } } } },
                    { button: { label: 'Later month', 'on press': { set: { 'local.month': { '@local.month': 'date-add', by: 1, unit: 'month' } } } } },
                  ],
                },
              },
              { schedule: { label: 'Bookings', view: 'month', daypress: true, start: '@local.month', events: EVENTS, 'on open': { open: 'editing' }, ...more } },
              {
                'event-editor': {
                  handle: 'editing',
                  heading: 'Edit booking',
                  titlelabel: 'Title',
                  alldaylabel: 'All day',
                  startlabel: 'Starts',
                  endlabel: 'Ends',
                  starttimelabel: 'Start time',
                  endtimelabel: 'End time',
                  savelabel: 'Save',
                  closelabel: 'Close',
                  title: 'Planning',
                  start: '@local.start',
                  end: '2026-06-01T10:00',
                  allday: '@local.allday',
                  'on allday': { set: { 'local.allday': '@event.value' } },
                  'on start': { set: { 'local.start': '@event.value' } },
                  'on save': { close: 'editing' },
                },
              },
            ],
          },
        },
      ],
    },
  ],
  composition: [{ 't-editing': {} }],
});

let pages: DrawnCases;
beforeAll(async () => {
  pages = await drawnCases('schedule-drawn-entry.ts', {
    nowTime: one({ start: '', events: [], now: true, from: 0, to: 24 }),
    nowLine: one({ start: '', events: [], view: 'timeline', resources: [ROOMS[3]], now: true, from: 0, to: 24 }),
    box: one({ view: 'month', boxheight: '4xl' }),
    tint: one({ tint: true }),
    names: one({ view: 'days', span: 'month', resources: [{ id: 'web', name: 'Oak room' }, { id: 'des', name: 'Engineering' }], weekends: true }),
    month: one({ view: 'month', firstday: 'monday', weekends: true }),
    tree: one({ view: 'timeline', resources: ROOMS, resourcehead: 'Team', edit: true, hint: 'Alt and arrows move it.' }),
    daysTree: one({ view: 'days', resources: ROOMS, resourcehead: 'Team' }),
    three: one({ view: 'timeline', days: 4, from: 9, to: 18, resources: ROOMS.slice(2), edit: true, hint: 'Alt and arrows move it.', weekends: true }),
    allday: one({ days: 7, allday: 'All day' }),
    editor: editor(),
    placed: {
      composition: [
        { row: { gap: 2, children: [{ schedule: { label: 'Rows', start: '2026-06-01', view: 'days', resources: ROOMS, events: EVENTS } }] } },
        { stack: { align: 'start', children: [{ schedule: { label: 'Month', start: '2026-06-01', view: 'month', daypress: true, events: EVENTS } }] } },
        { row: { gap: 2, children: [{ button: { label: 'Open', 'on press': { open: 'beside' } } }] } },
        { overlay: { handle: 'beside', place: 'beside', backdrop: 'none', width: 'small', label: 'Beside', body: [{ button: { label: 'Done', 'on press': { close: 'beside' } } }] } },
      ],
    },
  });
}, 120_000);
afterAll(async () => {
  await pages?.close();
});

const clean = async (page: Page): Promise<void> =>
  expect((await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(found => `${found.id}: ${found.nodes[0]?.html}`)).toEqual([]);
const heard = (page: Page): Promise<[string, Record<string, unknown>][]> => page.evaluate(() => (Reflect.get(window, 'said') as [string, Record<string, unknown>][]).splice(0));
const focused = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? '');
const texts = (page: Page, selector: string): Promise<string[]> => page.$$eval(selector, all => all.map(element => (element.textContent ?? '').trim()));

describe('a schedule as a site draws it', () => {
  test('the line for now has a width in the time grid and in a timeline', async () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const across = await pages.open('nowTime', { dir });
      expect((await across.locator('[data-ir-now]').boundingBox())!.height).toBeGreaterThan(0);
      await across.close();
      const along = await pages.open('nowLine', { dir });
      expect((await along.locator('[data-ir-now]').boundingBox())!.width).toBeGreaterThan(0);
      await along.close();
    }
  });

  test('boxheight sets how tall a month is, and a tinted event keeps the edge of its colour', async () => {
    const month = await pages.open('box');
    expect((await month.locator('[data-ir-part="body"]').boundingBox())!.height).toBeGreaterThanOrEqual(511);
    await month.close();
    const tinted = await pages.open('tint');
    expect(await tinted.locator('[data-ir-event="a"]').evaluate(element => getComputedStyle(element).borderTopColor !== getComputedStyle(element).color)).toBe(true);
    await tinted.close();
  });

  test('a month of days keeps room for the names, and heads each day with its weekday and the month', async () => {
    for (const width of [1232, 360]) {
      const page = await pages.open('names', { width });
      expect((await page.locator('[data-ir-name="1"]').boundingBox())!.width).toBeGreaterThanOrEqual(90);
      const heads = await texts(page, '[data-ir-part="days"] > div');
      expect(heads[0]).toBe('Mon1Jun');
      expect(heads[5]).toBe('Sat6');
      expect(await page.locator('[data-ir-part="days"] > div').nth(5).evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
      await clean(page);
      await page.close();
    }
  });

  test('a month starts its weeks on the day it is told, and tints the weekend', async () => {
    const page = await pages.open('month');
    expect((await texts(page, '[data-ir-part="days"] > div'))[0]).toBe('Mon');
    const picture = await page.locator('[data-ir-column="0"]').evaluate(element => getComputedStyle(element).backgroundImage);
    expect(picture.match(/linear-gradient/g)!.length).toBe(3);
    await clean(page);
    await page.close();
  });

  test('the row of whole days is named', async () => {
    const page = await pages.open('allday');
    const row = page.locator('[data-ir-part="allday"]');
    expect(await row.locator('[data-ir-part="corner"]').textContent()).toBe('All day');
    expect(await row.getAttribute('aria-label')).toBe('Bookings, All day');
    await clean(page);
    await page.close();
  });

  test('resources are a tree that a press and the keys open and close, under a head', async () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const page = await pages.open('tree', { dir });
      const [on, off] = dir === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
      expect(await page.locator('[data-ir-part="corner"]').textContent()).toBe('Team');
      expect(await texts(page, '[data-ir-name]')).toEqual(['Platform', 'Web', 'Data', 'Design']);
      const branch = page.locator('[data-ir-branch="plat"]');
      expect(await branch.getAttribute('aria-expanded')).toBe('true');
      expect((await branch.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      const indent = (name: string): Promise<number> => page.locator('[data-ir-name]', { hasText: name }).evaluate(element => Number.parseFloat(getComputedStyle(element).paddingInlineStart));
      expect(await indent('Web')).toBeGreaterThan(await indent('Design'));
      await branch.click();
      expect(await texts(page, '[data-ir-name]')).toEqual(['Platform', 'Design']);
      expect(await branch.getAttribute('aria-expanded')).toBe('false');
      expect(await page.locator('[data-ir-event="a"]').count()).toBe(0);
      await clean(page);
      // axe takes the focus as it runs.
      await branch.focus();
      // The keys: on opens, on again goes to an event, back from the first event of a row is its branch.
      await page.keyboard.press(on!);
      expect(await branch.getAttribute('aria-expanded')).toBe('true');
      expect(await page.locator('[data-ir-branch="plat"]:focus').count()).toBe(1);
      await page.keyboard.press(on!);
      expect(await focused(page)).toContain('Planning');
      await page.keyboard.press(off!);
      expect(await page.locator('[data-ir-branch="plat"]:focus').count()).toBe(1);
      await page.keyboard.press(off!);
      expect(await branch.getAttribute('aria-expanded')).toBe('false');
      await page.keyboard.press('Enter');
      expect(await branch.getAttribute('aria-expanded')).toBe('true');
      expect(await page.locator('ir-schedule [tabindex="0"]').count()).toBe(1);
      await clean(page);
      await page.close();
    }
    const days = await pages.open('daysTree');
    await days.locator('[data-ir-branch="plat"]').click();
    expect(await texts(days, '[data-ir-name]')).toEqual(['Platform', 'Design']);
    await days.close();
  });

  test('a timeline puts several days of several resources across, with their hours', async () => {
    const page = await pages.open('three', { width: 1232 });
    const at = async (selector: string) => (await page.locator(selector).boundingBox())!;
    const first = await at('[data-ir-column="0"]');
    const second = await at('[data-ir-column="1"]');
    expect(second.x).toBeGreaterThanOrEqual(first.x + first.width - 1);
    expect(Math.round(second.y)).toBe(Math.round(first.y));
    // Nine hours to a day: an event of two is two ninths of its day, at its end.
    const review = await at('[data-ir-event="b"]');
    const its = await at('[data-ir-column="6"]');
    expect(review.width / its.width).toBeCloseTo(2 / 9, 1);
    expect(Math.abs(review.x + review.width - (its.x + its.width))).toBeLessThan(2);
    expect(await page.locator('[data-ir-part="days"]').textContent()).toContain('Wed Jun 3');
    expect(await page.locator('[data-ir-links] line').count()).toBe(0);
    expect(await page.locator('[data-ir-event="b"]').getAttribute('aria-label')).toBe('Review 4:00 PM – 6:00 PM, Jun 3, Design');
    await clean(page);
    // Past the last hour of a day it goes on in the next, and back again.
    await page.locator('[data-ir-event="b"]').focus();
    await page.keyboard.press('Alt+ArrowRight');
    expect((await heard(page)).at(-1)).toEqual(['move', { id: 'b', start: '2026-06-04T09:00', end: '2026-06-04T11:00', resource: 'des' }]);
    await page.keyboard.press('Alt+ArrowLeft');
    expect((await heard(page)).at(-1)).toEqual(['move', { id: 'b', start: '2026-06-03T16:00', end: '2026-06-03T18:00', resource: 'des' }]);
    await page.keyboard.press('Alt+ArrowUp');
    expect((await heard(page)).at(-1)![1]['resource']).toBe('data');
    // A drag lands on the day and the resource under the pointer.
    const tile = await at('[data-ir-event="b"]');
    const target = await at('[data-ir-column="5"]');
    await page.mouse.move(tile.x + 10, tile.y + 5);
    await page.mouse.down();
    await page.mouse.move(target.x + 10, target.y + 10, { steps: 5 });
    await page.mouse.up();
    const dragged = (await heard(page)).at(-1)![1];
    expect([dragged['resource'], String(dragged['start']).slice(0, 10)]).toEqual(['des', '2026-06-02']);
    await page.close();
  });

  test('it keeps its width in a row and an aligned stack, and a window stands beside a button in a row', async () => {
    const page = await pages.open('placed');
    for (const name of ['Rows', 'Month']) expect((await page.locator(`ir-schedule[label="${name}"]`).boundingBox())!.width).toBeGreaterThan(450);
    const button = page.getByRole('button', { name: 'Open' });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>('dialog[open]')!.style.left !== '');
    const near = (await button.boundingBox())!;
    const window_ = (await page.locator('dialog[open]').boundingBox())!;
    expect(window_.x).toBeGreaterThanOrEqual(near.x + near.width);
    // It follows what opened it as the page scrolls.
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(100);
    const after = (await button.boundingBox())!;
    const moved = (await page.locator('dialog[open]').boundingBox())!;
    expect(moved.y).toBeLessThanOrEqual(800 - moved.height);
    expect(moved.x).toBeGreaterThanOrEqual(after.x + after.width);
    await page.getByRole('button', { name: 'Done' }).click();
    expect(await page.locator('dialog[open]').count()).toBe(0);
    await page.close();
  });

  test('the arrows of the page go through every month, and a day number is pressed by pointer and keys', async () => {
    const page = await pages.open('editor');
    const month = (): Promise<string | null> => page.locator('[data-ir-date$="-15"]').getAttribute('data-ir-date');
    for (let step = 0; step < 14; step += 1) await page.getByRole('button', { name: 'Later month' }).click();
    expect(await month()).toBe('2027-08-15');
    for (let step = 0; step < 14; step += 1) await page.getByRole('button', { name: 'Earlier month' }).click();
    expect(await month()).toBe('2026-06-15');
    const number = page.locator('[data-ir-date="2026-06-10"]');
    expect((await number.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    await number.click();
    expect(await heard(page)).toContainEqual(['day', { date: '2026-06-10' }]);
    await number.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    expect(await heard(page)).toContainEqual(['day', { date: '2026-06-11' }]);
    await page.locator('[data-ir-event="a"]').focus();
    await page.keyboard.press('ArrowUp');
    expect(await focused(page)).toContain('June 1, 2026');
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).toContain('Planning');
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).toContain('June 8, 2026');
    await clean(page);
    await page.close();
  });

  test('the editor stands beside the pressed event on a page that is not dimmed, and asks no times for a whole day', async () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const page = await pages.open('editor', { dir });
      const tile = page.locator('[data-ir-event="a"]');
      await tile.click();
      const dialog = page.locator('dialog[open]');
      await dialog.waitFor();
      await page.waitForFunction(() => document.querySelector<HTMLElement>('dialog[open]')!.style.left !== '');
      const near = (await tile.boundingBox())!;
      const window_ = (await dialog.boundingBox())!;
      const beside = dir === 'ltr' ? window_.x >= near.x + near.width : window_.x + window_.width <= near.x;
      const under = window_.y >= near.y + near.height || window_.y + window_.height <= near.y;
      expect({ dir, near, window_, fits: beside || under }).toMatchObject({ fits: true });
      expect(await dialog.evaluate(element => getComputedStyle(element, '::backdrop').backgroundColor)).toBe('rgba(0, 0, 0, 0)');
      expect(await page.getByLabel('Start time').isVisible()).toBe(true);
      await page.getByRole('switch', { name: 'All day' }).click();
      expect(await page.getByLabel('Start time').count()).toBe(0);
      expect(await page.getByLabel('Starts').inputValue()).toBe('2026-06-01');
      await page.getByRole('switch', { name: 'All day' }).click();
      await page.getByLabel('Starts').fill('2026-06-02');
      await page.getByLabel('Start time').focus();
      expect(await heard(page)).toContainEqual(['start', { value: '2026-06-02T09:00' }]);
      await clean(page);
      await page.getByRole('button', { name: 'Save' }).click();
      expect(await page.locator('dialog[open]').count()).toBe(0);
      // Focus goes back to the event.
      expect(await tile.evaluate(element => element === document.activeElement)).toBe(true);
      await page.close();
    }
    // With no room beside, as on a phone, it stands in the middle.
    const phone = await pages.open('editor', { width: 360, height: 640 });
    await phone.locator('[data-ir-event="a"]').click();
    const window_ = (await phone.locator('dialog[open]').boundingBox())!;
    expect(Math.abs(window_.x + window_.width / 2 - 180)).toBeLessThanOrEqual(2);
    await phone.close();
  });
});
