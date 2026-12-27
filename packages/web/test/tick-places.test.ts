import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '../../../tools/browser/playwright.ts';
import type { Browser, Locator, Page } from 'playwright';
import { fillOptional, loadDefinition, writtenSettings } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/**
 * A toned checkbox, radio and switch in every place they can stand (issue 375), read from the pixels Chromium draws: the filled
 * part at 3 to 1 on what is behind it, and the mark or knob at 3 to 1 on the filled part. Each brand is one the check accepts.
 */

const ROOT = join(import.meta.dir, '..', '..', '..');
/** Settings that make every place its own colour: a picked card with words of its own, and a wash from one colour to another. */
const HARD: Record<string, Record<string, string>> = {
  a: { '--chosen-surface': '#111a33', '--chosen-text': '#ffffff', '--wash-action': '#123a63', '--wash-action-text': '#ffffff', '--wash-action-end': '#3d1a4a', '--wash-action-direction': 'to right' },
  b: {},
  c: {},
};
/** The brands as they are, and brand a with those settings. Each is drawn as brand a. */
const SHEETS = { a: ['a', {}], b: ['b', {}], c: ['c', {}], hard: ['a', HARD['a']!] } as const;

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
const sites = new Map<string, Definition>();

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'tick-places-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms };
  for (const [name, [brand, settings]] of Object.entries(SHEETS)) {
    const site = structuredClone(definition) as Definition & { brands: Record<string, Record<string, string>>; filled: Record<string, string[]> };
    const full = fillOptional({ ...writtenSettings(site.brands[brand]!, site.filled?.[brand]), ...settings }, site.sharedTokens, site.optionalSettings);
    site.brands['a'] = full.tokens;
    site.filled['a'] = full.filled;
    sites.set(name, site);
    sheets[`/${name}.css`] = brandStylesheet(site);
  }
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Ticks</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/${url.searchParams.get('brand')}.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

type Node = { use: string; props?: Record<string, unknown>; text?: Record<string, string>; slots?: Record<string, Node[]> };
const KINDS = ['box', 'drawn', 'radio', 'switch'] as const;
/** A checkbox of each make, a drawn radio and a switch, on, each named by its place and kind. */
const ticks = (place: string, tone: string, on = true): Node[] =>
  KINDS.map(kind => ({
    use: kind === 'box' || kind === 'drawn' ? 'checkbox' : kind,
    props: { checked: on, tone, ...(kind === 'drawn' || kind === 'radio' ? { drawn: true } : {}), ...(kind === 'radio' ? { name: `${place}-${tone}-${on}` } : {}) },
    text: { label: `${place} ${kind}` },
  }));
const stack = (props: Record<string, unknown>, items: Node[]): Node => ({ use: 'stack', props, slots: { items } });
const places = (tone: string): Node[] => [
  stack({}, ticks('page', tone)),
  { use: 'card', slots: { body: ticks('card', tone) } },
  { use: 'card', props: { picked: true }, slots: { body: ticks('picked', tone) } },
  stack({ surface: 'inverse', padding: '4' }, ticks('inverse', tone)),
  stack({ look: 'side', surface: 'inverse' }, ticks('side', tone)),
  // One row the width of the page, so the ticks stand at the start, between and the far end of the wash.
  stack({ wash: 'action', padding: '4' }, [{ use: 'row', props: { spread: 'between' }, slots: { items: ticks('wash', tone) } }]),
  { use: 'tag', props: { fill: 'data-3' }, text: { label: 'Fill' }, slots: { end: ticks('fill', tone) } },
  stack({ wash: 'muted', padding: '4' }, ticks('pale', tone)),
  stack({ wash: 'scrim', padding: '4' }, ticks('scrim', tone)),
  { use: 'band', props: { tone: 'inverse' }, slots: { body: ticks('band', tone) } },
];
const PLACES = ['page', 'card', 'picked', 'inverse', 'side', 'wash', 'fill', 'pale', 'scrim', 'band'] as const;

async function open(brand: string, composition: Node[]): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  await page.evaluate(one => (Reflect.get(window, 'mountPage') as (card: unknown) => void)(one), { name: 't', level: 'page', kind: 'composition', purpose: 't', route: '/t', composition });
  return page;
}

/**
 * The colours of one control from its pixels. `fill` is what the brand's tone is drawn as, `behind` is the pixel just outside
 * the control, and `mark` is the colour inside it furthest from the fill: a tick, a dot or a knob.
 */
async function read(page: Page, control: Locator): Promise<{ behind: number; mark: number; fill: string }> {
  await control.scrollIntoViewIfNeeded();
  const box = (await control.boundingBox())!;
  const round = { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: Math.ceil(box.width) + 8, height: Math.ceil(box.height) + 8 };
  const picture = (await page.screenshot({ clip: round })).toString('base64');
  return await control.evaluate(async (element, [data, width, height]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const at = (x: number, y: number): number[] => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)];
    const light = ([r, g, b]: number[]): number => [r!, g!, b!].map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const contrast = (x: number[], y: number[]): number => (Math.max(light(x), light(y)) + 0.05) / (Math.min(light(x), light(y)) + 0.05);
    const isSwitch = element.getAttribute('role') === 'switch';
    // The tone as the browser resolves it on this control.
    const probe = document.createElement('canvas').getContext('2d')!;
    const style = getComputedStyle(element);
    probe.fillStyle = isSwitch ? getComputedStyle(element, '::before').backgroundColor : style.appearance === 'none' ? style.backgroundColor : style.accentColor;
    probe.fillRect(0, 0, 1, 1);
    const asked = [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    const inner: number[][] = [];
    for (let x = 4; x < width - 4; x += 1) for (let y = 4; y < height - 4; y += 1) inner.push(at(x, y));
    // Under a pointer Chromium shades its own box, so the fill is the commonest colour on screen near the one asked for.
    const counted = new Map<string, number>();
    for (const one of inner) if (one.every((v, i) => Math.abs(v - asked[i]!) <= 72)) counted.set(`${one}`, (counted.get(`${one}`) ?? 0) + 1);
    const [seen, times] = [...counted].sort((x, y) => y[1] - x[1])[0] ?? ['', 0];
    if (times < 12) return { behind: 0, mark: 0, fill: `not drawn in ${asked}` };
    const tone = seen.split(',').map(Number);
    // A mark or a knob is inside: the middle of a box, or the end of a track. Its own pixels, away from the corners.
    const size = Math.min(width, height) - 8;
    const [cx, cy] = isSwitch ? [width - 4 - size / 2, height / 2] : [width / 2, height / 2];
    let mark = 1;
    for (let x = Math.round(cx - size * 0.3); x < cx + size * 0.3; x += 1) for (let y = Math.round(cy - size * 0.3); y < cy + size * 0.3; y += 1) mark = Math.max(mark, contrast(at(x, y), tone));
    return { behind: contrast(tone, at(1, Math.round(height / 2))), mark, fill: `${tone}` };
  }, [picture, round.width, round.height] as const);
}

const control = (page: Page, place: string, kind: (typeof KINDS)[number]) => page.getByRole(kind === 'switch' ? 'switch' : kind === 'radio' ? 'radio' : 'checkbox', { name: `${place} ${kind}`, exact: true });

/** The pairs under 3 to 1, one line each, so a failure says which place, make and brand. */
async function under(page: Page, label: string, place: string, hover = false): Promise<string[]> {
  const found: string[] = [];
  for (const kind of KINDS) {
    const one = control(page, place, kind);
    if (hover) await one.hover();
    const got = await read(page, one);
    if (got.behind < 3 || got.mark < 3) found.push(`${label} ${place} ${kind}${hover ? ' under a pointer' : ''}: behind ${got.behind.toFixed(2)}, mark ${got.mark.toFixed(2)}, fill ${got.fill}`);
  }
  return found;
}

/** What the check refuses of this tone in these places of this brand. */
function refusals(brand: string, tone: string): string[] {
  const site = structuredClone(sites.get(brand)!);
  // The sample's more contrast sides ask more of a tone than the 3 to 1 this measures (0130).
  const sides = { ...site.sides };
  delete sides['more-contrast'];
  delete sides['dark.more-contrast'];
  const page = { name: 'ticks-page', file: 'pages/ticks-page.json', level: 'page', kind: 'composition', purpose: 'Ticks in every place.', route: '/ticks', composition: places(tone) };
  Object.assign(site.entries, { 'ticks-page': page });
  Object.assign(site, { sides });
  const setting = tone.startsWith('data') ? `--${tone}` : `--color-${tone}`;
  const found = check(site).filter(one => (one.code === 'IR505' && one.message.includes('in a tone') && one.where.startsWith(`brands/a.css: ${setting} `)) || (one.code === 'IR513' && one.message.includes(`"${tone}"`)));
  return found.map(one => `${one.code} ${one.where}: ${one.message}`);
}
/** The place each refused surface is in. A surface not listed here fails the test: every refusal must be one of these. */
const REFUSED_PLACE: Record<string, (typeof PLACES)[number]> = { '--data-3': 'fill', '--wash-muted': 'pale', '--chosen-surface': 'picked', '--pick-surface': 'picked' };
/** The places the check keeps a tone out of in a brand. */
const refused = (brand: string, tone: string): string[] => refusals(brand, tone).map(one => REFUSED_PLACE[one.split(' on ')[1]!.split(':')[0]!] ?? one);
/** What the check refuses in these brands, so a new refusal or a lost one is seen. */
const REFUSED: Record<string, string[]> = Object.fromEntries(Object.keys(SHEETS).flatMap(brand => ['danger', 'data-1'].map(tone => [`${brand} ${tone}`, ['fill']])));

describe('a toned tick in every place it can stand', () => {
  for (const brand of Object.keys(SHEETS)) {
    for (const tone of ['danger', 'data-1']) {
      test(`${tone} in brand ${brand}: 3 to 1 wherever the check accepts it`, async () => {
        const out = refused(brand, tone);
        expect(out).toEqual(REFUSED[`${brand} ${tone}`] ?? []);
        const drawn = PLACES.filter(place => !out.includes(place));
        const page = await open(brand, places(tone));
        const found: string[] = [];
        for (const place of drawn) found.push(...(await under(page, brand, place)));
        for (const place of drawn.filter(one => ['page', 'picked', 'inverse', 'wash', 'scrim', 'band'].includes(one))) found.push(...(await under(page, brand, place, true)));
        expect(found).toEqual([]);
        await page.close();
      }, 60_000);
    }
  }

  // The disabled grey is near 3 to 1 on the page, so the check keeps it off some pale fills. In a dark area and a picked card
  // with words of its own it is drawn as those words.
  test('the disabled grey in a dark area or a picked card', async () => {
    const dark = ['picked', 'inverse', 'side', 'wash', 'scrim', 'band'] as const;
    for (const brand of Object.keys(SHEETS)) {
      const page = await open(brand, places('disabled'));
      const found: string[] = [];
      for (const place of dark) found.push(...(await under(page, brand, place)));
      expect(found).toEqual([]);
      await page.close();
    }
  }, 60_000);

  test('off, a toned tick is drawn as one with no tone', async () => {
    const composition = (tone: string | undefined) => [stack({}, ticks('page', tone ?? '', false))];
    for (const brand of ['a', 'hard']) {
      const [toned, plain] = [await open(brand, composition('danger')), await open(brand, composition(undefined))];
      for (const kind of KINDS) {
        const shot = async (page: Page) => (await control(page, 'page', kind).screenshot()).toString('base64');
        expect([brand, kind, (await shot(toned)) === (await shot(plain))]).toEqual([brand, kind, true]);
      }
      await toned.close();
      await plain.close();
    }
  });
});
