import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from 'playwright';
import { judge, judgeLeaving, stop, watch } from './frames.ts';

export interface Case {
  readonly name: string;
  readonly page: Record<string, unknown>;
  /** Cards the page uses that the definition does not hold, such as a composition this case is about. */
  readonly cards?: readonly Record<string, unknown>[];
  /** Presses keys and returns what went wrong, one line each. */
  readonly run: (page: Page) => Promise<string[]>;
}

const base = { level: 'page', kind: 'composition', purpose: 'Keyboard test page.', frame: 'plain' };
const focus = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const at = document.activeElement;
    if (at === null || at === document.body) return '(nothing)';
    return `${at.localName}|${at.getAttribute('role') ?? ''}|${at.getAttribute('aria-label') ?? at.textContent?.trim().slice(0, 30) ?? ''}`;
  });
const expectFocus = async (page: Page, step: string, want: RegExp, said: string[]): Promise<void> => {
  const got = await focus(page);
  if (!want.test(got)) said.push(`${step}: focus is ${got}, wanted ${want}`);
};
const settle = (page: Page): Promise<void> => page.waitForTimeout(150);

/** Records each event a block raises and each time the browser tries to submit, as the page hears them. */
const listen = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const heard: string[] = [];
    Reflect.set(window, 'heard', heard);
    document.addEventListener('change', event => heard.push(`change:${(event.target as HTMLElement).localName}:${String((event as CustomEvent<{ value?: unknown }>).detail?.value)}`));
    document.addEventListener('submit', event => heard.push(`submit:${(event.target as HTMLElement).localName}`));
  });
/** What was heard since the last time this was asked. */
const heard = (page: Page): Promise<string> => page.evaluate(() => (Reflect.get(window, 'heard') as string[]).splice(0).join(','));

const formWith = (name: string, props: Record<string, unknown>, text: Record<string, unknown>): Record<string, unknown> => ({
  ...base,
  name,
  route: `/${name}`,
  composition: [{ use: 'form', slots: { body: [{ use: 'switch', props: { name: 's', ...props }, text: { label: 'Wifi', ...text } }, { use: 'checkbox', props: { name: 'c' }, text: { label: 'Agree' } }, { use: 'button', props: { submits: true }, text: { label: 'Send' } }] } }],
});

// Layout that only a real browser can show (issue 375).
const laid = (name: string, composition: readonly unknown[]): Record<string, unknown> => ({ ...base, name, route: `/${name}`, composition });
const iconButtons = { use: 'row', slots: { items: ['search', 'close', 'search'].map(icon => ({ use: 'button', props: { icon, iconalone: true }, text: { label: icon } })) } };
const widthOf = (page: Page, selector: string): Promise<number> => page.locator(selector).first().evaluate(at => Math.round(at.getBoundingClientRect().width));
const manyButtons = { use: 'row', slots: { items: Array.from({ length: 60 }, () => ({ use: 'button', text: { label: 'More' } })) } };

/** One side of a transfer list: a heading, and under it a list, named by the heading, of one checkbox for each entry. */
const TRANSFER_SIDE = {
  name: 'k-transfer-side',
  level: 'block',
  kind: 'composition',
  purpose: 'One side of a transfer list, for the keyboard check.',
  props: { entries: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, label: { type: 'string' } }, required: ['key', 'label'] } } },
  text: { title: { shape: 'plain', required: true, purpose: 'Names the side.' } },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'heading', handle: 'title', props: { rank: 2 }, text: { text: { $bind: 'text.title' } } },
          { use: 'list', props: { kind: 'bare', labelledby: { $bind: 'handle.title' } }, slots: { items: [{ use: 'checkbox', each: { $bind: 'props.entries' }, as: 'entry', key: { $bind: 'entry.key' }, props: { name: { $bind: 'entry.key' } }, text: { label: { $bind: 'entry.label' } } }] } },
        ],
      },
    },
  ],
};

/**
 * Presses the control named `name` from script, and says where focus is in the very next task. A key a person presses
 * can be no sooner than that, so focus that is inside by then cannot lose one (issue 361).
 */
const focusNextTask = (page: Page, name: string, inside: string): Promise<boolean> =>
  page.evaluate(
    async ([wanted, selector]) => {
      const button = [...document.querySelectorAll('button')].find(one => one.textContent?.trim() === wanted);
      button?.focus();
      button?.click();
      await new Promise<void>(done => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => done();
        channel.port2.postMessage(null);
      });
      return document.activeElement?.closest(selector as string) !== null && document.activeElement !== button;
    },
    [name, inside] as const,
  );

const fillerLines = (count: number): Record<string, unknown>[] => Array.from({ length: count }, (_, at) => ({ use: 'text', text: { text: `Line ${at + 1} of a page that scrolls` } }));

/** Scrolls so that the button is cut in half by the top or the foot of the window, presses the half that shows, and says where it ends up. */
const pressHalfSeen = async (page: Page, name: string, edge: 'top' | 'foot'): Promise<{ opened: boolean; whole: boolean }> => {
  const button = page.getByRole('button', { name, exact: true }).or(page.getByRole('combobox', { name, exact: true }));
  await button.evaluate((one, side) => {
    const box = one.getBoundingClientRect();
    window.scrollBy({ top: side === 'foot' ? box.top + box.height / 2 - window.innerHeight : box.top + box.height / 2, behavior: 'instant' });
  }, edge);
  const box = await button.boundingBox();
  if (box === null) return { opened: false, whole: false };
  await page.mouse.click(box.x + 8, edge === 'foot' ? box.y + 4 : box.y + box.height - 4);
  // Read at once: nothing may slide into place for a person who asked for less motion.
  return button.evaluate(one => {
    const at = one.getBoundingClientRect();
    return { opened: one.getAttribute('aria-expanded') === 'true', whole: at.top >= -0.5 && at.bottom <= window.innerHeight + 0.5 };
  });
};

export const CASES: readonly Case[] = [
  {
    name: 'step marker: each step is pressed by keyboard, numbered or checked, with a line to the next and the current one said',
    page: {
      ...base,
      name: 'k-steps',
      route: '/k-steps',
      composition: [{ use: 'step-marker', props: { current: 'build', steps: [{ key: 'plan', label: 'Plan', done: true }, { key: 'build', label: 'Build' }, { key: 'ship', label: 'Ship' }] }, text: { done: 'Done' } }],
    },
    run: async page => {
      const said: string[] = [];
      const seen = await page.evaluate(() =>
        [...document.querySelectorAll('ir-list > ir-button')].map(item => {
          const button = item.querySelector('button') as HTMLButtonElement;
          return `${getComputedStyle(button, '::before').content}|${getComputedStyle(item, '::after').content}|${button.getAttribute('aria-current')}`;
        }),
      );
      const want = ['none|""|null', 'counter(ir-step)|""|step', 'counter(ir-step)|none|null'];
      if (seen.join() !== want.join()) said.push(`drawn as ${seen.join(' ')}`);
      if ((await page.getByRole('button', { name: /^Plan\s*Done$/ }).count()) !== 1) said.push('the done step does not say Done');
      await page.keyboard.press('Tab');
      await expectFocus(page, 'the first step', /button.*Plan/, said);
      await page.keyboard.press('Tab');
      await expectFocus(page, 'the next step', /button.*Build/, said);
      return said;
    },
  },
  {
    name: 'carousel: hidden slides are not drawn, the buttons and a drag change the slide, and play starts and pauses it',
    page: {
      ...base,
      name: 'k-carousel',
      route: '/k-carousel',
      composition: [{ use: 'carousel', props: { slides: [{ key: 'a', title: 'One', body: 'The first slide.' }, { key: 'b', title: 'Two', body: 'The second slide.' }] }, text: { label: 'Highlights', previouslabel: 'Previous', nextlabel: 'Next', playlabel: 'Play', pauselabel: 'Pause' } }],
    },
    run: async page => {
      const said: string[] = [];
      const shows = async (step: string, want: string): Promise<void> => {
        await settle(page);
        // A slide let go of moves the rest of the way, and the one it leaves is hidden once it is there.
        await page.evaluate(() => Promise.allSettled(document.getAnimations().map(one => one.finished)));
        const got = (await page.locator('h3:visible').allTextContents()).join();
        if (got !== want) said.push(`${step}: shows ${got}, wanted ${want}`);
      };
      await shows('at the start', 'One');
      await page.keyboard.press('Tab');
      await expectFocus(page, 'the first stop', /button.*Play/, said);
      await page.keyboard.press('Enter');
      await settle(page);
      await expectFocus(page, 'after play', /button.*Pause/, said);
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: 'Next' }).press('Enter');
      await shows('after next', 'Two');
      const box = await page.locator('h3:visible').boundingBox();
      if (box === null) return [...said, 'no slide to drag'];
      await page.mouse.move(box.x + 200, box.y + 10);
      await page.mouse.down();
      await page.mouse.move(box.x + 40, box.y + 10, { steps: 5 });
      await page.mouse.up();
      await shows('after a drag toward the start', 'One');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.getByRole('button', { name: 'Next' }).press('Enter');
      await shows('with less motion', 'Two');
      if (await page.getByRole('button', { name: 'Play' }).isVisible()) said.push('the play button is still shown with less motion');
      return said;
    },
  },
  {
    name: 'dates: a range by keyboard alone, from the button to the form (0086)',
    page: {
      ...base,
      name: 'k-dates',
      route: '/k-dates',
      composition: [
        {
          use: 'form',
          slots: {
            body: [
              {
                use: 'date-range',
                props: { startname: 'arrive', endname: 'leave', start: '2026-12-07', end: '2026-12-11', min: '2026-12-01', max: '2027-01-31', required: true, unavailable: [{ date: '2026-12-24', to: '2026-12-26', reason: 'Closed' }] },
                text: { label: 'Stay', startlabel: 'Arrive', endlabel: 'Leave', open: 'Choose dates', previouslabel: 'Previous month', nextlabel: 'Next month', previousreason: 'First month', nextreason: 'Last month', startprompt: 'Pick the first day', endprompt: 'Pick the last day' },
              },
            ],
          },
        },
      ],
    },
    async run(page) {
      const said: string[] = [];
      const sent = (): Promise<string> => page.evaluate(() => new URLSearchParams(new FormData(document.querySelector('form') as HTMLFormElement) as never).toString());
      const press = async (...keys: string[]): Promise<void> => {
        for (const key of keys) await page.keyboard.press(key);
        await settle(page);
      };
      const open = page.getByRole('button', { name: 'Choose dates' });
      if ((await sent()) !== 'arrive=2026-12-07&leave=2026-12-11') said.push(`the form starts with ${await sent()}`);
      if ((await page.getByRole('group', { name: 'Stay' }).count()) !== 1) said.push('the two dates are not one named group');
      await open.focus();
      await press('Enter');
      await expectFocus(page, 'opening', /td\|gridcell\|Monday, December 7, 2026/, said);
      if ((await page.getByRole('grid', { name: 'December 2026' }).count()) !== 1) said.push('the grid is not named by its month');
      if ((await page.getByRole('gridcell', { selected: true }).count()) !== 5) said.push('the five days are not said to be picked');
      // The one stop: Shift+Tab goes to the button for the next month, and Tab comes back to the day.
      await press('ArrowRight', 'Shift+Tab');
      await expectFocus(page, 'Shift+Tab', /Next month/, said);
      await press('Tab');
      for (const [keys, want] of [
        [[], 'Tuesday, December 8'], [['End'], 'Saturday, December 12'], [['Home'], 'Sunday, December 6'], [['ArrowDown'], 'Sunday, December 13'], [['ArrowUp', 'ArrowLeft'], 'Saturday, December 5'],
        [['PageDown'], 'Tuesday, January 5'], [['PageDown'], 'Sunday, January 31'], [['PageUp'], 'Thursday, December 31'], [['Shift+PageUp'], 'Tuesday, December 1'], [['ArrowLeft'], 'Tuesday, December 1'],
      ] as const) {
        await press(...keys);
        await expectFocus(page, keys.join(' '), new RegExp(want), said);
      }
      // The button stops at the first month and says why, and goes on to the next one.
      if ((await page.getByRole('button', { name: 'Previous month' }).getAttribute('aria-disabled')) !== 'true') said.push('the button for the month before the first can be pressed');
      await page.getByRole('button', { name: 'Next month' }).press('Enter');
      await settle(page);
      if ((await page.getByRole('grid').getAttribute('aria-label')) !== 'January 2027') said.push('the button did not change the month');
      await expectFocus(page, 'Next month', /Next month/, said);
      if ((await page.getByRole('button', { name: 'Next month' }).getAttribute('aria-disabled')) !== 'true') said.push('the button for the month after the last can be pressed');
      await page.getByRole('button', { name: 'Previous month' }).press('Enter');
      await settle(page);
      // A closed day is reached, says why, and is not picked. A range does not pass over it.
      await page.getByRole('gridcell', { name: /December 22/ }).focus();
      await press('Enter');
      if (!(await page.getByText('Pick the last day').isVisible())) said.push('the first day taken, the page does not ask for the last');
      await press('ArrowDown', 'Enter');
      await expectFocus(page, 'over a closed day', /December 24, 2026, Closed/, said);
      if (!(await page.locator('ir-day-grid').getByText('Closed', { exact: true }).isVisible())) said.push('the reason is not shown');
      if ((await sent()) !== 'arrive=2026-12-07&leave=2026-12-11') said.push(`half a range changed the form to ${await sent()}`);
      // Escape lets go of half a range, and focus goes back to the button.
      await press('Escape');
      await expectFocus(page, 'Escape', /Choose dates/, said);
      await press('Enter');
      await expectFocus(page, 'opening again', /December 7, 2026/, said);
      // The other end may come first.
      await press('ArrowDown', 'Enter', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'Space');
      await expectFocus(page, 'both picked', /Choose dates/, said);
      if ((await sent()) !== 'arrive=2026-12-07&leave=2026-12-14') said.push(`picked by keyboard, the form sends ${await sent()}`);
      // Typed on a closed day, the reason is shown and tied to its field; the end cannot be before the start.
      await page.getByLabel('Leave').fill('2026-12-28');
      await settle(page);
      const end = page.getByLabel('Leave');
      const heardAs = await end.evaluate(one => `${one.getAttribute('aria-invalid')}|${document.getElementById(one.getAttribute('aria-describedby') ?? '')?.textContent}`);
      if (heardAs !== 'true|Closed') said.push(`a typed range over a closed day is heard as ${heardAs}`);
      await end.fill('2026-12-02');
      await settle(page);
      if (await end.evaluate(one => (one as HTMLInputElement).checkValidity())) said.push('an end before the start passes');
      if (await end.evaluate(one => one.getAttribute('aria-invalid'))) said.push('the reason stayed after the day changed');
      // One part cleared leaves the others as typed: Chromium keeps them only if nothing is written back.
      await end.focus();
      await press('Backspace');
      const kept = await end.evaluate(one => (one as HTMLInputElement).validity.badInput);
      if (!kept) said.push('clearing one part of a date cleared all of it');
      const found = await new AxeBuilder({ page }).setLegacyMode(true).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      for (const one of found.violations) said.push(`axe: ${one.id} ${one.nodes[0]?.html}`);
      return said;
    },
  },
  {
    name: 'dates: by touch at 320px, and a day picked alone says so (0086)',
    page: {
      ...base,
      name: 'k-calendar',
      route: '/k-calendar',
      composition: [
        { use: 'date-range', props: { startname: 'a', endname: 'b', start: '2026-12-07' }, text: { label: 'Stay', startlabel: 'Arrive', endlabel: 'Leave', open: 'Choose dates', previouslabel: 'Before', nextlabel: 'After', startprompt: 'First', endprompt: 'Last' } },
        { use: 'calendar', props: { start: '2026-12-07' }, text: { previouslabel: 'Previous month', nextlabel: 'Next month' } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.setViewportSize({ width: 320, height: 640 });
      await listen(page);
      await page.getByRole('button', { name: 'Choose dates' }).click();
      await settle(page);
      const wide = await page.evaluate(() => {
        const cells = [...document.querySelectorAll('[role=dialog] td[tabindex]')].map(one => one.getBoundingClientRect());
        return { page: document.documentElement.scrollWidth, least: Math.min(...cells.map(one => Math.min(one.width, one.height))), out: cells.filter(one => one.left < 0 || one.right > 320).length };
      });
      if (wide.page > 320 || wide.least < 24 || wide.out > 0) said.push(`at 320px: ${JSON.stringify(wide)}`);
      const found = await new AxeBuilder({ page }).setLegacyMode(true).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      for (const one of found.violations) said.push(`axe: ${one.id} ${one.nodes[0]?.html}`);
      const panel = page.getByRole('dialog');
      await panel.getByRole('gridcell', { name: /December 15/ }).click();
      await panel.getByRole('gridcell', { name: /December 9/ }).click();
      await settle(page);
      const values = await page.evaluate(() => [...document.querySelectorAll('input[type=date]')].map(one => (one as HTMLInputElement).value).join(' '));
      if (values !== '2026-12-09 2026-12-15') said.push(`two presses gave ${values}`);
      await heard(page);
      await page.getByRole('gridcell', { name: /December 18/ }).click();
      const alone = await page.getByRole('gridcell', { selected: true }).getAttribute('aria-label');
      if (alone !== 'Friday, December 18, 2026') said.push(`one day picked: ${alone}`);
      if (!/change/.test(await heard(page))) said.push('the calendar did not say the day changed');
      return said;
    },
  },
  {
    name: 'switch toggles on Space and Enter',
    page: { ...base, name: 'k-switch', route: '/k-switch', composition: [{ use: 'switch', props: { name: 's' }, text: { label: 'Wifi' } }] },
    async run(page) {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      const state = (): Promise<boolean> => page.evaluate(() => (document.querySelector('input[role=switch]') as HTMLInputElement).checked);
      const role = await page.evaluate(() => document.querySelector('input[role=switch]')?.getAttribute('role'));
      if (role !== 'switch') said.push(`role is ${role}`);
      await page.keyboard.press('Space');
      if (!(await state())) said.push('Space did not turn it on');
      await page.keyboard.press('Enter');
      if (await state()) said.push('Enter did not turn it off');
      await page.keyboard.press('Enter');
      if (!(await state())) said.push('Enter did not turn it on');
      return said;
    },
  },
  {
    name: 'popover: Tab goes into the panel, Escape gives focus back',
    page: {
      ...base,
      name: 'k-popover',
      route: '/k-popover',
      composition: [
        { use: 'popover', text: { label: 'Open popover' }, slots: { body: [{ use: 'text', text: { text: 'Inside words' } }, { use: 'button', text: { label: 'Inside button' } }] } },
        { use: 'button', text: { label: 'After' } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await settle(page);
      await expectFocus(page, 'Enter', /dialog|Inside button/, said);
      // Back to the button with the panel still open: Tab goes into the panel, which sits after its button.
      await page.keyboard.press('Shift+Tab');
      await settle(page);
      await expectFocus(page, 'Shift+Tab', /Open popover/, said);
      await page.keyboard.press('Tab');
      await settle(page);
      await expectFocus(page, 'Tab from the button', /Inside button|dialog/, said);
      await page.keyboard.press('Escape');
      await settle(page);
      await expectFocus(page, 'Escape in the panel', /Open popover/, said);
      // Tab out of the panel, then Escape: the open panel still goes away, and focus comes back to its button.
      await page.keyboard.press('Enter');
      await settle(page);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press('Escape');
      await settle(page);
      await expectFocus(page, 'Escape with focus nowhere', /Open popover/, said);
      const open = await page.evaluate(() => document.querySelector('ir-button button[aria-expanded="true"]') !== null);
      if (open) said.push('the panel is still open');
      return said;
    },
  },
  {
    name: 'popover: put away when Tab leaves it, and focus stays where it went',
    page: {
      ...base,
      name: 'k-popover-leave',
      route: '/k-popover-leave',
      composition: [
        { use: 'popover', text: { label: 'Open popover' }, slots: { body: [{ use: 'button', text: { label: 'Inside button' } }] } },
        { use: 'button', text: { label: 'After' } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await settle(page);
      for (let i = 0; i < 4 && !/After/.test(await focus(page)); i++) {
        await page.keyboard.press('Tab');
        await settle(page);
      }
      await expectFocus(page, 'Tab past the panel', /After/, said);
      const open = await page.evaluate(() => document.querySelector('ir-button button[aria-expanded="true"]') !== null);
      if (open) said.push('the panel is still open over the page');
      return said;
    },
  },
  {
    name: 'disabled items: a menu that starts with one is crossed by every key, and the item says why',
    page: {
      ...base,
      name: 'k-menu-off',
      route: '/k-menu-off',
      composition: [
        {
          use: 'menu',
          text: { label: 'Actions' },
          slots: {
            items: [
              { use: 'button', props: { disabled: true }, text: { label: 'Archive', reason: 'Nothing to archive' } },
              { use: 'button', text: { label: 'Copy' } },
              { use: 'checkbox', props: { disabled: true }, text: { label: 'Pinned', reason: 'Only an owner can pin' } },
              { use: 'button', text: { label: 'Edit' } },
            ],
          },
        },
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await settle(page);
      await expectFocus(page, 'Enter', /Archive/, said);
      for (const [key, want] of [['ArrowDown', /Copy/], ['ArrowDown', /menuitemcheckbox/], ['ArrowDown', /Edit/], ['ArrowUp', /menuitemcheckbox/], ['Home', /Archive/], ['End', /Edit/], ['ArrowDown', /Archive/], ['c', /Copy/]] as const) {
        await page.keyboard.press(key);
        await expectFocus(page, key, want, said);
      }
      await page.keyboard.press('Home');
      // Heard as unusable, with its reason, and neither Enter nor Space does anything: the menu stays open.
      const heardAs = await page.evaluate(() => {
        const at = document.activeElement as HTMLElement;
        return `${at.getAttribute('aria-disabled')}|${document.getElementById(at.getAttribute('aria-describedby') ?? '')?.textContent}`;
      });
      if (heardAs !== 'true|Nothing to archive') said.push(`the disabled item is heard as ${heardAs}`);
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
      await settle(page);
      await expectFocus(page, 'Enter and Space on a disabled item', /Archive/, said);
      return said;
    },
  },
  {
    name: 'disabled items: a list across and a list down are crossed through one',
    cards: [
      {
        name: 'k-lists',
        level: 'block',
        kind: 'composition',
        purpose: 'A list across and a list down, each with a disabled item first.',
        composition: ['horizontal', 'vertical'].map(orientation => ({
          use: 'stack',
          behaviours: [{ use: 'roving-focus', with: { orientation } }],
          slots: { items: [{ use: 'button', props: { disabled: true }, text: { label: `Off ${orientation}`, reason: 'Not now' } }, { use: 'button', text: { label: `Middle ${orientation}` } }, { use: 'button', text: { label: `Last ${orientation}` } }] },
        })),
      },
    ],
    page: { ...base, name: 'k-lists-page', route: '/k-lists-page', composition: [{ use: 'k-lists' }] },
    async run(page) {
      const said: string[] = [];
      for (const [orientation, on, back] of [['horizontal', 'ArrowRight', 'ArrowLeft'], ['vertical', 'ArrowDown', 'ArrowUp']] as const) {
        await page.keyboard.press('Tab');
        await expectFocus(page, 'Tab', new RegExp(`Off ${orientation}`), said);
        for (const [key, want] of [[on, 'Middle'], ['End', 'Last'], [back, 'Middle'], [back, 'Off'], ['End', 'Last'], ['Home', 'Off']] as const) {
          await page.keyboard.press(key);
          await expectFocus(page, `${orientation} ${key}`, new RegExp(`${want} ${orientation}`), said);
        }
      }
      return said;
    },
  },
  {
    name: 'disabled items: a submenu closes from one, and a disabled menu button does not open',
    page: {
      ...base,
      name: 'k-menu-off-sub',
      route: '/k-menu-off-sub',
      composition: [
        {
          use: 'menu',
          text: { label: 'Actions' },
          slots: {
            items: [
              { use: 'radio', props: { disabled: true, name: 'size', value: 's' }, text: { label: 'Small', reason: 'Too small' } },
              { use: 'radio', props: { name: 'size', value: 'l' }, text: { label: 'Large' } },
              { use: 'menu', props: { side: 'end' }, text: { label: 'More' }, slots: { items: [{ use: 'button', props: { disabled: true }, text: { label: 'Move', reason: 'Nowhere to go' } }, { use: 'button', text: { label: 'Share' } }] } },
              { use: 'button', props: { disabled: true, expands: true }, text: { label: 'Export', reason: 'Nothing to export' }, behaviours: [{ use: 'open-at-last', with: { open: false, panel: 'none' } }] },
            ],
          },
        },
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      // An arrow on a disabled radio moves focus and picks nothing.
      await page.keyboard.press('ArrowDown');
      await settle(page);
      if ((await page.getByRole('menuitemradio', { name: 'Large' }).isChecked()) !== false) said.push('ArrowDown from a disabled radio picked the next one');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
      await settle(page);
      await expectFocus(page, 'Right on More', /Move/, said);
      await page.keyboard.press('ArrowLeft');
      await settle(page);
      await expectFocus(page, 'Left on a disabled item of the submenu', /More/, said);
      await page.evaluate(() => {
        const heard: string[] = [];
        Reflect.set(window, 'heard', heard);
        document.addEventListener('expand', () => heard.push('expand'));
      });
      await page.keyboard.press('End');
      await expectFocus(page, 'End', /Export/, said);
      await page.keyboard.press('ArrowUp');
      await expectFocus(page, 'Up from the disabled menu button', /More/, said);
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      const on = await page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.value);
      if (on !== 's') said.push(`Down from the disabled menu button: focus is on ${on}, wanted the Small radio`);
      const asked = await page.evaluate(() => (Reflect.get(window, 'heard') as string[]).length);
      if (asked !== 0) said.push(`a disabled menu button asked to open ${asked} times`);
      return said;
    },
  },
  {
    name: 'menu: End straight after opening reaches the last tick box',
    page: {
      ...base,
      name: 'k-menu-ticks',
      route: '/k-menu-ticks',
      composition: [{ use: 'menu', text: { label: 'Actions' }, slots: { items: ['One', 'Two', 'Three', 'Four', 'Five'].map(label => ({ use: 'checkbox', text: { label } })) } }],
    },
    async run(page) {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      for (let round = 1; round <= 5; round += 1) {
        await page.keyboard.press('Enter');
        await page.keyboard.press('End');
        await settle(page);
        const last = await page.evaluate(() => document.activeElement?.closest('ir-checkbox')?.textContent?.trim() ?? '(no box)');
        if (last !== 'Five') said.push(`round ${round}: End left focus on ${last}`);
        await page.keyboard.press('Escape');
        await settle(page);
      }
      return said;
    },
  },
  {
    name: 'opening: focus is inside a menu, a list, a popover and a window by the next task',
    page: {
      ...base,
      name: 'k-next-task',
      route: '/k-next-task',
      composition: [
        { use: 'menu', text: { label: 'Actions' }, slots: { items: [{ use: 'button', text: { label: 'Edit' } }, { use: 'button', text: { label: 'Copy' } }] } },
        { use: 'listbox-select', text: { label: 'Fruit', placeholder: 'Pick a fruit' }, slots: { options: [{ use: 'option', props: { value: 'a' }, text: { label: 'Apple' } }, { use: 'option', props: { value: 'b' }, text: { label: 'Banana' } }] } },
        { use: 'popover', text: { label: 'Details' }, slots: { body: [{ use: 'button', text: { label: 'Inside' } }] } },
        { use: 'confirm-overlay', handle: 'confirm', text: { title: 'Sure?', message: 'Once.', done: 'Done' } },
        { use: 'button', text: { label: 'Ask' }, on: { press: { open: 'confirm' } } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      // A slow machine: the promise is about the order of things, not their speed.
      await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
      for (const [name, inside] of [['Actions', '[role=menu]'], ['Pick a fruit', '[role=listbox]'], ['Details', '[role=dialog]'], ['Ask', 'dialog']] as const) {
        if (!(await focusNextTask(page, name, inside))) said.push(`${name}: focus was not inside by the next task, it is ${await focus(page)}`);
        await page.keyboard.press('Escape');
        await settle(page);
      }
      // Enter and End with nothing between them.
      await page.getByRole('button', { name: 'Actions' }).focus();
      await Promise.all([page.keyboard.press('Enter'), page.keyboard.press('End')]);
      await settle(page);
      await expectFocus(page, 'Enter and End together', /menuitem.*Copy/, said);
      return said;
    },
  },
  {
    name: 'select list: options in named groups are one list to the arrows and letters, each group named (#399)',
    page: {
      ...base,
      name: 'k-select-groups',
      route: '/k-select-groups',
      composition: [
        {
          use: 'listbox-select',
          text: { label: 'Dish', placeholder: 'Pick a dish' },
          slots: {
            options: [
              { use: 'option-group', text: { label: 'Mains' }, slots: { options: [{ use: 'text', props: { size: 'small', tone: 'muted' }, text: { text: 'Mains' } }, { use: 'option', props: { value: 'pie' }, text: { label: 'Pie' } }] } },
              { use: 'divider' },
              { use: 'option-group', text: { label: 'Sweets' }, slots: { options: [{ use: 'option', props: { value: 'tart' }, text: { label: 'Tart' } }] } },
            ],
          },
        },
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.getByRole('combobox', { name: 'Dish' }).focus();
      await page.keyboard.press('ArrowDown');
      await settle(page);
      for (const group of ['Mains', 'Sweets']) if ((await page.getByRole('listbox').getByRole('group', { name: group }).getByRole('option').count()) !== 1) said.push(`the group ${group} does not hold its one option`);
      await expectFocus(page, 'Down opens', /option.*Pie/, said);
      await page.keyboard.press('ArrowDown');
      await expectFocus(page, 'Down again crosses the divider into the next group', /option.*Tart/, said);
      await page.keyboard.press('ArrowDown');
      await expectFocus(page, 'Down from the last wraps', /option.*Pie/, said);
      await page.keyboard.press('t');
      await expectFocus(page, 'a letter', /option.*Tart/, said);
      await page.keyboard.press('Enter');
      await settle(page);
      await expectFocus(page, 'Enter picks and closes', /combobox/, said);
      return said;
    },
  },
  {
    name: 'select: an arrowicon is drawn in place of the down symbol, unread, and the keys pick as before (#399)',
    page: {
      ...base,
      name: 'k-select-arrow',
      route: '/k-select-arrow',
      composition: [
        { use: 'field-label', props: { for: 'fruit' }, text: { text: 'Fruit' } },
        { use: 'select', props: { field: 'fruit', name: 'fruit', arrowicon: 'search' }, slots: { options: [{ use: 'option', props: { value: 'a' }, text: { label: 'Apple' } }, { use: 'option', props: { value: 'b' }, text: { label: 'Banana' } }] } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      const select = page.getByRole('combobox', { name: 'Fruit', exact: true });
      if ((await select.count()) !== 1) said.push('the select is not named by its label alone');
      const drawn = await page.evaluate(() => [...document.querySelectorAll('ir-select [data-ir-icon]')].map(one => `${one.getAttribute('data-ir-icon')} ${one.getAttribute('aria-hidden')}`));
      if (drawn.join() !== 'search true') said.push(`the arrow is ${drawn.join()}`);
      await select.focus();
      await page.keyboard.press('b');
      await settle(page);
      if ((await select.inputValue()) !== 'b') said.push('typing a letter did not pick');
      return said;
    },
  },
  ...([['menu', 'Actions', { use: 'menu', text: { label: 'Actions' }, slots: { items: [{ use: 'button', text: { label: 'Edit' } }, { use: 'button', text: { label: 'Copy' } }] } }], ['popover', 'Details', { use: 'popover', text: { label: 'Details' }, slots: { body: [{ use: 'button', text: { label: 'Inside' } }] } }], ['select list', 'Fruit', { use: 'listbox-select', text: { label: 'Fruit', placeholder: 'Pick a fruit' }, slots: { options: [{ use: 'option', props: { value: 'a' }, text: { label: 'Apple' } }, { use: 'option', props: { value: 'b' }, text: { label: 'Banana' } }] } }]] as const).map(([what, name, block]): Case => ({
    name: `opening: a ${what} button half out of the window is brought into view, and one in view stays put`,
    page: { ...base, name: `k-view-${what.replace(/ /g, '-')}`, route: `/k-view-${what.replace(/ /g, '-')}`, composition: [...fillerLines(20), block, ...fillerLines(20)] },
    async run(page) {
      const said: string[] = [];
      await page.setViewportSize({ width: 390, height: 500 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      // A site that scrolls smoothly must not make this scroll slide.
      await page.addStyleTag({ content: 'html { scroll-behavior: smooth }' });
      for (const edge of ['foot', 'top'] as const) {
        const got = await pressHalfSeen(page, name, edge);
        if (!got.opened) said.push(`${edge}: it did not open`);
        if (!got.whole) said.push(`${edge}: its button is still cut off`);
        await page.keyboard.press('Escape');
        await settle(page);
      }
      const button = page.getByRole('button', { name, exact: true }).or(page.getByRole('combobox', { name, exact: true }));
      await button.evaluate(one => window.scrollBy({ top: one.getBoundingClientRect().top - 100, behavior: 'instant' }));
      const before = await page.evaluate(() => window.scrollY);
      await button.click();
      await settle(page);
      const after = await page.evaluate(() => window.scrollY);
      if (after !== before) said.push(`with its button in view the page moved from ${before} to ${after}`);
      // And the panel is under its button, held to the window, however far the page has scrolled.
      const placed = await button.evaluate(one => {
        const card = document.querySelector('ir-card') as HTMLElement;
        return { position: getComputedStyle(card).position, gap: Math.round(card.getBoundingClientRect().top - one.getBoundingClientRect().bottom) };
      });
      if (placed.position !== 'fixed' || placed.gap < 0 || placed.gap > 24) said.push(`the panel is ${placed.position}, ${placed.gap}px below its button`);
      return said;
    },
  })),
  {
    name: 'opening: a tooltip on a button half out of the window leaves the page where it is',
    page: { ...base, name: 'k-view-tip', route: '/k-view-tip', composition: [...fillerLines(20), { use: 'tooltip', text: { tip: 'A short note' }, slots: { trigger: [{ use: 'button', text: { label: 'Help' } }] } }, ...fillerLines(20)] },
    async run(page) {
      const said: string[] = [];
      await page.setViewportSize({ width: 390, height: 500 });
      const button = page.getByRole('button', { name: 'Help' });
      await button.evaluate(one => window.scrollBy({ top: one.getBoundingClientRect().top + one.getBoundingClientRect().height / 2 - window.innerHeight, behavior: 'instant' }));
      const before = await page.evaluate(() => window.scrollY);
      const box = await button.boundingBox();
      await page.mouse.move((box?.x ?? 0) + 8, (box?.y ?? 0) + 4);
      await page.waitForTimeout(1200);
      if ((await page.getByRole('tooltip').count()) === 0) said.push('the tooltip did not show');
      const after = await page.evaluate(() => window.scrollY);
      if (after !== before) said.push(`the page moved from ${before} to ${after}`);
      return said;
    },
  },
  {
    name: 'a button opens and closes a named section, and says so',
    page: { ...base, name: 'k-section', route: '/k-section', composition: [{ use: 'section-panel', text: { label: 'Filters', name: 'Filters for the list', body: 'By price.' } }] },
    async run(page) {
      const said: string[] = [];
      const button = page.getByRole('button', { name: 'Filters' });
      const panel = page.getByRole('region', { name: 'Filters for the list' });
      const tied = (): Promise<string> =>
        button.evaluate(one => {
          const part = document.getElementById(one.getAttribute('aria-controls') ?? '');
          return `${one.getAttribute('aria-expanded')}|${part?.querySelector('section')?.getAttribute('aria-label')}`;
        });
      await page.keyboard.press('Tab');
      if ((await tied()) !== 'false|Filters for the list') said.push(`closed, the button says ${await tied()}`);
      if (await panel.isVisible()) said.push('closed, the section shows');
      await page.keyboard.press('Enter');
      await settle(page);
      if ((await tied()) !== 'true|Filters for the list') said.push(`open, the button says ${await tied()}`);
      if (!(await panel.isVisible())) said.push('open, there is no region by its name');
      await page.keyboard.press('Enter');
      await settle(page);
      if (await panel.isVisible()) said.push('the section did not close');
      return said;
    },
  },
  {
    name: 'menu: Enter goes in, Tab carries on, Escape gives focus back',
    page: {
      ...base,
      name: 'k-menu',
      route: '/k-menu',
      composition: [
        { use: 'menu', text: { label: 'Actions' }, slots: { items: [{ use: 'button', text: { label: 'Edit' } }, { use: 'button', text: { label: 'Copy' } }] } },
        { use: 'button', text: { label: 'After' } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await settle(page);
      await expectFocus(page, 'Enter', /menuitem.*Edit/, said);
      await page.keyboard.press('Escape');
      await settle(page);
      await expectFocus(page, 'Escape', /Actions/, said);
      await page.keyboard.press('Enter');
      await settle(page);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press('Escape');
      await settle(page);
      await expectFocus(page, 'Escape with focus nowhere', /Actions/, said);
      const open = await page.evaluate(() => document.querySelector('ir-button button[aria-expanded="true"]') !== null);
      if (open) said.push('the menu is still open');
      return said;
    },
  },
  {
    name: 'pagination-pages: links and an ellipsis made from a count and a place',
    page: {
      ...base,
      name: 'k-pages',
      route: '/k-pages',
      composition: [
        { use: 'pagination-pages', props: { count: 10, current: 5, to: '/list?page=' }, text: { label: 'Pages', previous: 'Previous', next: 'Next', gap: '…' } },
        { use: 'pagination-pages', props: { count: 10, current: 1, to: '/list?page=' }, text: { label: 'More pages', previous: 'Previous', next: 'Next', gap: '…' } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      const read = (label: string): Promise<string[]> =>
        page.evaluate(name => [...document.querySelectorAll(`nav[aria-label="${name}"] [role=listitem]`)].map(item => {
          const link = item.querySelector('a');
          return link === null ? `text:${item.textContent?.trim()}` : `${link.textContent?.trim()}${link.getAttribute('aria-current') !== null ? '*' : ''}`;
        }), label);
      if (process.env['DUMP']) console.log(await page.evaluate(() => document.body.innerHTML.slice(0, 3000)));
      const first = (await read('Pages')).join(' ');
      if (first !== 'Previous 1 text:… 4 5* 6 text:… 10 Next') said.push(`current 5: ${first}`);
      const second = (await read('More pages')).join(' ');
      if (second !== '1* 2 3 4 5 text:… 10 Next') said.push(`current 1: ${second}`);
      const hrefs = await page.evaluate(() => [...document.querySelectorAll('nav[aria-label="Pages"] a')].map(link => link.getAttribute('href')).join(' '));
      if (!hrefs.startsWith('/list?page=4 /list?page=1 ')) said.push(`addresses: ${hrefs}`);
      // The keyboard reaches the links and passes over the gap.
      await page.keyboard.press('Tab');
      for (let step = 0; step < 6; step += 1) await page.keyboard.press('Tab');
      const at = await focus(page);
      if (!/Next/.test(at)) said.push(`six Tabs from the start reach ${at}, wanted Next`);
      return said;
    },
  },
  {
    name: 'link: a script address draws no href and runs nothing',
    page: {
      ...base,
      name: 'k-unsafe',
      route: '/k-unsafe',
      composition: [
        { use: 'link', props: { to: ' JaVaScRiPt:window.ran=1' }, text: { label: 'Script link' } },
        { use: 'link', props: { to: '//evil.example/x' }, text: { label: 'Other site link' } },
        { use: 'link', props: { to: '/k-unsafe' }, text: { label: 'Own link' } },
        { use: 'pagination-pages', props: { count: 10, current: 3, to: 'javascript:window.ran=1//' }, text: { label: 'Pages', previous: 'Previous', next: 'Next', gap: '…' } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      const hrefs = await page.evaluate(() => [...document.querySelectorAll('a')].map(link => `${link.textContent?.trim()}=${link.getAttribute('href') ?? ''}`));
      for (const line of hrefs) if (/=.*(evil|javascript)/i.test(line)) said.push(`an unsafe address was drawn: ${line}`);
      if (!hrefs.some(line => line === 'Own link=/k-unsafe')) said.push(`a path on this site lost its href: ${hrefs.join(' | ')}`);
      if (hrefs.some(line => !line.startsWith('Script') && !line.startsWith('Other') && !line.startsWith('Own'))) said.push(`pagination drew links from a script address: ${hrefs.join(' | ')}`);
      await page.getByText('Script link').click({ force: true }).catch(() => undefined);
      const ran = await page.evaluate(() => Reflect.get(window, 'ran'));
      if (ran !== undefined) said.push('a script address ran when pressed');
      return said;
    },
  },
  {
    name: 'switch: a held Enter and a composing Enter do not flip it, and none submit a form',
    page: { ...base, name: 'k-switch-repeat', route: '/k-switch-repeat', composition: [{ use: 'switch', props: { name: 's' }, text: { label: 'Wifi' } }] },
    async run(page) {
      const said: string[] = [];
      const result = await page.evaluate(() => {
        const input = document.querySelector('input[role=switch]') as HTMLInputElement;
        const send = (init: KeyboardEventInit): { prevented: boolean; checked: boolean } => {
          const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init });
          input.dispatchEvent(event);
          return { prevented: event.defaultPrevented, checked: input.checked };
        };
        return { repeat: send({ repeat: true }), composing: send({ isComposing: true }), plain: send({}) };
      });
      if (result.repeat.checked) said.push('a held Enter flipped it');
      if (result.composing.checked) said.push('an Enter that picks a composed character flipped it');
      if (!result.repeat.prevented || !result.plain.prevented) said.push('Enter was left to submit a form');
      if (!result.plain.checked) said.push('a plain Enter did not flip it');
      return said;
    },
  },
  {
    name: 'dismiss: Escape with focus nowhere closes only the newest open atom',
    page: {
      ...base,
      name: 'k-two-open',
      route: '/k-two-open',
      composition: [
        // One inside the other: two apart cannot both stay open, since the first is put away when focus leaves it.
        { use: 'popover', text: { label: 'Open popover' }, slots: { body: [{ use: 'menu', text: { label: 'Actions' }, slots: { items: [{ use: 'button', text: { label: 'Edit' } }] } }] } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      const expanded = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('ir-button button[aria-expanded="true"]')].map(button => button.textContent?.trim() ?? ''));
      await page.getByRole('button', { name: 'Open popover' }).click();
      await settle(page);
      await page.getByRole('button', { name: 'Actions' }).click();
      await settle(page);
      const both = await expanded();
      if (both.length !== 2) return [`both should be open first, saw ${both.join(', ')}`];
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press('Escape');
      await settle(page);
      const one = await expanded();
      if (one.length !== 1) said.push(`one Escape left ${one.length} open: ${one.join(', ')}`);
      else if (!/Open popover/.test(one[0] ?? '')) said.push(`the wrong one was closed: still open ${one[0]}`);
      return said;
    },
  },
  {
    name: 'picture link: an outside-link holding an image only goes to an address a link may go to, and shows only a listed picture (#268)',
    page: { ...base, name: 'k-image', route: '/k-image', composition: [{ use: 'text', text: { text: 'Pictures' } }] },
    async run(page) {
      const said: string[] = [];
      const seen = await page.evaluate(async () => {
        const draw = async (src: string): Promise<{ images: number; hrefs: string[]; ownLinks: number }> => {
          const picture = document.createElement('ir-image');
          (picture as unknown as { picture: unknown }).picture = { src, alt: 'A shot' };
          const block = document.createElement('ir-outside-link');
          block.setAttribute('href', src);
          block.append(picture);
          document.body.append(block);
          await new Promise(done => setTimeout(done, 50));
          const result = { images: block.querySelectorAll('img').length, hrefs: [...block.querySelectorAll('a[href]')].map(link => link.getAttribute('href') ?? ''), ownLinks: picture.querySelectorAll('a').length };
          block.remove();
          return result;
        };
        return { good: await draw('https://pictures.example.com/a.png'), script: await draw('javascript:alert(1)'), other: await draw('https://evil.example.com/a.png') };
      });
      if (seen.good.hrefs[0] !== 'https://pictures.example.com/a.png' || seen.good.images !== 1) said.push(`a listed picture was not linked: ${JSON.stringify(seen.good)}`);
      if (seen.good.ownLinks !== 0) said.push('the image drew a link of its own');
      if (seen.script.images > 0 || seen.script.hrefs.length > 0) said.push(`script: drew ${JSON.stringify(seen.script)}`);
      if (seen.other.images > 0) said.push(`a picture off the host list was drawn: ${JSON.stringify(seen.other)}`);
      return said;
    },
  },
  {
    name: 'dismiss: an atom taken out of the page does not swallow Escape',
    page: {
      ...base,
      name: 'k-removed',
      route: '/k-removed',
      composition: [{ use: 'menu', text: { label: 'Actions' }, slots: { items: [{ use: 'button', text: { label: 'Edit' } }] } }],
    },
    async run(page) {
      const said: string[] = [];
      await page.evaluate(card => (Reflect.get(window, 'mountBeside') as (card: unknown, id: string) => void)(card, 'beside'), {
        ...base,
        name: 'k-beside',
        route: '/k-beside',
        composition: [{ use: 'popover', text: { label: 'Open popover' }, slots: { body: [{ use: 'text', text: { text: 'Inside words' } }] } }],
      });
      await settle(page);
      await page.getByRole('button', { name: 'Actions' }).click();
      await page.getByRole('button', { name: 'Open popover' }).focus();
      await page.keyboard.press('Enter');
      await settle(page);
      // The newest (the popover, in its own host) is taken out with no walk of the page, as a framework may do.
      await page.evaluate(() => {
        document.getElementById('beside')?.remove();
        (document.activeElement as HTMLElement | null)?.blur();
      });
      await page.keyboard.press('Escape');
      await settle(page);
      const open = await page.evaluate(() => [...document.querySelectorAll('ir-button button[aria-expanded="true"]')].map(button => button.textContent?.trim() ?? ''));
      if (open.length !== 0) said.push(`Escape left open: ${open.join(', ')}`);
      return said;
    },
  },
  ...(
    [
      ['tooltip', 'Open tip', { use: 'tooltip', text: { text: 'Saves the file' }, slots: { trigger: [{ use: 'button', text: { label: 'Save the whole document now' } }] } }, 'hover'],
      ['popover', 'Open popover', { use: 'popover', text: { label: 'Open popover' }, slots: { body: [{ use: 'text', text: { text: 'Inside words' } }] } }, 'click'],
      ['menu', 'Actions', { use: 'menu', text: { label: 'Actions' }, slots: { items: [{ use: 'button', text: { label: 'Edit' } }, { use: 'button', text: { label: 'Copy' } }] } }, 'click'],
      [
        'select list',
        'Fruit',
        { use: 'listbox-select', text: { label: 'Fruit', placeholder: 'Pick a fruit' }, slots: { options: [{ use: 'option', props: { value: 'a' }, text: { label: 'Apple' } }, { use: 'option', props: { value: 'b' }, text: { label: 'Banana' } }] } },
        'click',
      ],
    ] as const
  ).flatMap(([name, trigger, block, how]): Case[] => {
    const frames = async (page: Page, open: () => Promise<void>): Promise<string[]> => {
      // Warm the page up first: the first open also pays for fonts and lazy parts, and that is the frame a person sees first.
      await watch(page);
      await open();
      await page.waitForTimeout(900);
      const trace = await stop(page);
      const said = judge(trace);
      // And on the way out: the box fades where it stands, and does not jump to a corner of the screen as it goes.
      await watch(page);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(900);
      const leaving = await stop(page);
      return [...said, ...judgeLeaving(leaving, Object.values(trace.final))];
    };
    const target = (page: Page): ReturnType<Page['getByRole']> => (name === 'tooltip' ? page.getByRole('button', { name: /Save the whole/ }) : name === 'select list' ? page.getByRole('combobox') : page.getByRole('button', { name: new RegExp(trigger) }));
    return [
      {
        name: `frames: ${name} is drawn in its place on every frame from open to settled`,
        page: { ...base, name: `k-frames-${name.replace(/ /g, '-')}`, route: `/k-frames-${name.replace(/ /g, '-')}`, composition: [{ use: 'text', text: { text: 'Above the control' } }, { use: 'text', text: { text: 'More words above, so a note has room over its control' } }, block] },
        run: page => frames(page, async () => (how === 'hover' ? target(page).hover() : target(page).click())),
      },
    ];
  }),
  ...(
    [
      ['menu holds the page still while open, and frees it on Escape', 40, false, 'hold'],
      ['menu taller than the window scrolls inside itself, at a narrow width', 40, true, 'hold'],
      ['menu with the brand setting free leaves the page scrollable', 6, false, 'free'],
    ] as const
  ).map(([name, count, narrow, setting]): Case => ({
    name: `hold-page: ${name}`,
    page: {
      ...base,
      name: `k-hold-${setting}-${count}`,
      route: `/k-hold-${setting}-${count}`,
      composition: [
        { use: 'menu', text: { label: 'Actions' }, slots: { items: Array.from({ length: count }, (_, at) => ({ use: 'button', text: { label: `Item ${at + 1}` } })) } },
        ...Array.from({ length: 60 }, (_, at) => ({ use: 'text', text: { text: `Line ${at + 1} of a long page that scrolls` } })),
      ],
    },
    async run(page) {
      const said: string[] = [];
      if (narrow) await page.setViewportSize({ width: 320, height: 240 });
      if (setting === 'free') await page.evaluate(() => document.querySelector<HTMLElement>('[data-brand]')?.style.setProperty('--menu-hold-page', 'free'));
      // Where the page is drawn, not the root's clientWidth: while the root is held, Chromium on Linux and Windows reports the
      // whole window as its clientWidth even though the scrollbar's room is still kept, so only the drawn box shows a real shift.
      const width = (): Promise<string> => page.evaluate(() => { const at = document.body.getBoundingClientRect(); return `${Math.round(at.left)}+${Math.round(at.width)}`; });
      const scrolled = (): Promise<number> => page.evaluate(() => Math.round(window.scrollY));
      const before = await width();
      await page.mouse.move(5, 5);
      await page.getByRole('button', { name: 'Actions' }).click();
      await settle(page);
      const held = await page.evaluate(() => document.documentElement.style.overflow === 'hidden');
      if (setting === 'hold' && !held) said.push('the open menu did not hold the page');
      if (setting === 'free' && held) said.push('the brand set the hold free, and the page was held');
      if (setting === 'hold') {
        if ((await width()) !== before) said.push(`the page shifted: its width went from ${before} to ${await width()} when the menu opened`);
        await page.mouse.move(5, 5);
        await page.mouse.wheel(0, 300);
        await settle(page);
        if ((await scrolled()) !== 0) said.push(`the page scrolled to ${await scrolled()} behind the open menu`);
        const panel = await page.evaluate(() => {
          const box = document.querySelector('ir-card[emphasis=menu]') as HTMLElement;
          const at = box.getBoundingClientRect();
          return { top: at.top, bottom: at.bottom, scrolls: [box, ...box.querySelectorAll<HTMLElement>('*')].some(one => one.scrollHeight > one.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(one).overflowY)), inner: window.innerHeight };
        });
        if (panel.top < -0.5 || panel.bottom > panel.inner + 0.5) said.push(`the menu does not fit the window: ${Math.round(panel.top)} to ${Math.round(panel.bottom)} of ${panel.inner}`);
        if (narrow) {
          if (!panel.scrolls) said.push('the taller menu does not scroll inside itself');
          await page.keyboard.press('End');
          await settle(page);
          const last = await page.evaluate(() => {
            const at = (document.activeElement as HTMLElement).getBoundingClientRect();
            return { text: document.activeElement?.textContent?.trim() ?? '', top: at.top, bottom: at.bottom, inner: window.innerHeight };
          });
          if (!/Item 40/.test(last.text) || last.top < 0 || last.bottom > last.inner) said.push(`the last item cannot be reached: ${last.text} at ${Math.round(last.top)} to ${Math.round(last.bottom)}`);
          if ((await scrolled()) !== 0) said.push('the page moved while the menu scrolled');
        }
        await page.keyboard.press('Escape');
        await settle(page);
        const freed = await page.evaluate(() => document.documentElement.style.overflow === '' && document.documentElement.style.getPropertyValue('scrollbar-gutter') === '');
        if (!freed) said.push('Escape closed the menu and left the page held');
        await expectFocus(page, 'Escape', /Actions/, said);
        await page.mouse.wheel(0, 300);
        await settle(page);
        if ((await scrolled()) === 0) said.push('the page does not scroll after the menu closes');
        if ((await width()) !== before) said.push('the page shifted when the menu closed');
      } else {
        await page.mouse.wheel(0, 300);
        await settle(page);
        if ((await scrolled()) === 0) said.push('with the hold set free the page did not scroll');
      }
      return said;
    },
  })),
  ...(
    [
      ['select list holds the page still while open, and frees it on Escape', 'hold'],
      ['select list with --select-hold-page free leaves the page scrollable', 'free'],
      ['select list keeps its hold when only the menu setting is free', 'menu-free'],
    ] as const
  ).map(([name, setting]): Case => ({
    name: `hold-page: ${name}`,
    page: {
      ...base,
      name: `k-hold-select-${setting}`,
      route: `/k-hold-select-${setting}`,
      composition: [
        { use: 'listbox-select', text: { label: 'Fruit', placeholder: 'Pick a fruit' }, slots: { options: [{ use: 'option', props: { value: 'a' }, text: { label: 'Apple' } }, { use: 'option', props: { value: 'b' }, text: { label: 'Banana' } }] } },
        ...Array.from({ length: 60 }, (_, at) => ({ use: 'text', text: { text: `Line ${at + 1} of a long page that scrolls` } })),
      ],
    },
    async run(page) {
      const said: string[] = [];
      const own = setting === 'free' ? '--select-hold-page' : setting === 'menu-free' ? '--menu-hold-page' : '';
      if (own !== '') await page.evaluate(name => document.querySelector<HTMLElement>('[data-brand]')?.style.setProperty(name, 'free'), own);
      const scrolled = (): Promise<number> => page.evaluate(() => Math.round(window.scrollY));
      await page.mouse.move(5, 5);
      await page.getByRole('combobox').click();
      await settle(page);
      const held = await page.evaluate(() => document.documentElement.style.overflow === 'hidden');
      if (setting !== 'free' && !held) said.push('the open select list did not hold the page');
      if (setting === 'free' && held) said.push('the brand set the select hold free, and the page was held');
      await page.mouse.move(5, 5);
      await page.mouse.wheel(0, 300);
      await settle(page);
      if (setting !== 'free' && (await scrolled()) !== 0) said.push(`the page scrolled to ${await scrolled()} behind the open select list`);
      if (setting === 'free' && (await scrolled()) === 0) said.push('with the select hold set free the page did not scroll');
      await page.keyboard.press('Escape');
      await settle(page);
      const freed = await page.evaluate(() => document.documentElement.style.overflow === '' && document.documentElement.style.getPropertyValue('scrollbar-gutter') === '');
      if (!freed) said.push('Escape closed the select list and left the page held');
      await expectFocus(page, 'Escape', /Pick a fruit|Fruit/, said);
      return said;
    },
  })),
  {
    name: 'table with heads that stay: under the bar, never over a focused control, and sideways on a phone (#354)',
    page: {
      ...base,
      name: 'k-long-table',
      route: '/k-long-table',
      composition: [
        { use: 'bar', slots: { body: [{ use: 'text', text: { text: 'Bar' } }] } },
        {
          use: 'table',
          props: { stickyheads: true, rowhover: true, rowtones: ['warning'] },
          text: { caption: 'Records' },
          slots: {
            headers: Array.from({ length: 6 }, (_, column) => ({ use: 'text', props: {}, text: { text: `Column number ${column}` } })),
            cells: Array.from({ length: 40 * 6 }, (_, at) => (at % 6 === 0 ? { use: 'button', text: { label: `Open ${at / 6}` } } : { use: 'text', text: { text: `Value ${at}` } })),
          },
        },
      ],
    },
    async run(page) {
      const said: string[] = [];
      /** Where the first head is, and whether the focused control is clear of the heads and the bar. */
      const see = (): Promise<{ head: number; bar: number; control: number; headEnd: number; mode: string; wide: boolean }> =>
        page.evaluate(() => {
          const box = document.querySelector<HTMLElement>('ir-table [role=region]') as HTMLElement;
          const head = (box.querySelector('th') as HTMLElement).getBoundingClientRect();
          const bar = (document.querySelector('ir-bar') as HTMLElement).getBoundingClientRect();
          const at = document.activeElement as HTMLElement;
          return { head: Math.round(head.top), headEnd: Math.round(head.bottom), bar: Math.round(bar.bottom), control: Math.round(at.getBoundingClientRect().top), mode: getComputedStyle(box).overflowX, wide: box.scrollWidth > box.clientWidth };
        });
      const walk = async (where: string): Promise<void> => {
        await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('ir-table tbody button')].at(-1)?.focus());
        await settle(page);
        for (let step = 0; step < 30; step += 1) {
          await page.keyboard.press('Shift+Tab');
          const now = await see();
          if (now.control < now.headEnd - 1) {
            said.push(`${where}: step ${step}, the focused control starts at ${now.control}, under the heads, which end at ${now.headEnd}`);
            return;
          }
        }
      };
      await page.setViewportSize({ width: 1200, height: 500 });
      await page.evaluate(() => window.scrollTo(0, 600));
      await settle(page);
      const desk = await see();
      if (desk.mode !== 'visible') said.push(`a table that fits clips: overflow-x is ${desk.mode}`);
      if (Math.abs(desk.head - desk.bar) > 1) said.push(`the heads are at ${desk.head}, not under the bar at ${desk.bar}`);
      await walk('wide screen');
      await page.setViewportSize({ width: 320, height: 500 });
      await settle(page);
      await settle(page);
      const phone = await see();
      if (phone.mode !== 'auto' || !phone.wide) said.push(`on a phone the box does not scroll sideways: overflow-x ${phone.mode}, wider ${phone.wide}`);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) said.push('on a phone the page itself scrolls sideways');
      await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('ir-table [role=region]') as HTMLElement;
        box.scrollIntoView();
        box.scrollTop = 400;
        box.scrollLeft = 100;
      });
      await settle(page);
      const rolled = await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('ir-table [role=region]') as HTMLElement;
        return { head: Math.round((box.querySelector('th') as HTMLElement).getBoundingClientRect().top - box.getBoundingClientRect().top), left: box.scrollLeft };
      });
      if (rolled.head !== 0 || rolled.left === 0) said.push(`in the box the heads are ${rolled.head}px from its top, scrolled sideways ${rolled.left}px`);
      await walk('phone');
      return said;
    },
  },
  {
    name: 'data grid: one stop for Tab, arrows move cell by cell, a sort keeps focus on its header (#229)',
    page: {
      ...base,
      name: 'k-grid',
      route: '/k-grid',
      composition: [
        {
          use: 'data-grid',
          props: { columns: [{ key: 'name', label: 'Name' }, { key: 'age', label: 'Age' }], rows: [{ key: 'a', cells: ['Jon', 14] }, { key: 'b', cells: ['Cersei', 31] }, { key: 'c', cells: ['Arya', 11] }] },
          text: { caption: 'People' },
        },
        { use: 'button', text: { label: 'After' } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      // The grid is one stop, and the box that scrolls it none of its own: the arrows reach every cell, and the view follows focus.
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab into the grid', /^button\|\|Name/, said);
      await page.keyboard.press('Enter');
      await settle(page);
      await expectFocus(page, 'Enter sorts', /^button\|\|Name/, said);
      const sort = await page.evaluate(() => [...document.querySelectorAll('th')].map(cell => cell.getAttribute('aria-sort')));
      if (sort.join() !== 'ascending,none') said.push(`aria-sort is ${sort.join()}`);
      const first = await page.evaluate(() => document.querySelector('tbody td')?.textContent?.trim());
      if (first !== 'Arya') said.push(`the first row is ${first}, wanted Arya`);
      await page.keyboard.press('ArrowDown');
      await expectFocus(page, 'ArrowDown', /^td\|gridcell\|Arya/, said);
      await page.keyboard.press('ArrowRight');
      await expectFocus(page, 'ArrowRight', /^td\|gridcell\|11/, said);
      await page.keyboard.press('Control+Home');
      await expectFocus(page, 'Control+Home', /^button\|\|Name/, said);
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab leaves the grid', /After/, said);
      const role = await page.evaluate(() => document.querySelector('table')?.getAttribute('role'));
      if (role !== 'grid') said.push(`the table's role is ${role}`);
      return said;
    },
  },
  {
    name: 'switch in a form: Enter and Space give one toggle and one change each, and neither submits',
    page: formWith('k-switch-form', {}, {}),
    async run(page) {
      const said: string[] = [];
      await listen(page);
      await page.keyboard.press('Tab');
      for (const [key, want] of [['Enter', 'change:ir-switch:true'], ['Enter', 'change:ir-switch:false'], ['Space', 'change:ir-switch:true']] as const) {
        await page.keyboard.press(key);
        await settle(page);
        const got = await heard(page);
        if (got !== want) said.push(`${key}: heard "${got}", wanted "${want}"`);
      }
      // A held key: the first press flips it, the repeats do nothing and send nothing.
      await page.keyboard.down('Enter');
      await page.keyboard.down('Enter');
      await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
      await settle(page);
      const holding = await heard(page);
      if (holding !== 'change:ir-switch:false') said.push(`held Enter: heard "${holding}"`);
      // The checkbox beside it is left as the browser has it: Space ticks it, and Enter sends the form and ticks nothing.
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab to the checkbox', /^input\|\|/, said);
      await page.keyboard.press('Enter');
      await settle(page);
      const enter = await heard(page);
      if (enter !== 'submit:ir-form') said.push(`Enter on the checkbox: heard "${enter}", wanted the form to be sent and nothing ticked`);
      await page.keyboard.press('Space');
      await settle(page);
      const space = await heard(page);
      if (space !== 'change:ir-checkbox:true') said.push(`Space on the checkbox: heard "${space}"`);
      return said;
    },
  },
  {
    name: 'switch disabled in a form: Enter and Space neither toggle, raise change nor submit',
    page: formWith('k-switch-off', { disabled: true }, { reason: 'Ask an owner' }),
    async run(page) {
      const said: string[] = [];
      await listen(page);
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab to the disabled switch', /^input\|switch\|/, said);
      for (const key of ['Enter', 'Space'] as const) {
        await page.keyboard.press(key);
        await settle(page);
        const got = await heard(page);
        if (got !== '') said.push(`${key}: heard "${got}"`);
        if (await page.evaluate(() => (document.querySelector('input[role=switch]') as HTMLInputElement).checked)) said.push(`${key} turned a disabled switch on`);
      }
      return said;
    },
  },
  {
    name: 'transfer list: each side is a named list of checkboxes, one list item each, and stays so as items move',
    page: {
      ...base,
      name: 'k-transfer',
      route: '/k-transfer',
      composition: [
        { use: 'k-transfer-side', props: { entries: [{ key: 'a', label: 'Apples' }, { key: 'b', label: 'Bananas' }] }, text: { title: 'Available' } },
        { use: 'k-transfer-side', props: { entries: [{ key: 'c', label: 'Cherries' }] }, text: { title: 'Chosen' } },
      ],
    },
    cards: [TRANSFER_SIDE],
    async run(page) {
      const said: string[] = [];
      const tree = async (step: string, want: Readonly<Record<string, readonly string[]>>): Promise<void> => {
        await settle(page);
        // Asked of the browser's own accessibility tree, not of the attributes.
        for (const [side, items] of Object.entries(want)) {
          const list = page.getByRole('list', { name: side, exact: true });
          const got = [await list.getByRole('listitem').count(), await list.getByRole('checkbox').count()];
          if (got.join() !== `${items.length},${items.length}`) said.push(`${step}: the ${side} list has ${got[0]} items and ${got[1]} checkboxes, wanted ${items.length} of each`);
          for (const [index, name] of items.entries()) {
            if ((await list.getByRole('listitem').nth(index).getByRole('checkbox', { name, exact: true }).count()) !== 1) said.push(`${step}: item ${index + 1} of ${side} is not the ${name} checkbox`);
          }
        }
        for (const role of ['listbox', 'option'] as const) if ((await page.getByRole(role).count()) !== 0) said.push(`${step}: there is a ${role}, and checkboxes need none`);
        const found = await new AxeBuilder({ page }).setLegacyMode(true).withRules(['list', 'listitem', 'aria-allowed-role', 'aria-required-parent', 'aria-required-children', 'label', 'nested-interactive']).analyze();
        for (const violation of found.violations) said.push(`${step}: axe ${violation.id}: ${violation.help}`);
      };
      await tree('as drawn', { Available: ['Apples', 'Bananas'], Chosen: ['Cherries'] });
      // An item that moves to the other side, and a new one, are list items of the list they are in.
      await page.evaluate(() => {
        const [from, to] = [...document.querySelectorAll('ir-list')];
        const moved = from?.firstElementChild;
        if (moved === null || moved === undefined || to === undefined) return;
        moved.removeAttribute('role');
        to.append(moved);
        const made = document.createElement('ir-checkbox');
        made.setAttribute('name', 'd');
        made.setAttribute('label', 'Dates');
        to.append(made);
      });
      await tree('after a move', { Available: ['Bananas'], Chosen: ['Cherries', 'Apples', 'Dates'] });
      // Each is still its own checkbox: Space ticks the one with focus.
      await page.getByRole('checkbox', { name: 'Apples' }).focus();
      await page.keyboard.press('Space');
      if (!(await page.getByRole('checkbox', { name: 'Apples' }).isChecked())) said.push('Space did not tick the moved item');
      return said;
    },
  },
  {
    name: 'a dense filter panel: two 96px boxes, a bare group and a button with a set width (#357)',
    page: {
      ...base,
      name: 'k-filters',
      route: '/k-filters',
      composition: [
        {
          use: 'field-group',
          props: { look: 'bare' },
          text: { legend: 'Price' },
          slots: {
            body: [
              {
                use: 'row',
                props: { gap: '2' },
                slots: {
                  items: ['min', 'max'].flatMap(end => [
                    { use: 'field-label', props: { for: `price-${end}`, unseen: true }, text: { text: `Price ${end}` } },
                    { use: 'number-field', props: { field: `price-${end}`, name: end, maxwidth: 'tiny', paddingblock: '1' }, text: { placeholder: end === 'min' ? 'Min' : 'Max' } },
                  ]),
                },
              },
              { use: 'text-field', props: { name: 'word', labelunseen: true, maxwidth: 'tiny', paddingblock: '1' }, text: { label: 'Word', placeholder: 'Word' } },
            ],
          },
        },
        { use: 'popover', reach: { trigger: { maxwidth: 'short' } }, text: { label: 'Any' }, slots: { body: [{ use: 'text', text: { text: 'Choices' } }] } },
        { use: 'popover', reach: { trigger: { maxwidth: 'narrow' } }, text: { label: 'Any owner' }, slots: { body: [{ use: 'text', text: { text: 'Choices' } }] } },
      ],
    },
    async run(page) {
      const said: string[] = [];
      // What a brand sets for this panel: 32px fields, 14px words, 12px small words and a narrow step of 13rem (208px).
      await page.evaluate(() => {
        const brand = document.querySelector('[data-brand]') as HTMLElement;
        for (const [name, value] of Object.entries({ '--field-height': '32px', '--field-border-width': '1px', '--text-body': '0.875rem', '--text-small': '0.75rem', '--max-width-narrow': '13rem', '--max-width-short': '11rem', '--max-width-tiny': '6rem' })) brand.style.setProperty(name, value);
      });
      await settle(page);
      const seen = await page.evaluate(() => {
        const box = (element: Element) => element.getBoundingClientRect();
        const set = document.querySelector('fieldset') as HTMLFieldSetElement;
        const legend = set.querySelector('legend') as HTMLElement;
        const inputs = [...set.querySelectorAll('input')];
        const triggers = [...document.querySelectorAll('button')];
        return {
          frame: getComputedStyle(set).borderTopWidth,
          padding: getComputedStyle(set).paddingLeft,
          title: getComputedStyle(legend).fontSize,
          over: Math.round(box(document.querySelector('ir-row') as Element).top - box(legend).bottom + parseFloat(getComputedStyle(legend).paddingBottom)),
          fields: inputs.map(input => `${Math.round(box(input).width)}x${Math.round(box(input).height)} ${getComputedStyle(input).fontSize}`),
          level: Math.round(box(inputs[1] as Element).top - box(inputs[0] as Element).top),
          // A label that is not drawn sits in a box of one pixel, its own or the block's round it.
          drawn: [...set.querySelectorAll('label')].filter(label => box(label.closest('[class~="ir:sr-only"]') ?? label).width > 1).length,
          triggers: triggers.map(button => Math.round(box(button).width)),
        };
      });
      const want = { frame: '0px', padding: '0px', title: '12px', over: 4, fields: ['96x32 14px', '96x32 14px', '96x32 14px'], level: 0, drawn: 0, triggers: [176, 208] };
      for (const [name, value] of Object.entries(want)) {
        const got = seen[name as keyof typeof seen];
        if (JSON.stringify(got) !== JSON.stringify(value)) said.push(`${name} is ${JSON.stringify(got)}, not ${JSON.stringify(value)}`);
      }
      for (const name of ['Price min', 'Price max']) if ((await page.getByRole('spinbutton', { name, exact: true }).count()) !== 1) said.push(`no box is named "${name}"`);
      if ((await page.getByRole('textbox', { name: 'Word', exact: true }).count()) !== 1) said.push('the text field lost its name');
      if ((await page.getByRole('group', { name: 'Price' }).count()) !== 1) said.push('the group lost its title');
      return said;
    },
  },
  {
    name: 'table the page scrolls: heads at the top of the window, sideways with their columns, sorted and explained (#357)',
    page: {
      ...base,
      name: 'k-page-table',
      route: '/k-page-table',
      composition: [
        { use: 'bar', slots: { body: [{ use: 'text', text: { text: 'Bar' } }] } },
        {
          use: 'table',
          props: { stickyheads: true, pagescroll: true, nowrap: true, rowheadercolumn: 3, sortcolumn: 2, direction: 'ascending' },
          text: { caption: 'Records' },
          slots: {
            headers: [
              { use: 'text', text: { text: 'Ref' } },
              { use: 'button', props: { emphasis: 'text' }, text: { label: 'Cost' } },
              { use: 'text', text: { text: 'Name' } },
              {
                use: 'row',
                props: { fit: true, gap: '1', align: 'center' },
                slots: {
                  items: [
                    { use: 'text', text: { text: 'Work' } },
                    { use: 'popover', reach: { trigger: { iconframe: 'square', icon: 'info', emphasis: 'text' } }, text: { label: 'About Work' }, slots: { body: [{ use: 'text', text: { text: 'The job asked for' } }] } },
                  ],
                },
              },
              ...Array.from({ length: 6 }, (_, at) => ({ use: 'text', text: { text: `Column ${at + 5} with a long name of its own` } })),
              { use: 'text', text: { text: 'Do' } },
            ],
            cells: Array.from({ length: 40 }, (_, row) => [
              ...Array.from({ length: 10 }, (_, column) => ({ use: 'text', text: { text: `Cell ${row + 1}.${column + 1}` } })),
              { use: 'button', text: { label: `Open ${row + 1}` } },
            ]).flat(),
          },
        },
        ...Array.from({ length: 20 }, (_, at) => ({ use: 'text', text: { text: `Line ${at + 1} after` } })),
      ],
    },
    async run(page) {
      const said: string[] = [];
      await page.setViewportSize({ width: 1440, height: 600 });
      await settle(page);
      const see = (): Promise<{ page: number; box: string; head: number; headEnd: number; bar: number; drift: number; control: number; clear: boolean; table: number }> =>
        page.evaluate(() => {
          const table = document.querySelector('table') as HTMLTableElement;
          const box = table.parentElement as HTMLElement;
          const head = table.querySelectorAll('thead th')[3] as HTMLElement;
          const cell = table.querySelectorAll('tbody tr:first-child > *')[3] as HTMLElement;
          const at = document.activeElement as HTMLElement;
          const top = at.getBoundingClientRect();
          return {
            page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            box: getComputedStyle(box).overflowX,
            table: Math.round(table.getBoundingClientRect().width),
            head: Math.round(head.getBoundingClientRect().top),
            headEnd: Math.round(head.getBoundingClientRect().bottom),
            bar: Math.round((document.querySelector('ir-bar') as HTMLElement).getBoundingClientRect().bottom),
            drift: Math.round(head.getBoundingClientRect().left - cell.getBoundingClientRect().left),
            control: Math.round(top.top),
            // What is drawn at the middle of the focused control's top edge is the control itself, not a head or the bar.
            clear: at === document.body || at.contains(document.elementFromPoint(top.left + top.width / 2, top.top + 2)),
          };
        });
      const wide = await see();
      if (wide.table < 1600) said.push(`the table is only ${wide.table}px wide`);
      if (wide.box !== 'visible') said.push(`the box scrolls on a wide screen: ${wide.box}`);
      if (wide.page <= 0) said.push('the page does not scroll sideways');
      await page.evaluate(() => window.scrollTo(150, 500));
      await settle(page);
      const moved = await see();
      if (Math.abs(moved.head - moved.bar) > 1) said.push(`the heads are at ${moved.head}, not under the bar at ${moved.bar}`);
      if (Math.abs(moved.drift) > 1) said.push(`a head is ${moved.drift}px off its column after scrolling sideways`);
      // Every control, going down and then back up, is clear of the heads and the bar (WCAG 2.4.11).
      await page.getByRole('button', { name: 'Open 1', exact: true }).focus();
      for (let step = 0; step < 24; step += 1) {
        await page.keyboard.press('Tab');
        const now = await see();
        if (!now.clear || now.control < now.headEnd - 1) said.push(`Tab ${step + 1}: the control at ${now.control} is under the heads, which end at ${now.headEnd}`);
      }
      for (let step = 0; step < 20; step += 1) {
        await page.keyboard.press('Shift+Tab');
        const now = await see();
        if (!now.clear || now.control < now.headEnd - 1) said.push(`Shift+Tab ${step + 1}: the control at ${now.control} is under the heads, which end at ${now.headEnd}`);
      }
      // The table is still a table: the head says how it is sorted, the third cell of a row heads it, and Tab goes on in order.
      if ((await page.getByRole('grid').count()) !== 0) said.push('the table became a grid');
      if ((await page.getByRole('columnheader', { name: 'Cost' }).getAttribute('aria-sort')) !== 'ascending') said.push('the sorted head does not say ascending');
      if ((await page.getByRole('rowheader', { name: 'Cell 1.3' }).count()) !== 1) said.push('the third cell does not head its row');
      // The explanation in a head is reached with the keys and pressed like any button, and by touch.
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole('button', { name: 'Cost' }).focus();
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab from the sort button', /About Work/, said);
      await page.keyboard.press('Enter');
      await settle(page);
      if (!(await page.getByText('The job asked for').isVisible())) said.push('Enter did not show the explanation');
      await page.keyboard.press('Escape');
      await settle(page);
      await page.getByRole('button', { name: 'About Work' }).click();
      await settle(page);
      if (!(await page.getByText('The job asked for').isVisible())) said.push('a press did not show the explanation');
      await page.keyboard.press('Escape');
      // The setting may change while the page is open, as when the registry does: the box follows at once, with nothing resized.
      for (const [on, want] of [[false, 'auto'], [true, 'visible']] as const) {
        await page.evaluate(paged => (paged ? document.querySelector('ir-table')?.setAttribute('pagescroll', 'true') : document.querySelector('ir-table')?.removeAttribute('pagescroll')), on);
        await settle(page);
        await page.waitForTimeout(100);
        const now = (await see()).box;
        if (now !== want) said.push(`with pagescroll turned ${on ? 'on' : 'off'} the box is ${now}, not ${want}`);
      }
      // So do the columns that stay, one more or one fewer.
      for (const count of [1, 2, 1]) {
        await page.evaluate(columns => document.querySelector('ir-table')?.setAttribute('stickycolumns', String(columns)), count);
        await settle(page);
        await page.waitForTimeout(100);
        const seen = await page.evaluate(() => {
          const cells = [...document.querySelectorAll('tbody tr:first-child > *')] as HTMLElement[];
          const box = (document.querySelector('table') as HTMLTableElement).parentElement as HTMLElement;
          return { stay: cells.filter(cell => getComputedStyle(cell).position === 'sticky').length, room: Math.round(parseFloat(box.style.getPropertyValue('--ir-table-cols'))), widths: cells.map(cell => cell.offsetWidth) };
        });
        const room = seen.widths.slice(0, count).reduce((sum, width) => sum + width, 0);
        if (seen.stay !== count) said.push(`with stickycolumns at ${count}, ${seen.stay} columns stay`);
        if (Math.abs(seen.room - room) > 1) said.push(`with stickycolumns at ${count}, focus is kept ${seen.room}px clear, not ${room}px`);
      }
      await page.evaluate(() => document.querySelector('ir-table')?.removeAttribute('stickycolumns'));
      // At 320px, as at 400% zoom, the page does not scroll sideways: the box does.
      await page.setViewportSize({ width: 320, height: 500 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await settle(page);
      await page.waitForTimeout(100);
      const phone = await see();
      if (phone.page > 0) said.push(`the page scrolls ${phone.page}px sideways at 320px`);
      if (phone.box !== 'auto') said.push(`the box does not scroll at 320px: ${phone.box}`);
      return said;
    },
  },
  {
    name: 'a side column keeps its width beside wide content',
    page: laid('k-side-width', [{ use: 'row', props: { narrow: 'keep' }, slots: { items: [{ use: 'stack', props: { look: 'side' }, slots: { items: [{ use: 'text', text: { text: 'Menu' } }] } }, { use: 'stack', slots: { items: [manyButtons] } }] } }]),
    run: async page => {
      const [got, want] = [await widthOf(page, 'ir-stack'), await page.evaluate(() => {
        // The brand's own width for a side column, in pixels.
        const probe = document.createElement('div');
        probe.style.cssText = 'position:absolute;width:var(--sidebar-width)';
        document.querySelector('ir-stack')?.append(probe);
        const wide = probe.getBoundingClientRect().width;
        probe.remove();
        return wide;
      })];
      return got === want ? [] : [`the side column is ${got}px wide, wanted ${want}`];
    },
  },
  {
    name: 'icon buttons in columns in a bar have their own width',
    page: laid('k-bar-columns', [{ use: 'bar', slots: { body: [{ use: 'columns', slots: { items: [iconButtons] } }] } }]),
    run: async page => {
      const width = await widthOf(page, 'ir-bar ir-button');
      return width >= 24 ? [] : [`a button in the bar is ${width}px wide`];
    },
  },
  {
    name: 'a part in the bottom slot of a stretched layer takes the whole width',
    page: laid('k-layer-stretch', [{ use: 'layer', props: { stretch: true, width: 'regular' }, slots: { fill: [{ use: 'spacer', props: { size: '8' } }], bottom: [{ use: 'text', text: { text: 'Caption' } }] } }]),
    run: async page => {
      const [part, whole] = [await widthOf(page, 'ir-layer ir-text'), await widthOf(page, 'ir-layer')];
      return part === whole ? [] : [`the caption is ${part}px wide in a layer of ${whole}px`];
    },
  },
  {
    name: 'text with keeplines is as tall as its clamp when its words fill one line',
    page: laid('k-keeplines', [{ use: 'stack', slots: { items: [{ use: 'text', props: { clamp: 2, keeplines: true }, text: { text: 'Short' } }, { use: 'text', props: { clamp: 2 }, text: { text: 'Short' } }] } }]),
    run: async page => {
      const [kept, plain] = await page.locator('ir-text p').evaluateAll(all => all.map(at => Math.round(at.getBoundingClientRect().height)));
      return Math.abs((kept ?? 0) - 2 * (plain ?? 0)) <= 1 ? [] : [`it is ${kept}px tall, beside ${plain}px for one line`];
    },
  },
  {
    name: 'a bar takes its padding per screen',
    page: laid('k-bar-padding', [{ use: 'bar', props: { paddingblock: '1 lg:6' }, slots: { body: [{ use: 'text', text: { text: 'Title' } }] } }]),
    run: async page => {
      const room = (): Promise<number> => page.locator('ir-bar').evaluate(at => parseFloat(getComputedStyle(at).paddingTop));
      const wide = await room();
      await page.setViewportSize({ width: 400, height: 700 });
      const narrow = await room();
      return narrow > 0 && wide > narrow ? [] : [`the padding is ${narrow}px narrow and ${wide}px wide`];
    },
  },
  // The behaviours that finish the closed list of 0053 (0165), where only a real browser has the widths, the pointer or the messages.
  {
    name: 'tree: one stop for Tab, and the arrows open, enter, leave and fold a branch',
    page: laid('k-tree', [{ use: 'tree', text: { label: 'Files' }, slots: { items: [{ use: 'tree-branch', text: { label: 'Docs' }, slots: { items: [{ use: 'tree-leaf', props: { value: 'guide' }, text: { label: 'Guide' } }] } }, { use: 'tree-leaf', props: { value: 'readme' }, text: { label: 'Readme' } }] } }]),
    run: async page => {
      const said: string[] = [];
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab', /treeitem\|Docs/, said);
      for (const [key, want] of [['ArrowRight', /Docs/], ['ArrowRight', /Guide/], ['ArrowDown', /Readme/], ['ArrowUp', /Guide/], ['ArrowLeft', /Docs/], ['ArrowLeft', /Docs/], ['ArrowDown', /Readme/]] as const) {
        await page.keyboard.press(key);
        await settle(page);
        await expectFocus(page, key, want, said);
      }
      if (await page.getByText('Guide').isVisible()) said.push('a folded branch still shows what is in it');
      await page.keyboard.press('Tab');
      if (/treeitem/.test(await focus(page))) said.push('the tree is more than one stop for Tab');
      return said;
    },
  },
  {
    name: 'action row: what does not fit is in the menu, and comes back when there is room',
    page: laid('k-action-row', [{ use: 'action-row', props: { entries: ['Reply', 'Forward', 'Archive', 'Move', 'Print', 'Delete'].map(label => ({ key: label, label })) }, text: { morelabel: 'More' } }]),
    run: async page => {
      const said: string[] = [];
      const more = page.getByRole('button', { name: 'More' });
      const state = async (): Promise<{ top: number; row: number }> => page.locator('ir-row ir-row').first().evaluate(row => {
        const shown = [...row.children].filter(one => !(one as HTMLElement).hidden) as HTMLElement[];
        return { row: shown.length, top: new Set(shown.map(one => one.offsetTop)).size };
      });
      await settle(page);
      const wide = await state();
      if (wide.row !== 6 || (await more.isVisible())) said.push(`on a wide screen ${wide.row} of 6 show, with the menu ${(await more.isVisible()) ? 'shown' : 'hidden'}`);
      await page.setViewportSize({ width: 360, height: 700 });
      await settle(page);
      const narrow = await state();
      if (narrow.row >= 6 || narrow.row < 1 || narrow.top !== 1) said.push(`on a phone ${narrow.row} of 6 show, on ${narrow.top} lines`);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) said.push('the page scrolls sideways on a phone');
      await more.focus();
      await page.keyboard.press('Enter');
      await settle(page);
      const listed = await page.getByRole('menuitem').count();
      if (listed !== 6 - narrow.row) said.push(`the menu lists ${listed}, not the ${6 - narrow.row} that are folded`);
      await page.keyboard.press('End');
      await expectFocus(page, 'End in the menu', /Delete/, said);
      await page.keyboard.press('Escape');
      await page.setViewportSize({ width: 1000, height: 700 });
      await settle(page);
      if ((await state()).row !== 6 || (await more.isVisible())) said.push('the actions did not come back with the room');
      return said;
    },
  },
  {
    name: 'split view: keys, a drag and buttons share the width, and a phone stacks the two',
    page: laid('k-split', [{ use: 'split-view', text: { label: 'Width of the list', narrowerlabel: 'Narrower', widerlabel: 'Wider' }, slots: { start: [{ use: 'text', text: { text: 'List' } }], end: [{ use: 'text', text: { text: 'Thing' } }] } }]),
    run: async page => {
      const said: string[] = [];
      const handle = page.getByRole('separator', { name: 'Width of the list' });
      const share = (): Promise<number> => page.locator('ir-row').first().evaluate(row => Math.round(((row.firstElementChild as HTMLElement).getBoundingClientRect().width / row.getBoundingClientRect().width) * 100));
      const expectShare = async (step: string, want: number, off = 1): Promise<void> => {
        await settle(page);
        const got = await share();
        if (Math.abs(got - want) > off) said.push(`${step}: the first part takes ${got}, not ${want}`);
      };
      await expectShare('at first', 50);
      await handle.focus();
      await page.keyboard.press('ArrowRight');
      await expectShare('ArrowRight', 55);
      await page.keyboard.press('Home');
      await expectShare('Home', 20);
      await page.getByRole('button', { name: 'Wider' }).click();
      await expectShare('the wider button', 30);
      const box = await handle.boundingBox();
      const row = await page.locator('ir-row').first().boundingBox();
      if (box === null || row === null) return [...said, 'the handle is not drawn'];
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + row.width * 0.2, box.y + box.height / 2, { steps: 4 });
      await page.mouse.up();
      await expectShare('a drag', 50, 2);
      await page.setViewportSize({ width: 340, height: 700 });
      await expectShare('on a phone', 100);
      if (await handle.isVisible()) said.push('the handle still shows on a phone');
      return said;
    },
  },
  {
    name: 'zoom picture: keys and buttons size it, and a drag or a press moves it',
    page: laid('k-zoom', [{ use: 'zoom-picture', props: { name: 'landscape' }, text: { label: 'Plan', inlabel: 'Larger', outlabel: 'Smaller', resetlabel: 'Whole' } }]),
    run: async page => {
      const said: string[] = [];
      const frame = page.getByRole('group', { name: 'Plan' });
      const box = await frame.boundingBox();
      if (box === null) return ['the frame is not drawn'];
      const drawn = async (): Promise<{ wide: number; left: number }> => {
        await settle(page);
        await page.waitForTimeout(300);
        return page.locator('ir-ratio-box ir-image').evaluate(one => ({ wide: one.getBoundingClientRect().width, left: one.getBoundingClientRect().left }));
      };
      await frame.focus();
      await page.keyboard.press('+');
      await page.keyboard.press('+');
      const two = await drawn();
      if (Math.abs(two.wide - 2 * box.width) > 2) said.push(`plus twice draws it ${two.wide}px wide in ${box.width}px`);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
      await page.mouse.up();
      const dragged = await drawn();
      if (Math.abs(dragged.left - two.left - 60) > 2) said.push(`a drag of 60px moved it ${dragged.left - two.left}px`);
      await page.mouse.click(box.x + box.width / 2 + 50, box.y + box.height / 2);
      const pressed = await drawn();
      if (Math.abs(dragged.left - pressed.left - 50) > 2) said.push(`a press 50px from the middle moved it ${dragged.left - pressed.left}px`);
      for (let one = 0; one < 20; one += 1) await page.keyboard.press('ArrowRight');
      const edge = await drawn();
      if (Math.abs(edge.left + edge.wide - (box.x + box.width)) > 2) said.push('it moved past its own edge');
      await page.getByRole('button', { name: 'Whole' }).click();
      if (Math.abs((await drawn()).wide - box.width) > 1) said.push('it did not go back to its own size');
      return said;
    },
  },
  {
    name: 'context menu: a second press, Shift with F10 and the button open one menu, and a link keeps the browser\'s',
    page: laid('k-context', [{ use: 'context-menu', text: { label: 'Actions' }, slots: { body: [{ use: 'text', text: { text: 'report.pdf' } }], items: [{ use: 'button', props: { emphasis: 'text' }, text: { label: 'Rename' } }, { use: 'button', props: { emphasis: 'text' }, text: { label: 'Delete' } }] } }]),
    run: async page => {
      const said: string[] = [];
      const menu = page.getByRole('menu');
      await page.getByText('report.pdf').click({ button: 'right' });
      await settle(page);
      if (!(await menu.isVisible())) said.push('a second press did not open the menu');
      await expectFocus(page, 'a second press', /menuitem\|Rename/, said);
      await page.keyboard.press('Escape');
      await settle(page);
      if (await menu.isVisible()) said.push('Escape did not close it');
      await page.getByRole('button', { name: 'Actions' }).focus();
      await page.keyboard.press('Shift+F10');
      await settle(page);
      if (!(await menu.isVisible())) said.push('Shift+F10 did not open the menu');
      await page.keyboard.press('ArrowDown');
      await expectFocus(page, 'ArrowDown', /Delete/, said);
      await page.keyboard.press('Escape');
      await settle(page);
      await expectFocus(page, 'Escape', /Actions/, said);
      return said;
    },
  },
  {
    name: 'board: a drag, Alt with an arrow and a button send a card on, and focus goes with it',
    page: laid('k-board', [{ use: 'board', props: { lanes: ['Todo', 'Doing', 'Done'].map(label => ({ key: label, label })), entries: [{ key: 'a', label: 'Paint', lane: 'Todo' }, { key: 'b', label: 'Sand', lane: 'Todo' }] }, text: { backlabel: 'Back', onlabel: 'On', movedlabel: 'Moved to' } }]),
    run: async page => {
      const said: string[] = [];
      const where = (): Promise<string> => page.locator('ir-list').evaluateAll(all => all.map(list => [...list.querySelectorAll('p')].map(one => one.textContent).join('+')).join('|'));
      const expectIn = async (step: string, want: string): Promise<void> => {
        await settle(page);
        const got = await where();
        if (got !== want) said.push(`${step}: the cards are ${got}, wanted ${want}`);
      };
      await page.getByRole('button', { name: 'On Paint' }).focus();
      await page.keyboard.press('Alt+ArrowRight');
      await expectIn('Alt+ArrowRight', 'Sand|Paint|');
      await expectFocus(page, 'Alt+ArrowRight', /Paint/, said);
      await page.keyboard.press('Enter');
      await expectIn('Enter', 'Sand||Paint');
      const card = await page.locator('ir-list p', { hasText: 'Sand' }).boundingBox();
      const last = await page.locator('ir-list').nth(1).boundingBox();
      if (card === null || last === null) return [...said, 'the board is not drawn'];
      await page.mouse.move(card.x + 4, card.y + 4);
      await page.mouse.down();
      await page.mouse.move(last.x + last.width / 2, card.y + 4, { steps: 5 });
      await page.mouse.up();
      await expectIn('a drag', '|Sand|Paint');
      await page.setViewportSize({ width: 340, height: 900 });
      await settle(page);
      await page.locator('ir-list p', { hasText: 'Paint' }).click();
      await expectIn('a press on a card, with the lists one above another', '|Sand|Paint');
      return said;
    },
  },
  {
    name: 'checked form: every field that is not right is listed, focus goes to the list, and a press goes to the field',
    page: laid('k-checked', [{ use: 'checked-form', text: { wrongtitle: 'Look again', sendlabel: 'Send' }, slots: { body: ['Name', 'Town'].map(label => ({ use: 'text-field', props: { name: label, required: true }, text: { label, invalid: `Give the ${label.toLowerCase()}` } })) } }]),
    run: async page => {
      const said: string[] = [];
      await page.getByRole('button', { name: 'Send' }).click();
      await settle(page);
      const list = (await page.locator('ir-list button').allTextContents()).map(one => one.trim()).join('|');
      // An empty field keeps the browser's own words, whatever they are.
      if (!/^Name \S.*\|Town \S/.test(list)) said.push(`the list says ${list}`);
      if (!(await page.evaluate(() => document.activeElement?.localName === 'ir-card'))) said.push(`focus is ${await focus(page)}, not the list`);
      await page.getByRole('button', { name: /^Town/ }).click();
      if (!(await page.getByRole('textbox', { name: 'Town' }).evaluate(one => one === document.activeElement))) said.push('a press on Town did not go to its field');
      await page.keyboard.type('Leeds');
      if ((await page.getByRole('textbox', { name: 'Town' }).getAttribute('aria-invalid')) !== null) said.push('Town is still said to be wrong');
      await page.getByRole('textbox', { name: 'Name' }).fill('Ada');
      await page.getByRole('button', { name: 'Send' }).click();
      await settle(page);
      if ((await page.locator('ir-list button').count()) !== 0) said.push('the list stayed after a form that is right was sent');
      return said;
    },
  },
  {
    name: 'data grid: Shift with a press or Space ticks the rows between',
    page: laid('k-range', [{ use: 'data-grid', props: { selectable: true, columns: [{ key: 'name', label: 'Name' }], rows: ['a', 'b', 'c', 'd', 'e'].map(one => ({ key: one, name: one })) }, text: { caption: 'Rows', selectalllabel: 'All', selectlabel: 'Pick', pagesword: 'of', previouslabel: 'Previous', nextlabel: 'Next', previousreason: 'First page', nextreason: 'Last page' } }]),
    run: async page => {
      const said: string[] = [];
      const boxes = page.locator('tbody input[type=checkbox]');
      const ticked = (): Promise<string> => boxes.evaluateAll(all => all.map(one => ((one as HTMLInputElement).checked ? 1 : 0)).join(''));
      const expectTicked = async (step: string, want: string): Promise<void> => {
        await settle(page);
        const got = await ticked();
        if (got !== want) said.push(`${step}: ${got}, wanted ${want}`);
      };
      await boxes.nth(0).click();
      await expectTicked('a press', '10000');
      await boxes.nth(2).click({ modifiers: ['Shift'] });
      await expectTicked('Shift with a press', '11100');
      await boxes.nth(4).focus();
      await page.keyboard.press('Shift+Space');
      await expectTicked('Shift with Space', '11111');
      return said;
    },
  },
  {
    name: 'lists: a standing list of several choices opens at a chosen one, reaches a disabled one, and moves a page at a time',
    page: laid('k-option-list', [
      {
        use: 'option-list',
        props: { multiple: true, chosen: ['30'] },
        text: { label: 'Number' },
        slots: {
          options: Array.from({ length: 40 }, (_, at) =>
            at === 1
              ? { use: 'option', props: { value: '2', disabled: true }, text: { label: 'Two', reason: 'Sold out' } }
              : { use: 'option', props: { value: String(at + 1), icon: 'search' }, text: { label: `Number ${at + 1}`, description: 'A second line' } },
          ),
        },
      },
    ]),
    run: async page => {
      const said: string[] = [];
      const list = page.getByRole('listbox', { name: 'Number' });
      if ((await list.getAttribute('aria-multiselectable')) !== 'true') said.push('the list does not say it takes several');
      if ((await list.evaluate(at => at.scrollTop)) === 0) said.push('the list did not open at its chosen option');
      if ((await page.evaluate(() => window.scrollY)) !== 0) said.push('the page scrolled');
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab goes to the chosen option', /option.*Number 30/, said);
      await page.keyboard.press('PageDown');
      await expectFocus(page, 'Page Down goes on by a listful', /option.*Number (3\d|40)/, said);
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowDown');
      await expectFocus(page, 'a disabled option is reached', /option.*Two.*Sold out/, said);
      await page.keyboard.press('Space');
      if ((await page.locator('ir-option[value="2"]').getAttribute('aria-selected')) !== 'false') said.push('the disabled option was chosen');
      await page.keyboard.press('ArrowDown');
      await expectFocus(page, 'the arrows leave a disabled option', /option.*Number 3/, said);
      const found = await new AxeBuilder({ page }).setLegacyMode(true).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      for (const violation of found.violations) said.push(`axe: ${violation.id}`);
      return said;
    },
  },
  {
    name: 'lists: a tree ticks by the box and Space, and a row with other controls is one item',
    page: laid('k-tree-ticks', [
      {
        use: 'tree',
        props: { tick: true, select: 'one' },
        text: { label: 'Files' },
        slots: {
          items: [
            { use: 'tree-branch', props: { startopen: true, value: 'docs' }, text: { label: 'docs' }, slots: { items: [{ use: 'tree-leaf', props: { value: 'guide' }, text: { label: 'guide' } }] } },
            { use: 'row', slots: { items: [{ use: 'button', props: { value: 'readme', emphasis: 'text' }, text: { label: 'readme' } }, { use: 'button', text: { label: 'Rename' } }, { use: 'text-field', props: { name: 'n' }, text: { label: 'New name' } }] } },
          ],
        },
      },
    ]),
    run: async page => {
      const said: string[] = [];
      const docs = page.getByRole('treeitem', { name: 'docs' });
      const open = await docs.getAttribute('aria-expanded');
      const box = await docs.boundingBox();
      if (box === null) return ['no box'];
      if (box.height < 24) said.push(`the row is ${box.height}px tall`);
      await page.mouse.click(box.x + 8, box.y + box.height / 2);
      await settle(page);
      if ((await docs.getAttribute('aria-checked')) !== 'true') said.push('a press on the box did not tick the branch');
      if ((await docs.getAttribute('aria-expanded')) !== open) said.push('a press on the box also folded the branch');
      const guide = page.getByRole('treeitem', { name: 'guide' });
      if ((await guide.getAttribute('aria-checked')) !== 'true') said.push('the leaf in a ticked branch is not ticked');
      await guide.focus();
      await page.keyboard.press('Space');
      await settle(page);
      if ((await docs.getAttribute('aria-checked')) !== 'false') said.push('the branch of one unticked leaf is still ticked');
      await page.keyboard.press('End');
      await expectFocus(page, 'End goes to the row', /ir-row\|treeitem/, said);
      await page.keyboard.press('Tab');
      await expectFocus(page, 'Tab reaches the row controls', /button\|.*Rename/, said);
      await page.keyboard.press('Tab');
      await page.keyboard.type('a b');
      if ((await page.getByRole('textbox', { name: 'New name' }).inputValue()) !== 'a b') said.push('the field in a row does not take what is typed');
      const found = await new AxeBuilder({ page }).setLegacyMode(true).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      for (const violation of found.violations) said.push(`axe: ${violation.id} ${violation.nodes[0]?.failureSummary ?? ''}`);
      await page.screenshot({ path: process.env['TREE_SHOT'] ?? '/dev/null', type: 'png' }).catch(() => {});
      return said;
    },
  },
];
