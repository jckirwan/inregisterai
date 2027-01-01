/**
 * The page side of `bun run live-site`: loads a site that follows its registry over `/live` in Chromium, and fails on
 * anything a visitor would see go wrong. Used against the site built here, and against the deployed site with `--url`.
 *
 * A page fails on:
 * - a page error (an error nothing caught), such as a value drawn as a definition that is not one;
 * - a console error;
 * - its main content going empty after first paint, and staying empty for more than a moment;
 * - with `askedOnce`, a request a page makes twice while it loads, the same address and the same body (0148).
 *
 * A page the host's bot protection challenged, in place of serving it, is not failed: it is a warning, and the page is
 * skipped (see challenge.ts).
 *
 * With `poke`, the registry's socket is passed through Playwright, and the page is handed values a registry can send but
 * the site must never draw: one for a key the page never followed, and one for each `changed:` key just after the page
 * stops following it. That last one is the race that blanked the site once: the page lets go of a key, and the registry
 * delivers one last value for it before it hears.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page, WebSocketRoute } from 'playwright';
import { CHALLENGE_PATH, MITIGATED_HEADER, isChallenge, judgePage } from './challenge.ts';
import type { Seen } from './challenge.ts';

/** How long the main content may stay empty, such as while the next page loads, before it counts as blank. */
const BLANK_FOR = 1_500;
/** How long to wait for first paint, and for the registry's first values. Nothing waits longer. */
const FIRST_WAIT = 30_000;
/** How long a page the host challenged may take to draw all the same. A challenge that is not passed at once never is. */
const CHALLENGED_WAIT = 5_000;
/** The keys the site follows from the start: what the definition holds, what the brands' stylesheet holds, and its first part. */
const FIRST_KEYS = ['index', 'brands:index', 'brands:part:head'] as const;
/** A key no site follows. A value for it must be ignored. */
const UNKNOWN_KEY = 'changed:live-site.never-followed';

export interface SiteOptions {
  /** The site's address, such as http://localhost:4300 or https://www.inregisterai.dev. */
  readonly base: string;
  /** The routes to load, from the definition's pages. */
  readonly routes: readonly string[];
  /** Hand the page values for keys it does not follow (see the note at the top). */
  readonly poke: boolean;
  /** Fail when a page asks the same thing twice as it loads. Off for a deployed site, whose data may change meanwhile. */
  readonly askedOnce?: boolean;
  /** Fail when the registry's first values do not arrive. Off for a deployed site, where only a warning is given. */
  readonly needLive: boolean;
  /** How long to stay on each page in the walk between pages, in milliseconds. */
  readonly stay: number;
  /**
   * The secret for a host's automation bypass, such as Vercel's "Protection Bypass for Automation". A host's bot
   * protection can refuse a headless browser from a cloud runner. The secret goes only to the site's own address,
   * never to the registry or any other host.
   */
  readonly bypass?: string | undefined;
  /** Called on each page of the walk, such as to make the registry signal that a call's data changed. */
  readonly onRoute?: (route: string) => Promise<void>;
  readonly log: (line: string) => void;
}

/** The routes of the definition's pages, read from the files, so this needs nothing generated. */
export function pageRoutes(definitionDir: string): string[] {
  const folder = join(definitionDir, 'pages');
  const routes = readdirSync(folder)
    .filter(file => file.endsWith('.json'))
    .map(file => (JSON.parse(readFileSync(join(folder, file), 'utf8')) as { route?: unknown }).route)
    .filter((route): route is string => typeof route === 'string');
  return [...new Set(routes)].sort();
}

/** What one page saw. */
interface Watch {
  /** Everything the page saw that could fail it, judged once the page is done (challenge.ts). */
  readonly seen: Seen[];
  /** Keys the registry sent, and how many times. */
  readonly heard: Map<string, number>;
  /** `changed:` keys followed and dropped. */
  readonly followed: Set<string>;
  readonly dropped: Set<string>;
  /** Each request the page's code made, by its method, address and body, and how many times. */
  readonly asked: Map<string, number>;
  pokes: number;
}

/**
 * Runs in the page before the app. Watches the app's root: once it has drawn something, it must keep something drawn.
 * A blank that lasts longer than BLANK_FOR is written down with the address it happened on.
 */
const blankWatch = (blankFor: number): void => {
  // The driver runs this in every frame. The sandboxed frame of an `ir-embed` may run no script, so each tick of the timer below
  // would be a console error there that no visitor sees.
  if (window !== window.top) return;
  const seen = { painted: false, hadMain: false, blankSince: 0, blanks: [] as string[], removed: 0, removedAt: [] as string[] };
  Reflect.set(window, '__liveSite', seen);
  // Every node taken out of the app's root while the page loads (issue 184). A page drawn once takes none out: one taken out
  // and put back is a page drawn twice. A part that waits for a call and gives way to its data takes its busy part out.
  new MutationObserver(records => {
    const root = document.getElementById('root');
    for (const record of records) {
      if (root === null || record.removedNodes.length === 0 || !root.contains(record.target)) continue;
      seen.removed += record.removedNodes.length;
      const name = (node: Node): string => (node instanceof Element ? node.localName : node.nodeName.toLowerCase());
      for (const node of record.removedNodes) if (seen.removedAt.length < 8) seen.removedAt.push(`${name(record.target)} < ${name(node)}`);
    }
  }).observe(document, { childList: true, subtree: true });
  const look = (): void => {
    const root = document.getElementById('root');
    const main = root?.querySelector('main');
    const text = (root?.textContent ?? '').trim();
    const filled = root !== null && text !== '' && (!seen.hadMain || (main !== null && main !== undefined && (main.textContent ?? '').trim() !== ''));
    if (filled) {
      if (!seen.painted) {
        seen.painted = true;
        seen.hadMain = main !== null && main !== undefined;
      }
      seen.blankSince = 0;
      return;
    }
    if (!seen.painted) return;
    const now = performance.now();
    if (seen.blankSince === 0) seen.blankSince = now;
    else if (now - seen.blankSince > blankFor) {
      seen.blanks.push(`${location.pathname} went blank after first paint`);
      seen.blankSince = now;
    }
  };
  setInterval(look, 50);
};

const blankState = (page: Page): Promise<{ painted: boolean; blanks: string[] }> =>
  page.evaluate(() => {
    const seen = Reflect.get(window, '__liveSite') as { painted: boolean; blankSince: number; blanks: string[] } | undefined;
    const blanks = [...(seen?.blanks ?? [])];
    // Blank now, even for less than BLANK_FOR, is blank at the end: nothing more will be drawn.
    if (seen !== undefined && seen.painted && seen.blankSince !== 0 && blanks.length === 0) blanks.push(`${location.pathname} is blank at the end`);
    return { painted: seen?.painted ?? false, blanks };
  });

/** A message as the registry's socket sends one. */
const stateMessage = (key: string, value: string): string => JSON.stringify({ v: 1, type: 'state', key, version: 1_000_000, value });

/** Opens a page with every watch in place. */
async function openPage(browser: Browser, options: SiteOptions, label: string): Promise<{ page: Page; watch: Watch; toPage: () => WebSocketRoute | undefined; close: () => Promise<void> }> {
  const context = await browser.newContext();
  if (options.bypass !== undefined && options.bypass !== '') {
    const secret = options.bypass;
    const origin = new URL(options.base).origin;
    await context.route(
      request => new URL(request).origin === origin,
      route => route.continue({ headers: { ...route.request().headers(), 'x-vercel-protection-bypass': secret, 'x-vercel-set-bypass-cookie': 'true' } }),
    );
  }
  const page = await context.newPage();
  const watch: Watch = { seen: [], heard: new Map(), followed: new Set(), dropped: new Set(), asked: new Map(), pokes: 0 };
  const where = (): string => `${label} (${new URL(page.url() || options.base).pathname})`;
  page.on('pageerror', error => watch.seen.push({ kind: 'page-error', text: `${where()}: page error: ${error.message}` }));
  // A console error for a refused file does not say which file. This does, so a failure can be traced.
  page.on('response', response => {
    const mitigated = response.headers()[MITIGATED_HEADER];
    // A response the host marks as mitigated is kept whatever its status, so the page can be judged as challenged.
    if (response.status() >= 400 || mitigated !== undefined) {
      watch.seen.push({ kind: 'response', text: `${where()}: ${response.status()} ${response.statusText()} from ${response.url()}`, status: response.status(), url: response.url(), mitigated });
    }
  });
  page.on('request', request => {
    if (['fetch', 'xhr'].includes(request.resourceType())) {
      const what = `${request.method()} ${request.url()} ${request.postData() ?? ''}`.trim();
      watch.asked.set(what, (watch.asked.get(what) ?? 0) + 1);
    }
    // The host asking for a challenge marks the page as challenged even if no response to it is seen. Alone it fails nothing.
    if (new URL(request.url()).pathname === CHALLENGE_PATH) watch.seen.push({ kind: 'response', text: `${where()}: the host asked for a challenge at ${request.url()}`, status: 0, url: request.url() });
  });
  page.on('requestfailed', request => watch.seen.push({ kind: 'request-failed', text: `${where()}: ${request.url()} failed: ${request.failure()?.errorText ?? 'no reason given'}`, url: request.url() }));
  page.on('console', message => {
    if (message.type() === 'error') watch.seen.push({ kind: 'console-error', text: `${where()}: console error: ${message.text()}`, message: message.text() });
  });
  await page.addInitScript(blankWatch, BLANK_FOR);
  const hear = (text: string): void => {
    try {
      const message = JSON.parse(text) as { type?: unknown; key?: unknown };
      if (message.type === 'state' && typeof message.key === 'string') watch.heard.set(message.key, (watch.heard.get(message.key) ?? 0) + 1);
    } catch {
      // Not a message of the protocol: nothing to count.
    }
  };
  let socket: WebSocketRoute | undefined;
  if (options.poke) {
    await page.routeWebSocket(/\/live$/, ws => {
      socket = ws;
      const server = ws.connectToServer();
      ws.onMessage(message => {
        server.send(message);
        if (typeof message !== 'string') return;
        try {
          const sent = JSON.parse(message) as { type?: unknown; keys?: unknown };
          const keys = Array.isArray(sent.keys) ? sent.keys.filter((key): key is string => typeof key === 'string' && key.startsWith('changed:')) : [];
          if (sent.type === 'subscribe') for (const key of keys) watch.followed.add(key);
          if (sent.type === 'unsubscribe') {
            for (const key of keys) {
              watch.dropped.add(key);
              // The race: the page has let go, but the registry's last value for the key is already on its way.
              ws.send(stateMessage(key, '0'));
              watch.pokes += 1;
            }
          }
        } catch {
          // Not a message of the protocol: passed on as it is.
        }
      });
      server.onMessage(message => {
        ws.send(message);
        if (typeof message === 'string') hear(message);
      });
    });
  } else {
    page.on('websocket', ws => {
      if (!ws.url().endsWith('/live')) return;
      ws.on('framereceived', frame => {
        if (typeof frame.payload === 'string') hear(frame.payload);
      });
    });
  }
  return { page, watch, toPage: () => socket, close: () => context.close() };
}

/** Waits for first paint and the registry's first values. Every wait has a time limit, and says what it waited for. */
async function settle(page: Page, watch: Watch, options: SiteOptions, label: string): Promise<void> {
  const wait = watch.seen.some(isChallenge) ? CHALLENGED_WAIT : FIRST_WAIT;
  try {
    await page.waitForFunction(() => (Reflect.get(window, '__liveSite') as { painted?: boolean } | undefined)?.painted === true, undefined, { timeout: wait });
  } catch {
    watch.seen.push({ kind: 'nothing-drawn', text: `${label}: nothing was drawn within ${wait / 1000} seconds` });
    return;
  }
  const deadline = Date.now() + FIRST_WAIT;
  while (Date.now() < deadline && !FIRST_KEYS.every(key => watch.heard.has(key))) await page.waitForTimeout(100);
  const missing = FIRST_KEYS.filter(key => !watch.heard.has(key));
  if (missing.length === 0) return;
  const said = `${label}: the registry did not send ${missing.join(', ')} within ${FIRST_WAIT / 1000} seconds`;
  if (options.needLive) watch.seen.push({ kind: 'other', text: said });
  else options.log(`warning: ${said}`);
}

async function finish(page: Page, watch: Watch, label: string): Promise<void> {
  const state = await blankState(page).catch(() => ({ painted: true, blanks: ['the page could not be read at the end'] }));
  watch.seen.push(...state.blanks.map(blank => ({ kind: 'blank' as const, text: `${label}: ${blank}` })));
}

/** What the watch comes to: lines that fail it, pages the host challenged (warnings), and how many pages were opened. */
export interface SiteResult {
  readonly failures: readonly string[];
  readonly challenged: readonly string[];
  readonly pages: number;
}

/**
 * Loads every route on its own, then walks between them in one page, as a visitor would. Returns what went wrong, one
 * line each, and the pages the host challenged. No failures is a pass.
 */
export async function checkSite(browser: Browser, options: SiteOptions): Promise<SiteResult> {
  const failures: string[] = [];
  const challenged: string[] = [];
  let pages = 0;
  let asked = 0;
  const stats = { heard: new Map<string, number>(), followed: new Set<string>(), dropped: new Set<string>(), pokes: 0 };
  const gather = (watch: Watch, label: string): void => {
    const judged = judgePage(label, watch.seen);
    failures.push(...judged.failures);
    if (judged.challenged !== undefined) {
      challenged.push(judged.challenged);
      options.log(`warning: ${judged.challenged}`);
    }
    pages += 1;
    for (const [key, count] of watch.heard) stats.heard.set(key, (stats.heard.get(key) ?? 0) + count);
    for (const key of watch.followed) stats.followed.add(key);
    for (const key of watch.dropped) stats.dropped.add(key);
    stats.pokes += watch.pokes;
  };

  // 1. Each route, loaded on its own: the first paint, then the registry's first values on top of it.
  for (const route of options.routes) {
    const label = `load ${route}`;
    const { page, watch, toPage, close } = await openPage(browser, options, label);
    try {
      await page.goto(new URL(route, options.base).href, { waitUntil: 'load', timeout: FIRST_WAIT });
      await settle(page, watch, options, label);
      const loaded = await page.evaluate(() => Reflect.get(window, '__liveSite') as { removed: number; removedAt: string[] } | undefined);
      options.log(`${label}: ${loaded?.removed ?? 0} nodes taken out of the page while it loaded${(loaded?.removed ?? 0) > 0 ? ` (${loaded?.removedAt.join(', ')})` : ''}`);
      const socket = toPage();
      if (socket !== undefined) {
        socket.send(stateMessage(UNKNOWN_KEY, '0'));
        watch.pokes += 1;
      }
      await page.waitForTimeout(options.stay);
      await finish(page, watch, label);
      // Nothing said that any data changed, so whatever was asked again was asked for nothing.
      if (options.askedOnce === true) for (const [what, times] of watch.asked) if (times > 1) watch.seen.push({ kind: 'other', text: `${label}: asked ${times} times while it loaded, and once is enough: ${what}` });
      asked += watch.asked.size;
    } catch (problem) {
      watch.seen.push({ kind: 'other', text: `${label}: ${problem instanceof Error ? problem.message.split('\n')[0] : String(problem)}` });
    } finally {
      gather(watch, label);
      await close();
    }
    options.log(`${label}: done`);
  }

  if (options.askedOnce === true) {
    options.log(`Requests the pages made as they loaded: ${asked} different ones.`);
    if (asked === 0) failures.push('No page asked for any data as it loaded, so nothing says that each is asked once.');
  }

  // 2. One page, walking between every route and back, so `changed:` keys are followed and dropped as data comes and goes.
  const label = 'walk';
  const { page, watch, close } = await openPage(browser, options, label);
  try {
    await page.goto(new URL('/', options.base).href, { waitUntil: 'load', timeout: FIRST_WAIT });
    await settle(page, watch, options, label);
    for (const route of [...options.routes, ...[...options.routes].reverse()]) {
      await page.evaluate(to => {
        window.history.pushState(null, '', to);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, route);
      await page.waitForTimeout(options.stay);
      await options.onRoute?.(route);
    }
    await page.waitForTimeout(options.stay);
    await finish(page, watch, label);
  } catch (problem) {
    watch.seen.push({ kind: 'other', text: `${label}: ${problem instanceof Error ? problem.message.split('\n')[0] : String(problem)}` });
  } finally {
    gather(watch, label);
    await close();
  }

  const heard = [...stats.heard].map(([key, count]) => `${key} x${count}`).join(', ');
  options.log(`The registry sent: ${heard === '' ? 'nothing' : heard}.`);
  if (options.poke) {
    options.log(`changed: keys followed: ${stats.followed.size}, dropped: ${stats.dropped.size}. Values handed to the page for keys it does not follow: ${stats.pokes}.`);
  }
  return { failures, challenged, pages };
}
