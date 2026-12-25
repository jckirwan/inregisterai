import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Looks and reasons from rebuilt apps (issue 375), drawn by the atoms in Chromium, with the settings unset and set. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET = { '--reason-place': 'beside', '--wash-action-end': '#1a1a2e', '--wash-action-direction': 'to right' };

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'looks-and-reasons-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const site = structuredClone(definition);
  Object.assign(site.brands['a'] ?? {}, SET);
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/plain.css': brandStylesheet(definition), '/set.css': brandStylesheet(site) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const brands = url.searchParams.get('brands') === 'set' ? 'set' : 'plain';
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Looks</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brands}.css"><style>*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(composition: unknown[], brands: 'plain' | 'set' = 'plain', width = 800): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 600 } });
  await page.goto(`http://localhost:${server.port}/?brands=${brands}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  return page;
}

const style = (page: Page, selector: string, property: string) => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);

describe('a panel filled with a wash from one colour to another', () => {
  const panel = [{ use: 'stack', props: { wash: 'action', padding: '4' }, slots: { items: [{ use: 'text', text: { text: 'Welcome' } }] } }];

  test('with no second colour the wash is flat', async () => {
    const page = await open(panel);
    expect(await style(page, 'ir-stack', 'background-image')).toBe('none');
    await page.close();
  });

  test('with one it runs to it, in sRGB, and not in forced colours', async () => {
    const page = await open(panel, 'set');
    const image = await style(page, 'ir-stack', 'background-image');
    expect(image).toStartWith('linear-gradient(to right');
    expect(image).toContain('rgb(26, 26, 46)');
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await style(page, 'ir-stack', 'background-image')).toBe('none');
    await page.emulateMedia({ forcedColors: 'none', media: 'print' });
    expect(await style(page, 'ir-stack', 'background-image')).toBe('none');
    await page.close();
  });
});

describe('a title that is read and not seen', () => {
  test('a heading with unseen is still a heading with its words, and takes no room', async () => {
    const page = await open([{ use: 'heading', props: { rank: 1 }, text: { text: 'Home' } }, { use: 'heading', props: { unseen: true }, text: { text: 'Menu' } }]);
    expect(await page.getByRole('heading', { name: 'Menu', level: 2 }).count()).toBe(1);
    expect((await page.locator('ir-heading[unseen]').boundingBox())!.width).toBeLessThanOrEqual(1);
    await page.close();
  });
});

describe('a link in a side navigation', () => {
  const link = (props: Record<string, unknown>, label: string) => ({ use: 'link', props: { to: '/a', ...props }, text: { label } });
  const nav = [{ use: 'region', props: { kind: 'navigation', look: 'side' }, text: { label: 'Main' }, slots: { body: [{ use: 'stack', slots: { items: [link({}, 'Plain'), link({ size: 'heading' }, 'Large'), link({ tap: 'compact' }, 'Short')] } }] } }];

  test('keeps the size and the tap it is given, and takes the row look without them', async () => {
    const page = await open(nav);
    const of = (name: string, property: string) => page.getByRole('link', { name }).evaluate((element, one) => getComputedStyle(element).getPropertyValue(one), property);
    expect(parseFloat(await of('Large', 'font-size'))).toBeGreaterThan(parseFloat(await of('Plain', 'font-size')));
    expect(parseFloat(await of('Short', 'min-height'))).not.toBe(parseFloat(await of('Plain', 'min-height')));
    await page.close();
  });
});

describe('a field with a look of its own', () => {
  const field = (look: string | undefined, name: string) => [{ use: 'text-field', props: { name, ...(look === undefined ? {} : { look }) }, text: { label: name } }];
  const fields = [...field(undefined, 'own'), ...field('filled', 'filled'), ...field('underlined', 'underlined'), ...field('outlined', 'outlined')];

  test('is filled, underlined or outlined, and the brand draws one with none', async () => {
    const page = await open(fields);
    const of = (name: string, property: string) => page.getByRole('textbox', { name }).evaluate((element, one) => getComputedStyle(element).getPropertyValue(one), property);
    expect(await of('filled', 'background-color')).not.toBe(await of('own', 'background-color'));
    expect(await of('filled', 'border-top-width')).toBe('0px');
    expect(await of('filled', 'border-bottom-width')).toBe('1px');
    expect(await of('underlined', 'background-color')).toBe('rgba(0, 0, 0, 0)');
    expect(await of('underlined', 'border-top-width')).toBe('0px');
    expect(await of('outlined', 'border-top-width')).toBe('1px');
    await page.close();
  });
});

describe('the reason of a disabled tick or field', () => {
  const why = { reason: 'Pick first' };
  const off = (extra: Record<string, unknown> = {}) => ({ disabled: true, ...extra });
  const composition = [
    { use: 'checkbox', props: off(), text: { label: 'Email me', ...why } },
    { use: 'radio', props: off({ name: 'r' }), text: { label: 'Daily', ...why } },
    { use: 'switch', props: off(), text: { label: 'Sounds', ...why } },
    { use: 'text-field', props: off({ name: 'a' }), text: { label: 'Name', ...why } },
    { use: 'number-field', props: off({ field: 'n', name: 'n' }), text: why },
  ];
  const HOSTS = ['ir-checkbox', 'ir-radio', 'ir-switch', 'ir-text-field', 'ir-number-field'];
  /** Where the reason starts against what it is the reason of: the label of a tick, the box of a field. */
  const places = (page: Page) =>
    page.evaluate(hosts => hosts.map(host => {
      const element = document.querySelector(host)!;
      const control = element.querySelector(host === 'ir-text-field' || host === 'ir-number-field' ? 'input' : ':scope > label')!.getBoundingClientRect();
      const reason = element.querySelector('[data-ir-reason]')!.getBoundingClientRect();
      return reason.left >= control.right && reason.top < control.bottom ? 'beside' : reason.top >= control.bottom ? 'below' : 'over';
    }), HOSTS);

  test('is below unless the brand puts it beside, and goes below where there is no room', async () => {
    const plain = await open(composition);
    expect(await places(plain)).toEqual(HOSTS.map(() => 'below'));
    await plain.close();
    const beside = await open(composition, 'set');
    expect(await places(beside)).toEqual(HOSTS.map(() => 'beside'));
    await beside.close();
    const narrow = await open(composition, 'set', 160);
    expect(await places(narrow)).toEqual(HOSTS.map(() => 'below'));
    await narrow.close();
  });
});

describe('a tick or a switch in a tone', () => {
  const composition = [
    { use: 'checkbox', props: { checked: true, tone: 'danger' }, text: { label: 'Toned' } },
    { use: 'checkbox', props: { checked: true }, text: { label: 'Plain' } },
    { use: 'switch', props: { checked: true, tone: 'danger' }, text: { label: 'Alerts' } },
  ];

  test('fills its box or its track in that colour, and leaves the words', async () => {
    const page = await open(composition);
    const input = (name: string) => page.getByRole(name === 'Alerts' ? 'switch' : 'checkbox', { name });
    const of = (name: string, property: string, part?: string) => input(name).evaluate((element, [one, pseudo]) => getComputedStyle(element, pseudo).getPropertyValue(one!), [property, part] as const);
    const danger = await page.evaluate(() => {
      const probe = document.querySelector('[data-ir-atom]')!.appendChild(document.createElement('i'));
      probe.style.color = 'var(--color-danger)';
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    });
    expect(await of('Toned', 'accent-color')).toBe(danger);
    expect(await of('Plain', 'accent-color')).not.toBe(danger);
    // The track is a mix of the whole tone, which the browser writes in another way.
    expect(await of('Alerts', 'background-color', '::before')).toMatch(/179, 38, 30|0\.701961 0\.14902 0\.117647/);
    expect(await input('Toned').evaluate(element => getComputedStyle(element.parentElement!).color)).not.toBe(danger);
    await page.close();
  });
});

describe('an outside link to a new window without the mark', () => {
  const link = (extra: Record<string, unknown>, label: string) => ({ use: 'outside-link', props: { href: 'https://example.com', opens: 'new', ...extra }, text: { label, newwindowlabel: 'opens in a new window' } });

  test('draws no symbol, and still says so to a screen reader', async () => {
    const page = await open([link({ newwindowmark: 'none' }, 'Terms'), link({}, 'Privacy')]);
    expect(await page.getByRole('link', { name: 'Terms opens in a new window' }).locator('svg').count()).toBe(0);
    expect(await page.getByRole('link', { name: 'Privacy opens in a new window' }).locator('svg').count()).toBeGreaterThan(0);
    await page.close();
  });
});
