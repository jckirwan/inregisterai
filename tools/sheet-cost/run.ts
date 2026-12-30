/**
 * `bun run sheet-cost`: what the atoms' stylesheet costs a large page, in a real browser (Chromium), issue 351.
 *
 * It builds the release's atoms stylesheet, then times a full style recalculation of two pages with and without it
 * (`pages.ts`): a host's own page of about 19,000 plain elements with one small drawn part, and a list of about as many
 * drawn by atoms, and a long table with heads that stay and tinted rows, held to the list's limit. What is held is the ratio of the two medians, not milliseconds, so a slow or busy machine changes both
 * sides alike. The runs with and without the sheet take turns, for the same reason.
 *
 * Options: `--css <file>` measures that stylesheet instead, such as an older release's. Exits 1 over a limit.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '../browser/playwright.ts';
import { metric } from '../browser/metrics.ts';
import type { Browser } from 'playwright';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blocksStylesheet } from '../../packages/release/src/css.ts';
import { productBlocks } from '../../packages/release/src/library.ts';
import { PAGES } from './pages.ts';

/**
 * How many times its bare time a page may take with the sheet. The host page draws almost nothing of ours, so it must stay
 * close to 1 (about 1.3). The list is all atoms, so the sheet has real work there: every element is styled by it (about 3).
 * Before the rules were written for their own elements (record 0076), they were about 75 and 60 times.
 */
export const LIMITS = { host: 3, list: 8, table: 8 } as const;
const RUNS = 9;

const ROOT = resolve(import.meta.dir, '..', '..');

async function releaseSheet(): Promise<string> {
  const definition = loadDefinition(join(ROOT, 'definition'));
  return blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), [...productBlocks(definition).map(card => `ir-${card.name}`), 'ir-page']);
}

async function open(browser: Browser, html: string, css: string): Promise<{ recalc: () => Promise<number>; close: () => Promise<void> }> {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="en"><head><style>${css}</style></head><body>${html}</body></html>`);
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const spent = async (): Promise<number> => metric((await session.send('Performance.getMetrics')).metrics, 'RecalcStyleDuration') * 1000;
  let turn = 0;
  return {
    // The root's font size is inherited by everything, so changing it recalculates the style of every element.
    recalc: async () => {
      const before = await spent();
      await page.evaluate(size => {
        document.documentElement.style.fontSize = size;
        void document.body.offsetHeight;
      }, (turn += 1) % 2 === 0 ? '16px' : '17px');
      return (await spent()) - before;
    },
    close: () => page.close(),
  };
}

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1] as number;

const given = process.argv.indexOf('--css');
const css = given === -1 ? await releaseSheet() : readFileSync(process.argv[given + 1] as string, 'utf8');
const browser = await chromium.launch();
let failed = false;
try {
  for (const name of ['host', 'list', 'table'] as const) {
    const bare = await open(browser, PAGES[name], '');
    const styled = await open(browser, PAGES[name], css);
    const times: { bare: number[]; styled: number[] } = { bare: [], styled: [] };
    for (let run = 0; run < RUNS; run += 1) {
      times.bare.push(await bare.recalc());
      times.styled.push(await styled.recalc());
    }
    await bare.close();
    await styled.close();
    const without = median(times.bare);
    const with_ = median(times.styled);
    const ratio = with_ / without;
    console.log(`${name.padEnd(5)} without the sheet ${without.toFixed(0)} ms, with it ${with_.toFixed(0)} ms: ${ratio.toFixed(1)} times (limit ${LIMITS[name]})`);
    if (!(ratio <= LIMITS[name])) {
      failed = true;
      console.error(`FAIL ${name}: the atoms stylesheet makes this page's style recalculation ${ratio.toFixed(1)} times slower, over ${LIMITS[name]}. A rule's rightmost part must be something only the elements it styles carry (see scopedToBlocks in packages/release/src/css.ts, record 0076).`);
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
console.log('The atoms stylesheet keeps its cost on a large page within limits: 0 failures.');
