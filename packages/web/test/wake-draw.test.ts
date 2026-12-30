import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/**
 * A page a server drew, taken over with `drawPage` as a site with a framework of its own does (issue 441), in Chromium: its atoms
 * wake a few at a time with `inSteps`, and what it is told meanwhile is what it is drawn with. Then what a wake no longer pays for.
 */
setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const out = mkdtempSync(join(tmpdir(), 'ir-wake-draw-'));
  const run = (...command: string[]): void => {
    const done = Bun.spawnSync(['bun', ...command], { stdout: 'pipe', stderr: 'pipe' });
    if (done.exitCode !== 0) throw new Error(done.stderr.toString());
  };
  run(join(ROOT, 'tools', 'wake-cost', 'server-draw.ts'), join(out, 'page.html'), join(out, 'definition.json'));
  run('build', join(import.meta.dir, 'dom', 'wake-draw-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="production"');
  const [html, app, bundle] = ['page.html', 'app.js', 'definition.json'].map(name => readFileSync(join(out, name), 'utf8')) as [string, string, string];
  rmSync(out, { recursive: true, force: true });
  const definition = loadDefinition(join(ROOT, 'definition'));
  const files: Record<string, readonly [string, string]> = {
    '/': [`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Wake</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body>${html}<script type="module" src="/app.js"></script></body></html>`, 'text/html'],
    '/app.js': [app, 'text/javascript'],
    '/definition.json': [bundle, 'application/json'],
    '/atoms.css': [await blocksStylesheet(join(ROOT, 'packages', 'web', 'src'), blockElementNames(definition), []), 'text/css'],
    '/brands.css': [brandStylesheet(definition), 'text/css'],
  };
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const file = files[new URL(request.url).pathname];
      return file === undefined ? new Response('', { status: 404 }) : new Response(file[0], { headers: { 'content-type': file[1] } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
});

interface Drawn {
  update(state: object): void;
  loaded(data: object, status: object, state?: object): void;
}
/** What the entry puts on the window. */
interface Given {
  readonly target: HTMLElement;
  readonly definition: { words: Record<string, Record<string, string>> };
  readonly status: object;
  readonly PAGE: string;
  data(word?: string): object;
  drawPage(target: HTMLElement, options: object): Drawn;
  forgetPage(target: HTMLElement): void;
  checkStylesheets(): void;
}
declare const window: Window & typeof globalThis & Given;

async function open(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  page.on('pageerror', error => {
    throw error;
  });
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
  return page;
}
const awake = (page: Page): Promise<unknown> => page.waitForFunction(() => customElements.get('ir-text-field') !== undefined && !window.target.hasAttribute('data-ir-drawing'));

describe('a page a server drew, drawn with drawPage', () => {
  test('wakes its atoms over several turns with inSteps, and is drawn once they are awake', async () => {
    const page = await open();
    const now = await page.evaluate(() => {
      const defined: { name: string; turn: number }[] = [];
      let turn = 0;
      // Each time the page lets the browser in.
      const { scheduler } = globalThis as unknown as { scheduler: { yield(): Promise<void> } };
      const letIn = scheduler.yield.bind(scheduler);
      scheduler.yield = () => ((turn += 1), letIn());
      const define = customElements.define.bind(customElements);
      customElements.define = (name, element, options) => {
        // As long as a slow phone takes over a few of them, so no machine is too quick to need a second turn.
        for (const from = performance.now(); performance.now() - from < 3; );
        defined.push({ name, turn });
        define(name, element, options);
      };
      Reflect.set(window, 'defined', defined);
      Reflect.set(window, 'heading', window.target.querySelector('ir-heading'));
      window.drawPage(window.target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      return { defined: defined.length, drawing: window.target.hasAttribute('data-ir-drawing') };
    });
    // Nothing woke in the turn that asked, and the page says it is still to come.
    expect(now).toEqual({ defined: 0, drawing: true });
    await awake(page);
    const seen = await page.evaluate(() => ({ defined: Reflect.get(window, 'defined') as { name: string; turn: number }[], kept: Reflect.get(window, 'heading') === window.target.querySelector('ir-heading') }));
    expect(seen.kept).toBe(true);
    const at = (name: string): number => seen.defined.find(one => one.name === name)?.turn ?? -1;
    expect(new Set(seen.defined.map(one => one.turn)).size).toBeGreaterThan(3);
    expect(at('ir-stack')).toBeLessThan(at('ir-text-field'));
    expect(at('ir-text-field')).toBe(seen.defined.at(-1)?.turn as number);
    await page.close();
  });

  test('is drawn at once without inSteps, as record 0121 says', async () => {
    const page = await open();
    expect(
      await page.evaluate(() => {
        window.drawPage(window.target, { page: window.PAGE, data: window.data(), status: window.status });
        return [customElements.get('ir-text-field') !== undefined, window.target.hasAttribute('data-ir-drawing')];
      }),
    ).toEqual([true, false]);
    await page.close();
  });

  test('is drawn with what its handle was told while it woke, and with what was typed', async () => {
    const page = await open();
    await page.locator('input[name=find]').fill('maps');
    await page.evaluate(() => {
      const drawn = window.drawPage(window.target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      Reflect.set(window, 'drawn', drawn);
      drawn.loaded(window.data('New '), window.status);
      drawn.update({});
    });
    await awake(page);
    const title = (): Promise<string | undefined> => page.evaluate(() => window.target.querySelector('ir-card ir-heading')?.textContent ?? undefined);
    expect(await title()).toBe('New Quiet books 1');
    expect(await page.locator('input[name=find]').inputValue()).toBe('maps');
    // The same handle goes on working once the page is drawn.
    await page.evaluate(() => (Reflect.get(window, 'drawn') as Drawn).loaded(window.data('Newer '), window.status));
    expect(await title()).toBe('Newer Quiet books 1');
    await page.close();
  });

  test('is drawn once, with the newest options, when it is asked for again while it wakes', async () => {
    const page = await open();
    await page.evaluate(() => {
      const options = { page: window.PAGE, data: window.data(), status: window.status, inSteps: true };
      const first = window.drawPage(window.target, options);
      const again = { ...window.definition, words: { ...window.definition.words, en: { ...window.definition.words['en'], 'wake.title': 'Said again' } } };
      window.drawPage(window.target, { ...options, definition: again });
      first.loaded(window.data('First '), window.status);
    });
    await awake(page);
    expect(await page.evaluate(() => [window.target.querySelector('h1')?.textContent, window.target.querySelector('ir-card ir-heading')?.textContent])).toEqual(['Said again', 'First Quiet books 1']);
    await page.close();
  });

  test('is not drawn when it is forgotten while it wakes', async () => {
    const page = await open();
    const left = await page.evaluate(async () => {
      const drawn = window.drawPage(window.target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      window.forgetPage(window.target);
      drawn.loaded(window.data(), window.status);
      await new Promise(done => setTimeout(done, 300));
      return [window.target.childElementCount, window.target.hasAttribute('data-ir-drawing')];
    });
    expect(left).toEqual([0, false]);
    await page.close();
  });
});

describe('what a wake does not pay for', () => {
  test('the way back to the top is out of sight before the first frame, and no scroll place is read in the turn that draws', async () => {
    const page = await open();
    const seen = await page.evaluate(async () => {
      let reads = 0;
      const scroll = Object.getOwnPropertyDescriptor(window, 'scrollY') as PropertyDescriptor;
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => ((reads += 1), scroll.get?.call(window) as number) });
      window.drawPage(window.target, { page: window.PAGE, data: window.data(), status: window.status });
      const inTurn = reads;
      // Asked for after the page asked, so it runs later in the same frame, and before that frame is painted.
      await new Promise(done => requestAnimationFrame(done));
      const marked = document.querySelector('ir-bar[hug]')?.hasAttribute('data-ir-at-top');
      scrollTo({ top: 2000, behavior: 'instant' });
      await new Promise(done => setTimeout(done, 200));
      return { inTurn, reads: reads > 0, marked, later: document.querySelector('ir-bar[hug]')?.hasAttribute('data-ir-at-top') };
    });
    expect(seen).toEqual({ inTurn: 0, reads: true, marked: true, later: false });
    await page.close();
  });

  test('two bars are both measured before either writes its room', async () => {
    const page = await open();
    const order = await page.evaluate(async () => {
      const seen: string[] = [];
      const root = document.documentElement.style;
      const set = CSSStyleDeclaration.prototype.setProperty;
      CSSStyleDeclaration.prototype.setProperty = function (name, value, priority) {
        if (this === root) seen.push(`write ${name}`);
        set.call(this, name, value, priority);
      };
      const box = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () {
        if (this.localName === 'ir-bar') seen.push('measure');
        return box.call(this);
      };
      window.drawPage(window.target, { page: window.PAGE, data: window.data(), status: window.status });
      await new Promise(done => setTimeout(done, 300));
      return seen;
    });
    // The one at the top is measured again when what it holds has grown, such as by a font.
    expect(order.slice(0, 4)).toEqual(['measure', 'measure', 'write --ir-bar-top', 'write --ir-bar-bottom']);
    await page.close();
  });

  /** Wakes the page with a stylesheet of the server's at its top, and says in order what was written and measured, and when it was drawn. */
  const wokenWithSheet = async (change: () => void): Promise<string[]> => {
    const page = await open();
    await page.evaluate(change);
    const order = await page.evaluate(async () => {
      const seen: string[] = [];
      const { target } = window;
      const sheet = document.createElement('style');
      sheet.textContent = '[data-ir-server="s1"]{grid-template-columns:none}';
      target.prepend(sheet);
      const root = document.documentElement.style;
      const { setProperty } = CSSStyleDeclaration.prototype;
      CSSStyleDeclaration.prototype.setProperty = function (name, value, priority) {
        if (this === root) seen.push(`write ${name}`);
        setProperty.call(this, name, value, priority);
      };
      const { remove, getBoundingClientRect } = Element.prototype;
      Element.prototype.remove = function () {
        if (this === sheet) seen.push(target.hasAttribute('data-ir-drawing') && customElements.get('ir-text-field') === undefined ? 'sheet out as it wakes' : 'sheet out as it is drawn');
        remove.call(this);
      };
      Element.prototype.getBoundingClientRect = function () {
        if (seen.length > 0) seen.push('measure');
        return getBoundingClientRect.call(this);
      };
      window.drawPage(target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      await new Promise(done => setTimeout(done, 1500));
      return seen;
    });
    await page.close();
    return order;
  };

  test("the server's stylesheet goes in the same moment as a bar writes its room, so the page is styled once for both", async () => {
    const order = await wokenWithSheet(() => undefined);
    const out = order.indexOf('sheet out as it wakes');
    expect(out).toBeGreaterThan(0);
    expect(order[out - 1]).toStartWith('write --ir-bar-');
    expect(order.filter(one => one.startsWith('sheet out')).length).toBe(1);
  });

  test('and stays until the page is drawn while a block has no columns of its own', async () => {
    const order = await wokenWithSheet(() => window.target.querySelector('ir-text')?.setAttribute('data-ir-server', 's1'));
    expect(order.filter(one => one.startsWith('sheet out'))).toEqual(['sheet out as it is drawn']);
  });

  test('and the marks its rules are for stay until then on HTML put there while the page wakes', async () => {
    const page = await open();
    const seen = await page.evaluate(async () => {
      const { target } = window;
      const sheet = '<style>[data-ir-server="s1"]{grid-template-columns:none}</style>';
      const block = target.querySelector('ir-text') as HTMLElement;
      block.setAttribute('data-ir-server', 's1');
      block.style.gridTemplateColumns = '1fr';
      target.insertAdjacentHTML('afterbegin', sheet);
      const html = target.innerHTML;
      const when: string[] = [];
      const { removeAttribute } = Element.prototype;
      Element.prototype.removeAttribute = function (name) {
        if (name === 'data-ir-server') when.push(customElements.get('ir-text-field') === undefined ? 'as it wakes' : 'as it is drawn');
        removeAttribute.call(this, name);
      };
      window.drawPage(target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      target.innerHTML = html;
      await new Promise(done => setTimeout(done, 1500));
      return { when, left: target.querySelectorAll('style,[data-ir-server]').length };
    });
    await page.close();
    expect(seen).toEqual({ when: ['as it is drawn'], left: 0 });
  });

  test('what is changed on the page after it was read, and before it is drawn, is put right all the same', async () => {
    for (const many of [false, true]) {
      const page = await open();
      const found = await page.evaluate(async many => {
        const { target } = window;
        const button = target.querySelector('ir-button > button') as HTMLElement;
        const text = target.querySelector('ir-text') as HTMLElement;
        const card = target.querySelector('ir-card') as HTMLElement;
        const seen: string[] = [];
        const { observe } = MutationObserver.prototype;
        MutationObserver.prototype.observe = function (root, options) {
          observe.call(this, root, options);
          if (root !== target || options?.attributes !== true || options.childList !== true) return;
          // The page has just been read. This is after that, and before the turn that draws it.
          queueMicrotask(() => {
            seen.push(customElements.get('ir-text-field') === undefined ? 'before the draw' : 'after it');
            if (many) for (let index = 0; index < 5000; index += 1) target.setAttribute('data-count', String(index));
            button.setAttribute('role', 'link');
            button.setAttribute('onclick', 'window.hit = true');
            text.setAttribute('title', 'Not its own');
            text.classList.add('not-its-own');
            card.setAttribute('onclick', 'window.hit = true');
            card.insertAdjacentHTML('beforeend', '<p onclick="window.hit = true">Not the page\'s</p>');
            text.insertAdjacentHTML('beforeend', '<b onclick="window.hit = true"></b>');
          });
        };
        window.drawPage(target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
        await new Promise(done => setTimeout(done, 1500));
        return {
          seen,
          handlers: target.querySelectorAll('[onclick]').length,
          role: button.getAttribute('role'),
          title: text.getAttribute('title'),
          class: text.classList.contains('not-its-own'),
          words: card.textContent?.includes("Not the page's"),
        };
      }, many);
      await page.close();
      expect([many, found]).toEqual([many, { seen: ['before the draw'], handlers: 0, role: null, title: null, class: false, words: false }]);
    }
  });

  /** Draws the page in steps, runs `change` once it was read and before it is drawn, and counts the handlers left once it is. */
  const changedAfterRead = async (change: (target: HTMLElement) => void): Promise<{ early: boolean; inside: number; outside: number; marks: number; settings: number }> => {
    const page = await open();
    const found = await page.evaluate(async code => {
      const { target } = window;
      let early = false;
      const { observe } = MutationObserver.prototype;
      MutationObserver.prototype.observe = function (root, options) {
        observe.call(this, root, options);
        if (root !== target || options?.attributes !== true || options.childList !== true) return;
        queueMicrotask(() => {
          early = customElements.get('ir-text-field') === undefined;
          (new Function(`return (${code})`)() as (target: HTMLElement) => void)(target);
        });
      };
      window.drawPage(target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      await new Promise(done => setTimeout(done, 1500));
      const inside = target.querySelectorAll('[onclick]').length;
      return { early, inside, outside: document.querySelectorAll('[onclick]').length - inside, marks: target.querySelectorAll('[data-ir-place]').length, settings: target.querySelectorAll('[ongoing]').length };
    }, change.toString());
    await page.close();
    return found;
  };

  test('a handler inside what says it is a place goes, whether or not it still says so when the page is drawn', async () => {
    const still = await changedAfterRead(target => {
      target.querySelector('ir-text > *')?.insertAdjacentHTML('beforeend', '<span data-ir-place="x" onclick="window.hit = true"><b onclick="window.hit = true"></b></span>');
    });
    expect(still).toEqual({ early: true, inside: 0, outside: 0, marks: 0, settings: 0 });
    const noMore = await changedAfterRead(target => {
      target.querySelector('ir-text > *')?.insertAdjacentHTML('beforeend', '<span data-ir-place="x"><b onclick="window.hit = true"></b></span>');
      queueMicrotask(() => target.querySelector('[data-ir-place="x"]')?.removeAttribute('data-ir-place'));
    });
    expect(noMore).toEqual({ early: true, inside: 0, outside: 0, marks: 0, settings: 0 });
  });

  test('so do the handlers of a crowd of elements, and of an element that is no atom of the page', async () => {
    const crowd = await changedAfterRead(target => {
      target.querySelector('ir-text > *')?.insertAdjacentHTML('beforeend', '<b onclick="window.hit = true"></b>'.repeat(1500));
    });
    expect(crowd).toEqual({ early: true, inside: 0, outside: 0, marks: 0, settings: 0 });
    const other = await changedAfterRead(target => {
      target.querySelector('ir-text > *')?.insertAdjacentHTML('beforeend', '<x-y onclick="window.hit = true"></x-y>');
    });
    expect(other).toEqual({ early: true, inside: 0, outside: 0, marks: 0, settings: 0 });
  });

  test("an element of a company's inside an atom keeps a setting of its own that starts as a handler does", async () => {
    const lamp = await changedAfterRead(target => {
      customElements.define('own-lamp', class extends HTMLElement { static readonly observedAttributes = ['ongoing']; });
      target.querySelector('ir-text > *')?.insertAdjacentHTML('beforeend', '<own-lamp ongoing="yes" onclick="window.hit = true"></own-lamp>');
    });
    expect(lamp).toEqual({ early: true, inside: 0, outside: 0, marks: 0, settings: 1 });
  });

  test('an atom that was changed while it was out of the page is looked at again when it is back', async () => {
    const page = await open();
    const found = await page.evaluate(async () => {
      const { target } = window;
      // Still asleep: it wakes as the page is drawn.
      const text = target.querySelector('ir-text-field') as HTMLElement;
      let back = false;
      const { observe } = MutationObserver.prototype;
      MutationObserver.prototype.observe = function (root, options) {
        observe.call(this, root, options);
        if (root !== target || options?.attributes !== true || options.childList !== true) return;
        queueMicrotask(async () => {
          const spot = document.createComment('');
          text.replaceWith(spot);
          // The browser says what changes in what was taken out until its list is handed over, and no longer.
          await new Promise(done => queueMicrotask(() => done(undefined)));
          text.removeAttribute('data-ir-atom');
          text.setAttribute('title', 'Not its own');
          spot.replaceWith(text);
          back = customElements.get('ir-text-field') === undefined;
        });
      };
      window.drawPage(target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      await new Promise(done => setTimeout(done, 1500));
      return { back, kept: target.contains(text), title: text.getAttribute('title') };
    });
    await page.close();
    expect(found).toEqual({ back: true, kept: true, title: null });
  });

  test('an atom that says it is a place hides nothing in it, so the page keeps the elements a server drew', async () => {
    const page = await open();
    const kept = await page.evaluate(async () => {
      const { target } = window;
      const card = target.querySelector('ir-card') as HTMLElement;
      const inside = card.querySelector('[data-ir-made]');
      card.setAttribute('data-ir-place', 'x');
      window.drawPage(target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      await new Promise(done => setTimeout(done, 1500));
      return { inside: inside !== null && target.contains(inside), card: target.contains(card), mark: card.hasAttribute('data-ir-place') };
    });
    await page.close();
    expect(kept).toEqual({ inside: true, card: true, mark: false });
  });

  test('an element a site takes out of the page before it is drawn keeps its handler', async () => {
    const moved = await changedAfterRead(target => {
      const own = document.createElement('button');
      target.append(own);
      own.setAttribute('onclick', 'window.ours = true');
      document.body.append(own);
    });
    expect(moved).toEqual({ early: true, inside: 0, outside: 1, marks: 0, settings: 0 });
  });

  /** Puts calendars on the page as a server drew them, wakes it, and says how many were read ahead, and whether the page was read. */
  const withCalendars = async (count: number, language: string): Promise<{ ahead: number; read: boolean }> => {
    const page = await open();
    const found = await page.evaluate(async ({ count, language }) => {
      const { target } = window;
      const crowd = document.createElement('div');
      crowd.lang = language;
      crowd.innerHTML = '<ir-day-grid><table><tbody><tr><td data-ir-day="2026-03-02">2</td></tr></tbody></table></ir-day-grid>'.repeat(count);
      target.append(crowd);
      let read = false;
      const ahead = new Set<Element>();
      const { querySelectorAll } = Element.prototype;
      Element.prototype.querySelectorAll = function (this: Element, selector: string) {
        if (this.localName === 'ir-day-grid') ahead.add(this);
        return querySelectorAll.call(this, selector);
      } as typeof querySelectorAll;
      const { observe } = MutationObserver.prototype;
      MutationObserver.prototype.observe = function (root, options) {
        observe.call(this, root, options);
        if (root !== target || options?.attributes !== true || options.childList !== true) return;
        read = true;
        // The calendars go before they wake: what is asked here is what was done ahead of that.
        crowd.remove();
      };
      window.drawPage(target, { page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      await new Promise(done => setTimeout(done, 1500));
      return { ahead: ahead.size, read };
    }, { count, language });
    await page.close();
    return found;
  };

  test('a page stuffed with calendars does not wait for each, and one in a language there is not stops nothing', async () => {
    const many = await withCalendars(60, 'en');
    expect(many.read).toBe(true);
    expect(many.ahead).toBeGreaterThan(0);
    expect(many.ahead).toBeLessThanOrEqual(4);
    expect((await withCalendars(1, 'en_US')).read).toBe(true);
  });

  test('a handler put on the page at the last moment before it is drawn goes, whatever became of the wake', async () => {
    const page = await open();
    const found = await page.evaluate(async () => {
      const { target } = window;
      const html = target.innerHTML;
      const name = target.getAttribute('data-ir-page') as string;
      const options = (): object => ({ page: window.PAGE, data: window.data(), status: window.status, inSteps: true });
      const wait = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms));
      const mark = (): void => target.querySelectorAll('*').forEach(one => one.setAttribute('onclick', 'window.hit = true'));
      const left = (): number => [target, ...target.querySelectorAll('*')].filter(one => one.hasAttribute('onclick')).length;
      /** Puts the server's HTML back, as a site that shows it again does. */
      const again = (): void => {
        window.forgetPage(target);
        target.innerHTML = html;
        target.setAttribute('data-ir-page', name);
      };
      /** Marks everything in every turn of the wake, up to the one that draws, which wakes the field. */
      const markAtDraw = (): void => {
        const queue = new MessageChannel();
        queue.port1.onmessage = () => {
          if (!target.hasAttribute('data-ir-drawing') || customElements.get('ir-text-field') !== undefined) return;
          mark();
          queue.port2.postMessage(0);
        };
        queue.port2.postMessage(0);
      };
      const counts: Record<string, number> = {};
      window.drawPage(target, options());
      markAtDraw();
      await wait(1500);
      counts.woken = left();
      counts.atoms = target.querySelectorAll('[data-ir-atom]').length;
      // The atoms are awake from here on, so each path below is a page put back and taken over again.
      again();
      mark();
      window.drawPage(target, options());
      await wait(500);
      counts.forgotten = left();
      again();
      window.drawPage(target, options());
      target.innerHTML = html;
      mark();
      window.drawPage(target, { ...options(), inSteps: false });
      await wait(500);
      counts.replaced = left();
      again();
      target.querySelector('ir-text')?.remove();
      mark();
      window.drawPage(target, options());
      await wait(500);
      counts['not adopted'] = left();
      return counts;
    });
    await page.close();
    const { atoms, ...left } = found;
    expect(atoms).toBeGreaterThan(500);
    expect(left).toEqual({ woken: 0, forgotten: 0, replaced: 0, 'not adopted': 0 });
    // A wake cut short: forgotten and put back, or drawn at once, between its turns.
    for (const cut of ['forget', 'draw'] as const) {
      const other = await open();
      const after = await other.evaluate(async cut => {
        const { target } = window;
        const html = target.innerHTML;
        const name = target.getAttribute('data-ir-page') as string;
        const options = { page: window.PAGE, data: window.data(), status: window.status };
        window.drawPage(target, { ...options, inSteps: true });
        // Between the turns of the wake: the first atom has woken, and the page is not drawn.
        while (customElements.get('ir-text') === undefined) await new Promise(done => setTimeout(done));
        const early = customElements.get('ir-text-field') === undefined;
        if (cut === 'forget') {
          window.forgetPage(target);
          target.innerHTML = html;
          target.setAttribute('data-ir-page', name);
        }
        target.querySelectorAll('*').forEach(one => one.setAttribute('onclick', 'window.hit = true'));
        window.drawPage(target, { ...options, inSteps: cut === 'forget' });
        await new Promise(done => setTimeout(done, 1500));
        return { early, left: target.querySelectorAll('[onclick]').length };
      }, cut);
      expect([cut, after]).toEqual([cut, { early: true, left: 0 }]);
      await other.close();
    }
  });

  test('a linked stylesheet is looked through once, and a second copy that comes later is still said', async () => {
    const page = await open();
    const said: string[] = [];
    page.on('console', message => void (message.type() === 'warning' && said.push(message.text())));
    const reads = await page.evaluate(async () => {
      let count = 0;
      const style = Object.getOwnPropertyDescriptor(CSSStyleRule.prototype, 'style') as PropertyDescriptor;
      Object.defineProperty(CSSStyleRule.prototype, 'style', { ...style, get(this: CSSStyleRule) {
        count += 1;
        return style.get?.call(this) as unknown;
      } });
      window.checkStylesheets();
      const first = count;
      document.head.append(document.createElement('style'));
      window.checkStylesheets();
      const second = count - first;
      const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/brands.css?again' });
      await new Promise(done => ((link.onload = done), document.head.append(link)));
      window.checkStylesheets();
      return { first, second };
    });
    expect(reads.first).toBeGreaterThan(500);
    expect(reads.second).toBe(0);
    expect(said.filter(one => one.includes('a second brand stylesheet is on the page'))).toHaveLength(1);
    await page.close();
  });
});
