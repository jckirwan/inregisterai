/**
 * Loads each route of a running site in Chromium at each width, takes a full-page screenshot, and reads its sections,
 * styles, fonts and hover and focus looks. The only file of this package that drives a browser.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { collectPage, readTarget, STATE_PROPERTIES } from './page.ts';
import type { PageCapture, Target } from './page.ts';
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
        const captured = await page.evaluate(collectPage, { targetsPerKind: options.targetsPerKind ?? 4 });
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
