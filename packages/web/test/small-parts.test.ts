import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Small parts (issue 375): an alert's tones, a picture that keeps its size, a bubble, words between lines, a file button and controls that cannot be used. */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'small-parts-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Parts</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>body{margin:0}*{transition:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 30_000);

async function open(composition: readonly unknown[], width = 390): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(card => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(card), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  return page;
}

const box = async (page: Page, selector: string, n = 0) => (await page.locator(selector).nth(n).boundingBox())!;
const style = (page: Page, selector: string, property: string): Promise<string> => page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);
/** The colour a brand setting gives, as the page computes it. */
const token = (page: Page, name: string): Promise<string> =>
  page.evaluate(one => {
    const probe = document.createElement('i');
    probe.style.color = `var(${one})`;
    document.querySelector('[data-brand]')!.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);

const words = (text: string) => ({ use: 'text', text: { text } });
const long = words('A very long message that wants all of the room on this narrow line of the page, and more than that');
const row = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'row', props, slots: { items } });
const stack = (items: readonly unknown[], props: Record<string, unknown> = {}) => ({ use: 'stack', props, slots: { items } });

describe('an alert', () => {
  for (const [tone, setting] of [['info', '--color-muted'], ['success', '--color-success'], ['warning', '--color-warning'], ['danger', '--color-danger']] as const) {
    test(`with tone ${tone} draws its symbol whole, in ${setting}, with an edge to match`, async () => {
      const page = await open([{ use: 'alert', props: { tone }, text: { headline: 'Your plan ends soon and these words are long enough to wrap onto lines', toneword: tone } }]);
      const icon = await box(page, 'ir-icon svg');
      expect(icon.width).toBeGreaterThanOrEqual(14);
      expect(icon.width).toBeCloseTo(icon.height, 0);
      expect((await box(page, 'ir-icon')).width).toBeGreaterThanOrEqual(icon.width);
      expect(await style(page, 'ir-icon', 'color')).toBe(await token(page, setting));
      expect(await style(page, 'ir-card', 'border-inline-start-color')).toBe(await token(page, setting));
      await page.close();
    });
  }
});

describe('an avatar in a row that keeps', () => {
  const picture = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"/>';
  for (const [name, props] of [['initials', {}], ['a picture', { src: picture }], ['a width step', { width: 'sm' }]] as const) {
    test(`keeps its size with ${name}, and the words start after it`, async () => {
      const page = await open([row([{ use: 'avatar', props, text: { name: 'Ann Lee', initials: 'AL' } }, long], { narrow: 'keep' })]);
      const frame = await box(page, 'ir-avatar > span');
      expect(frame.width).toBeCloseTo(frame.height, 0);
      expect(frame.width).toBeGreaterThanOrEqual(name === 'a width step' ? 16 : 40);
      expect((await box(page, 'ir-text')).x).toBeGreaterThanOrEqual(frame.x + frame.width);
      await page.close();
    });
  }
});

describe('a bubble: a stack filled with the action colour, rounded, in a row', () => {
  const bubble = (text: string) => row([stack([words(text)], { wash: 'action', padding: 3, round: 'card' })], { spread: 'end' });

  test('is as wide as its words, wraps when they are long, and has round corners', async () => {
    const page = await open([bubble('Hi'), bubble('A much longer message that has to wrap onto several lines because it does not fit on one')]);
    const [short, tall] = [await box(page, 'ir-stack', 0), await box(page, 'ir-stack', 1)];
    const line = await box(page, 'ir-row', 0);
    expect(short.width).toBeLessThan(80);
    expect(short.x + short.width).toBeCloseTo(line.x + line.width, 0);
    expect(tall.height).toBeGreaterThan(short.height * 1.5);
    expect(tall.width).toBeLessThanOrEqual(line.width);
    expect(parseFloat(await style(page, 'ir-stack', 'border-top-left-radius'))).toBeGreaterThan(0);
    await page.close();
  });
});

describe('words between two lines', () => {
  const line = { use: 'divider' };

  test('a row with grow ends gives both lines the same room, one line however narrow', async () => {
    const page = await open([row([line, words('or continue with'), line], { grow: 'ends', narrow: 'keep' })]);
    const [before, said, after] = [await box(page, 'ir-divider', 0), await box(page, 'ir-text'), await box(page, 'ir-divider', 1)];
    expect(before.width).toBeGreaterThan(40);
    expect(before.width).toBeCloseTo(after.width, 0);
    expect(said.x).toBeGreaterThanOrEqual(before.x + before.width);
    expect(after.x).toBeGreaterThanOrEqual(said.x + said.width);
    expect(said.height).toBeLessThan(30);
    await page.close();
  });
});

describe('a link among words', () => {
  test('rich text in a centred stack is centred, its full stop after the last link', async () => {
    const value = [{ parts: [{ text: 'By signing in you agree to our ' }, { text: 'Terms', link: '/terms' }, { text: ' and ' }, { text: 'Privacy Policy', link: '/privacy' }, { text: '.' }] }];
    const page = await open([stack([{ use: 'rich-text', props: { value } }], { align: 'center' })]);
    expect(await style(page, 'ir-rich-text p', 'text-align')).toBe('center');
    expect(await page.locator('ir-rich-text p').textContent()).toBe('By signing in you agree to our Terms and Privacy Policy.');
    await page.close();
  });
});

describe('a file button', () => {
  const file = { use: 'file-field', props: { field: 'photo', name: 'photo', drawn: 'button', emphasis: 'secondary' }, text: { button: 'Upload a picture' } };

  test('looks like a button, is named by its words, and opens the chooser by pointer and keys', async () => {
    const page = await open([file]);
    const input = page.getByRole('button', { name: 'Upload a picture' });
    expect(await input.getAttribute('type')).toBe('file');
    const [target, face] = [await box(page, 'ir-file-field input'), await box(page, 'ir-file-field [data-ir-file-face]')];
    expect(face.width).toBeLessThan(300);
    expect(target).toEqual(face);
    for (const press of [() => page.mouse.click(face.x + 4, face.y + face.height / 2), () => input.press('Enter')]) {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), press()]);
      expect(chooser.isMultiple()).toBe(false);
    }
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    expect(await style(page, 'ir-file-field input', 'outline-style')).toBe('solid');
    await page.close();
  });

  test('shows the name of the file chosen', async () => {
    const page = await open([file]);
    await page.locator('ir-file-field input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from('x') });
    expect(await page.locator('ir-file-field').innerText()).toContain('me.png');
    await page.close();
  });
});

describe('a control that cannot be used', () => {
  test('a slider keeps its value under a pointer and the keys, and says why', async () => {
    const page = await open([
      { use: 'field-label', props: { for: 'volume' }, text: { text: 'Volume' } },
      { use: 'slider', props: { field: 'volume', name: 'volume', value: 40, disabled: true }, text: { reason: 'Muted by the host' } },
    ]);
    const slider = page.getByRole('slider', { name: 'Volume' });
    expect(await slider.getAttribute('aria-disabled')).toBe('true');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('End');
    const at = await box(page, 'ir-slider input');
    await page.mouse.click(at.x + at.width - 4, at.y + at.height / 2);
    await page.mouse.move(at.x + at.width * 0.4, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width, at.y + at.height / 2, { steps: 5 });
    await page.mouse.up();
    expect(await slider.inputValue()).toBe('40');
    expect(await page.locator('ir-slider [data-ir-reason]').textContent()).toBe('Muted by the host');
    await page.close();
  });

  test('a disclosure does not open, stays in the Tab order, and says why', async () => {
    const page = await open([{ use: 'disclosure', props: { disabled: true }, text: { summary: 'Advanced', reason: 'Ask an owner' }, slots: { body: [words('Hidden words')] } }]);
    const summary = page.locator('ir-disclosure summary');
    await summary.click({ force: true });
    await summary.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    expect(await page.locator('ir-disclosure details').getAttribute('open')).toBeNull();
    expect(await summary.getAttribute('aria-disabled')).toBe('true');
    const reason = page.locator('ir-disclosure [data-ir-reason]');
    expect(await reason.isVisible()).toBe(true);
    expect(await summary.getAttribute('aria-describedby')).toBe(await reason.getAttribute('id'));
    await page.close();
  });

  test('a field for a one-time code asks the browser for it', async () => {
    const page = await open([{ use: 'text-field', props: { name: 'code', autocomplete: 'one-time-code' }, text: { label: 'Code' } }]);
    expect(await page.locator('ir-text-field input').getAttribute('autocomplete')).toBe('one-time-code');
    await page.close();
  });

  test('a read-only text field takes focus and no typing', async () => {
    const page = await open([{ use: 'text-field', props: { name: 'key', value: 'abc', readonly: true }, text: { label: 'Key' } }]);
    const field = page.getByRole('textbox', { name: 'Key' });
    await field.focus();
    await page.keyboard.type('xyz');
    expect(await field.inputValue()).toBe('abc');
    expect(await field.getAttribute('readonly')).not.toBeNull();
    await page.$eval('ir-text-field', element => element.removeAttribute('readonly'));
    await field.press('End');
    await page.keyboard.type('d');
    expect(await field.inputValue()).toBe('abcd');
    await page.close();
  });
});
