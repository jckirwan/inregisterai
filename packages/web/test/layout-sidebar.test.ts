import { expect, test } from 'bun:test';
import AxeBuilder from '@axe-core/playwright';
import { layoutHarness } from './layout-harness.ts';

/** The side bar as a sheet on a small screen (0229), with its side, width and breakpoint set for one use. */
const { open, errors } = layoutHarness();

const groups = [{ 'sidebar-group': { heading: 'Work', links: [{ link: { to: '/orders', label: 'Orders' } }] } }];
const side = (more: Record<string, unknown> = {}) => [{ row: { narrow: 'keep', align: 'start', children: [{ sidebar: { label: 'Section', togglelabel: 'Menu', groups, ...more } }, { text: { text: 'the page' } }] } }];

test('on a small screen the sheet button opens the groups over the page, and Escape gives focus back', async () => {
  const { page, problems } = await open(side({ narrow: 'sheet' }), { width: 500 });
  expect(problems.filter(one => /sidebar|drawer/.test(one) && !one.startsWith('IR712'))).toEqual([]);
  const opener = page.getByRole('button', { name: 'Menu' });
  expect(await opener.count()).toBe(1);
  expect(await page.getByRole('link', { name: 'Orders' }).count()).toBe(0);
  await opener.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Menu' });
  await sheet.waitFor();
  expect(await sheet.getByRole('link', { name: 'Orders' }).isVisible()).toBe(true);
  expect((await sheet.boundingBox())!.x).toBe(0);
  expect((await sheet.boundingBox())!.height).toBe(800);
  expect(await sheet.evaluate(one => getComputedStyle(one).boxShadow)).toContain('800px');
  expect(await sheet.evaluate(one => one.contains(document.activeElement))).toBe(true);
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press('Tab');
    expect(await sheet.evaluate(one => one.contains(document.activeElement))).toBe(true);
  }
  const found = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(found.violations.map(one => one.id)).toEqual([]);
  // A press outside closes it, and so does its close button.
  await page.mouse.click(450, 400);
  await sheet.waitFor({ state: 'hidden' });
  await opener.click();
  await sheet.getByRole('button', { name: 'Menu' }).click();
  await sheet.waitFor({ state: 'hidden' });
  await opener.focus();
  await page.keyboard.press('Enter');
  await sheet.waitFor();
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  expect(await opener.evaluate(one => one === document.activeElement)).toBe(true);
  // Widened while open, the sheet goes and the column is back.
  await opener.click();
  await page.setViewportSize({ width: 1000, height: 700 });
  await sheet.waitFor({ state: 'hidden' });
  expect(await page.getByRole('link', { name: 'Orders' }).isVisible()).toBe(true);
  expect(await page.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('true');
  await page.close();
});

test('wide, folding and opening the column makes no dialog and holds nothing', async () => {
  const { page } = await open(side({ narrow: 'sheet' }), { width: 1000 });
  const menu = page.getByRole('button', { name: 'Menu' });
  for (const now of ['false', 'true']) {
    await menu.click();
    expect(await menu.getAttribute('aria-expanded')).toBe(now);
    expect(await page.getByRole('dialog').count()).toBe(0);
    expect(await page.locator('[inert]').count()).toBe(0);
  }
  await page.close();
});

test('the breakpoint is the setting foldbelow', async () => {
  const { page } = await open(side({ narrow: 'sheet', foldbelow: 'lg' }), { width: 900 });
  expect(await page.getByRole('link', { name: 'Orders' }).count()).toBe(0);
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.getByRole('link', { name: 'Orders' }).waitFor();
  await page.close();
});

test('without narrow it folds where it stands, as before', async () => {
  const { page } = await open(side(), { width: 500 });
  const menu = page.getByRole('button', { name: 'Menu' });
  expect(await menu.count()).toBe(1);
  expect(await menu.getAttribute('aria-expanded')).toBe('false');
  await menu.click();
  expect(await page.getByRole('link', { name: 'Orders' }).isVisible()).toBe(true);
  await page.close();
});

test('its width, side and start are set for one use', async () => {
  const { page } = await open(side({ boxwidth: 'lg', side: 'end', collapsed: true }), { width: 1000 });
  expect(await page.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false');
  await page.getByRole('button', { name: 'Menu' }).click();
  const box = await page.$eval('main ir-sidebar ir-stack, main ir-row ir-stack', one => { const style = getComputedStyle(one); return { width: one.getBoundingClientRect().width, start: style.borderInlineStartWidth, end: style.borderInlineEndWidth }; });
  const other = await open(side(), { width: 1000 });
  const plain = await other.page.$eval('main ir-row ir-stack', one => one.getBoundingClientRect().width);
  expect(box.width).not.toBe(plain);
  expect(box.end).toBe('0px');
  expect(box.start).not.toBe('0px');
  await other.page.close();
  await page.close();
});

test('nothing went wrong on the page', () => {
  expect(errors).toEqual([]);
});
