import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium, iPhone, webkit, webkitInstalled } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** The focus ring of a window opened by a tap, the fade at the end of what scrolls, and columns with no container (issue 409). */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-overlay-faults-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'overlay-faults-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Faults</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"><style>*{transition:none!important;animation:none!important}</style></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

const run = <T>(page: Page, script: string): Promise<T> => page.evaluate(script) as Promise<T>;

async function open(from: Browser, options: Parameters<Browser['newPage']>[0], said: string[] = []): Promise<Page> {
  const page = await from.newPage(options);
  page.setDefaultTimeout(8000);
  page.on('console', message => message.type() === 'warning' && said.push(message.text()));
  await page.goto(`http://localhost:${server.port}/t`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

type How = 'tap' | 'click' | 'keys';
async function openWindow(page: Page, name: string, how: How): Promise<void> {
  const button = page.locator(`button:has-text("Open ${name}")`);
  if (how === 'tap') await button.tap();
  else if (how === 'click') await button.click();
  else {
    await button.focus();
    await page.keyboard.press('Enter');
  }
  await page.waitForSelector('dialog[open]');
  await page.waitForTimeout(150);
}

interface Seen {
  readonly at: string;
  readonly quiet: boolean;
  readonly ring: string;
  readonly role: string | null;
}
/** What has focus, and the ring drawn on it. */
const seen = (page: Page): Promise<Seen> =>
  run(page, `(() => { const at = document.activeElement; const { outlineStyle } = getComputedStyle(at); return { at: at.dataset.irPart ?? at.localName, quiet: at.hasAttribute('data-ir-focus-quiet'), ring: outlineStyle, role: at.getAttribute('role') }; })()`);

/** The ring as Safari would draw it: Chromium is told the focused element is `:focus-visible`, as Safari says after a tap. */
async function ringWhenVisible(page: Page): Promise<string> {
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { result } = await session.send('Runtime.evaluate', { expression: 'document.activeElement' });
  await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.requestNode', { objectId: result.objectId as string });
  await session.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['focus-visible'] });
  const { ring } = await seen(page);
  await session.detach();
  return ring;
}

describe('focus in a window that opens', () => {
  for (const how of ['tap', 'click'] as const) {
    test(`after a ${how}: focus is in it with no ring, and any key brings the ring back`, async () => {
      const page = await open(browser, { hasTouch: true });
      await openWindow(page, 'bare', how);
      expect(await seen(page)).toEqual({ at: 'body', quiet: true, ring: 'none', role: 'region' });
      expect(await ringWhenVisible(page)).toBe('none');
      await page.keyboard.press('Shift');
      expect(await seen(page)).toEqual({ at: 'body', quiet: false, ring: 'solid', role: 'region' });
      await page.close();
    }, 30_000);
  }

  test('after keys: the ring shows, and again on what opened it', async () => {
    const page = await open(browser, {});
    await openWindow(page, 'bare', 'keys');
    expect(await seen(page)).toMatchObject({ at: 'body', quiet: false, ring: 'solid' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    expect(await seen(page)).toMatchObject({ at: 'button', quiet: false, ring: 'solid' });
    await page.close();
  }, 30_000);

  test('closed by a tap, what opened it has focus and no ring', async () => {
    const page = await open(browser, { hasTouch: true });
    await openWindow(page, 'side', 'keys');
    await page.tap('dialog[open] button');
    await page.waitForTimeout(150);
    expect(await seen(page)).toMatchObject({ at: 'button', quiet: true, ring: 'none' });
    expect(await ringWhenVisible(page)).toBe('none');
    await page.close();
  }, 30_000);

  test('a field keeps its ring after a tap, since it says where typing goes', async () => {
    const page = await open(browser, { hasTouch: true });
    await openWindow(page, 'field', 'tap');
    expect(await seen(page)).toMatchObject({ at: 'input', quiet: false, ring: 'solid' });
    await page.close();
  }, 30_000);

  test('the ring takes the corners of the window where no top or footer stands between', async () => {
    const page = await open(browser, {});
    const corners = `(() => { const dialog = document.querySelector('dialog[open]'); const of = one => { const s = getComputedStyle(one); return [s.borderTopLeftRadius, s.borderBottomRightRadius]; }; return [of(dialog), of(dialog.querySelector('[data-ir-part=body]'))]; })()`;
    await openWindow(page, 'bare', 'keys');
    const [round, body] = await run<string[][]>(page, corners);
    expect(round?.[0]).not.toBe('0px');
    expect(body).toEqual(round as string[]);
    await page.keyboard.press('Escape');
    await openWindow(page, 'footed', 'keys');
    expect((await run<string[][]>(page, corners))[1]).toEqual(['0px', '0px']);
    await page.close();
  }, 30_000);

  test.skipIf(!webkitInstalled())('in WebKit, on an iPhone', async () => {
    const safari = await webkit.launch();
    try {
      const page = await open(safari, iPhone);
      await openWindow(page, 'bare', 'tap');
      expect(await run<boolean>(page, `document.activeElement.matches(':focus-visible')`)).toBe(true);
      expect(await seen(page)).toEqual({ at: 'body', quiet: true, ring: 'none', role: 'region' });
      await page.keyboard.press('ArrowDown');
      expect(await seen(page)).toMatchObject({ quiet: false, ring: 'solid' });
    } finally {
      await safari.close();
    }
  }, 60_000);
});

describe('the fade at the end of what scrolls', () => {
  interface Fade {
    readonly gap: number;
    readonly below: number;
    readonly shown: string;
    readonly drawn: string;
    readonly end: number;
  }
  /** How far the fade ends from the edge of the body that scrolls, and whether it is seen. */
  const fade = (page: Page): Promise<Fade> =>
    run(page, `(() => {
      const [body, footer] = ['body', 'footer'].map(part => document.querySelector('dialog[open] [data-ir-part=' + part + ']'));
      const look = getComputedStyle(footer, '::before');
      return { gap: Math.round(footer.getBoundingClientRect().top - body.getBoundingClientRect().bottom) || 0, below: Math.round(Number.parseFloat(look.bottom) - footer.clientHeight), shown: look.visibility, drawn: look.display, end: body.scrollHeight - body.clientHeight };
    })()`);

  for (const name of ['bare', 'footed']) {
    test(`reaches the edge of the body in the ${name} window, and goes at its end`, async () => {
      const page = await open(browser, { hasTouch: true });
      await openWindow(page, name, 'tap');
      expect(await fade(page)).toMatchObject({ gap: 0, below: 0, shown: 'visible' });
      await run(page, `document.querySelector('dialog[open] [data-ir-part=body]').scrollTo(0, 1e6)`);
      await page.waitForTimeout(150);
      expect((await fade(page)).shown).toBe('hidden');
      await page.emulateMedia({ forcedColors: 'active' });
      expect((await fade(page)).drawn).toBe('none');
      await page.close();
    }, 30_000);
  }

  test('stays inside the ring when the body has one', async () => {
    const page = await open(browser, {});
    await openWindow(page, 'bare', 'keys');
    const ring = await run<number>(page, `Number.parseFloat(getComputedStyle(document.activeElement).outlineWidth)`);
    expect(ring).toBeGreaterThan(0);
    expect((await fade(page)).below).toBe(ring);
    await page.close();
  }, 30_000);

  test('of a scroll box covers the room at its bottom, and is not drawn in forced colours', async () => {
    const page = await open(browser, {});
    const box = `(() => [...document.querySelectorAll('ir-scroll-box')].map(one => { const fade = getComputedStyle(one, '::after'); return [Number.parseFloat(getComputedStyle(one).paddingBottom) + Number.parseFloat(fade.bottom), fade.display]; }))()`;
    expect(await run<unknown>(page, box)).toEqual([[0, 'block'], [0, 'block']]);
    // A bare box draws its ring inside itself, so its fade stays inside that.
    await page.keyboard.press('Shift');
    await page.focus('ir-scroll-box[look=bare]');
    const ring = await run<number>(page, `Number.parseFloat(getComputedStyle(document.activeElement).outlineWidth)`);
    expect(ring).toBeGreaterThan(0);
    expect((await run<number[][]>(page, box))[1]?.[0]).toBe(ring);
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await run<unknown[][]>(page, box).then(all => all.map(one => one[1]))).toEqual(['none', 'none']);
    await page.close();
  }, 30_000);
});

test('columns with no container around them say so once in a browser, and those in one say nothing', async () => {
  const said: string[] = [];
  const page = await open(browser, {}, said);
  await page.waitForTimeout(150);
  expect(said.filter(one => one.includes('follows the nearest container'))).toHaveLength(1);
  await page.close();
}, 30_000);
