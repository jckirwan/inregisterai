/**
 * Loads each route of a running site in Chromium at each width, takes a full-page screenshot, and reads its sections,
 * styles, fonts and hover and focus looks. The only file of this package that drives a browser.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { collectPage, readTarget, STATE_PROPERTIES } from './page.ts';
import type { Box, PageCapture, Target } from './page.ts';
import type { StateLook } from './styles.ts';

export interface CaptureOptions {
  readonly url: string;
  readonly routes: readonly string[];
  readonly widths: readonly number[];
  /** Folder the screenshots are written to. */
  readonly screens: string;
  /** How many links, buttons and cards of each look to read hover and focus for, per page. Default 4. */
  readonly targetsPerKind?: number;
  /** The height of the window. A full-page screenshot is taken whatever it is. Default 900. */
  readonly height?: number;
}

export interface PageRecord {
  readonly route: string;
  readonly width: number;
  readonly screenshot: string;
  readonly page: PageCapture;
}

export interface BrowserCapture {
  readonly pages: readonly PageRecord[];
  readonly states: readonly StateLook[];
  readonly fontsLoaded: ReadonlySet<string>;
}

/** A file name for a route: `/` is `home`, `/about/team` is `about--team`. Stable, so two runs name their screenshots alike. */
export function routeSlug(route: string): string {
  const slug = route
    .replace(/[?#].*$/, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\//g, '--')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .toLowerCase();
  return slug === '' ? 'home' : slug;
}

const NO_MOTION = '*, *::before, *::after { transition-duration: 0s !important; transition-delay: 0s !important; animation-duration: 0s !important; animation-delay: 0s !important; }';

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // Walk down the page so anything that loads as it comes into view is drawn, then back to the top.
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
}

/**
 * What changed from rest. A change nobody can see is left out: an outline colour while no outline is drawn, an edge
 * colour while the edge is 0px, and an underline colour while there is no underline. Each of those follows the words'
 * colour by default, so it would only repeat that change.
 */
export function changes(before: Record<string, string>, after: Record<string, string>): Record<string, [string, string]> {
  const out: Record<string, [string, string]> = {};
  const unseen = (p: string): boolean =>
    (p.startsWith('outline-') && before['outline-style'] === 'none' && after['outline-style'] === 'none') ||
    (p === 'border-top-color' && parseFloat(before['border-top-width'] ?? '0') === 0 && parseFloat(after['border-top-width'] ?? '0') === 0) ||
    (p === 'text-decoration-color' && before['text-decoration-line'] === 'none' && after['text-decoration-line'] === 'none');
  for (const [p, v] of Object.entries(before)) if (after[p] !== undefined && after[p] !== v && !unseen(p)) out[p] = [v, after[p] as string];
  return out;
}

async function stateOf(page: Page, target: Target): Promise<{ hover: Record<string, [string, string]>; focus?: Record<string, [string, string]> } | undefined> {
  const props = [...STATE_PROPERTIES];
  const locator = page.locator(`[data-capture-target="${target.id}"]`).first();
  const rest = await page.evaluate(readTarget, { id: target.id, properties: props });
  if (rest === undefined) return undefined;
  let hover: Record<string, [string, string]> = {};
  try {
    await locator.hover({ timeout: 2000 });
    const over = await page.evaluate(readTarget, { id: target.id, properties: props });
    if (over !== undefined) hover = changes(rest, over);
  } catch {
    // Covered by something else, or gone: no hover look is read.
  }
  await page.mouse.move(0, 0);
  if (!target.focusable) return { hover };
  let focus: Record<string, [string, string]> = {};
  try {
    // A key press first, so the browser treats the focus as from the keyboard and :focus-visible applies.
    await page.keyboard.press('Shift');
    await locator.focus({ timeout: 2000 });
    const focused = await page.evaluate(readTarget, { id: target.id, properties: props });
    if (focused !== undefined) focus = changes(rest, focused);
    await locator.evaluate(el => (el as HTMLElement).blur());
  } catch {
    // Not focusable after all.
  }
  return { hover, focus };
}

/**
 * The most common colour inside each box and in a thin ring round it, read from a screenshot. Runs in the page just read,
 * on an offscreen canvas, so it changes nothing on the page and needs no image library. Undefined for a box off the screenshot.
 */
export function samplePixels(args: { data: string; boxes: readonly Box[] }): Promise<({ inside: string; around: string } | undefined)[]> {
  return (async () => {
    // Decoded as a bitmap on an offscreen canvas, which does not wait for the page to be drawn.
    const bytes = Uint8Array.from(atob(args.data), c => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = new OffscreenCanvas(image.width, image.height);
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (g === null) return args.boxes.map(() => undefined);
    g.drawImage(image, 0, 0);
    const W = canvas.width;
    const H = canvas.height;
    const mode = (rects: { x: number; y: number; w: number; h: number }[]): string | undefined => {
      const counts = new Map<number, number>();
      for (const r of rects) {
        const x = Math.max(0, Math.floor(r.x));
        const y = Math.max(0, Math.floor(r.y));
        const w = Math.min(W, Math.floor(r.x + r.w)) - x;
        const h = Math.min(H, Math.floor(r.y + r.h)) - y;
        if (w <= 0 || h <= 0) continue;
        const d = g.getImageData(x, y, w, h).data;
        for (let i = 0; i < d.length; i += 4) {
          const key = ((d[i] as number) << 16) | ((d[i + 1] as number) << 8) | (d[i + 2] as number);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
      const top = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
      return top === undefined ? undefined : `#${top[0].toString(16).padStart(6, '0')}`;
    };
    return args.boxes.map(b => {
      if (b.width < 2 || b.height < 2 || b.x >= W || b.y >= H) return undefined;
      const inset = Math.min(3, Math.floor(Math.min(b.width, b.height) / 4));
      const inside = mode([{ x: b.x + inset, y: b.y + inset, w: b.width - 2 * inset, h: b.height - 2 * inset }]);
      const gap = 2;
      const ring = 4;
      const around = mode([
        { x: b.x - gap - ring, y: b.y - gap - ring, w: b.width + 2 * (gap + ring), h: ring },
        { x: b.x - gap - ring, y: b.y + b.height + gap, w: b.width + 2 * (gap + ring), h: ring },
        { x: b.x - gap - ring, y: b.y - gap, w: ring, h: b.height + 2 * gap },
        { x: b.x + b.width + gap, y: b.y - gap, w: ring, h: b.height + 2 * gap },
      ]);
      return inside === undefined || around === undefined ? undefined : { inside, around };
    });
  })();
}

export async function captureInBrowser(options: CaptureOptions): Promise<BrowserCapture> {
  mkdirSync(options.screens, { recursive: true });
  const browser = await chromium.launch();
  const pages: PageRecord[] = [];
  const states: StateLook[] = [];
  const fontsLoaded = new Set<string>();
  try {
    for (const width of options.widths) {
      const context = await browser.newContext({ viewport: { width, height: options.height ?? 900 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      for (const route of options.routes) {
        const address = new URL(route, options.url).toString();
        const response = await page.goto(address, { waitUntil: 'load', timeout: 30000 });
        if (response !== null && response.status() >= 400) throw new Error(`${address} answered ${response.status()}.`);
        await settle(page);
        const screenshot = join(options.screens, `${routeSlug(route)}-${width}.png`);
        await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
        const read = await page.evaluate(collectPage, { targetsPerKind: options.targetsPerKind ?? 4 });
        // The screenshot's evidence is a help, not a need: a sample that fails or takes too long is left out.
        let timer: ReturnType<typeof setTimeout> | undefined;
        const samples =
          read.buttons.length === 0
            ? []
            : await Promise.race([
                page.evaluate(samplePixels, { data: readFileSync(screenshot).toString('base64'), boxes: read.buttons.map(b => b.box) }).catch(() => []),
                new Promise<[]>(done => {
                  timer = setTimeout(() => done([]), 15000);
                }),
              ]);
        clearTimeout(timer);
        const captured: PageCapture = { ...read, buttons: read.buttons.map((b, i) => (samples[i] === undefined ? b : { ...b, pixels: samples[i] })) };
        for (const f of captured.fontsLoaded) fontsLoaded.add(f);
        await page.addStyleTag({ content: NO_MOTION });
        for (const target of captured.targets) {
          const look = await stateOf(page, target);
          if (look === undefined) continue;
          const hasFocus = look.focus !== undefined && Object.keys(look.focus).length > 0;
          if (Object.keys(look.hover).length === 0 && !hasFocus) continue;
          states.push({ route, width, kind: target.kind, selector: target.selector, hover: look.hover, ...(look.focus === undefined ? {} : { focus: look.focus }) });
        }
        pages.push({ route, width, screenshot, page: captured });
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  return { pages, states, fontsLoaded };
}
