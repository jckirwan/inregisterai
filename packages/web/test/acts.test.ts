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
