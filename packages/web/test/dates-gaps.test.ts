import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { expandCardComposition, expandNode, expandSchema } from '../../definition/src/shorthand.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { CARDS } from './dates-gaps-cards.ts';

/** Calendars, pickers of periods, time columns and the clock face (0249, 0250, 0251), in Chromium through `drawPage`. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

setDefaultTimeout(30_000);
const definition = loadDefinition(join(ROOT, 'definition'));
const problems: string[] = [];
const index: Record<string, unknown> = { ...definition.entries };
const cards = Object.fromEntries(
  CARDS.map(card => {
    const local = Object.fromEntries(Object.entries((card as { local?: Record<string, { shape: unknown }> }).local ?? {}).map(([name, one]) => [name, { ...one, shape: expandSchema(one.shape, problems) }]));
    return [card.name, (index[card.name] = expandCardComposition({ ...card, ...('local' in card ? { local } : {}) } as never, index as never, problems))];
  }),
);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-dates-gaps-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'dates-gaps-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      if (url.pathname === '/cards.json') return Response.json(cards);
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Dates</title><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 180_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const errors: string[] = [];
async function open(card: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  page.on('pageerror', error => errors.push(`${card}: ${error.message}`));
  page.on('console', message => {
    // The test server holds no font files.
    if ((message.type() === 'error' || message.type() === 'warning') && !/font|sfntVersion/i.test(message.text())) errors.push(`${card}: ${message.text()}`);
  });
  page.setDefaultTimeout(4000);
  await page.goto(`http://localhost:${server.port}/?card=${card}`);
  await page.waitForSelector('body[data-ready]').catch(() => { throw new Error(errors.join('\n')); });
  await page.waitForTimeout(300);
  return page;
}
const rest = (page: Page): Promise<void> => page.waitForTimeout(200);

describe('the cards', () => {
  test('pass the check', () => {
    expect(problems).toEqual([]);
    const merged = { ...definition, entries: { ...definition.entries, ...cards } };
    // Test pages type their words, which IR201 refuses on a site's page.
    expect(check(merged as never).filter(one => one.code !== 'IR201' && CARDS.some(card => JSON.stringify(one).includes(card.name)))).toEqual([]);
  });
});

describe('a helper that wants a whole number', () => {
  test('says integer, and not only number', () => {
    const wrong = expandCardComposition({ name: 't-wrong', level: 'block', kind: 'composition', purpose: 'Test.', props: { type: 'object', properties: { from: { type: 'number' } }, required: [] }, composition: [{ stack: { children: [{ text: { each: { '@props.from': 'number-run', to: 2030 }, as: 'one', key: '@one.key', text: '@one.key' } }] } }] } as never, definition.entries as never);
    const said = check({ ...definition, entries: { ...definition.entries, 't-wrong': wrong } } as never).filter(one => one.code === 'IR317');
    expect(said.map(one => one.message).join()).toContain('takes a whole number (an integer)');
  });
});

describe('quarters', () => {
  test('a field says the quarter as words, and its panel zooms and joins a range', async () => {
    const page = await open('t-quarter');
    const trigger = page.getByRole('button', { name: 'Q3 2026' });
    await trigger.click();
    await rest(page);
    await page.getByRole('button', { name: '2026', exact: true }).click();
    await rest(page);
    expect(await page.locator('td', { hasText: /^2031$/ }).count()).toBe(0);
    // A year, then its first quarter, then the third is previewed.
    await page.locator('td[data-ir-day="2026-01-01"]').click();
    await rest(page);
    await page.locator('td[data-ir-day="2026-01-01"]').click();
    await page.locator('td[data-ir-day="2026-07-01"]').hover();
    await rest(page);
    expect(await page.locator('td[data-ir-pick]').evaluateAll(cells => cells.map(cell => cell.getAttribute('data-ir-pick')))).toEqual(['first', 'between', 'last']);
    await page.locator('td[data-ir-day="2026-10-01"]').click();
    await rest(page);
    expect(await page.locator('#page ir-text').last().textContent()).toBe('Q4 2026');
    await page.close();
  });
});

describe('time columns', () => {
  test('start from a value, open at the chosen row and mark what is outside', async () => {
    const page = await open('t-time');
    await page.getByRole('button', { name: 'Times' }).click();
    await page.waitForTimeout(500);
    const box = page.locator('ir-scroll-box').first();
    const row = (words: string) => box.getByRole('button', { name: words, exact: true });
    expect(await row('14').getAttribute('aria-pressed')).toBe('true');
    expect(await page.locator('ir-scroll-box').nth(1).getByRole('button', { name: '45', exact: true }).getAttribute('aria-pressed')).toBe('true');
    // The chosen row stands at the top of its column.
    const gap = (await row('14').boundingBox())!.y - (await box.boundingBox())!.y;
    expect(gap).toBeGreaterThanOrEqual(-2);
    expect(gap).toBeLessThan(16);
    expect(await row('8').getAttribute('aria-disabled')).toBe('true');
    expect(await row('18').getAttribute('aria-disabled')).toBe('true');
    expect(await row('17').getAttribute('aria-disabled')).not.toBe('true');
    // The minutes follow the hour that is chosen.
    const minute = page.locator('ir-scroll-box').nth(1).getByRole('button', { name: '45', exact: true });
    expect(await minute.getAttribute('aria-disabled')).not.toBe('true');
    await row('17').click();
    await rest(page);
    expect(await minute.getAttribute('aria-disabled')).toBe('true');
    expect(errors).toEqual([]);
    await page.screenshot({ path: join(out, 'time.png') });
    await page.close();
  });
});

describe('weeks', () => {
  test('several weeks, and a first and a last, with an excluded day', async () => {
    const page = await open('t-weeks');
    const [several, span] = [page.locator('table').nth(0), page.locator('table').nth(1)];
    await several.locator('td[data-ir-day="2027-03-03"]').click();
    await several.locator('td[data-ir-day="2027-03-17"]').click();
    await rest(page);
    expect(await several.locator('td[aria-selected="true"]').count()).toBe(14);
    expect(await page.locator('#page ir-text').first().textContent()).toBe('2027-03-01, 2027-03-15');
    await several.locator('td[data-ir-day="2027-03-05"]').click();
    await rest(page);
    expect(await page.locator('#page ir-text').first().textContent()).toBe('2027-03-15');
    // The week with the excluded day is not taken.
    await several.locator('td[data-ir-day="2027-03-22"]').click();
    await rest(page);
    expect(await page.locator('#page ir-text').first().textContent()).toBe('2027-03-15');
    await span.locator('td[data-ir-day="2027-03-10"]').click();
    await span.locator('td[data-ir-day="2027-03-02"]').click();
    await rest(page);
    expect(await span.locator('td[aria-selected="true"]').count()).toBe(14);
    expect(await page.locator('#page ir-text').last().textContent()).toBe('2027-03-01 2027-03-14');
    await page.close();
  });
});

describe('the period shown first, unpick, ready picks and a wrong pick', () => {
  test('are all settings of the calendar', async () => {
    const page = await open('t-first');
    const months = page.locator('table').nth(0);
    expect(await months.getAttribute('aria-label')).toBe('2028');
    expect(await months.locator('td[aria-selected="true"]').count()).toBe(0);
    await months.locator('td[data-ir-day="2028-02-01"]').click();
    await rest(page);
    expect(await months.locator('td[aria-selected="true"]').count()).toBe(1);
    await months.locator('td[data-ir-day="2028-02-01"]').click();
    await rest(page);
    expect(await months.locator('td[aria-selected="true"]').count()).toBe(0);
    await page.getByRole('button', { name: 'March 2029' }).click();
    await rest(page);
    expect(await months.getAttribute('aria-label')).toBe('2029');
    expect(await months.locator('td[aria-selected="true"]').getAttribute('data-ir-day')).toBe('2029-03-01');
    const ink = await page.evaluate(() => getComputedStyle(document.body).color);
    const title = await page.getByRole('button', { name: '2029', exact: true }).evaluate(button => [getComputedStyle(button).color, getComputedStyle(document.querySelector('table') as Element).color]);
    expect(title[0]).toBe(title[1] as string);
    expect(ink).toBeTruthy();
    const days = page.locator('table').nth(1);
    await days.locator('td[data-ir-day="2027-05-04"]').click();
    await rest(page);
    expect(await days.getAttribute('aria-invalid')).toBe('true');
    const id = (await days.getAttribute('aria-describedby')) as string;
    expect(await page.locator(`#${id}`).textContent()).toBe('Not that day');
    expect(await page.locator(`#${id}`).isVisible()).toBe(true);
    await days.locator('td[data-ir-day="2027-05-04"]').click();
    await rest(page);
    expect(await days.getAttribute('aria-invalid')).toBe(null);
    await page.close();
  });
});

describe('the clock face', () => {
  test('arrows stay on the hours, and a press or Enter moves on', async () => {
    const page = await open('t-clock');
    await page.focus('input[type="range"]');
    await page.keyboard.press('ArrowRight');
    await rest(page);
    expect(await page.locator('#page ir-text').textContent()).toBe('hour');
    await page.keyboard.press('Enter');
    await rest(page);
    expect(await page.locator('#page ir-text').textContent()).toBe('minute');
    await page.close();
    const other = await open('t-clock');
    const box = (await other.locator('ir-dial [data-ir-dial]').boundingBox())!;
    await other.mouse.click(box.x + box.width - 12, box.y + box.height / 2);
    await rest(other);
    expect(await other.locator('#page ir-text').textContent()).toBe('minute');
    await other.close();
  });
});

describe('days that hold blocks', () => {
  test('draw them in their day, read them with the date and keep them across months', async () => {
    const page = await open('t-content');
    const day = (date: string) => page.locator(`td[data-ir-day="${date}"]`);
    expect(await day('2027-05-04').locator('ir-tag').allTextContents()).toEqual(['Review', 'Lunch']);
    // The block of a month that is not shown waits in the grid, out of sight and unread.
    expect(await page.getByText('Later', { exact: true }).count()).toBe(1);
    expect(await page.getByText('Later', { exact: true }).isVisible()).toBe(false);
    expect((await day('2027-05-04').ariaSnapshot()).replaceAll('\n', ' ')).toContain('May 4, 2027');
    expect((await day('2027-05-04').boundingBox())!.height).toBeGreaterThan(80);
    await page.getByRole('button', { name: 'Next' }).click();
    await rest(page);
    expect(await day('2027-06-08').locator('ir-tag').allTextContents()).toEqual(['Later']);
    expect(await page.locator('td ir-tag').count()).toBe(1);
    await page.getByRole('button', { name: 'Previous' }).click();
    await rest(page);
    expect(await page.locator('td ir-tag').count()).toBe(2);
    expect(await day('2027-05-05').evaluate(cell => getComputedStyle(cell).verticalAlign)).toBe('top');
    await page.screenshot({ path: join(out, 'content.png') });
    await page.close();
  });
});

describe('a slot and a setting of one name', () => {
  test('are both given in the shorthand', async () => {
    const page = await open('t-slots');
    expect(await page.locator('ir-segment-field').getByRole('button', { name: 'Pick' }).count()).toBe(1);
    expect(await page.getByText('first pane').count()).toBe(1);
    expect(expandNode({ 'split-view': { start: 30, 'slot start': [] } }, definition.entries as never)).toMatchObject({ props: { start: 30 }, slots: { start: [] } });
    await page.close();
  });
});
