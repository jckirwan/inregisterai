import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join, resolve } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Browser } from 'playwright';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { chromium } from '../../../tools/browser/playwright.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const definition = loadDefinition(join(ROOT, 'definition'));
// The rules a composition asks for are written only where one does.
const asking = { ...definition, entries: { ...definition.entries, asks: { name: 'asks', level: 'block', kind: 'composition', file: 'compositions/asks.json', purpose: 'Asks.', composition: [{ use: 'button', props: { ownlook: true } }, { use: 'list', props: { look: 'pages' } }] } } } as unknown as typeof definition;
const brand = definition.manifest.defaultBrand;
const set = ':root,[data-brand]{--pages-current-surface:#171717!important;--pages-current-text:#ffffff!important}';
/** What the atoms draw, written as the browser holds it, so no script is needed to see the stylesheet's part. */
const button = (classes: string, said: string): string => `<button class="ir:ir-focus ir:ir-frame-button ir:bg-ir-button-surface ir:text-ir-button-ink ${classes}">${said}</button>`;

let browser: Browser;
let sheets = '';

beforeAll(async () => {
  sheets = `${await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(definition), [])}\n${brandStylesheet(asking)}`;
  browser = await chromium.launch();
}, 120_000);
afterAll(async () => void (await browser.close()));

async function draw(body: string) {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html data-brand="${brand}"><style>${sheets}\n${set}\n*{transition:none!important}</style><body>${body}</body></html>`);
  return page;
}

const look = (page: Awaited<ReturnType<typeof draw>>, id: string) => page.$eval(`#${id} button`, one => [getComputedStyle(one).backgroundColor, getComputedStyle(one).color, getComputedStyle(one).outlineStyle]);

describe('a button on a ground (0270)', () => {
  test('with ownlook it is drawn as on the page, with no ring of the ground', async () => {
    const primary = (own: string): string => button(`ir-emphasis-primary ${own}`, 'Go');
    const page = await draw(`<div id="page">${primary('')}</div><div class="ir:ir-area ir:ir-filled ir-wash-danger-solid"><div id="plain">${primary('')}</div><div id="own">${primary('ir-own-look')}</div></div>`);
    const onPage = await look(page, 'page');
    const own = await look(page, 'own');
    expect(own.slice(0, 2)).toEqual(onPage.slice(0, 2));
    expect(own[2]).toBe('none');
    expect((await look(page, 'plain')).slice(0, 2)).not.toEqual(onPage.slice(0, 2));
    await page.close();
  });

  test('a link in a trail is as tall as a row, and as its words where it reaches no further', async () => {
    const link = (id: string, reach: string): string => `<li><ir-link id="${id}" ${reach}><a href="#" style="display:inline-flex;line-height:17px;font-size:12px">Go</a></ir-link></li>`;
    const page = await draw(`<ul class="ir:ir-trail" style="--row-height:32px">${link('row', '')}${link('words', 'reach="words"')}</ul>`);
    const tall = (id: string): Promise<number> => page.$eval(`#${id} a`, one => one.getBoundingClientRect().height);
    expect([await tall('row'), await tall('words')]).toEqual([32, 17]);
    await page.close();
  });

  test('the current page button keeps its fill under the pointer', async () => {
    const page = await draw(`<ul class="ir:ir-pages"><li id="here">${button('ir-emphasis-text ir-quiet', '3').replace('<button', '<button aria-current="page"')}</li></ul>`);
    await page.hover('#here button');
    expect((await look(page, 'here')).slice(0, 2)).toEqual(['rgb(23, 23, 23)', 'rgb(255, 255, 255)']);
    await page.close();
  });
});
