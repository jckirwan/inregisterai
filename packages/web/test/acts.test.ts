import { describe, expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** Small keyboard and focus behaviours a site asks for, in Chromium. */
const h = layoutHarness();

/** A row of words with a button that opens its editor, and a double press on the row that presses it. */
const edit = {
  name: 't-edit',
  level: 'block',
  kind: 'composition',
  purpose: 'Test row.',
  text: { words: { shape: 'plain', required: true, purpose: 'Words.' }, edit: { shape: 'plain', required: true, purpose: 'Button.' }, other: { shape: 'plain', required: true, purpose: 'Another button.' } },
  composition: [
    {
      stack: {
        gap: 2,
        behaviours: [{ 'double-press': { button: '@handle.edit' } }],
        children: [
          { text: { text: '@text.words' } },
          { button: { label: '@text.edit', handle: 'edit' } },
          { button: { label: '@text.other' } },
        ],
      },
    },
  ],
};

describe('double-press', () => {
  test('a double press on the words presses the button once, and one on a button is the button’s own', async () => {
    const { page, problems } = await h.open([{ 't-edit': { words: 'Row', edit: 'Edit', other: 'More' } }], { cards: [edit] });
    expect(problems.filter(one => !one.startsWith('IR2'))).toEqual([]);
    await page.evaluate(() => {
      Reflect.set(window, 'presses', []);
      document.addEventListener('press', event => (Reflect.get(window, 'presses') as string[]).push((event.target as Element).textContent?.trim() ?? ''), true);
    });
    const count = () => page.evaluate(() => (Reflect.get(window, 'presses') as string[]).join(' '));
    const words = page.locator('main p').first();
    await words.click();
    expect(await count()).toBe('');
    await words.dblclick();
    expect(await count()).toBe('Edit');
    // A double press on another button presses only that one.
    await page.locator('button').nth(1).dblclick();
    expect(await count()).toBe('Edit More More');
    // The button read is pressed by each of its own presses, and no more.
    await page.locator('button').first().dblclick();
    expect(await count()).toBe('Edit More More Edit Edit');
    expect(h.errors).toEqual([]);
    await page.context().close();
  });
});

/** A button whose words and spoken name are both bound to what a press changes, the words set first. */
const renames = {
  name: 't-renames',
  level: 'block',
  kind: 'composition',
  purpose: 'Test button.',
  local: { on: { shape: 'boolean', start: false, purpose: 'Pressed.' } },
  composition: [
    {
      button: {
        label: { '@local.on': 'match', to: true, then: 'Saved', else: 'Save' },
        spokenlabel: { '@local.on': 'match', to: true, then: 'Saved draft', else: 'Save draft' },
        'on press': { set: { 'local.on': true } },
      },
    },
  ],
};

describe('a spoken name that changes with the words', () => {
  test('warns of nothing while both change, and of one that never fits', async () => {
    h.errors.length = 0;
    const { page } = await h.open([{ 't-renames': {} }, { button: { label: 'Open', spokenlabel: 'Close the panel' } }], { cards: [renames] });
    await page.getByRole('button', { name: 'Save draft' }).click();
    await page.getByRole('button', { name: 'Saved draft' }).waitFor();
    expect(h.errors.filter(one => one.includes('spokenlabel'))).toEqual(['InRegisterAi: <ir-button> left out its spokenlabel "Close the panel": it does not hold the words shown, "Open".']);
    await page.context().close();
  });
});

/** A date nobody types, chosen from the part its field opens. */
const picker = {
  name: 't-picker',
  level: 'block',
  kind: 'composition',
  purpose: 'Test picker.',
  props: { picker: 'boolean' },
  local: { open: { shape: 'boolean', start: false, purpose: 'Shown.' } },
  composition: [
    {
      stack: {
        gap: 2,
        children: [
          {
            'text-field': {
              name: 'day',
              label: 'Day',
              readonly: true,
              handle: 'field',
              behaviours: [{ disclose: { open: '@local.open', panel: '@handle.panel', escape: true, picker: '@props.picker' } }],
              'on expand': { set: { 'local.open': '@event.open' } },
            },
          },
          { stack: { handle: 'panel', children: [{ button: { label: 'Monday' } }] } },
        ],
      },
    },
  ],
};

describe('a read-only field that is a picker', () => {
  test('opens on a press, the Down arrow, Enter and Space, and not on focus', async () => {
    const { page } = await h.open([{ 't-picker': { picker: true } }], { cards: [picker] });
    const field = page.getByRole('combobox', { name: 'Day' });
    const day = page.getByRole('button', { name: 'Monday' });
    await field.focus();
    expect(await day.isVisible()).toBe(false);
    for (const press of [() => field.click(), () => page.keyboard.press('ArrowDown'), () => page.keyboard.press('Enter'), () => page.keyboard.press(' ')]) {
      await field.focus();
      await press();
      await day.waitFor();
      await page.keyboard.press('Escape');
      await day.waitFor({ state: 'hidden' });
      expect(await field.evaluate(one => one === document.activeElement)).toBe(true);
    }
    await page.context().close();
  });

  test('a read-only field not said to be one opens nothing', async () => {
    const { page } = await h.open([{ 't-picker': {} }], { cards: [picker] });
    await page.locator('input').click();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(100);
    expect(await page.getByRole('button', { name: 'Monday' }).isVisible()).toBe(false);
    await page.context().close();
  });
});

describe('a linear stepper', () => {
  test('is a list whose steps share its width, with the current one marked', async () => {
    const steps = [{ key: 'a', label: 'Account', done: true }, { key: 'b', label: 'Address' }, { key: 'c', label: 'Review' }];
    const { page } = await h.open([{ 'step-marker': { equal: true, current: 'b', done: 'Done', steps } }], { width: 900 });
    expect(await page.getByRole('tablist').count()).toBe(0);
    expect(await page.getByRole('listitem').count()).toBe(3);
    expect(await page.locator('[aria-current=step]').innerText()).toBe('Address');
    const widths = await page.getByRole('listitem').evaluateAll(all => all.map(one => Math.round(one.getBoundingClientRect().width)));
    expect(widths[0]).toBe(widths[1] as number);
    expect(widths[0]! + widths[1]! + widths[2]!).toBeGreaterThan(850);
    await page.context().close();
  });
});

describe('tilt that follows the device', () => {
  const card = (device: boolean) => ({
    name: 't-tilt',
    level: 'block',
    kind: 'composition',
    purpose: 'Test tilt.',
    composition: [{ stack: { behaviours: [{ tilt: { device } }], children: [{ text: { text: 'Card' } }] } }],
  });
  const turned = (page: import('playwright').Page, beta: number, gamma: number): Promise<string> =>
    page.evaluate(([beta, gamma]) => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta, gamma }));
      return document.querySelector<HTMLElement>('[data-ir-tilt]')!.style.transform;
    }, [beta, gamma] as const);

  test('leans from where it was first held, and not when less motion is asked or the device is not followed', async () => {
    const moving = await h.open([{ 't-tilt': {} }], { cards: [card(true)], motion: true });
    await moving.page.evaluate(() => Reflect.set(window, 'asked', 0));
    await moving.page.evaluate(() => Reflect.set(DeviceOrientationEvent, 'requestPermission', () => Promise.resolve(String(Reflect.set(window, 'asked', (Reflect.get(window, 'asked') as number) + 1)))));
    expect(await turned(moving.page, 40, 0)).toContain('rotateX(0deg) rotateY(0deg)');
    expect(await turned(moving.page, 40, 15)).toContain('rotateY(6deg)');
    expect(await turned(moving.page, 70, 15)).toContain('rotateX(-12deg)');
    // Leave is asked at a press and not before.
    expect(await moving.page.evaluate(() => Reflect.get(window, 'asked'))).toBe(0);
    await moving.page.getByText('Card').click();
    expect(await moving.page.evaluate(() => Reflect.get(window, 'asked'))).toBe(1);
    await moving.page.context().close();
    for (const [device, motion] of [[true, false], [false, true]] as const) {
      const still = await h.open([{ 't-tilt': {} }], { cards: [card(device)], motion });
      await turned(still.page, 40, 0);
      expect(await turned(still.page, 60, 20)).toBe('');
      await still.page.context().close();
    }
  });
});

test('with onrelease a drag moves only the button, and the parts size when it is let go', async () => {
  const card = {
    name: 't-split',
    level: 'block',
    kind: 'composition',
    purpose: 'Test.',
    local: { size: 50 },
    composition: [
      {
        row: {
          children: [
            { stack: { handle: 'first', children: [{ text: { text: { content: 'shared.save' } } }] } },
            { button: { label: { content: 'shared.save' }, behaviours: [{ 'resize-parts': { part: '@handle.first', size: '@local.size', onrelease: true } }], 'on resize': [{ set: { 'local.size': '@event.size' } }] } },
            { stack: { children: [{ text: { text: { content: 'shared.save' } } }] } },
          ],
        },
      },
    ],
  };
  const { page } = await h.open([{ 't-split': {} }], { cards: [card], width: 900 });
  const button = page.locator('ir-button button');
  const part = page.locator('ir-stack').first();
  const width = async (): Promise<number> => (await part.boundingBox())!.width;
  const before = await width();
  const from = (await button.boundingBox())!;
  await page.mouse.move(from.x + 4, from.y + 4);
  await page.mouse.down();
  await page.mouse.move(from.x + 104, from.y + 4, { steps: 5 });
  expect(await width()).toBe(before);
  expect(await button.getAttribute('aria-valuenow')).toBe('50');
  expect((await button.boundingBox())!.x).toBeGreaterThan(from.x + 60);
  await page.mouse.up();
  expect(await width()).toBeGreaterThan(before + 60);
  expect(Number(await button.getAttribute('aria-valuenow'))).toBeGreaterThan(55);
  expect(await button.evaluate(one => (one as HTMLElement).style.translate)).toBe('');
  const dragged = await width();
  await button.press('ArrowLeft');
  expect(await width()).toBeLessThan(dragged);
});

describe('a rename box under new rows', () => {
  const words = { label: 'Files', renamelabel: 'New name', renamebutton: 'Rename' };
  const open = async (): Promise<Awaited<ReturnType<typeof h.open>>['page']> => {
    const { page } = await h.open([{ 'data-tree': { rename: true, items: [{ value: 'a', label: 'Alpha' }], ...words } }]);
    await page.evaluate(() => {
      const tree = document.querySelector('ir-data-tree') as HTMLElement;
      (window as unknown as { raised: unknown[] }).raised = [];
      tree.addEventListener('rename', event => (window as unknown as { raised: unknown[] }).raised.push((event as CustomEvent).detail));
    });
    await page.getByRole('treeitem', { name: 'Alpha' }).focus();
    await page.keyboard.press('F2');
    await page.getByRole('textbox', { name: 'New name' }).fill('Mine');
    return page;
  };
  const give = (page: Awaited<ReturnType<typeof open>>, items: object[]): Promise<void> =>
    page.evaluate(next => void Object.assign(document.querySelector('ir-data-tree') as object, { items: next }), items);
  const raised = (page: Awaited<ReturnType<typeof open>>): Promise<unknown[]> => page.evaluate(() => (window as unknown as { raised: unknown[] }).raised);

  test('goes with nothing said where its row now says something else', async () => {
    const page = await open();
    await give(page, [{ value: 'a', label: 'Theirs' }]);
    expect(await page.getByRole('textbox').count()).toBe(0);
    expect(await page.getByRole('treeitem').allTextContents()).toEqual(['Theirs']);
    await page.mouse.click(600, 600);
    expect(await raised(page)).toEqual([]);
    await page.context().close();
  });

  test('stays where its row is the same, and what it says then holds the change', async () => {
    const page = await open();
    await give(page, [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]);
    const box = page.getByRole('textbox', { name: 'New name' });
    expect(await box.inputValue()).toBe('Mine');
    await box.press('Enter');
    expect(await raised(page)).toMatchObject([{ value: 'a', label: 'Mine', items: [{ value: 'a', label: 'Mine' }, { value: 'b', label: 'Beta' }] }]);
    await page.context().close();
  });

  test('goes with nothing said where the tree is taken off the page', async () => {
    const page = await open();
    await page.evaluate(() => document.querySelector('ir-data-tree')!.remove());
    expect(await raised(page)).toEqual([]);
    await page.context().close();
  });
});
