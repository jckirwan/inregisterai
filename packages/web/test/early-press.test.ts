import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium, iPhone, webkit, webkitInstalled } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { EARLY_PRESS, earlyPress } from '../src/server/early-press.ts';

/**
 * A press before the runtime has arrived (issue 410): a page drawn on a server, with the script in its head, in Chromium. The
 * runtime is let in by the test, after the press. Motion is left on, so a second entry would be seen. The page's content
 * security policy allows the script by its nonce alone, and no `eval`.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let drawn: { html: string; items: string; script: string; inBrowser: string };

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-early-press-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'early-press-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const made = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'early-press-server.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (made.exitCode !== 0) throw new Error(made.stderr.toString());
  drawn = JSON.parse(made.stdout.toString().trim().split('\n').at(-1) ?? '{}') as typeof drawn;
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      const script = url.searchParams.has('bare') ? '' : drawn.script;
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Early</title>${script}<link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body>${drawn.html}</body></html>`, {
        headers: { 'content-type': 'text/html', 'content-security-policy': "script-src 'self' 'nonce-n1'" },
      });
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
const rest = (page: Page): Promise<void> => page.waitForTimeout(250);
const press = (page: Page, words: string): Promise<void> => page.getByRole('button', { name: words, exact: true }).click();
const pressTab = (page: Page, words: string): Promise<void> => page.getByRole('tab', { name: words, exact: true }).click();
const showing = (page: Page): Promise<string[]> => run(page, `[...document.querySelectorAll('dialog:modal')].map(one => one.querySelector('h2').textContent)`);
const opened = (page: Page): Promise<string[]> => run(page, 'test.opened()');
const ran = (page: Page): Promise<string[]> => run(page, 'test.ran');
const focused = (page: Page): Promise<string> => run(page, `(document.activeElement.getAttribute('aria-label') || document.activeElement.getAttribute('name') || document.activeElement.textContent).trim()`);

/** The server's page, with nothing of the runtime on it. */
async function served(bare = false): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => {
    throw error;
  });
  await page.goto(`http://localhost:${server.port}/t${bare ? '?bare' : ''}`);
  return page;
}

/** Lets the runtime in, and counts each frame from then on in which no window is shown, or one is still coming in. */
async function letIn(page: Page, how: 'take()' | "move('whole')" | "move('apart')" = 'take()'): Promise<void> {
  await page.addScriptTag({ url: '/app.js', type: 'module' });
  await page.waitForSelector('body[data-ready]');
  await run(
    page,
    `(() => {
      window.seen = { moving: 0, gone: 0 };
      const look = () => {
        const dialog = document.querySelector('dialog:modal');
        if (dialog === null) seen.gone += 1;
        else {
          const [own, behind] = [getComputedStyle(dialog), getComputedStyle(dialog, '::backdrop')];
          if (own.opacity !== '1' || behind.opacity !== '1' || !/^(none|0px)( 0px)?$/.test(own.translate)) seen.moving += 1;
        }
        window.watching = requestAnimationFrame(look);
      };
      test.${how};
      look();
    })()`,
  );
  await rest(page);
  await run(page, 'cancelAnimationFrame(watching)');
}

describe('the script', () => {
  test('is under 1 kB gzipped, with its tag', () => {
    expect(Bun.gzipSync(Buffer.from(earlyPress({ nonce: 'abcdefghijklmnopqrstuv' }))).length).toBeLessThan(1000);
  });

  test('takes a nonce, and nothing else gets into its tag', () => {
    expect(earlyPress()).toBe(`<script>${EARLY_PRESS}</script>`);
    expect(earlyPress({ nonce: '"><b' })).toStartWith('<script nonce="&#34;&#62;&#60;b">');
    expect(EARLY_PRESS).not.toContain('</');
    expect(EARLY_PRESS).not.toMatch(/eval|Function/);
  });
});

describe('the marks', () => {
  /** What a button's own element says. */
  const marks = (label: string, html = drawn.html): string[] => {
    const tag = new RegExp(`<ir-button[^>]* label="${label}"[^>]*>`).exec(html)?.[0];
    if (tag === undefined) throw new Error(`No button "${label}" was drawn.`);
    return tag.match(/data-ir-early-\w+/g) ?? [];
  };

  test('are on a press that only opens or closes a window of the page', () => {
    for (const label of ['Open edit', 'Open as list', 'Open keys', 'Sure', 'Open last']) expect([label, marks(label)]).toEqual([label, ['data-ir-early-open']]);
    for (const label of ['Done', 'Close edit', 'Close long']) expect([label, marks(label)]).toEqual([label, ['data-ir-early-close']]);
  });

  test('are not on a press that does more, one a composition round it hears, or one whose window is not drawn', () => {
    for (const label of ['Open and save', 'Save', 'Open heard', 'Open unseen']) expect([label, marks(label)]).toEqual([label, []]);
  });

  test('are on a set of tabs whose tabs do nothing else', () => {
    const sets = drawn.html.match(/<ir-row[^>]*role="tablist"[^>]*>/g) ?? [];
    expect(sets.map(one => one.includes('data-ir-early-tab'))).toEqual([true, true, false]);
  });

  // Drawn from the definition `generate` writes, which is all a site or a drawing service has to know a behaviour by.
  test('are not on a press or a tab inside an atom whose behaviour works over what it holds, in a part of a part too', () => {
    const places = ['item', 'deeper', 'part', 'nested part'];
    const seen = (name: string): object => Object.fromEntries(places.map(place => [place, marks(`${name} ${place}`, drawn.items)]));
    const none = Object.fromEntries(places.map(place => [place, []]));
    expect({ menu: seen('Menu'), apart: seen('Apart') }).toEqual({ menu: none, apart: none });
    expect(seen('Quiet')).toEqual(Object.fromEntries(places.map(place => [place, ['data-ir-early-open']])));
    const sets = drawn.items.match(/<ir-row[^>]*role="tablist"[^>]*>/g) ?? [];
    expect(sets.map(one => one.includes('data-ir-early-tab'))).toEqual([false, false, true]);
  });

  test('are only in HTML a server drew', () => {
    expect(drawn.html).toContain('data-ir-early="ir-edit-');
    expect(drawn.inBrowser).not.toContain('data-ir-early');
  });
});

describe('a press before the runtime', () => {
  // Issue 409: Safari shows the keyboard's ring on what script focuses after a tap, so it is marked, before and after the handover.
  for (const how of ['take()', "move('whole')", "move('apart')"] as const) {
    test(`shows no focus ring after a tap, until a key is pressed: ${how}`, async () => {
      const quiet = (page: Page): Promise<number[]> => run(page, `[document.querySelectorAll('[data-ir-focus-quiet]').length, document.activeElement.matches('[data-ir-focus-quiet]') ? 1 : 0]`);
      const page = await served();
      await press(page, 'Open last');
      expect(await quiet(page)).toEqual([1, 1]);
      await letIn(page, how);
      expect(await quiet(page)).toEqual([1, 1]);
      await page.keyboard.press('Shift');
      expect(await quiet(page)).toEqual([0, 0]);
      await page.close();
    });
  }

  test('gives the ring back at a key press when the blocks were there first, and the page taken later', async () => {
    const page = await served();
    await page.addScriptTag({ url: '/app.js', type: 'module' });
    await page.waitForSelector('body[data-ready]');
    await run(page, 'test.define()');
    await press(page, 'Open last');
    await run(page, 'test.take()');
    await rest(page);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    expect(await run(page, `document.querySelectorAll('[data-ir-focus-quiet]').length`)).toBe(0);
    expect(await run(page, 'getComputedStyle(document.activeElement).outlineStyle')).not.toBe('none');
    await page.close();
  });

  test('lets go of the page when a host replaces what the server drew', async () => {
    const page = await served();
    await press(page, 'Open last');
    expect(await run(page, 'document.documentElement.style.overflow')).toBe('hidden');
    await page.addScriptTag({ url: '/app.js', type: 'module' });
    await page.waitForSelector('body[data-ready]');
    await run(page, 'test.replace()');
    expect(await run(page, '[document.documentElement.style.overflow, typeof irEarly]')).toEqual(['', 'undefined']);
    await press(page, 'Open last');
    expect(await opened(page)).toEqual(['edit']);
    await page.close();
  });

  test('works in a browser with no `checkVisibility`', async () => {
    const page = await served();
    await run(page, 'delete Element.prototype.checkVisibility');
    await press(page, 'Save');
    await letIn(page);
    expect((await ran(page)).length).toBe(1);
    await page.close();
  });

  test('keeps the focus ring for a keyboard', async () => {
    const page = await served();
    await page.getByRole('button', { name: 'Open last', exact: true }).focus();
    await page.keyboard.press('Enter');
    expect(await showing(page)).toEqual(['Edit']);
    expect(await run(page, `document.querySelectorAll('[data-ir-focus-quiet]').length`)).toBe(0);
    await page.close();
  });

  for (const how of ['take()', "move('whole')", "move('apart')"] as const) {
    test(`opens the window at once, and it becomes the page's own: ${how}`, async () => {
      const page = await served();
      await press(page, 'Open last');
      expect(await showing(page)).toEqual(['Edit']);
      expect(await focused(page)).toBe('Close edit');
      expect(await run(page, 'document.documentElement.style.overflow')).toBe('hidden');
      await rest(page);
      const scrolled = await run<number>(page, 'scrollY');
      expect(scrolled).toBeGreaterThan(100);
      await letIn(page, how);
      expect(await showing(page)).toEqual(['Edit']);
      expect(await opened(page)).toEqual(['edit']);
      expect(await run(page, 'seen')).toEqual({ moving: 0, gone: 0 });
      expect(await run(page, 'scrollY')).toBe(scrolled);
      expect(await focused(page)).toBe('Close edit');
      expect(await run(page, 'typeof irEarly')).toBe('undefined');
      await page.keyboard.press('Escape');
      await rest(page);
      expect(await showing(page)).toEqual([]);
      expect(await opened(page)).toEqual([]);
      expect(await focused(page)).toBe('Open last');
      expect(await run(page, 'document.documentElement.style.overflow')).toBe('');
      // The runtime has it from here: once more, by its own hand.
      await press(page, 'Open last');
      await rest(page);
      expect(await opened(page)).toEqual(['edit']);
      expect(await ran(page)).toEqual([]);
      await page.close();
    }, 30_000);
  }

  test('the blocks may wake long before the page is drawn', async () => {
    const page = await served();
    await press(page, 'Open words');
    expect(await focused(page)).toBe('word');
    await page.keyboard.type('sea');
    await letIn(page, 'define()' as 'take()');
    expect(await showing(page)).toEqual(['Words']);
    await run(page, 'test.take()');
    await rest(page);
    expect(await opened(page)).toEqual(['words']);
    await page.close();
  }, 30_000);

  test('first focus, and words typed in the window, are kept', async () => {
    const page = await served();
    await press(page, 'Open words');
    expect(await focused(page)).toBe('word');
    await page.keyboard.type('sea');
    await letIn(page);
    expect([await focused(page), await run<string>(page, `document.querySelector('[name=word]').value`)]).toEqual(['word', 'sea']);
    await page.close();
  }, 30_000);

  for (const how of ['take()', "move('whole')", "move('apart')"] as const) {
    test(`a long window keeps its scroll: ${how}`, async () => {
      const page = await served();
      await press(page, 'Open long');
      await rest(page);
      const at = `[...document.querySelectorAll('dialog:modal, dialog:modal *')].map(one => one.scrollTop).filter(top => top > 0)`;
      await run(page, `[...document.querySelectorAll('dialog:modal, dialog:modal *')].forEach(one => one.scrollTop = 300)`);
      expect(await run<number[]>(page, at)).toEqual([300]);
      await letIn(page, how);
      expect(await run<number[]>(page, at)).toEqual([300]);
      expect(await run(page, 'seen')).toEqual({ moving: 0, gone: 0 });
      await page.close();
    }, 30_000);
  }

  for (const [way, close] of [
    ['Escape', (page: Page) => page.keyboard.press('Escape')],
    ['its own button', (page: Page) => press(page, 'Done')],
  ] as const) {
    test(`closed again with ${way} first, nothing opens`, async () => {
      const page = await served();
      await press(page, 'Open edit');
      await close(page);
      expect(await showing(page)).toEqual([]);
      expect(await focused(page)).toBe('Open edit');
      await rest(page);
      expect(await run(page, 'document.documentElement.style.overflow')).toBe('');
      await letIn(page);
      expect([await showing(page), await opened(page), await ran(page)]).toEqual([[], [], []]);
      await page.close();
    }, 30_000);
  }

  test('in a part with a shadow root of its own, it is the same', async () => {
    const page = await served();
    const inside = `(() => { const root = document.querySelector('[data-ir-part=""]').shadowRoot; return [root.querySelector('dialog').matches(':modal'), root.activeElement?.getAttribute('aria-label') ?? root.activeElement?.textContent.trim()]; })()`;
    await press(page, 'Open apart');
    expect(await run<unknown[]>(page, inside)).toEqual([true, 'Close apart']);
    await letIn(page);
    expect(await run<unknown[]>(page, inside)).toEqual([true, 'Close apart']);
    expect(await opened(page)).toEqual(['apart']);
    await page.keyboard.press('Escape');
    await rest(page);
    expect(await run<unknown[]>(page, inside)).toEqual([false, 'Open apart']);
    await page.close();
  }, 30_000);

  for (const [way, how] of [
    ['taken over', 'take()'],
    ['drawn afresh', 'take(true)'],
  ] as const) {
    test(`words typed in a part with a shadow root of its own are kept, and focus, but never a secret (issue 440): ${way}`, async () => {
      const page = await served();
      for (const where of ['here', 'apart']) {
        await page.getByLabel(`Password ${where}`, { exact: true }).fill('hush');
        await page.getByLabel(`Code ${where}`, { exact: true }).fill('123456');
        await page.getByLabel(`Seat ${where}`, { exact: true }).fill(`4 ${where}`);
      }
      await letIn(page, how as 'take()');
      const part = `[...document.querySelectorAll('[data-ir-part=""]')].at(-1).shadowRoot`;
      const held = `(root => ['seat', 'pass', 'code'].map(name => root.querySelector('[name=' + name + ']').value))`;
      expect(await run<string[]>(page, `${held}(${part})`)).toEqual(['4 apart', '', '']);
      expect(await run<string[]>(page, `${held}(document)`)).toEqual(['4 here', '', '']);
      expect(await run<string | undefined>(page, `${part}.activeElement?.name`)).toBe('seat');
      await page.close();
    }, 30_000);
  }

  for (const engine of ['chromium', 'webkit'] as const) {
    test.skipIf(engine === 'webkit' && !webkitInstalled())(`in a part, no focus ring shows after a tap, until a key is pressed: ${engine}`, async () => {
      const own = await (engine === 'webkit' ? webkit : chromium).launch();
      const page = await own.newPage();
      await page.goto(`http://localhost:${server.port}/t`);
      /** What has focus in the part, whether it shows a ring, and how many marks there are in the page and in the part. */
      const state = `(() => {
        const root = document.querySelector('[data-ir-part=""]').shadowRoot;
        const at = root.activeElement;
        const marks = tree => tree.querySelectorAll('[data-ir-focus-quiet]').length;
        return [at.getAttribute('aria-label') ?? at.textContent.trim(), at.matches(':focus-visible') && getComputedStyle(at).outlineStyle !== 'none', marks(document), marks(root)];
      })()`;
      await press(page, 'Open apart');
      expect(await run<unknown[]>(page, state)).toEqual(['Close apart', false, 0, 1]);
      await letIn(page);
      expect(await run<unknown[]>(page, state)).toEqual(['Close apart', false, 0, 1]);
      await page.keyboard.press('Shift');
      expect((await run<unknown[]>(page, state)).slice(2)).toEqual([0, 0]);
      await own.close();
    }, 60_000);
  }

  test('a page that is drawn afresh, since the server had an older one, still shows the window', async () => {
    const page = await served();
    await press(page, 'Open edit');
    await letIn(page, 'take(true)' as 'take()');
    expect([await showing(page), await opened(page)]).toEqual([['Edit'], ['edit']]);
    await page.keyboard.press('Escape');
    await rest(page);
    expect([await showing(page), await run<string>(page, 'document.documentElement.style.overflow')]).toEqual([[], '']);
    await page.close();
  }, 30_000);

  test('any other press is remembered, the last one, and made once', async () => {
    const page = await served();
    await press(page, 'Save');
    await press(page, 'Save');
    await press(page, 'Open and save');
    expect(await showing(page)).toEqual([]);
    await letIn(page);
    expect(await ran(page)).toEqual(['t.save']);
    expect(await opened(page)).toEqual(['edit']);
    await page.close();
  }, 30_000);

  test('a press inside an open window is remembered, and one on a second window is for the stack to judge', async () => {
    const page = await served();
    await press(page, 'Open edit');
    await press(page, 'Sure');
    expect(await showing(page)).toEqual(['Edit']);
    await letIn(page);
    expect(await opened(page)).toEqual(['edit', 'sure']);
    await page.close();
  }, 30_000);

  test('a remembered press whose window was closed since is dropped', async () => {
    const page = await served();
    await press(page, 'Open edit');
    await press(page, 'Send');
    await page.keyboard.press('Escape');
    await letIn(page);
    expect(await ran(page)).toEqual([]);
    await page.close();
  }, 30_000);

  test('a disabled button opens nothing, then or later', async () => {
    const page = await served();
    await page.getByRole('button', { name: 'Open shut', exact: true }).click({ force: true });
    expect(await showing(page)).toEqual([]);
    await letIn(page);
    expect([await showing(page), await opened(page)]).toEqual([[], []]);
    await page.close();
  }, 30_000);

  test('with no script in the head, nothing opens and the page is taken as before', async () => {
    const page = await served(true);
    await press(page, 'Open edit');
    expect(await showing(page)).toEqual([]);
    await letIn(page);
    expect([await opened(page), await ran(page)]).toEqual([[], []]);
    await press(page, 'Open edit');
    await rest(page);
    expect(await opened(page)).toEqual(['edit']);
    await page.close();
  }, 30_000);
});

/**
 * Moves the page in one turn, as a site does. Gives how much of each entrance showed just before, and the least that showed in any
 * frame after. With `slow`, an entrance takes a minute, so it is still under way.
 */
const moved = (page: Page, how: 'whole' | 'apart' | 'guide', slow = false): Promise<{ before: number[]; least: number[] }> =>
  run(
    page,
    `(async () => {
      const inside = root => [...root.querySelectorAll('[data-ir-enter]'), ...[...root.querySelectorAll('*')].flatMap(one => one.shadowRoot ? inside(one.shadowRoot) : [])];
      const arrivals = inside(document);
      const shows = () => arrivals.map(one => one.isConnected ? Number(getComputedStyle(one).opacity) : -1);
      if (${slow}) for (const one of arrivals) for (const [name, value] of [['animation-duration', '60s'], ['animation-timing-function', 'linear']]) one.style.setProperty(name, value, 'important');
      await new Promise(done => setTimeout(done, ${slow} ? 600 : 400));
      await new Promise(done => requestAnimationFrame(() => setTimeout(done)));
      const before = shows();
      test.move('${how}');
      const least = arrivals.map(() => 1);
      for (let frame = 0; frame < 12; frame += 1) {
        await new Promise(done => requestAnimationFrame(done));
        shows().forEach((one, index) => { least[index] = Math.min(least[index], one); });
      }
      return { before, least };
    })()`,
  );

async function readyToMove(from: Browser, options: Parameters<Browser['newPage']>[0] = {}): Promise<Page> {
  const page = await from.newPage(options);
  await page.goto(`http://localhost:${server.port}/t`);
  await page.addScriptTag({ url: '/app.js', type: 'module' });
  await page.waitForSelector('body[data-ready]');
  return page;
}

describe('an entrance on a page that is moved plays once (issue 412)', () => {
  for (const how of ['whole', 'apart', 'guide'] as const) {
    test(`one that has played stays, in a part too: ${how}`, async () => {
      const page = await readyToMove(browser);
      expect(await moved(page, how)).toEqual({ before: [1, 1], least: [1, 1] });
      await page.close();
    });

    test(`one under way goes on from there: ${how}`, async () => {
      const page = await readyToMove(browser);
      const { before, least } = await moved(page, how, true);
      expect(before).toHaveLength(2);
      before.forEach((one, index) => {
        expect(one).toBeGreaterThan(0.005);
        expect(one).toBeLessThan(0.5);
        // The clock counts from the first paint, and the entrance began within a frame or two of it.
        expect(least[index]!).toBeGreaterThan(one * 0.8);
        expect(least[index]!).toBeLessThan(one + 0.02);
      });
      await page.close();
    });
  }

  test.skipIf(!webkitInstalled())('on an iPhone, in WebKit', async () => {
    const phone = await webkit.launch();
    const page = await readyToMove(phone, iPhone);
    expect(await moved(page, 'guide')).toEqual({ before: [1, 1], least: [1, 1] });
    await phone.close();
  }, 60_000);
});

/** Each set of tabs as `chosen tab|words of the panels that show`. */
const sets = (page: Page): Promise<string[]> =>
  run(
    page,
    `[...document.querySelectorAll('[role=tablist]')].map(set => {
      const tabs = [...set.querySelectorAll('[role=tab]')];
      const shown = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls'))).filter(panel => !panel.hidden);
      return tabs.filter(tab => tab.getAttribute('aria-selected') === 'true').map(tab => tab.textContent.trim()) + '|' + shown.map(panel => panel.textContent.trim());
    })`,
  );
const FIRST = ['inside 1|Panel inside 1', 'beside 1|Panel beside 1', 'counted 1|Panel counted 1'];

describe('a tab pressed before the runtime (0145)', () => {
  for (const how of ['take()', "move('whole')", "move('apart')"] as const) {
    test(`is chosen at once, in a window opened early too, and stays: ${how}`, async () => {
      const page = await served();
      expect(await sets(page)).toEqual(FIRST);
      await pressTab(page, 'beside 3');
      await press(page, 'Open tabbed');
      await pressTab(page, 'inside 2');
      const wanted = ['inside 2|Panel inside 2', 'beside 3|Panel beside 3', FIRST[2]!];
      expect(await sets(page)).toEqual(wanted);

      await page.addScriptTag({ url: '/app.js', type: 'module' });
      await page.waitForSelector('body[data-ready]');
      // Each frame from the handover on, so a moment on the first tab would be seen.
      const flips = await run<number>(
        page,
        `(async () => {
          const now = () => [...document.querySelectorAll('[role=tab][aria-selected=true]')].map(one => one.textContent.trim()).join();
          const first = now();
          test.${how};
          let flips = 0;
          for (let frame = 0; frame < 15; frame += 1) { await new Promise(done => requestAnimationFrame(done)); if (now() !== first) flips += 1; }
          return flips;
        })()`,
      );
      expect(flips).toBe(0);
      expect(await sets(page)).toEqual(wanted);
      expect((await ran(page)).sort()).toEqual(['t.chose-beside', 't.chose-inside']);

      // The live tabs carry on from there.
      await pressTab(page, 'inside 3');
      expect((await sets(page))[0]).toBe('inside 3|Panel inside 3');
      await pressTab(page, 'inside 1');
      expect((await sets(page))[0]).toBe(FIRST[0]!);
      await page.close();
    });
  }

  test('one that was not touched says nothing', async () => {
    const page = await served();
    await letIn(page);
    expect([await sets(page), await ran(page)]).toEqual([FIRST, []]);
    await page.close();
  });

  test('a tab that does more waits, and is pressed once', async () => {
    const page = await served();
    await pressTab(page, 'counted 2');
    expect(await sets(page)).toEqual(FIRST);
    await letIn(page);
    expect((await sets(page))[2]).toBe('counted 2|Panel counted 2');
    expect((await ran(page)).sort()).toEqual(['t.chose-counted', 't.count']);
    await page.close();
  });

  test('a window that starts at its first tab does so when opened early again', async () => {
    const page = await served();
    await press(page, 'Open tabbed');
    await pressTab(page, 'inside 2');
    await page.keyboard.press('Escape');
    await press(page, 'Open tabbed');
    expect((await sets(page))[0]).toBe(FIRST[0]!);
    await letIn(page);
    expect([await sets(page), await ran(page)]).toEqual([FIRST, []]);
    await page.close();
  });
});

describe('a mouse click between two tabs (0145)', () => {
  /** A click at a share of the gap after the first tab of the second set, or past its last tab. */
  const clickAt = async (page: Page, where: string): Promise<void> => {
    const at = await run<{ x: number; y: number }>(
      page,
      `(() => {
        const set = document.querySelectorAll('[role=tablist]')[1];
        set.scrollIntoView({ block: 'center' });
        if (set.style.columnGap === '') set.style.setProperty('column-gap', '20px', 'important');
        const [one, two, three] = [...set.querySelectorAll('[role=tab]')].map(tab => tab.getBoundingClientRect());
        return { x: ${where}, y: one.top + one.height / 2 };
      })()`,
    );
    await page.mouse.click(at.x, at.y);
    await rest(page);
  };

  test('goes to the nearer one, with no focus ring', async () => {
    const page = await served();
    await letIn(page);
    await clickAt(page, 'one.right + (two.left - one.right) * 0.8');
    expect((await sets(page))[1]).toBe('beside 2|Panel beside 2');
    expect(await run<boolean>(page, `document.activeElement.textContent.trim() === 'beside 2' && !document.activeElement.matches(':focus-visible:not([data-ir-focus-quiet])')`)).toBe(true);
    await clickAt(page, 'one.right + (two.left - one.right) * 0.2');
    expect((await sets(page))[1]).toBe('beside 1|Panel beside 1');
    expect(await ran(page)).toEqual(['t.chose-beside', 't.chose-beside']);
    await page.close();
  });

  test('past the last tab, or far from any, does nothing', async () => {
    const page = await served();
    await letIn(page);
    await clickAt(page, 'three.right + 6');
    await run(page, `document.querySelectorAll('[role=tablist]')[1].style.setProperty('column-gap', '120px', 'important')`);
    await clickAt(page, '(one.right + two.left) / 2');
    expect([(await sets(page))[1], await ran(page)]).toEqual([FIRST[1]!, []]);
    await page.close();
  });
});
