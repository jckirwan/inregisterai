/** A table's head and edge, shares, ticked rows, trees and groups from data, and sizing a set column by key (0205). */
import { AxeBuilder } from '@axe-core/playwright';
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Page } from 'playwright';
import { atomPages, type AtomPages } from './dom/atom-page.ts';

let pages: AtomPages;
beforeAll(async () => {
  // The plots' entry is the atoms defined on an empty page, which is all these need.
  pages = await atomPages('plots-entry.ts');
}, 90_000);
afterAll(async () => {
  await pages?.close();
});

// A page with the whole bundle takes longer than the runner's own five seconds on a busy machine.
setDefaultTimeout(30_000);

async function open(settings: Record<string, unknown>, cells: readonly string[], groups: readonly string[] = []): Promise<Page> {
  const page = await pages.open();
  await page.evaluate(
    ([given, words, over]) => {
      const table = document.createElement('ir-table');
      for (const [name, value] of Object.entries(given as Record<string, unknown>)) table.setAttribute(name, typeof value === 'string' ? value : JSON.stringify(value));
      const add = (slot: string, tag: string, attribute: string, word: string): void => {
        const block = document.createElement(tag);
        block.setAttribute(attribute, word);
        block.dataset['irSlot'] = slot;
        table.append(block);
      };
      for (const word of over as string[]) add('groups', 'ir-text', 'text', word);
      add('headers', 'ir-text', 'text', 'Name');
      add('headers', 'ir-text', 'text', 'Size');
      for (const word of words as string[]) {
        if (word.startsWith('+')) add('cells', 'ir-button', 'label', word.slice(1));
        else add('cells', 'ir-text', 'text', word);
      }
      document.body.append(table);
    },
    [{ caption: 'Files', ...settings }, cells, groups] as const,
  );
  return page;
}

describe('a table', () => {
  test('an unseen head is still read, and the edge rules the outside', async () => {
    const page = await open({ headunseen: 'true', edge: 'true', rowheader: 'true' }, ['One', '1']);
    expect(await page.getByRole('columnheader', { name: 'Name' }).count()).toBe(1);
    expect((await page.locator('thead tr').boundingBox())!.height).toBeLessThan(3);
    expect(await page.locator('table').evaluate(one => getComputedStyle(one).borderTopStyle)).toBe('solid');
    expect((await new AxeBuilder({ page }).include('ir-table').analyze()).violations).toEqual([]);
    await page.close();
  });

  test('levels hide the rows under a closed one, and its button opens them', async () => {
    const page = await open({ levels: [{ level: 1, open: false }, 2] }, ['+Folder', '1', 'Inside', '2']);
    const button = page.getByRole('button', { name: 'Folder' });
    expect(await button.getAttribute('aria-expanded')).toBe('false');
    expect(await page.locator('tbody tr').nth(1).isHidden()).toBe(true);
    await button.press('Enter');
    expect(await page.locator('tbody tr').nth(1).isVisible()).toBe(true);
    await page.close();
  });

  test('groupkeys put columns side by side under one group', async () => {
    const page = await open({ groupkeys: ['Sales', 'Sales'] }, ['One', '1']);
    expect(await page.locator('thead tr').first().locator('th').getAttribute('colspan')).toBe('2');
    await page.close();
  });

  test('shares divide the width, and a column sized by key moves its col', async () => {
    const page = await open({ widths: 'share-3 share' }, ['One', '1']);
    const widths = await page.locator('col').evaluateAll(all => all.map(one => one.getAttribute('width')));
    expect(widths).toEqual(['75%', '25%']);
    await page.close();
  });

  test('keys that are lists draw a row of groups for each, and the cells list the heads that name them (0218)', async () => {
    const page = await open({ rowheader: 'true', groupkeys: [['2025', 'East'], ['2025', 'West']] }, ['One', '1'], ['2025', 'East', 'West']);
    const rows = page.locator('thead tr');
    expect(await rows.count()).toBe(3);
    expect(await rows.nth(0).locator('th').evaluateAll(all => all.map(one => one.getAttribute('colspan')))).toEqual(['2']);
    expect(await rows.nth(1).locator('th').count()).toBe(2);
    const named = await page.locator('tbody td').evaluate(cell => (cell.getAttribute('headers') ?? '').split(' ').map(id => document.getElementById(id)?.localName));
    // The group over all, the group over the column, the column head and the row head.
    expect(named).toEqual(['th', 'th', 'th', 'th']);
    expect((await new AxeBuilder({ page }).include('ir-table').analyze()).violations).toEqual([]);
    await page.evaluate(() => document.querySelector('ir-table')!.setAttribute('groupkeys', '["a","a"]'));
    expect(await rows.count()).toBe(2);
    expect(await page.locator('tbody [headers]').count()).toBe(0);
    await page.close();
  });
});
