/**
 * `bun run parity`: measures each recipe again beside the library component it matches, and fails when a figure in a
 * `recipe.json` is not what is measured (docs/recipes.md).
 *
 *   bun run parity                    every page
 *   bun run parity --only mui-chip    one page
 *   bun run parity --write            writes the figures and the pictures into the recipes
 *   bun run parity --pin             takes shadcn/ui as it is now, and writes its hashes
 *   bun run parity --serve           opens both sides of every page, to look at
 *   bun run parity --again            uses the libraries and the release an earlier run left in tools/parity/out/
 *
 * Both sides are drawn in Chromium, in a page of their own, with the same words. The figures are the ones CI's machine gives:
 * another system draws letters a little otherwise. So they are written from what CI kept (`tools/parity/out/measured/`), with
 * `--from <folder>`, and a run elsewhere is for looking at one page.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import type { Browser, Page } from 'playwright';
import { chromium } from '../browser/playwright.ts';
import { behaviourDifferences, moved, settled, visualDifference } from './compare.ts';
import type { Figures, Picture, Step } from './compare.ts';
import { walk } from './keys.ts';
import { bundle, getKit, hasKit } from './kit.ts';
import type { Kit } from './kit.ts';
import { oursHtml, writeOurs } from './ours.ts';
import { PAIRS } from './pairs.ts';
import type { Pair } from './pairs.ts';
import { hashOf } from './pinned.ts';
import { inside, partsOf } from './served.ts';

const ROOT = resolve(import.meta.dir, '..', '..');
const OUT = join(import.meta.dir, 'out');
const RECIPES = join(ROOT, 'recipes');
const MEASURED = join(OUT, 'measured');
const SIDES = ['reference', 'inregisterai'] as const;
type Side = (typeof SIDES)[number];

interface Match {
  readonly page?: string;
  parity: Figures | null;
  readonly screenshots?: Readonly<Record<Side, string>>;
}
interface Recipe {
  readonly matches: Match[];
  parity: { readonly visual: number; readonly behaviourDiffs: number } | null;
}

const given = (name: string): string | undefined => {
  const at = process.argv.indexOf(name);
  return at === -1 ? undefined : process.argv[at + 1];
};

function ran(command: readonly string[]): void {
  const done = Bun.spawnSync([...command], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (done.exitCode === 0) return;
  console.error(`${command.join(' ')} failed.\n${done.stdout.toString()}${done.stderr.toString()}`);
  process.exit(1);
}

/** Everything both sides need, on disk: the libraries, the release, our definition, and the script of the library's side. */
async function prepare(again: boolean, pin: boolean): Promise<Kit> {
  const kitFolder = join(OUT, 'kit');
  const release = join(OUT, 'release');
  const kept = join(OUT, 'kit.json');
  const kit = again && hasKit(kitFolder) && existsSync(kept) ? (JSON.parse(readFileSync(kept, 'utf8')) as Kit) : await getKit(kitFolder, pin);
  writeFileSync(kept, JSON.stringify(kit));
  // What is written here is always this checkout's, also when the libraries are an earlier run's.
  cpSync(join(import.meta.dir, 'reference'), join(kitFolder, 'src', 'reference'), { recursive: true });
  cpSync(join(import.meta.dir, 'pairs.ts'), join(kitFolder, 'src', 'pairs.ts'));
  rmSync(join(OUT, 'reference'), { recursive: true, force: true });
  for (const library of ['shadcn', 'mui']) bundle(kitFolder, library, join(OUT, 'reference'));

  if (!(again && existsSync(release))) ran(['bun', 'run', 'release', release]);
  rmSync(join(OUT, 'definition'), { recursive: true, force: true });
  writeOurs(join(OUT, 'definition'), release, RECIPES, join(ROOT, 'definition', 'assets', 'material.json'));
  ran(['node', join(release, 'cli.mjs'), 'check', join(OUT, 'definition')]);
  ran(['node', join(release, 'cli.mjs'), 'generate', join(OUT, 'definition'), join(OUT, 'generated'), '--files', join(OUT, 'public')]);
  return kit;
}

const FONTS = ['@fontsource-variable/geist/index.css', '@fontsource/roboto/400.css', '@fontsource/roboto/500.css', '@fontsource/roboto/700.css'];

function serve(kit: Kit): { readonly address: string; stop(): Promise<void> } {
  const packages = join(kit.folder, 'node_modules');
  const fonts = FONTS.map(file => readFileSync(join(packages, file), 'utf8').replaceAll('url(./files/', `url(/packages/${file.replace(/[^/]+$/, '')}files/`)).join('\n');
  const folders: Readonly<Record<string, string>> = { packages, release: join(OUT, 'release'), generated: join(OUT, 'generated'), script: join(OUT, 'reference'), assets: join(OUT, 'public', 'assets') };
  const html = (body: string): Response => new Response(body, { headers: { 'content-type': 'text/html' } });
  const css = (body: string): Response => new Response(body, { headers: { 'content-type': 'text/css' } });
  const server = Bun.serve({
    // This machine only: the folders hold packages and fetched code.
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      const parts = partsOf(new URL(request.url).pathname);
      if (parts === null) return new Response('', { status: 404 });
      const [first = '', ...rest] = parts;
      if (first === 'fonts.css') return css(fonts);
      if (first === 'reference.css') return css(kit.stylesheet);
      const pair = PAIRS[rest[0] ?? ''];
      if (first === 'inregisterai' && pair !== undefined) return html(oursHtml(rest[0] ?? '', pair));
      if (first === 'reference' && pair !== undefined) {
        const sheet = pair.library === 'shadcn' ? '<link rel="stylesheet" href="/reference.css">' : '';
        return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${rest[0]}</title><link rel="stylesheet" href="/fonts.css">${sheet}</head><body style="margin:0"><main style="padding:24px;font-family:${pair.library === 'shadcn' ? "'Geist Variable'" : 'Roboto'},sans-serif"><div id="pane"></div></main><script type="module" src="/script/${pair.library === 'shadcn' ? 'shadcn' : 'mui'}-entry.js"></script></body></html>`);
      }
      const folder = Object.hasOwn(folders, first) ? folders[first] : undefined;
      const target = folder === undefined ? null : inside(folder, rest);
      const file = target === null ? null : Bun.file(target);
      return file !== null && (await file.exists()) ? new Response(file) : new Response('', { status: 404 });
    },
  });
  return { address: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}

const picture = (png: Uint8Array): Picture => PNG.sync.read(Buffer.from(png));

/** Opens one side of a page and waits until it is drawn. A page that raises an error is not measured. */
async function opened(browser: Browser, address: string, name: string, side: Side): Promise<{ readonly page: Page; readonly errors: string[] }> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: 'light' });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${address}/${side}/${name}`);
  await page.waitForFunction(() => (document.getElementById('pane')?.childElementCount ?? 0) > 0, undefined, { timeout: 15_000 }).catch(() => errors.push('nothing was drawn'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return { page, errors };
}

/**
 * Chromium may redraw only the part of a tile that changed, over what was there. With that on, about 1 load in 40 of some of
 * our pages came out up to 1 level of 255 otherwise; with it off, none did. So small a change can still put a faint column
 * over the limit of what counts as drawn, which moves the whole picture by a pixel (#533). So each tile is drawn whole.
 */
const STEADY = ['--disable-partial-raster'];

interface Side1 {
  readonly closed: Uint8Array;
  readonly open?: Uint8Array;
  readonly steps: readonly Step[];
}

/** One look at one side of a page, in pages of its own. */
async function look(browser: Browser, address: string, name: string, pair: Pair, which: Side): Promise<Side1> {
  const { page, errors } = await opened(browser, address, name, which);
  const shoot = async (): Promise<Uint8Array> => page.screenshot({ animations: 'disabled', caret: 'hide' });
  const closed = await shoot();
  let open: Uint8Array | undefined;
  if (pair.opens !== undefined) {
    const opener = page.locator('#pane button, #pane [role=combobox]').first();
    if (pair.opens === 'hover') await opener.hover();
    else await opener.click();
    await page.waitForTimeout(1200);
    open = await shoot();
  }
  await page.context().close();
  const fresh = await opened(browser, address, name, which);
  const steps = await walk(fresh.page, pair.press);
  await fresh.page.context().close();
  const wrong = [...errors, ...fresh.errors];
  if (wrong.length > 0) throw new Error(`${name}, ${which}: ${[...new Set(wrong)].join(' | ')}`);
  return { closed, ...(open === undefined ? {} : { open }), steps };
}

/** One side of a page, once two looks in a row saw the same: every pixel, and every role after every key. */
async function side(browser: Browser, address: string, name: string, pair: Pair, which: Side): Promise<Side1> {
  let looks = 0;
  const seen = await settled(`${name}, ${which}`, () => {
    looks += 1;
    return look(browser, address, name, pair, which);
  }, one => JSON.stringify([hashOf(one.closed), one.open === undefined ? null : hashOf(one.open), one.steps]));
  if (looks > 2) console.log(`${name}, ${which}: held still after ${looks} looks`);
  return seen;
}

/** A small picture for a recipe: what is drawn with a little room round it, at most 480 wide. The browser writes the WebP. */
async function small(browser: Browser, png: Uint8Array): Promise<Uint8Array> {
  const page = await browser.newPage();
  const url = await page.evaluate(async (source: string) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const draw = (width: number, height: number, ...from: [number, number, number, number]): HTMLCanvasElement => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(image, ...from, 0, 0, width, height);
      return canvas;
    };
    const whole = draw(image.width, image.height, 0, 0, image.width, image.height).getContext('2d')?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray();
    let [left, top, right, bottom] = [image.width, image.height, 0, 0];
    for (let y = 0; y < image.height; y += 1) for (let x = 0; x < image.width; x += 1) {
      const at = (y * image.width + x) * 4;
      if ((whole[at] ?? 255) > 250 && (whole[at + 1] ?? 255) > 250 && (whole[at + 2] ?? 255) > 250) continue;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    }
    left = Math.max(0, left - 8);
    top = Math.max(0, top - 8);
    const width = Math.min(image.width, right + 9) - left;
    const height = Math.min(image.height, bottom + 9) - top;
    const scale = Math.min(1, 480 / width);
    return draw(Math.round(width * scale), Math.round(height * scale), left, top, width, height).toDataURL('image/webp', 0.85);
  }, `data:image/png;base64,${Buffer.from(png).toString('base64')}`);
  await page.close();
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

/** `pictures` holds the hash of each picture, so two runs can be told apart to the pixel. */
type Report = Record<string, Figures & { readonly differences: readonly string[]; readonly pictures: readonly string[] }>;

async function measure(names: readonly string[], kit: Kit): Promise<{ readonly report: Report; readonly failed: string[] }> {
  rmSync(MEASURED, { recursive: true, force: true });
  mkdirSync(MEASURED, { recursive: true });
  const site = serve(kit);
  const browser = await chromium.launch({ args: STEADY });
  const report: Report = {};
  const failed: string[] = [];
  try {
    const left = [...names];
    const next = async (): Promise<void> => {
      const name = left.shift();
      if (name === undefined) return;
      const pair = PAIRS[name] as Pair;
      try {
        const theirs = await side(browser, site.address, name, pair, 'reference');
        const ours = await side(browser, site.address, name, pair, 'inregisterai');
        const differences = behaviourDifferences(theirs.steps, ours.steps);
        report[name] = {
          visual: visualDifference(picture(theirs.closed), picture(ours.closed)),
          ...(theirs.open === undefined || ours.open === undefined ? {} : { visualOpen: visualDifference(picture(theirs.open), picture(ours.open)) }),
          behaviourDiffs: differences.length,
          differences,
          pictures: [theirs.closed, ours.closed, theirs.open, ours.open].flatMap(seen => (seen === undefined ? [] : [hashOf(seen).slice(0, 16)])),
        };
        for (const [which, seen] of [['reference', theirs], ['inregisterai', ours]] as const) {
          // The thing open says more than the button that opens it.
          writeFileSync(join(MEASURED, `${name}-${which}.webp`), await small(browser, seen.open ?? seen.closed));
        }
        console.log(`${name}: ${report[name]?.visual}% apart${report[name]?.visualOpen === undefined ? '' : `, ${report[name]?.visualOpen}% open`}, ${differences.length} behaviour differences`);
      } catch (problem) {
        failed.push(problem instanceof Error ? problem.message : String(problem));
        console.log(`not measured: ${failed.at(-1)}`);
      }
      return next();
    };
    // A few at a time: each page has a context of its own, and a starved browser would draw late.
    await Promise.all(Array.from({ length: Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2))) }, next));
  } finally {
    await browser.close();
    await site.stop();
  }
  const inOrder = Object.fromEntries(names.flatMap(name => (report[name] === undefined ? [] : [[name, report[name]]])));
  writeFileSync(join(MEASURED, 'report.json'), `${JSON.stringify(inOrder, null, 2)}\n`);
  return { report: inOrder, failed };
}

/** Every recipe that has a match with a page here, with the file it is in. */
function recipes(): { readonly name: string; readonly file: string; readonly recipe: Recipe }[] {
  return readdirSync(RECIPES).map(name => ({ name, file: join(RECIPES, name, 'recipe.json') })).filter(({ file }) => existsSync(file)).map(one => ({ ...one, recipe: JSON.parse(readFileSync(one.file, 'utf8')) as Recipe })).filter(({ recipe }) => recipe.matches.some(match => match.page !== undefined));
}

const figures = ({ visual, visualOpen, behaviourDiffs }: Figures): Figures => ({ visual, ...(visualOpen === undefined ? {} : { visualOpen }), behaviourDiffs });

function write(report: Report, from: string): void {
  for (const { name, file, recipe } of recipes()) {
    let wrote = false;
    for (const match of recipe.matches) {
      const seen = match.page === undefined ? undefined : report[match.page];
      if (seen === undefined) continue;
      match.parity = figures(seen);
      wrote = true;
      for (const which of SIDES) {
        const picture = match.screenshots?.[which];
        if (picture === undefined) continue;
        if (!/^shots\/[\w-]+\.webp$/.test(picture)) throw new Error(`${name} names a picture that is not in its shots folder: ${picture}`);
        mkdirSync(join(RECIPES, name, 'shots'), { recursive: true });
        cpSync(join(from, `${match.page}-${which}.webp`), join(RECIPES, name, picture));
      }
    }
    if (!wrote) continue;
    const measured = recipe.matches.flatMap(match => (match.parity === null ? [] : [match.parity]));
    recipe.parity = { visual: Math.max(...measured.map(one => one.visual)), behaviourDiffs: Math.max(...measured.map(one => one.behaviourDiffs)) };
    writeFileSync(file, `${JSON.stringify(recipe, null, 2)}\n`);
    console.log(`Wrote recipes/${name}/recipe.json`);
  }
}

const from = given('--from');
if (from !== undefined) {
  const folder = resolve(from);
  write(JSON.parse(readFileSync(join(folder, 'report.json'), 'utf8')) as Report, folder);
  process.exit(0);
}

const only = given('--only');
const names = Object.keys(PAIRS).filter(name => only === undefined || name === only);
if (names.length === 0) throw new Error(`There is no page called "${only}". The pages are in tools/parity/pairs.ts.`);
mkdirSync(OUT, { recursive: true });
const kit = await prepare(process.argv.includes('--again'), process.argv.includes('--pin'));
if (process.argv.includes('--serve')) {
  const { address } = serve(kit);
  console.log(`Each page is at ${address}/reference/<page> and ${address}/inregisterai/<page>, until this is stopped.`);
  await new Promise(() => {});
}
const { report, failed } = await measure(names, kit);
if (process.argv.includes('--write')) write(report, MEASURED);

const problems = failed.map(problem => `not measured: ${problem}`);
for (const { name, recipe } of recipes()) {
  for (const match of recipe.matches) {
    const seen = match.page === undefined ? undefined : report[match.page];
    if (seen === undefined || match.page === undefined) continue;
    const found = match.parity === null ? ['the recipe has no figure for it'] : moved(match.parity, seen);
    for (const line of found) problems.push(`recipes/${name}, ${match.page}: ${line}`);
  }
}
for (const problem of problems) console.error(`FAIL ${problem}`);
if (problems.length > 0) {
  console.error(`\n${problems.length} ${problems.length === 1 ? 'figure is' : 'figures are'} not what the recipes say. If the change is meant, take the "parity" artifact of this run and write it with: bun run parity --from <folder>`);
  process.exit(1);
}
console.log(`\n${Object.keys(report).length} pages measured, and every figure in the recipes holds.`);
