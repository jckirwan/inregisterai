import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { WRITES } from '../src/render/as-drawn.ts';

/**
 * A page a server drew is as the drawer would have made it: the same bytes from the server's document and a browser's, with
 * nothing in them a filter may trip on, and once the browser has taken it over, nothing on it that the drawer did not put there.
 */
setDefaultTimeout(60_000);

let browser: Browser;
let app = '';
let served: Record<string, string>;

beforeAll(async () => {
  const out = mkdtempSync(join(tmpdir(), 'ir-as-drawn-'));
  const run = (...command: string[]): void => {
    const done = Bun.spawnSync(['bun', ...command], { stdout: 'pipe', stderr: 'pipe' });
    if (done.exitCode !== 0) throw new Error(done.stderr.toString());
  };
  run(join(import.meta.dir, 'dom', 'as-drawn-server.ts'), join(out, 'served.json'));
  run('build', join(import.meta.dir, 'dom', 'as-drawn-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"');
  served = JSON.parse(readFileSync(join(out, 'served.json'), 'utf8')) as typeof served;
  app = readFileSync(join(out, 'app.js'), 'utf8');
  rmSync(out, { recursive: true, force: true });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
});

declare const window: Window & typeof globalThis & { breakLamp(fails?: boolean): void; readonly presses: string[]; drawAll(): Record<string, string>; take(target: HTMLElement, id: string, inSteps: boolean): void; pagePlace(target: HTMLElement, name: string): HTMLElement };

const html = (id: string): string => {
  const found = served[id];
  if (found === undefined) throw new Error(`Nothing was drawn as "${id}".`);
  return found;
};

/** The page as it stands once it was taken over: the HTML of it, and of each part's shadow root. */
interface After {
  readonly html: string;
  readonly wrong: readonly string[];
}

/** Puts a page a server drew into a new document, changes it with `change`, and takes it over. */
async function takeOver(id: string, inSteps = false, change?: (root: HTMLElement) => void, from = html(id)): Promise<After> {
  const page = await browser.newPage();
  const wrong: string[] = [];
  page.on('pageerror', error => wrong.push(String(error)));
  await page.setContent(`<!doctype html><html lang="en"><head><title>Page</title></head><body>${from}</body></html>`);
  if (change !== undefined) await page.evaluate(`(${change.toString()})(document.body.firstElementChild)`);
  await page.addScriptTag({ content: app, type: 'module' });
  await page.waitForFunction(() => 'take' in window);
  await page.evaluate(({ id, inSteps }) => window.take(document.body.firstElementChild as HTMLElement, id, inSteps), { id, inSteps });
  await page.waitForFunction(() => document.querySelector('[data-ir-drawing]') === null);
  // A list puts its own marks right in the turn after what it holds has changed.
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));
  const after = await page.evaluate(() => (document.body.firstElementChild as HTMLElement).outerHTML);
  await page.close();
  return { html: after, wrong };
}

describe('the HTML a server draws', () => {
  test('is the same bytes as the same drawer gives in a browser', async () => {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html lang="en"><body></body></html>');
    await page.addScriptTag({ content: app, type: 'module' });
    await page.waitForFunction(() => 'drawAll' in window);
    const drawn = await page.evaluate(() => window.drawAll());
    await page.close();
    expect(Object.keys(served).length).toBeGreaterThan(8);
    for (const id of Object.keys(served).filter(one => one !== 'atoms-page')) expect([id, drawn[id]]).toEqual([id, served[id]]);
    // The page of every atom has two of the sample's own atoms and its address besides, which are not the product's to write.
    const styles = (whole: string | undefined): string[] => [...(whole ?? '').matchAll(/<(ir-[a-z-]+|video)\b[^>]* style="([^"]*)"/g)].map(found => `${found[1]} ${found[2]}`);
    expect(styles(served['atoms-page']).length).toBeGreaterThan(20);
    expect(styles(drawn['atoms-page'])).toEqual(styles(served['atoms-page']));
  });

  test('a named size container is written in one way', () => {
    expect(html('post-4')).toContain('style="container: wall / inline-size;"');
    expect(html('styled')).toContain('container: inner / inline-size;');
    // One with no name has only the mark: the stylesheet makes it one.
    expect(html('styled')).toContain('data-ir-container=""');
    expect(html('styled')).not.toContain('container-type');
  });

  test('no attribute holds a raw < or >, so a filter that ends a tag at the first > keeps it whole', () => {
    for (const [id, whole] of Object.entries(served)) {
      // As such a filter reads it: everything from `<` to the next `>`. Each tag then has all of its quotes.
      const cut = (whole.replace(/<style>[^]*?<\/style>/g, '').match(/<[a-z][^>]*>/g) ?? []).filter(tag => tag.split('"').length % 2 === 0 || tag.slice(1).includes('<'));
      expect([id, cut]).toEqual([id, []]);
    }
    expect(html('post-4')).toContain('ir:[ir-bar&gt;&amp;]:w-full');
  });

  test('is escaped in one pass, whatever a value holds', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'as-drawn-hostile.ts')], { stdout: 'pipe', stderr: 'pipe' });
    expect(run.stderr.toString()).toBe('');
    const { ms, whole } = JSON.parse(run.stdout.toString()) as { ms: number; whole: boolean };
    expect(whole).toBe(true);
    // The same length of plain words takes about as long.
    expect(ms).toBeLessThan(100);
  });

  test('every value is read back as it was given', async () => {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><html lang="en"><body>${html('styled')}</body></html>`);
    const said = await page.evaluate(() => [...document.querySelectorAll('ir-text[id]')].map(one => [one.getAttribute('text'), one.textContent]));
    const separator = await page.evaluate(() => document.querySelector('ir-list')?.getAttribute('separator'));
    await page.close();
    const words = 'a <b class="c"> & \'d\' > e\u00a0f &gt; "g"';
    expect(said).toEqual([[words, words]]);
    expect(separator).toBe('"<b>"');
  });
});

describe('taking over HTML as the server drew it', () => {
  test('takes nothing off any atom, and no element out', async () => {
    const page = await browser.newPage();
    // The server's own marks, which end here, and the earliest day that one date gives another once both can be read.
    const names = ['data-ir-server', 'data-ir-early-tab', 'min'];
    await page.setContent('<!doctype html><html lang="en"><body></body></html>');
    await page.addScriptTag({ content: app, type: 'module' });
    await page.waitForFunction(() => 'drawAll' in window);
    // Drawing once defines the atoms, so each page below is awake before it is taken over, and only that turn is looked at.
    await page.evaluate(() => void window.drawAll());
    for (const [id, whole] of Object.entries(served)) {
      const lost = await page.evaluate(({ id, names, whole }) => {
        document.body.setHTMLUnsafe(whole);
        const root = document.body.firstElementChild as HTMLElement;
        const watch = new MutationObserver(() => undefined);
        for (const one of [root, root.querySelector('[data-ir-part]')?.shadowRoot]) if (one) watch.observe(one, { subtree: true, childList: true, attributes: true, attributeOldValue: true });
        window.take(root, id, false);
        const had = new Map<Element, Set<string>>();
        return watch.takeRecords().flatMap(({ target, attributeName, oldValue, removedNodes }) => {
          const element = target as HTMLElement;
          if (attributeName === null) return [...removedNodes].filter(node => node instanceof Element && node.hasAttribute('data-ir-made')).map(node => `${element.localName} < ${node.nodeName}`);
          if (!element.hasAttribute('data-ir-made') || names.includes(attributeName)) return [];
          const before = had.get(element) ?? new Set();
          had.set(element, before);
          // One it had is gone at the end, or was gone for a moment and was written again.
          const gone = oldValue === null ? before.has(attributeName) : !element.hasAttribute(attributeName);
          if (oldValue !== null) before.add(attributeName);
          return gone ? [`${element.localName}.${attributeName}`] : [];
        });
      }, { id, names, whole });
      expect([id, lost]).toEqual([id, []]);
    }
    await page.close();
  });
});

/** Ways saved HTML may differ from what was drawn. Each runs in the page, so it uses nothing from here. */
const CHANGES: Readonly<Record<string, (root: HTMLElement) => void>> = {
  'a handler on an atom': root => root.querySelectorAll('[data-ir-made]:not([data-ir-place])').forEach(one => one.setAttribute('onclick', 'window.hit = true')),
  'a handler on an element inside an atom': root => root.querySelectorAll('ir-button > button, ir-text > p, ir-heading > *').forEach(one => one.setAttribute('onpointerenter', 'window.hit = true')),
  'a mark that says an element inside an atom is a place, with a handler': root => root.querySelectorAll('ir-button > button, ir-text > p, ir-heading > *').forEach(one => {
    one.setAttribute('data-ir-place', 'words');
    one.setAttribute('onclick', 'window.hit = true');
    if (one.matches('ir-button > button, ir-text > p')) one.setAttribute('role', 'link');
  }),
  'a class on an atom': root => root.querySelectorAll('[data-ir-made]:not([data-ir-place])').forEach(one => one.classList.add('stray', 'ir:hidden')),
  'a style on an atom': root => root.querySelectorAll<HTMLElement>('[data-ir-made]:not([data-ir-place])').forEach(one => { one.style.display = 'none'; one.style.setProperty('position', 'fixed', 'important'); }),
  'a setting on an atom': root => {
    root.querySelectorAll('ir-stack').forEach(one => one.setAttribute('height', 'screen'));
    root.querySelectorAll('ir-button').forEach(one => one.setAttribute('disabled', 'true'));
    root.querySelectorAll('ir-text').forEach(one => one.setAttribute('truncate', 'true'));
  },
  'an attribute no atom has': root => root.querySelectorAll('[data-ir-made]:not([data-ir-place])').forEach(one => { one.setAttribute('title', 'stray'); one.setAttribute('contenteditable', 'true'); }),
  'a mark that hides an atom': root => root.querySelectorAll('ir-text, ir-heading').forEach(one => { one.setAttribute('data-ir-leaving', ''); one.setAttribute('data-ir-print', 'only'); }),
  'an element among what a slot holds': root => root.querySelectorAll('ir-stack, ir-card, ir-columns, ir-container, ir-row, ir-list, [data-ir-wrap]').forEach(one => {
    one.prepend(Object.assign(document.createElement('em'), { textContent: 'stray' }));
    one.append(Object.assign(document.createElement('a'), { href: 'https://other.example', textContent: 'stray' }));
  }),
  'words among what a slot holds': root => root.querySelectorAll('ir-stack, ir-card, [data-ir-wrap]').forEach(one => one.append('stray')),
  'an element round an atom': root => root.querySelectorAll('ir-stack > ir-text, ir-card > ir-heading').forEach(one => {
    const round = document.createElement('p');
    one.before(round);
    round.append(one);
  }),
  'an element and a stylesheet at the top of the page': root => {
    root.prepend(Object.assign(document.createElement('style'), { textContent: '[data-ir-server="x"]{grid-column:1} body{display:none}' }));
    root.append(Object.assign(document.createElement('p'), { textContent: 'stray' }));
  },
};

describe('taking over HTML that was changed since', () => {
  const ids = ['post-1', 'post-2', 'post-4', 'post-6', 'styled', 'parted'];
  let whole: Record<string, string>;
  beforeAll(async () => {
    whole = {};
    for (const id of ids) {
      const { html: after, wrong } = await takeOver(id);
      expect(wrong).toEqual([]);
      whole[id] = after;
    }
  });

  for (const [name, change] of Object.entries(CHANGES)) {
    test(`${name} goes, and the page is as it would have been`, async () => {
      for (const id of ids) {
        for (const inSteps of [false, true]) {
          const { html: after, wrong } = await takeOver(id, inSteps, change);
          expect([id, inSteps, wrong]).toEqual([id, inSteps, []]);
          expect([id, inSteps, after]).toEqual([id, inSteps, whole[id] as string]);
        }
      }
    });
  }

  test("what the site put in a place is the site's, whatever it holds", async () => {
    const own = '<em class="ours" style="display: block;" onclick="window.ours = true">My <b>own</b></em>, and words<style>.ours{color:red}</style>';
    const from = html('post-4').replace(/(<div data-ir-place="words"[^>]*)>/, `$1 class="ours" title="Ours" onclick="window.ours = true">${own}`);
    const { html: after } = await takeOver('post-4', true, undefined, from);
    expect(after).toContain(own);
    expect(after).toMatch(/<div data-ir-place="words"[^>]* class="ours" title="Ours" onclick="window.ours = true">/);
  });

  test('a place a site asks for before the page is drawn is the real one, not an element that says it is', async () => {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><html lang="en"><body>${html('post-4')}</body></html>`);
    await page.addScriptTag({ content: app, type: 'module' });
    await page.waitForFunction(() => 'take' in window);
    const found = await page.evaluate(async () => {
      const target = document.body.firstElementChild as HTMLElement;
      const real = target.querySelector('[data-ir-place="words"]') as HTMLElement;
      const forged = '<div data-ir-place="words" onclick="window.hit = true"></div><button data-ir-place="words" onclick="window.hit = true"></button>';
      target.insertAdjacentHTML('afterbegin', forged);
      const first = target.querySelector('[data-ir-place="words"]') !== real;
      const asked = window.pagePlace(target, 'words') === real;
      window.take(target, 'post-4', false);
      await new Promise(done => setTimeout(done, 50));
      return { first, asked, handlers: target.querySelectorAll('[onclick]').length, places: target.querySelectorAll('[data-ir-place="words"]').length, stays: real.isConnected };
    });
    await page.close();
    expect(found).toEqual({ first: true, asked: true, handlers: 0, places: 1, stays: true });
  });

  /** Takes over a page with a company's own atom on it, once `change` has run on it with its atoms awake. Says what is left. */
  const lit = async (change: (target: HTMLElement) => void): Promise<object> => {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><html lang="en"><body>${html('lit')}</body></html>`);
    await page.addScriptTag({ content: app, type: 'module' });
    await page.waitForFunction(() => 'take' in window);
    const left = await page.evaluate(code => {
      const target = document.body.firstElementChild as HTMLElement;
      const root = target.querySelector('[data-ir-part]')?.shadowRoot as ShadowRoot;
      (new Function(`return (${code})`)() as (target: HTMLElement) => void)(target);
      let threw = '';
      try {
        window.take(target, 'lit', false);
      } catch (error) {
        threw = String(error);
      }
      const count = (selector: string): number => target.querySelectorAll(selector).length + root.querySelectorAll(selector).length;
      return { threw, handlers: count('[onclick]'), marks: count('[data-ir-place]'), moods: count('[mood]'), titles: count('ir-test-lamp[title]'), ...('names' in window ? { names: (Reflect.get(window, 'names') as () => unknown)() } : {}) };
    }, change.toString());
    await page.close();
    return left;
  };

  test("an element that gives its settings as a Set stops nothing, and may not keep a handler by calling it a setting", async () => {
    const left = await lit(target => {
      customElements.define('own-b', class extends HTMLElement { static readonly observedAttributes = new Set(['onmood', 'onclick']) as unknown as string[]; });
      (target.querySelector('ir-test-lamp') as HTMLElement).innerHTML = '<own-b mood="" onmood="1" onclick="1"></own-b><b data-ir-place="q" onclick="1"></b>';
      if (target.querySelector('own-b') === null) throw new Error('Nothing was put in.');
    });
    expect(left).toEqual({ threw: '', handlers: 0, marks: 0, moods: 1, titles: 0 });
  });

  test('only a name that the code of an element declares, and that no browser runs, stays as a setting', async () => {
    const left = await lit(target => {
      // Every name this browser has a property for, and those that a browser runs with none.
      const known = [...new Set([window, document, HTMLElement.prototype, SVGElement.prototype].flatMap(one => { const names: string[] = []; for (const name in one) if (/^on[a-z]+$/.test(name)) names.push(name); return names; }))];
      const without = 'onautocomplete onautocompleteerror onbeforefilter ondismiss onfocusin onfocusout ongesturechange ongestureend ongesturestart onloadend onlocation onmouselongtap onmozorientationchange onmozpointerlockchange onmozpointerlockerror onmozlater onmslater onwebkitlater onoverscroll onpointerlockchange onpointerlockerror onpointerrawupdate onpromptaction onpromptdismiss onresolve onstream ontouchcancel ontouchend ontouchforcechange ontouchmove ontouchstart onvalidationstatuschange onwebkitbeginfullscreen onwebkitendfullscreen onwebkitkeyadded onwebkitkeyerror onwebkitkeymessage'.split(' ');
      const all = [...known, ...without];
      if (known.length < 90) throw new Error('Too few names to prove a thing.');
      customElements.define('own-all', class extends HTMLElement { static readonly observedAttributes = [...all, 'ongoing']; });
      customElements.define('own-none', class extends HTMLElement {});
      // The window's own handlers, such as `onstorage`, may stay as settings: on an element they never run. The rest are not to be there at all.
      const runs = (one: Element, name: string): boolean => {
        Reflect.set(window, 'hit', false);
        one.dispatchEvent(new Event(name.slice(2)));
        return Reflect.get(window, 'hit') === true || name in HTMLElement.prototype || without.includes(name);
      };
      const lamp = target.querySelector('ir-test-lamp') as HTMLElement;
      for (const name of ['own-all', 'own-none', 'not-defined']) {
        const one = lamp.appendChild(document.createElement(name));
        for (const each of [...all, 'ongoing']) one.setAttribute(each, 'window.hit = true');
      }
      // The same name in a drawing is not that element, and has none of its code.
      lamp.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'own-all')).setAttribute('ongoing', '1');
      Reflect.set(window, 'names', () => Array.from(lamp.children, one => [one.namespaceURI?.endsWith('svg') === true ? 'svg' : one.localName, one.getAttributeNames().filter(name => name === 'ongoing' || runs(one, name))]));
    });
    expect(left).toMatchObject({ threw: '', names: [['own-all', ['ongoing']], ['own-none', []], ['not-defined', []], ['svg', []]] });
  });

  test("a setting the page did not give goes from a company's own atom that gives its settings as a Set", async () => {
    const left = await lit(target => {
      const lamp = target.querySelector('ir-test-lamp') as HTMLElement;
      for (const name of ['mood', 'onclick', 'title']) lamp.setAttribute(name, '1');
    });
    // Its own code may have written the title.
    expect(left).toEqual({ threw: '', handlers: 0, marks: 0, moods: 0, titles: 1 });
  });

  test('a mark that says an element is a place goes from the shadow root of a part too', async () => {
    const left = await lit(target => {
      const text = target.querySelector('[data-ir-part]')?.shadowRoot?.querySelector('ir-text') as HTMLElement;
      text.setAttribute('data-ir-place', 'q');
      text.setAttribute('onclick', '1');
    });
    expect(left).toEqual({ threw: '', handlers: 0, marks: 0, moods: 0, titles: 0 });
  });

  /** Classes that a browser takes, and that cannot be read. Each runs in the page, before the runtime is there. */
  const UNREADABLE: Readonly<Record<string, (root: HTMLElement) => void>> = {
    'a list of settings that fails once it is defined': root => {
      let fails = false;
      customElements.define('own-bad', class extends HTMLElement { static get observedAttributes(): string[] { if (fails) throw new Error('No.'); return ['onmood']; } });
      fails = true;
      (root.querySelector('ir-test-lamp') as HTMLElement).innerHTML = '<own-bad onmood="1" onclick="1"></own-bad><b onclick="1"></b>';
    },
    'an answer of its own to whether an element is one': root => {
      customElements.define('own-bad', class extends HTMLElement { static readonly observedAttributes = ['onmood']; static override [Symbol.hasInstance](): boolean { throw new Error('No.'); } });
      (root.querySelector('ir-test-lamp') as HTMLElement).innerHTML = '<own-bad onmood="1" onclick="1"></own-bad><b onclick="1"></b>';
    },
    'nothing for a list of settings': root => {
      customElements.define('own-bad', class extends HTMLElement { static readonly observedAttributes = null; });
      (root.querySelector('ir-test-lamp') as HTMLElement).innerHTML = '<own-bad onmood="1" onclick="1"></own-bad><b onclick="1"></b>';
    },
  };
  for (const [name, change] of Object.entries(UNREADABLE)) {
    test(`an element whose class has ${name} does not stop the page, and keeps no handler`, async () => {
      for (const inSteps of [false, true]) {
        const { html: after, wrong } = await takeOver('lit', inSteps, change);
        expect(wrong).toEqual([]);
        expect(after).toContain('<own-bad></own-bad><b></b>');
        expect(after).not.toContain('data-ir-drawing');
      }
    });
  }

  for (const early of [false, true]) test(`a press is answered once on a page drawn again after a draw that failed ${early ? 'as it was made' : 'as it was put right'}`, async () => {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><html lang="en"><body>${html('lit')}</body></html>`);
    await page.addScriptTag({ content: app, type: 'module' });
    await page.waitForFunction(() => 'take' in window);
    const heard = await page.evaluate(early => {
      const target = document.body.firstElementChild as HTMLElement;
      const button = target.querySelector('ir-button') as HTMLElement;
      const press = (): number => {
        window.presses.length = 0;
        (target.querySelector('ir-button > button') as HTMLElement).click();
        return window.presses.length;
      };
      // The words after the button are taken over after it is listened to.
      const words = target.querySelector('ir-button ~ ir-text') as HTMLElement;
      if (early) words.getAttribute = name => { if (name === 'text') throw new Error('No.'); return Element.prototype.getAttribute.call(words, name); };
      else {
        target.querySelector('ir-test-lamp')?.setAttribute('mood', '1');
        window.breakLamp();
      }
      let threw = false;
      try {
        window.take(target, 'lit', false);
      } catch {
        threw = true;
      }
      const failed = press();
      window.breakLamp(false);
      Reflect.deleteProperty(words, 'getAttribute');
      window.take(target, 'lit', false);
      return { threw, failed, kept: target.contains(button), again: press() };
    }, early);
    await page.close();
    expect(heard).toEqual({ threw: true, failed: 0, kept: true, again: 1 });
  });

  test('no handler is left when the code of an element fails while the page is put right', async () => {
    const left = await lit(target => {
      const lamp = target.querySelector('ir-test-lamp') as HTMLElement;
      lamp.innerHTML = '<b onclick="1"></b><x-y onfocusin="1"></x-y><own-c ongoing="1" onfocusin="1"></own-c>';
      customElements.define('own-c', class extends HTMLElement { static readonly observedAttributes = ['ongoing', 'onfocusin']; });
      Reflect.set(window, 'names', () => [...lamp.querySelectorAll('*')].flatMap(one => one.getAttributeNames()));
      lamp.setAttribute('mood', '1');
      for (const one of [...target.querySelectorAll('ir-text'), ...(target.querySelector('[data-ir-part]')?.shadowRoot?.querySelectorAll('ir-text, ir-text > p') ?? [])]) one.setAttribute('onclick', '1');
      window.breakLamp();
    });
    expect(left).toMatchObject({ threw: 'Error: The lamp is broken.', handlers: 0, names: [] });
  });

  test('a stylesheet and a handler put in the shadow root of a part go', async () => {
    const inside = async (change: boolean): Promise<string> => {
      const page = await browser.newPage();
      await page.setContent(`<!doctype html><html lang="en"><body>${html('shadowed')}</body></html>`);
      const isRoot = await page.evaluate(change => {
        const root = document.querySelector('[data-ir-part]')?.shadowRoot;
        if (change) {
          root?.append(Object.assign(document.createElement('style'), { textContent: '[data-ir-server]{display:none}' }), Object.assign(document.createElement('p'), { textContent: 'stray' }));
          root?.querySelector('ir-text')?.setAttribute('onclick', 'window.hit = true');
          root?.querySelector('p')?.setAttribute('onclick', 'window.hit = true');
        }
        return root instanceof ShadowRoot;
      }, change);
      expect(isRoot).toBe(true);
      await page.addScriptTag({ content: app, type: 'module' });
      await page.waitForFunction(() => 'take' in window);
      await page.evaluate(() => window.take(document.body.firstElementChild as HTMLElement, 'shadowed', false));
      const drawn = await page.evaluate(() => document.querySelector('[data-ir-part]')?.shadowRoot?.innerHTML ?? '');
      await page.close();
      return drawn;
    };
    const whole = await inside(false);
    const changed = await inside(true);
    expect(whole).toContain('<link rel="stylesheet" href="/atoms.css">');
    expect(whole).toContain('grid-template-columns');
    expect(whole).not.toContain('<style>');
    expect(whole).not.toContain('data-ir-server');
    expect(changed).toBe(whole);
  });

  test('hostile text, however long, does not hold the page up', async () => {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html lang="en"><body></body></html>');
    await page.addScriptTag({ content: app, type: 'module' });
    await page.waitForFunction(() => 'drawAll' in window);
    await page.evaluate(() => void window.drawAll());
    const took = (change: boolean) => page.evaluate(({ whole, change }) => {
      document.body.innerHTML = whole;
      const root = document.body.firstElementChild as HTMLElement;
      if (change) {
        // Rules like the server's own, with an end that is not: a pattern that can read them in several ways tries every one.
        const rules = '@media x {[data-ir-server="s1"]{grid-column:1}}'.repeat(5_000) + '[data-ir-server="s1"]{grid-column:1}'.repeat(5_000);
        root.prepend(Object.assign(document.createElement('style'), { textContent: `${rules}!` }));
        root.querySelector('ir-text')?.setAttribute('class', `ir:block ${Array.from({ length: 20_000 }, (_, at) => `x${at}`).join(' ')}`);
      }
      const start = performance.now();
      window.take(root, 'post-1', false);
      return { ms: performance.now() - start, html: root.outerHTML };
    }, { whole: html('post-1'), change });
    await took(false);
    const plain = await took(false);
    const hostile = await took(true);
    await page.close();
    expect(hostile.html).toBe(plain.html);
    expect(hostile.ms - plain.ms).toBeLessThan(50);
  });

  test("a company's own atom keeps what it may have written on its tag, and loses a handler", async () => {
    const after = await takeOver('atoms-page', false, root => root.querySelectorAll('ir-band').forEach(one => { one.setAttribute('onclick', 'window.hit = true'); one.setAttribute('title', 'Its own'); }));
    const bands = after.html.match(/<ir-band [^>]*>/g) ?? [];
    expect(bands.length).toBeGreaterThan(3);
    expect(bands.filter(tag => tag.includes('onclick'))).toEqual([]);
    expect(bands.every(tag => tag.includes('title="Its own"') && tag.includes('--band-muted'))).toBe(true);
  });

  test('every style an atom writes on its own tag is in the list of what it may keep', () => {
    const folder = join(import.meta.dir, '..', 'src', 'blocks');
    const missing: string[] = [];
    for (const file of readdirSync(folder).filter(name => name.endsWith('.ts'))) {
      const code = readFileSync(join(folder, file), 'utf8');
      const atom = `ir-${file.slice(0, -3)}`;
      const names = new Set([...code.matchAll(/this\.style\.setProperty\('([a-z][\w-]+)'/g)].map(([, name = '']) => name));
      for (const call of code.matchAll(/inline\(this, \{/g)) {
        let end = call.index + call[0].length;
        for (let depth = 1; depth > 0; end += 1) depth += code[end] === '{' ? 1 : code[end] === '}' ? -1 : 0;
        for (const [, name = ''] of code.slice(call.index + call[0].length, end).matchAll(/(?:^|[{,\s])'?([a-z][a-z-]+)'?:\s/g)) names.add(name);
      }
      const kept = WRITES[atom] ?? [];
      // A browser keeps `margin-inline` as its two sides.
      for (const name of names) if (!kept.includes(`style:${name}`) && !kept.includes(`style:${name}-start`)) missing.push(`${atom} ${name}`);
    }
    expect(missing).toEqual([]);
  });
});
