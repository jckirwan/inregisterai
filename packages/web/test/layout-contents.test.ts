import { expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** A list of contents made from the page's own headings (0230). */
const { open, errors } = layoutHarness();
const part = (rank: number, text: string) => ({ stack: { boxheight: 'screen', children: [{ heading: { rank, text } }] } });
const content = [{ stack: { children: ['First', 'Second'].flatMap(name => [{ heading: { rank: 2, text: name } }, ...Array.from({ length: 12 }, () => ({ text: { text: `Words of ${name}` } }))]) } }, { heading: { rank: 3, text: 'Third' } }, { heading: { rank: 4, text: 'Too deep' } }];

test('lists the headings of the content beside it, and goes to one', async () => {
  const { page, problems } = await open([{ 'page-contents': { label: 'On this page', content } }], { height: 500 });
  expect(problems.filter(one => /page-contents|list-headings/.test(one) && !one.startsWith('IR712'))).toEqual([]);
  const nav = page.getByRole('navigation', { name: 'On this page' });
  expect(await nav.getByRole('link').allTextContents()).toEqual(['First', 'Second', 'Third']);
  const beside = (await nav.boundingBox())!;
  expect(beside.x).toBeLessThan((await page.getByRole('heading', { name: 'First' }).boundingBox())!.x);
  expect(await nav.getByRole('link', { name: 'First' }).getAttribute('aria-current')).toBe('location');
  await nav.getByRole('link', { name: 'Second' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[aria-current=location]')?.textContent === 'Second');
  const top = (await page.getByRole('heading', { name: 'Second' }).boundingBox())!.y;
  expect(top).toBeGreaterThanOrEqual(-1);
  expect(top).toBeLessThan(100);
  await page.close();
});

test('with entries and no content it is the list it was', async () => {
  const { page } = await open([{ 'page-contents': { label: 'On this page', entries: [{ to: '\\#a', label: 'A part' }] } }]);
  expect(await page.locator('main ir-link').evaluateAll(all => all.map(one => one.getAttribute('label')))).toEqual(['A part']);
  expect(await page.locator('main ir-columns').count()).toBe(0);
  await page.close();
});

test('nothing went wrong on the page', () => {
  expect(errors).toEqual([]);
});
