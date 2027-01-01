import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/**
 * A setting changed after the first draw draws as if it had been there from the start (issue 375), as when a page binds a
 * stack's look to state. Every atom and every choice, yes or no and scale setting, in one browser.
 */

const ROOT = join(import.meta.dir, '..', '..', '..');
const definition = loadDefinition(join(ROOT, 'definition'));

/** What a use of an atom needs before it draws anything, besides its required words. */
const NEEDED: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  link: { to: '/elsewhere', icon: 'menu', badgecount: '3', badgelabel: 'unread' },
  'outside-link': { href: 'https://example.com' },
  button: { icon: 'menu' },
  disclosure: {},
  columns: {},
};

interface Setting { readonly atom: string; readonly name: string; readonly values: readonly (string | null)[]; readonly given: Record<string, string> }

function settings(): Setting[] {
  const out: Setting[] = [];
  for (const card of Object.values(definition.entries)) {
    if (card.level !== 'atom' || card.kind !== 'coded') continue;
    const words = Object.fromEntries(Object.entries(card.text ?? {}).map(([name, slot]) => [name, slot.shape === 'plain' ? `words ${name}` : '']).filter(([, value]) => value !== ''));
    for (const [name, schema] of Object.entries(card.props?.properties ?? {})) {
      const steps = schema.enum ?? (schema.type === 'boolean' ? [true, false] : undefined);
      if (steps === undefined) continue;
      // A scale's steps are all drawn alike, so its first and last stand for them.
      const chosen = schema.scale === undefined ? steps : [steps[0]!, steps.at(-1)!];
      // A setting that may change by screen is also given two steps.
      const byScreen = schema.responsive === true ? [`${String(chosen[0])} lg:${String(chosen.at(-1))}`] : [];
      out.push({ atom: card.name, name, values: [null, ...chosen.map(String), ...byScreen], given: { ...words, ...NEEDED[card.name] } });
    }
  }
  return out;
}

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let page: Page;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'changed-settings-'));
  const built = Bun.spawnSync(['bun', 'build', join(ROOT, 'tools', 'keys', 'entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const atoms = await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder)));
  const sheets: Record<string, string> = { '/atoms.css': atoms, '/brand.css': brandStylesheet(definition) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const url = new URL(request.url);
      if (url.pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[url.pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Changed</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brand.css"></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction(() => Reflect.get(window, 'ready') === true);
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
}, 30_000);

/** Every change of one setting that leaves the block drawn differently from one that had the value from the start. */
function differences(setting: Setting): Promise<string[]> {
  return page.evaluate(async ({ atom, name, values, given }) => {
    // A turn, and for a block that places or draws on the next frame two frames, so it has done it.
    const turn = (): Promise<void> => new Promise(done => (['masonry', 'plot'].includes(atom) ? requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0))) : setTimeout(done, 0)));
    document.body.replaceChildren();
    const host = document.createElement('div');
    host.dataset['brand'] = 'a';
    document.body.append(host);
    const make = (value: string | null): HTMLElement => {
      const element = document.createElement(`ir-${atom}`);
      for (const [key, text] of Object.entries(given)) element.setAttribute(key, text);
      if (value !== null) element.setAttribute(name, value);
      else element.removeAttribute(name);
      // Something for a block with a slot to hold.
      const button = document.createElement('ir-button');
      button.setAttribute('label', 'Held');
      const words = document.createElement('ir-text');
      words.setAttribute('text', 'Held words');
      // Placed in a slot, as the page drawer says, so the block does not dress their controls as its own.
      button.dataset['irSlot'] = words.dataset['irSlot'] = '';
      element.append(button, words);
      host.append(element);
      return element;
    };
    /** What is drawn, with the made-up ids and the order of classes and rules left out. */
    const drawn = (node: Node): string => {
      if (node.nodeType === 3) return node.textContent ?? '';
      if (!(node instanceof Element)) return '';
      const attributes = [...node.attributes].map(({ name: key, value }) => {
        const said = key === 'class' ? [...node.classList].sort().join(' ') : key === 'style' ? value.split(';').map(one => one.trim()).filter(Boolean).sort().join(';') : value;
        return `${key}="${said.replace(/(ir-[a-z-]*?|anchor-)\d+/g, '$1#')}"`;
      }).filter(one => one !== 'class=""' && one !== 'style=""').sort();
      const live = node instanceof HTMLInputElement ? ` checked=${node.checked} value=${node.value}` : node instanceof HTMLDetailsElement ? ` isopen=${node.open}` : '';
      return `<${node.localName} ${attributes.join(' ')}${live}>${[...node.childNodes].map(drawn).join('')}</>`;
    };
    const found: string[] = [];
    for (const to of values) {
      const fresh = make(to);
      await turn();
      const wanted = drawn(fresh);
      fresh.remove();
      for (const from of values) {
        if (from === to) continue;
        const changed = make(from);
        await turn();
        if (to === null) changed.removeAttribute(name);
        else changed.setAttribute(name, to);
        await turn();
        const got = drawn(changed);
        changed.remove();
        if (got === wanted) continue;
        // Once a password, always a secret, though the page may show it: that mark is meant to stay.
        if (got.replaceAll(' data-ir-secret=""', '') === wanted.replaceAll(' data-ir-secret=""', '')) continue;
        let at = 0;
        while (got[at] === wanted[at]) at += 1;
        found.push(`${atom} ${name} ${from} -> ${to}: has ${got.slice(Math.max(0, at - 80), at + 120)} | from the start ${wanted.slice(Math.max(0, at - 80), at + 120)}`);
        break;
      }
    }
    return found;
  }, setting);
}

describe('a setting changed after the first draw', () => {
  test('draws every atom as if it had been there from the start', async () => {
    const found: string[] = [];
    const all = settings();
    expect(all.length).toBeGreaterThan(100);
    for (const setting of all) found.push(...(await differences(setting)));
    expect(found).toEqual([]);
  }, 300_000);
});
