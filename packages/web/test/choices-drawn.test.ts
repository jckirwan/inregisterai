import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Page } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Switches, ticks, sliders and colour controls as Chromium draws them, through `drawPage` with `ir-atoms.css`, as a site does. */

const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'choices-drawn-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', '--splitting', `--outdir=${out}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('.js')) return new Response(Bun.file(join(out, pathname)), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Choices</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/entry.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 60_000);

async function open(composition: unknown[], cards: unknown[] = []): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 700, height: 600 } });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(([one, others]) => (Reflect.get(window, 'mountPage') as (card: unknown, cards: unknown) => void)(one, others), [{ name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition }, cards] as const);
  return page;
}

describe('words inside a switch track', () => {
  test('stand inside the track, beside the knob, off and on', async () => {
    const one = (name: string, checked: boolean) => ({ use: 'switch', props: { name, checked }, text: { label: 'Alerts', checkedwords: 'Enabled', uncheckedwords: 'Disabled' } });
    const page = await open([one('a', false), { use: 'row', slots: { items: [one('b', true)] } }]);
    const seen = await page.locator('ir-switch').evaluateAll(all =>
      all.map(each => {
        const track = each.querySelector('input')!.getBoundingClientRect();
        const words = [...each.querySelectorAll('[data-ir-trackwords]')].filter(word => getComputedStyle(word).display !== 'none');
        const box = words[0]!.getBoundingClientRect();
        return { said: words.map(word => word.textContent), inside: box.left >= track.left && box.right <= track.right && box.top >= track.top - 1 && box.bottom <= track.bottom + 1, tall: track.height };
      }),
    );
    expect(seen).toEqual([
      { said: ['Disabled'], inside: true, tall: expect.any(Number) },
      { said: ['Enabled'], inside: true, tall: expect.any(Number) },
    ]);
    await page.close();
  });
});

describe('a choice that is off and has no box (a chip, a card, a swatch, a symbol, a segment)', () => {
  test('is dashed and in the disabled colour, and an enabled one is not', async () => {
    const box = (name: string, props: Record<string, unknown>) => ({ use: 'checkbox', props: { name, ...props }, text: { label: name, ...(props['disabled'] === true ? { reason: 'Not now' } : {}) } });
    const page = await open([
      box('on', { look: 'chip' }),
      { use: 'row', slots: { items: [box('chip', { look: 'chip', disabled: true, checked: true })] } },
      box('card', { look: 'card', disabled: true }),
      box('star', { markicon: 'star', disabled: true }),
      box('swatch', { look: 'swatch', disabled: true }),
    ]);
    const edges = await page.locator('ir-checkbox label').evaluateAll(all => all.map(label => {
      const style = getComputedStyle(label);
      return [style.borderTopStyle === 'dashed' || style.outlineStyle === 'dashed', style.cursor];
    }));
    expect(edges).toEqual([[false, 'pointer'], [true, 'not-allowed'], [true, 'not-allowed'], [true, 'not-allowed'], [true, 'not-allowed']]);
    await page.close();
  });

  test('in a row of segments that is off, the row says why', async () => {
    const one = (value: string) => ({ use: 'radio', props: { name: 'seg', value }, text: { label: value } });
    const page = await open([{ use: 'row', props: { look: 'segments', disabled: true }, text: { reason: 'Locked for now' }, slots: { items: [one('Day'), one('Week')] } }]);
    await page.getByText('Locked for now').waitFor({ state: 'visible', timeout: 3000 });
    expect(await page.locator('ir-radio label').first().evaluate(label => getComputedStyle(label).borderTopStyle)).toBe('dashed');
    await page.close();
  });
});

test('a wrong set of drawn radios with nothing chosen draws none as chosen', async () => {
  const one = (value: string) => ({ use: 'radio', props: { name: 'set', value, drawn: true, field: 'set' }, text: { label: value } });
  const page = await open([
    { use: 'field-group', props: { field: 'set', required: true }, text: { legend: 'Pick' }, slots: { body: [one('a'), one('b')] } },
    { use: 'field-error', props: { for: 'set' }, text: { text: 'Pick one' } },
  ]);
  await page.locator('input[aria-invalid="true"]').first().waitFor();
  const fills = await page.locator('input').evaluateAll(all => all.map(input => getComputedStyle(input).backgroundColor === getComputedStyle(input).borderTopColor));
  expect(fills).toEqual([false, false]);
  await page.close();
});

test('a colour chip has an alert only where it has words for a bad colour', async () => {
  const chip = (text: Record<string, string>, value = '#336699') => ({ use: 'colour-area', props: { shape: 'chip', value }, text });
  const page = await open([chip({ label: 'Blue' }), chip({ label: '', badwords: 'Not a colour' }, 'nope')]);
  await page.getByText('Not a colour').waitFor();
  expect(await page.getByRole('alert').allTextContents()).toEqual(['Not a colour']);
  await page.close();
});

test('a ring, a square, a strip and a dial face keep their size in a row and in an aligned stack', async () => {
  const beside = { use: 'text', text: { text: 'beside' } };
  const row = (one: unknown) => ({ use: 'row', slots: { items: [one, beside] } });
  const aligned = (one: unknown) => ({ use: 'stack', props: { align: 'center' }, slots: { items: [one] } });
  const parts = [
    { use: 'colour-area', props: { shape: 'ring', value: '#336699' }, text: { label: 'Hue' } },
    { use: 'colour-area', props: { value: '#336699' }, text: { label: 'Shade' } },
    { use: 'colour-area', props: { shape: 'strip', value: '#336699' }, text: { label: 'Strength' } },
    { use: 'dial', props: { name: 'h', field: 'h', min: 1, max: 12, look: 'clock' }, text: { label: 'Hour' } },
    { use: 'dial', props: { name: 'm', field: 'm', min: 1, max: 12, look: 'clock', width: 'full' }, text: { label: 'Minute' } },
  ];
  const page = await open(parts.flatMap(one => [row(one), aligned(one)]));
  const widths = await page.locator('[data-ir-dial], [data-ir-area], [data-ir-strip]').evaluateAll(all => all.map(one => Math.round(one.getBoundingClientRect().width)));
  expect(widths.length).toBe(10);
  expect(widths.filter(width => width < 160)).toEqual([]);
  await page.close();
});

test('a chosen symbol stands where the empty one stood', async () => {
  const star = (value: string, checked: boolean) => ({ use: 'radio', props: { name: 'stars', value, checked, markicon: 'star', upto: true }, text: { label: value } });
  const page = await open([{ use: 'row', slots: { items: [star('1', false), star('2', true), star('3', false)] } }]);
  const tops = await page.locator('[data-ir-boxicon] svg:visible').evaluateAll(all => all.map(one => Math.round(one.getBoundingClientRect().top * 10)));
  expect(tops.length).toBe(3);
  expect(new Set(tops).size).toBe(1);
  await page.close();
});

test('a rating that clears goes back to none by a press or Space on the chosen star, and its empty stars take a tone', async () => {
  const star = (value: string) => ({ use: 'radio', props: { name: 'stars', value, field: `s${value}`, markicon: 'star', upto: true, clears: true, tone: 'accent', emptytone: 'muted', labelunseen: true, ...(value === '2' ? { checked: true } : {}) }, text: { label: `${value} stars` } });
  const page = await open([{ use: 'row', slots: { items: ['1', '2', '3'].map(star) } }]);
  await page.evaluate(() => {
    Reflect.set(window, 'said', []);
    document.addEventListener('change', event => void (event instanceof CustomEvent && (Reflect.get(window, 'said') as unknown[]).push((event.detail as { value: string }).value)), true);
  });
  const on = async () => {
    await page.waitForTimeout(60);
    return page.locator('ir-radio input').evaluateAll(all => all.filter(one => (one as HTMLInputElement).checked).map(one => (one as HTMLInputElement).value));
  };
  const press = (value: string) => page.locator(`ir-radio[value="${value}"] label`).click();
  const colour = (value: string, state: string) => page.locator(`ir-radio[value="${value}"] [data-ir-when-mark="${state}"]`).evaluate(one => getComputedStyle(one).color);
  expect(new Set([await colour('1', 'on'), await colour('3', 'off'), await colour('3', 'on')]).size).toBe(2);
  await press('2');
  expect(await on()).toEqual([]);
  await press('3');
  expect(await on()).toEqual(['3']);
  // The arrows choose as they move, and let nothing go.
  await page.keyboard.press('ArrowLeft');
  expect(await on()).toEqual(['2']);
  await page.keyboard.press('Space');
  expect(await on()).toEqual([]);
  expect(await page.evaluate(() => Reflect.get(window, 'said'))).toEqual(['', '3', '2', '']);
  await page.close();
});

test('what is in the content of a checkbox card stands in the card, above the words, and pressing it ticks', async () => {
  const page = await open([{ use: 'checkbox', props: { name: 'plan', look: 'card' }, text: { label: 'Large' }, slots: { content: [{ use: 'text', text: { text: 'Ten people' } }] } }]);
  const [held, words] = [await page.getByText('Ten people').boundingBox(), await page.getByText('Large').boundingBox()];
  expect(held!.y).toBeLessThan(words!.y);
  await page.getByText('Ten people').click();
  expect(await page.getByRole('checkbox', { name: 'Large' }).isChecked()).toBe(true);
  await page.close();
});

test('a pressed word button is filled in its tone, and in a row of segments each takes the row\'s', async () => {
  const toggle = (label: string, props: Record<string, unknown>) => ({ use: 'toggle-button', props: { pressed: true, ...props }, text: { label } });
  const page = await open([
    toggle('Plain', {}),
    toggle('Toned', { chosentone: 'success' }),
    { use: 'row', props: { look: 'segments', chosentone: 'success' }, slots: { items: [toggle('Left', { mark: 'none' })] } },
  ]);
  const fills = await page.getByRole('button').evaluateAll(all => all.map(one => getComputedStyle(one).backgroundColor));
  expect(fills[1]).not.toBe(fills[0]);
  expect(fills[2]).toBe(fills[1]!);
  await page.getByRole('button', { name: 'Toned' }).click();
  expect(await page.getByRole('button', { name: 'Toned' }).evaluate(one => getComputedStyle(one).backgroundColor)).not.toBe(fills[1]);
  await page.close();
});

test('a colour chip may be the whole of a button or of a swatch, with a ring and a tick once chosen', async () => {
  const chip = (props: Record<string, unknown> = {}) => ({ use: 'colour-area', props: { shape: 'chip', value: '#336699', ...props }, text: { label: '' } });
  const page = await open([
    { use: 'button', text: { label: 'Open colours' }, slots: { picture: [chip({ controlsize: 'small', round: 'card' })] } },
    { use: 'row', slots: { items: [{ use: 'checkbox', props: { name: 'blue', look: 'swatch' }, text: { label: 'Blue' }, slots: { content: [chip()] } }] } },
  ]);
  const button = page.getByRole('button', { name: 'Open colours' });
  await button.focus();
  expect(await button.evaluate(one => one === document.activeElement)).toBe(true);
  expect(await button.locator('[data-ir-chip]').evaluate(one => getComputedStyle(one).borderRadius)).not.toBe('396px');
  const tick = page.locator('ir-checkbox [data-ir-picktick]');
  expect(await tick.isVisible()).toBe(false);
  await page.getByRole('checkbox', { name: 'Blue' }).press('Space');
  expect(await tick.isVisible()).toBe(true);
  await page.close();
});

test('a colour area sends its colour and its numbers with a form, and an upright strip goes up', async () => {
  const area = (props: Record<string, unknown>, label: string) => ({ use: 'colour-area', props: { value: '#33669980', ...props }, text: { label } });
  const page = await open([
    {
      use: 'form',
      slots: {
        body: [
          area({ name: 'whole', format: 'hexa', xname: 'across', yname: 'up' }, 'Shade'),
          area({ shape: 'strip', channel: 'alpha', xname: 'opacity', showvalue: true }, 'Opacity'),
          area({ shape: 'strip', upright: true, xname: 'hue', showvalue: true }, 'Hue'),
          area({ name: 'off', disabled: true }, 'Off'),
        ],
      },
    },
  ]);
  const sent = () => page.locator('form').evaluate(form => Object.fromEntries(new FormData(form as HTMLFormElement)));
  expect(await sent()).toEqual({ whole: '#33669980', across: '67', up: '60', opacity: '50', hue: '210' });
  await page.getByRole('slider', { name: 'Opacity' }).press('ArrowRight');
  await page.getByRole('slider', { name: 'Hue' }).press('ArrowUp');
  expect(await sent()).toMatchObject({ opacity: '51', hue: '211' });
  expect(await page.getByText('51%').isVisible()).toBe(true);
  const strip = (await page.locator('[data-ir-upright]').boundingBox())!;
  expect(strip.height).toBeGreaterThan(strip.width * 2);
  await page.mouse.click(strip.x + strip.width / 2, strip.y + strip.height * 0.25);
  expect((await sent())['hue']).toBe('270');
  await page.locator('form').evaluate(form => (form as HTMLFormElement).reset());
  await page.waitForFunction(() => new FormData(document.querySelector('form')!).get('opacity') === '50');
  await page.close();
});

test('Shift with an arrow moves a slider ten steps, or its bigstep', async () => {
  const slider = (name: string, props: Record<string, unknown>) => [
    { use: 'field-label', props: { for: name }, text: { text: name } },
    { use: 'slider', props: { name, field: name, value: 50, ...props } },
  ];
  const page = await open([...slider('plain', {}), ...slider('fine', { step: 0.5 }), ...slider('big', { bigstep: 25 })]);
  const read = async (name: string) => {
    await page.getByRole('slider', { name }).press('Shift+ArrowRight');
    return page.getByRole('slider', { name }).inputValue();
  };
  expect([await read('plain'), await read('fine'), await read('big')]).toEqual(['60', '55', '75']);
  await page.close();
});

test('typed colour fields hold one colour between them, whole and channel by channel, and put back what is no colour', async () => {
  const entry = (extra: Record<string, unknown> = {}) => ({
    behaviours: [{ use: 'colour-entry', with: { colour: { $bind: 'local.c' }, ...extra } }],
    on: { colour: [{ set: { 'local.c': { $bind: 'event.value' } } }] },
  });
  const field = (use: string, name: string, extra: Record<string, unknown>, props: Record<string, unknown> = {}) => ({ use, props: { name, field: name, ...props }, text: { label: name }, ...entry(extra) });
  const picker = {
    name: 'typed-colour',
    level: 'block',
    kind: 'composition',
    purpose: 't',
    local: { c: { shape: 'string', start: '#336699' } },
    composition: [field('text-field', 'Hex', {}), field('number-field', 'Red', { channel: 'red' }, { min: 0, max: 255 }), field('number-field', 'Opacity', { channel: 'alpha', format: 'hexa' }, { min: 0, max: 100 })],
  };
  const page = await open([{ use: 'form', slots: { body: [{ use: 'typed-colour' }] } }], [picker]);
  const sent = () => page.locator('form').evaluate(form => Object.values(Object.fromEntries(new FormData(form as HTMLFormElement))));
  const [hex, red, opacity] = [page.getByRole('textbox', { name: 'Hex' }), page.getByRole('spinbutton', { name: 'Red' }), page.getByRole('spinbutton', { name: 'Opacity' })];
  expect(await sent()).toEqual(['#336699', '51', '100']);
  await hex.press('ArrowUp');
  expect(await sent()).toEqual(['#33669a', '51', '100']);
  await hex.fill('abc');
  await hex.press('Tab');
  expect(await sent()).toEqual(['#aabbcc', '170', '100']);
  await hex.fill('#zz');
  await hex.press('Tab');
  expect(await sent()).toEqual(['#aabbcc', '170', '100']);
  await red.fill('10');
  await red.press('Tab');
  await opacity.fill('40');
  await opacity.press('Tab');
  expect(await sent()).toEqual(['#0abbcc', '10', '40']);
  await page.close();
});

test('a ring writes the value in its words, and words at its marks inside it', async () => {
  const page = await open([
    { use: 'dial', props: { name: 'a', field: 'a', value: 90, min: 0, max: 360, showvalue: true, marks: [{ value: 0, label: 'North' }, { value: 90, label: 'East' }] }, text: { label: 'Bearing', valuewords: '{value} degrees' } },
  ]);
  expect(await page.getByRole('slider', { name: 'Bearing' }).getAttribute('aria-valuetext')).toBe('90 degrees, East');
  expect(await page.locator('[data-ir-middle]').textContent()).toBe('90 degrees');
  const face = (await page.locator('[data-ir-dial]').boundingBox())!;
  for (const word of ['North', 'East']) {
    const box = (await page.getByText(word, { exact: true }).boundingBox())!;
    expect(box.x > face.x && box.y > face.y && box.x + box.width < face.x + face.width && box.y + box.height < face.y + face.height).toBe(true);
  }
  const thumb = (await page.locator('[data-ir-thumb]').boundingBox())!;
  const east = (await page.getByText('East', { exact: true }).boundingBox())!;
  expect(east.x + east.width).toBeLessThanOrEqual(thumb.x);
  await page.close();
});

test('one box stands for the boxes of a part of the page, wherever each is placed in it', async () => {
  const box = (name: string, props: Record<string, unknown> = {}) => ({ use: 'checkbox', props: { name, ...props }, text: { label: name, ...(props['disabled'] === true ? { reason: 'No' } : {}) } });
  const page = await open([
    { ...box('All'), behaviours: [{ use: 'tick-all', with: { over: { $bind: 'handle.days' } } }] },
    { use: 'stack', handle: 'days', slots: { items: [{ use: 'row', slots: { items: [box('Mon', { checked: true }), box('Tue')] } }, { use: 'card', slots: { body: [box('Wed'), box('Off', { disabled: true })] } }] } },
  ]);
  const ticked = () => page.getByRole('checkbox').evaluateAll(all => all.map(one => ((one as HTMLInputElement).indeterminate ? 'mixed' : (one as HTMLInputElement).checked)));
  const settles = async (wanted: readonly unknown[]) => {
    await page.waitForTimeout(50);
    expect(await ticked()).toEqual([...wanted] as Awaited<ReturnType<typeof ticked>>);
  };
  await settles(['mixed', true, false, false, false]);
  await page.getByRole('checkbox', { name: 'All' }).press('Space');
  await settles([true, true, true, true, false]);
  await page.getByRole('checkbox', { name: 'Tue' }).press('Space');
  await settles(['mixed', true, false, true, false]);
  await page.getByRole('checkbox', { name: 'All' }).press('Space');
  await page.getByRole('checkbox', { name: 'All' }).press('Space');
  await settles([false, false, false, false, false]);
  await page.close();
});

test('a button picks a colour from the screen, and is not drawn where the browser cannot', async () => {
  const pick = { use: 'button', text: { label: 'Pick from screen' }, behaviours: [{ use: 'pick-screen-colour' }], on: { colour: [{ set: { 'local.c': { $bind: 'event.value' } } }] } };
  const card = { name: 'dropper', level: 'block', kind: 'composition', purpose: 't', local: { c: { shape: 'string', start: '#000000' } }, composition: [pick, { use: 'text', text: { text: { $bind: 'local.c' } } }] };
  for (const has of [true, false]) {
    const page = await browser.newPage();
    // The browser's picker takes the whole screen, so a stand-in answers for it.
    await page.addInitScript(there => {
      if (there) Reflect.set(window, 'EyeDropper', class { open = () => Promise.resolve({ sRGBHex: '#123456' }); });
      else Reflect.deleteProperty(window, 'EyeDropper');
    }, has);
    await page.goto(`http://localhost:${server.port}/`);
    await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
    await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown, cards: unknown) => void)({ name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition: [{ use: 'dropper' }] }, [one]), card);
    const button = page.getByRole('button', { name: 'Pick from screen' });
    if (has) {
      await button.press('Enter');
      await page.getByText('#123456').waitFor();
    } else expect(await button.count()).toBe(0);
    await page.close();
  }
});

test('the three recipes of these behaviours draw and work from their own cards', async () => {
  const entries = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition')).entries;
  const cards = ['all-ticks', 'colour-fields', 'screen-colour'].map(name => entries[name]);
  const words = { hex: 'Hex', red: 'Red', green: 'Green', blue: 'Blue', opacity: 'Opacity' };
  const page = await open(
    [
      { use: 'colour-fields', props: { name: 'paint' }, text: words },
      { use: 'all-ticks', props: { name: 'all' }, text: { label: 'All' }, slots: { boxes: [{ use: 'checkbox', props: { name: 'a' }, text: { label: 'A' } }] } },
      { use: 'screen-colour', text: { label: 'Pick' } },
    ],
    cards,
  );
  await page.getByRole('textbox', { name: 'Hex' }).fill('#102030');
  await page.getByRole('textbox', { name: 'Hex' }).press('Tab');
  await page.waitForTimeout(50);
  expect(await Promise.all(['Red', 'Green', 'Blue', 'Opacity'].map(name => page.getByRole('spinbutton', { name }).inputValue()))).toEqual(['16', '32', '48', '100']);
  await page.getByRole('checkbox', { name: 'All' }).press('Space');
  await page.waitForTimeout(50);
  expect(await page.getByRole('checkbox', { name: 'A', exact: true }).isChecked()).toBe(true);
  await page.close();
});
