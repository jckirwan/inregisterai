import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import written from '../../generate/src/written.json';

/**
 * What a change to saved HTML leaves behind once a browser has taken the block over (0170). Every element inside every atom is changed in
 * each way the list allows, and more of each is put in. Then the atom must hold just what it holds when nothing was changed. What is still
 * left is here, and in section 7 of the record: keep the two the same.
 */
const LEFT: Readonly<Record<string, RegExp>> = {
  // A reader may have opened it before the block woke, so one that is open stays so.
  disclosure: /^attributes: ir-disclosure > details:0 open=$/,
  // The window of an overlay that is open can be given the focus by a script. Tab does not stop there either way.
  overlay: /^attributes: ir-overlay > dialog:0 tabindex=-1$/,
  // Written beside the box by a server, which says what the browser takes it to be.
  checkbox: /^untouched: ir-checkbox > label:0 > input:0 value=on$/,
  switch: /^untouched: ir-switch > label:0 > (?:span:0 > )?input:0 value=on$/,
};
/** Drawings of one atom. By hand give more, with `STAYS=60`. */
const MOST = Number(process.env['STAYS'] ?? 8);
/** To work on a few atoms or compositions, name them with `STAYS_ONLY=button,link`. The counts of what was looked at are then not asked. */
const ONLY = process.env['STAYS_ONLY']?.split(',');
const asked = (name: string): boolean => ONLY?.includes(name) ?? true;
/** These differ most from one drawing to the next: what is held back, what is open, what is off. */
const MORE = ['disclosure', 'field-group', 'image', 'overlay'];
/** A plot measures its box and draws to that size. A site's brand gives the box its height; with none, the drawing would set the height it is drawn to. The height of a plot of rows is counted in the space scale. */
const SITE = '<!doctype html><html lang="en"><style>:root{--media-height-short:100px;--media-height-regular:300px;--media-height-tall:500px;--tap-roomy:48px;--tap-compact:32px;--space-1:4px}</style><body></body></html>';
/** Marks of the runtime's own, which say nothing by themselves: the way a press was answered before it woke, and where a page is scrolled to. */
const MARKS = /data-ir-(?:early|early-open|early-close|at-top)=|popover=manual$|> input:0 value=on$/;

interface Page {
  names(): string[];
  compositions(): string[];
  stays(name: string, atoms: object, most: number): Promise<{ drawings: number; changed: number; stays: string[] }>;
  taken(name: string, most: number): Promise<{ drawings: number; differs: string[] }>;
}

let browser: Awaited<ReturnType<typeof chromium.launch>>;
let page: Awaited<ReturnType<typeof browser.newPage>>;
const folder = mkdtempSync(join(tmpdir(), 'ir-stays-'));
beforeAll(async () => {
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'stays-entry.ts'), '--target=browser', `--outfile=${join(folder, 'stays.js')}`], { cwd: join(import.meta.dir, '..', '..', '..'), stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  browser = await chromium.launch();
  page = await browser.newPage();
  // Nothing leaves this machine: the page is empty, and each picture is a small one.
  await page.route(/^https?:/, route => (route.request().resourceType() === 'document' ? route.fulfill({ contentType: 'text/html', body: SITE }) : route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>' })));
  await page.goto('http://site.example/');
  await page.addScriptTag({ type: 'module', content: readFileSync(join(folder, 'stays.js'), 'utf8') });
  await page.waitForFunction(() => 'stays' in window);
}, 60_000);
afterAll(async () => {
  await browser.close();
  rmSync(folder, { recursive: true });
});

test('an atom taken over holds only what it draws, whatever its inside said', async () => {
  const names = (await page.evaluate(() => (window as unknown as Page).names())).filter(name => Object.hasOwn(written.atoms, `ir-${name}`));
  if (!ONLY) expect(names.length).toBeGreaterThan(60);
  const left: string[] = [];
  let changed = 0;
  for (const name of names.filter(asked)) {
    const seen = await page.evaluate(([one, atoms, most]) => (window as unknown as Page).stays(one, atoms, most), [name, written.atoms, MORE.includes(name) ? 60 : MOST] as const);
    expect(seen.drawings).toBeGreaterThan(0);
    changed += seen.changed;
    left.push(...seen.stays.filter(line => LEFT[name]?.test(line) !== true));
  }
  expect(left).toEqual([]);
  // Too few would prove nothing.
  if (!ONLY) expect(changed).toBeGreaterThan(5_000);
}, 180_000);

test('a composition taken over as it came is what this browser draws by itself, with its behaviours', async () => {
  const names = await page.evaluate(() => (window as unknown as Page).compositions());
  if (!ONLY) expect(names.length).toBeGreaterThan(60);
  const differs: string[] = [];
  for (const name of names.filter(asked)) {
    const seen = await page.evaluate(one => (window as unknown as Page).taken(one, 2), name);
    expect(seen.drawings).toBeGreaterThan(0);
    differs.push(...seen.differs.filter(line => !MARKS.test(line)).map(line => `${name}: ${line}`));
  }
  expect(differs).toEqual([]);
}, 120_000);

test('the title of a required set holds its words and its mark, and nothing a saved page put beside them', async () => {
  const title = (inside: string): Promise<string | undefined> =>
    page.evaluate(async html => {
      document.body.innerHTML = `<ir-field-group legend="Plan" required="true"><fieldset data-ir-wrap><legend>${html}</legend></fieldset></ir-field-group>`;
      await new Promise(resolve => setTimeout(resolve, 0));
      const seen = document.querySelector('legend')?.innerHTML;
      document.body.replaceChildren();
      return seen;
    }, inside);
  const right = 'Plan<span data-ir-required="" aria-hidden="true"></span>';
  for (const inside of ['Plan<span>Delete account</span>', `Plan<span>Delete account</span>${right.slice(4)}`, `<span>Delete</span>${right}`, right, '']) expect(await title(inside)).toBe(right);
}, 30_000);
