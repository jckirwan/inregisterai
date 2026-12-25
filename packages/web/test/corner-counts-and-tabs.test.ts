import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** A count over the corner of an icon, a reason shown on request, tabs of two looks, a round icon link and solid fills (issue 375), in Chromium. */

const ROOT = join(import.meta.dir, '..', '..', '..');
const SET = {
  '--tab-selected-surface': '#101418',
  '--tab-selected-text': '#ffffff',
  '--tab-underline-surface': 'transparent',
  '--tab-underline-text': '#101418',
  '--wash-action': '#0b3a66',
  '--wash-action-end': '#1a1a2e',
};

setDefaultTimeout(30_000);

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'corner-counts-'));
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
      const brand = url.searchParams.get('brand') === 'set' ? 'set' : 'plain';
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Counts</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${brand}.css"><style>body{margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(composition: readonly unknown[], brand: 'plain' | 'set' = 'plain', options: BrowserContextOptions = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 600, height: 700 }, ...options });
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  const card = { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition };
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), card);
  return page;
}

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const style = (page: Page, selector: string, name: string) => page.locator(selector).first().evaluate((one, property) => getComputedStyle(one).getPropertyValue(property), name);
const words = (text: string) => ({ use: 'text', text: { text } });

describe('a count over the corner of an icon button', () => {
  const COUNT = 'button > span:last-child';
  const bell = (count: number, props: Record<string, unknown> = {}) => ({ use: 'button', props: { icon: 'info', iconframe: 'square', emphasis: 'quiet', badgecount: count, ...props }, text: { label: 'Alerts', badgelabel: 'new' } });

  for (const dir of ['ltr', 'rtl'] as const) {
    for (const [count, props] of [[3, {}], [128, {}], [3, { iconframe: 'padded', density: 'compact' }], [3, { iconsize: 'tiny' }]] as const) {
      test(`covers a quarter of the icon at most and moves nothing: ${count} ${JSON.stringify(props)}, ${dir}`, async () => {
        const page = await open([bell(count, props), bell(0, props)]);
        await page.evaluate(one => document.querySelector('[data-ir-page]')!.setAttribute('dir', one), dir);
        const icon = await box(page, 'ir-button [data-ir-icon]');
        const badge = await box(page, `ir-button ${COUNT}`);
        const wide = Math.max(0, Math.min(icon.x + icon.width, badge.x + badge.width) - Math.max(icon.x, badge.x));
        const tall = Math.max(0, Math.min(icon.y + icon.height, badge.y + badge.height) - Math.max(icon.y, badge.y));
        expect(wide * tall).toBeGreaterThan(0);
        expect((wide * tall) / (icon.width * icon.height)).toBeLessThanOrEqual(0.27);
        const sizes = await page.locator('ir-button button').evaluateAll(all => all.map(one => [one.getBoundingClientRect().width, one.getBoundingClientRect().height]));
        expect(sizes[0]).toEqual(sizes[1]!);
        await page.close();
      });
    }
  }

  test('is heard with the name, on a popover and a menu too, and takes a tone from either place', async () => {
    const reach = { trigger: { icon: 'info', iconframe: 'square', badgetone: 'danger' } };
    const text = { label: 'Alerts', badgelabel: 'new' };
    const page = await open([
      bell(3),
      { use: 'popover', props: { badgecount: 3 }, reach, text, slots: { body: [words('In it')] } },
      { use: 'menu', props: { badgecount: 3 }, reach, text, slots: { items: [{ use: 'button', text: { label: 'One' } }] } },
      { use: 'popover', props: { badgecount: 3, badgetone: 'danger' }, text, slots: { body: [words('In it')] } },
    ]);
    expect(await page.getByRole('button', { name: 'Alerts, 3 new' }).count()).toBe(4);
    const fills = await page.locator(`ir-button ${COUNT}`).evaluateAll(all => all.map(one => getComputedStyle(one).backgroundColor));
    const danger = fills[1]!;
    expect(fills[0]).not.toBe(danger);
    expect(fills[2]).toBe(danger);
    await page.getByRole('button', { name: 'Alerts, 3 new' }).nth(1).click();
    expect(await page.getByText('In it').first().isVisible()).toBe(true);
    await page.close();
  });
});

describe('the reason of a disabled button drawn as its icon alone (0103)', () => {
  const off = (props: Record<string, unknown> = {}) => ({ use: 'button', props: { icon: 'arrow-right', iconframe: 'square', emphasis: 'text', disabled: true, ...props }, text: { label: 'Next', reason: 'This is the last page' } });
  const NOTE = '[data-ir-reason]';
  /** The box fades as it goes, so it is waited for. */
  const gone = (page: Page) => page.locator(NOTE).waitFor({ state: 'hidden', timeout: 2000 });

  test('is heard with the button and takes no room, and the button stays in the Tab order', async () => {
    const page = await open([off(), words('After')]);
    const button = page.getByRole('button', { name: 'Next' });
    expect(await button.getAttribute('aria-disabled')).toBe('true');
    expect(await button.getAttribute('aria-describedby')).toBe(await page.locator(NOTE).getAttribute('id'));
    expect(await page.locator(NOTE).isVisible()).toBe(false);
    expect((await box(page, 'ir-button')).height).toBe((await box(page, 'ir-button button')).height);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.localName)).toBe('button');
    await page.close();
  });

  for (const props of [{}, { iconframe: 'padded' }, { iconframe: undefined, iconalone: true }]) {
    test(`shows on focus under the button, Escape puts it away, and so does leaving: ${JSON.stringify(props)}`, async () => {
      const page = await open([off(props), { use: 'button', text: { label: 'Other' } }]);
      await page.keyboard.press('Tab');
      expect(await page.locator(NOTE).isVisible()).toBe(true);
      expect(await page.locator(NOTE).textContent()).toBe('This is the last page');
      const [note, button] = [await box(page, NOTE), await box(page, 'ir-button button')];
      expect(note.y).toBeGreaterThanOrEqual(button.y + button.height);
      expect(note.x).toBeGreaterThanOrEqual(0);
      await page.keyboard.press('Escape');
      await gone(page);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      expect(await page.locator(NOTE).isVisible()).toBe(true);
      await page.keyboard.press('Tab');
      await gone(page);
      await page.close();
    });
  }

  test('shows under a resting pointer, and stays while the pointer is on it', async () => {
    const page = await open([off()]);
    await page.locator('ir-button button').hover();
    await page.locator(NOTE).waitFor({ state: 'visible' });
    const note = await box(page, NOTE);
    await page.mouse.move(note.x + note.width / 2, note.y + note.height / 2, { steps: 4 });
    await page.waitForTimeout(700);
    expect(await page.locator(NOTE).isVisible()).toBe(true);
    await page.mouse.move(590, 690);
    await page.locator(NOTE).waitFor({ state: 'hidden' });
    await page.close();
  });

  test('shows on a touch press and stays until a press elsewhere', async () => {
    const page = await open([off(), words('After')], 'plain', { hasTouch: true });
    // Asked by place: the button says it is disabled, and Playwright waits for one that is not.
    const at = await box(page, 'ir-button button');
    await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
    await page.waitForTimeout(500);
    expect(await page.locator(NOTE).isVisible()).toBe(true);
    await page.touchscreen.tap(400, 500);
    await gone(page);
    await page.close();
  });

  test('goes when the button is enabled, and is beside a button with words as before', async () => {
    const page = await open([off(), { use: 'button', props: { disabled: true }, text: { label: 'Save', reason: 'Pick a row' } }]);
    await page.keyboard.press('Tab');
    await page.locator('ir-button').first().evaluate(one => one.setAttribute('disabled', 'false'));
    expect(await page.getByText('This is the last page').count()).toBe(0);
    expect(await page.getByText('Pick a row').isVisible()).toBe(true);
    await page.locator('ir-button').first().evaluate(one => (one.setAttribute('disabled', 'true'), one.removeAttribute('iconframe')));
    expect(await page.getByText('This is the last page').isVisible()).toBe(true);
    await page.close();
  });

  test('a toggle button drawn as its icon alone does the same', async () => {
    const page = await open([{ use: 'toggle-button', props: { icon: 'info', iconalone: true, disabled: true }, text: { label: 'Star', reason: 'Sign in first' } }]);
    expect(await page.getByText('Sign in first').isVisible()).toBe(false);
    await page.keyboard.press('Tab');
    expect(await page.getByText('Sign in first').isVisible()).toBe(true);
    await page.close();
  });
});

describe('two looks of tabs in one brand', () => {
  const tabs = (look: string) => ({ use: 'tabs', props: { look, tabs: [{ key: 'one', label: `${look} one` }, { key: 'two', label: `${look} two` }] }, text: { label: look }, slots: { panels: [] } });
  const looks = async (brand: 'plain' | 'set') => {
    const page = await open(['underline', 'pill', 'track'].map(tabs), brand);
    await page.waitForSelector('[aria-selected=true]');
    await page.evaluate(() => Promise.all(document.getAnimations().map(one => one.finished)));
    const found = await page.locator('[aria-selected=true]').evaluateAll(all => all.map(one => [getComputedStyle(one).backgroundColor, getComputedStyle(one).color]));
    await page.close();
    return found;
  };

  test('underlined with no fill in one place and filled in another', async () => {
    const [underline, pill, track] = await looks('set');
    expect(underline).toEqual(['rgba(0, 0, 0, 0)', 'rgb(16, 20, 24)']);
    expect(pill).toEqual(['rgb(16, 20, 24)', 'rgb(255, 255, 255)']);
    expect(track).toEqual(pill!);
  });

  test('a brand that sets neither draws them as before', async () => {
    const [underline, pill] = await looks('plain');
    expect(underline?.[0]).toBe('rgba(0, 0, 0, 0)');
    expect(pill?.[0]).not.toBe('rgba(0, 0, 0, 0)');
    expect(pill?.[1]).toBe(underline![1]!);
  });
});

describe('an outside link that holds only an icon', () => {
  test('is a circle the size of an icon button beside it, and is named by its label', async () => {
    const frame = { icon: 'info', iconframe: 'square', round: 'round', emphasis: 'secondary' };
    const page = await open([{ use: 'row', slots: { items: [{ use: 'outside-link', props: { href: 'https://example.com', look: 'button', opens: 'new', ...frame }, text: { label: 'Source code', newwindowlabel: 'opens in a new window' } }, { use: 'button', props: frame, text: { label: 'About' } }] } }]);
    const [link, button] = [await box(page, 'ir-outside-link a'), await box(page, 'ir-button button')];
    expect(link.width).toBe(link.height);
    expect([link.width, link.height]).toEqual([button.width, button.height]);
    const radius = await style(page, 'ir-outside-link a', 'border-top-left-radius');
    expect(radius.endsWith('%') ? Number.parseFloat(radius) >= 50 : Number.parseFloat(radius) >= link.width / 2).toBe(true);
    expect(await style(page, 'ir-button button', 'border-top-left-radius')).toBe(radius);
    expect(await page.getByRole('link', { name: /Source code/ }).count()).toBe(1);
    expect(await page.locator('ir-outside-link [data-ir-icon]').count()).toBe(1);
    await page.close();
  });
});

describe('a solid fill beside an action wash that runs to a second colour', () => {
  test('is flat on an icon tile, a badge and a stack, and words in the stack read on it', async () => {
    const tile = (props: Record<string, unknown>) => ({ use: 'icon', props: { name: 'info', framed: true, ...props } });
    const page = await open([tile({ wash: 'action' }), tile({ wash: 'solid' }), tile({ fill: 'data-1' }), { use: 'stack', props: { wash: 'solid' }, slots: { items: [words('On it')] } }], 'set');
    const drawn = await page.locator('ir-icon > span').evaluateAll(all => all.map(one => { const { backgroundImage, backgroundColor, color } = getComputedStyle(one); return { backgroundImage, backgroundColor, color }; }));
    expect(drawn[0]?.backgroundImage).toContain('linear-gradient');
    expect(drawn[1]?.backgroundImage).toBe('none');
    const action = await page.evaluate(() => { const one = document.createElement('i'); one.style.color = 'var(--color-action)'; document.body.append(one); return getComputedStyle(one).color; });
    expect(drawn[1]?.backgroundColor).toBe(action);
    expect(drawn[2]?.backgroundImage).toBe('none');
    expect(drawn[2]?.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(await style(page, 'ir-stack[wash=solid]', 'background-color')).toBe(action);
    expect(await style(page, 'ir-stack[wash=solid] p', 'color')).toBe(drawn[1]!.color);
    await page.close();
  });
});
