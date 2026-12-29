import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { definition as sample } from '../src/definition.ts';
import { blockProblems, isBlockId, piecesOfBlock } from '../src/render/block-page.ts';
import { POST, withPostBlocks } from './dom/block-post.ts';

/**
 * One composition drawn by itself, and many of them in one post (0149): what is handed in is only a value, blocks drawn apart share
 * nothing, and the browser takes all of them over with one contract layer.
 */
setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let made: { blocks: Record<string, string>; problems: string[]; again: boolean; drawn: { scripts: number; words: string[] }; refused: Record<string, string>; alone: { id: string; names: string[]; same: boolean }[] };

beforeAll(async () => {
  const out = mkdtempSync(join(tmpdir(), 'ir-block-'));
  const run = (...command: string[]): void => {
    const done = Bun.spawnSync(['bun', ...command], { stdout: 'pipe', stderr: 'pipe' });
    if (done.exitCode !== 0) throw new Error(done.stderr.toString());
  };
  run(join(import.meta.dir, 'dom', 'block-server.ts'), join(out, 'post.json'));
  run('build', join(import.meta.dir, 'dom', 'block-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"');
  made = JSON.parse(readFileSync(join(out, 'post.json'), 'utf8')) as typeof made;
  const app = readFileSync(join(out, 'app.js'), 'utf8');
  rmSync(out, { recursive: true, force: true });
  // The site puts its own words in a place before it sends the post.
  const post = Object.values(made.blocks).map(html => `<p>Words of the post.</p>${html.replace(/(<div data-ir-place="words"[^>]*>)/, '$1<em>My own words.</em>')}`).join('');
  const definition = loadDefinition(join(ROOT, 'definition'));
  const files: Record<string, readonly [string, string]> = {
    '/': [`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Post</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body>${post}</body></html>`, 'text/html'],
    '/app.js': [app, 'text/javascript'],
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

interface Given {
  readonly layer: { readonly state: { get(): Record<string, Record<string, unknown>> } };
  take(inSteps: boolean, only?: readonly string[]): void;
}
declare const window: Window & typeof globalThis & Given;

/** Shows the post as the server sent it, with what goes wrong on it kept. */
async function open(before?: (page: Page) => Promise<void>): Promise<{ page: Page; wrong: string[] }> {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const wrong: string[] = [];
  page.on('pageerror', error => wrong.push(String(error)));
  page.on('console', line => {
    if (line.type() === 'error' && !line.text().includes('404')) wrong.push(line.text());
  });
  await page.goto(`http://localhost:${server.port}/`);
  await before?.(page);
  await page.addScriptTag({ url: '/app.js', type: 'module' });
  await page.waitForFunction(() => 'take' in window);
  return { page, wrong };
}
const awake = (page: Page): Promise<unknown> => page.waitForFunction(() => customElements.get('ir-text-field') !== undefined && document.querySelector('[data-ir-drawing]') === null);
/** Ids on the page that more than one element has, and ARIA links that lead nowhere. */
const idFaults = (page: Page): Promise<{ twice: string[]; lost: string[] }> =>
  page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map(one => one.id);
    const links = ['aria-labelledby', 'aria-controls', 'aria-describedby', 'for'].flatMap(name => [...document.querySelectorAll(`[${name}]`)].filter(one => !one.localName.startsWith('ir-')).flatMap(one => (one.getAttribute(name) ?? '').split(/\s+/).filter(id => id !== '')));
    return { twice: ids.filter((id, index) => ids.indexOf(id) !== index), lost: links.filter(id => !ids.includes(id)) };
  });

describe('a composition drawn by itself on a server', () => {
  test('is drawn, says its id, and nothing is wrong with what the post hands in', () => {
    expect(made.problems).toEqual([]);
    for (const { id, block } of POST) expect(made.blocks[id]).toStartWith(`<div lang="en" dir="ltr" data-ir-page="block:${block}"`);
    for (const { id } of POST) expect(made.blocks[id]).toContain(`data-ir-block="${id}"`);
    expect(made.blocks['post-1']).toContain('Choose Solo');
    // It has no frame of its own: the post round it has.
    expect(made.blocks['post-1']).not.toContain('min-h-dvh');
  });

  test('blocks drawn apart share no id and no layout rule, and each is the same whenever it is drawn', () => {
    const post = Object.values(made.blocks).join('');
    const all = (pattern: RegExp): string[] => [...post.matchAll(pattern)].map(found => found[1] ?? '');
    const ids = all(/ id="([^"]+)"/g);
    expect(ids.length).toBeGreaterThan(10);
    expect(new Set(ids).size).toBe(ids.length);
    const layouts = all(/ data-ir-server="([^"]+)"/g);
    expect(layouts).toEqual(['post-4_s1', 'post-5_s1']);
    expect(made.blocks['post-5']).toContain('[data-ir-server="post-5_s1"]{grid-template-columns');
    expect(made.again).toBe(true);
  });

  test('a value is only ever a value: not a bind, a word, an action or markup', () => {
    expect(made.drawn).toEqual({ scripts: 0, words: ['{"$bind":"props.plan.id"} @props.plan.id #hello', '</p><script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<b>Pick</b>'] });
  });

  test('a place is one empty element for the site to fill', () => {
    expect(made.blocks['post-5']).toMatch(/<div data-ir-place="words"[^>]*><\/div>/);
  });

  test('only a composition is drawn, and only with an id that can be one', () => {
    for (const name of ['atom', 'page', 'none']) expect(made.refused[name]).toContain('no composition named');
    expect(made.refused['id']).toContain('needs an id of its own');
  });
});

describe('what a block is drawn from, by the pieces of the index (0124)', () => {
  test('drawn from those pieces and nothing else, each block is the same', () => {
    expect(made.alone.filter(one => !one.same)).toEqual([]);
    expect(made.alone.find(one => one.id === 'post-1')?.names).toEqual(['assets', 'atoms', 'block:plan-card', 'library', 'words:en']);
    // What was put in its slots is in the list too.
    expect(made.alone.find(one => one.id === 'post-6')?.names).toEqual(['assets', 'atoms', 'block:plan-card', 'block:signup-form', 'block:tab-set', 'library', 'words:en']);
  });

  test('a composition is followed through every list of its nodes, a loop ends, and a language brings the ones it falls back to', () => {
    const block = (name: string, composition: object[]): object => ({ name, level: 'block', kind: 'composition', composition });
    const source = {
      manifest: { defaultLanguage: 'en' },
      words: { en: {}, pt: {}, 'pt-BR': {}, fr: {} },
      entries: { a: block('a', [{ use: 'stack', slots: { items: [{ use: 'b' }] } }]), b: block('b', [{ use: 'stack', when: true, otherwise: [{ use: 'c' }] }]), c: block('c', [{ use: 'a' }]), d: block('d', []), stack: { name: 'stack', level: 'atom', kind: 'coded' } },
    } as never;
    expect(piecesOfBlock(source, { block: 'a' }, 'pt-BR')).toEqual(['assets', 'atoms', 'block:a', 'block:b', 'block:c', 'library', 'words:en', 'words:pt', 'words:pt-BR']);
    expect(piecesOfBlock(source, { block: 'd' })).toEqual(['assets', 'atoms', 'block:d', 'library', 'words:en']);
  });
});

describe('what does not fit a card is said, without saying what was given', () => {
  const definition = withPostBlocks(sample);
  const SECRET = 'said-by-no-one';
  const plan = { id: 'a', name: 'A', features: [] };
  const good = { block: 'plan-card', props: { plan }, text: { chooseLabel: 'Pick' } };
  const at = (given: unknown): string[] => {
    const problems = blockProblems(definition, given);
    expect(JSON.stringify(problems)).not.toContain(SECRET);
    return problems.map(one => `${one.at}: ${one.problem}`);
  };

  test('nothing for one that fits, in slots too', () => {
    expect(at(good)).toEqual([]);
    for (const { id: _id, ...one } of POST) expect(at(one)).toEqual([]);
  });

  test('each thing that does not', () => {
    const missing = 'is missing';
    const unfit = 'does not fit the shape on its card';
    for (const [given, said] of [
      [undefined, [': is not a block']],
      [{ block: SECRET }, [': names no composition of the definition']],
      [{ block: 'button' }, [': names no composition of the definition']],
      [{ block: '__proto__' }, [': names no composition of the definition']],
      [{ ...good, [SECRET]: 1 }, [': has a field that is not one of block, props, text, slots']],
      [{ ...good, key: 'a' }, [': has a field that is not one of block, props, text, slots']],
      [{ block: 'plan-card' }, [`props.plan: ${missing}`, `text.chooseLabel: ${missing}`]],
      [{ ...good, props: { plan: { ...plan, [SECRET]: 1 } } }, [`props.plan: ${unfit}`]],
      [{ ...good, props: { plan, picked: { $bind: SECRET } } }, [`props.picked: ${unfit}`]],
      [{ ...good, props: { plan, [SECRET]: 1 } }, ['props: has a setting the card does not have']],
      [{ ...good, props: { plan, variant: SECRET } }, ['props.variant: is not a variant it has']],
      [{ ...good, props: [] }, ['props: is not an object']],
      [{ ...good, text: { chooseLabel: { $word: SECRET } } }, ['text.chooseLabel: is not text']],
      [{ ...good, text: { chooseLabel: 'a', [SECRET]: 'b' } }, ['text: has words the card does not have']],
      [{ ...good, slots: { [SECRET]: [] } }, ['slots: has a slot the card does not have']],
      [{ block: 'post-wall', slots: { items: {} } }, ['slots.items: is not a list']],
      [{ block: 'post-wall', slots: { items: [good, { use: 'button' }] } }, ['slots.items[1]: names no composition of the definition']],
      [{ block: 'post-wall', slots: { items: [{ ...good, key: 1 }] } }, ['slots.items[0].key: is not text']],
      [{ block: 'post-wall', slots: { items: [{ block: 'post-wall', slots: { items: [{ block: 'plan-card', props: { plan } }] } }] } }, [`slots.items[0].slots.items[0].text.chooseLabel: ${missing}`]],
      [{ block: 'post-wall', slots: { items: [{ place: `"${SECRET}` }] } }, ['slots.items[0]: is not a place: give "place" alone, a name in lower case']],
      [{ block: 'post-wall', slots: { items: [{ place: 'a', html: SECRET }] } }, ['slots.items[0]: is not a place: give "place" alone, a name in lower case']],
      [{ block: 'post-wall', slots: { items: [{ place: 'a' }, { place: 'a' }] } }, ['slots.items[1]: is a place that is named twice']],
      [{ block: 'post-copies', props: { times: ['a', 'b'] }, slots: { items: [{ place: 'a' }] } }, ['slots.items[0]: is a place in a slot the composition draws more than once']],
    ] as const) expect([given, at(given)]).toEqual([given, [...said]]);
  });

  test('an id starts with a letter and holds nothing that could end an attribute, a selector or another id', () => {
    for (const id of ['a', 'post-7-12', `a${'b'.repeat(63)}`]) expect(isBlockId(id)).toBe(true);
    for (const id of ['', '7', 'A', 'a b', 'a_b', 'a.b', 'a"', 'a]', `a${'b'.repeat(64)}`, 1, undefined]) expect(isBlockId(id)).toBe(false);
  });
});

describe('a post of blocks a server drew, in the browser', () => {
  for (const inSteps of [false, true]) {
    test(`every atom keeps its element, and no two parts share an id${inSteps ? ', with inSteps' : ''}`, async () => {
      const { page, wrong } = await open();
      expect(await idFaults(page)).toEqual({ twice: [], lost: [] });
      const atoms = await page.evaluate(() => {
        const all = [...document.querySelectorAll('[data-ir-made]')];
        Reflect.set(window, 'atoms', all);
        return all.length;
      });
      expect(atoms).toBeGreaterThan(40);
      await page.evaluate(steps => window.take(steps), inSteps);
      await awake(page);
      expect(await page.evaluate(() => (Reflect.get(window, 'atoms') as Element[]).filter(one => !one.isConnected).length)).toBe(0);
      expect(await page.evaluate(() => document.querySelectorAll('[data-ir-made]').length)).toBe(atoms);
      expect(await idFaults(page)).toEqual({ twice: [], lost: [] });
      // What the site put in a place is as it was, in each block.
      expect(await page.locator('[data-ir-place=words] > em').allTextContents()).toEqual(['My own words.', 'My own words.']);
      expect(wrong).toEqual([]);
      await page.close();
    });

    test(`what a reader typed in one block is kept while another wakes${inSteps ? ', with inSteps' : ''}`, async () => {
      const { page, wrong } = await open(async before => {
        await before.locator('[data-ir-block=post-2] input[name=name]').fill('Ada');
        await before.locator('[data-ir-block=post-3] input[name=company]').fill('Engines');
        await before.locator('[data-ir-block=post-3] input[name=name]').focus();
      });
      // Only the first card at first: it wakes the fields of the forms, which are not drawn yet.
      await page.evaluate(steps => window.take(steps, ['post-1']), inSteps);
      await awake(page);
      const typed = (): Promise<string[]> => page.locator('[data-ir-block=post-2] input, [data-ir-block=post-3] input').evaluateAll(all => all.map(one => (one as HTMLInputElement).value));
      expect(await typed()).toEqual(['Ada', '', '', '', 'Engines', '']);
      expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).name)).toBe('name');
      // Typed since, in a form that has woken and is still not drawn.
      await page.locator('[data-ir-block=post-3] input[name=email]').fill('ada@site.example');
      await page.evaluate(steps => window.take(steps), inSteps);
      await awake(page);
      expect(await typed()).toEqual(['Ada', '', '', '', 'Engines', 'ada@site.example']);
      expect(wrong).toEqual([]);
      await page.close();
    });
  }

  test('one contract layer answers every block, and each window or tab is its own', async () => {
    const { page, wrong } = await open();
    await page.evaluate(() => window.take(true));
    await awake(page);
    await page.locator('[data-ir-block=post-4]').getByRole('button', { name: 'Choose Solo' }).click();
    await page.waitForFunction(() => window.layer.state.get()['session']?.['chosenPlan'] === 'solo');
    await page.locator('[data-ir-block=post-6]').getByRole('tab', { name: 'Second' }).click();
    const chosen = (id: string): Promise<string | null> => page.locator(`[data-ir-block=${id}] [role=tab][aria-selected=true]`).textContent();
    expect([await chosen('post-6'), await chosen('post-7')]).toEqual(['Second', 'First']);
    expect(wrong).toEqual([]);
    await page.close();
  });

  test('a block with no element, or an id given twice, is said and the rest are drawn', async () => {
    const { page, wrong } = await open();
    await page.evaluate(() => document.querySelector('[data-ir-block=post-1]')?.remove());
    await page.evaluate(() => window.take(false));
    expect(wrong).toHaveLength(1);
    expect(wrong[0]).toContain('data-ir-block="post-1"');
    await page.locator('[data-ir-block=post-4]').getByRole('button', { name: 'Choose Solo' }).click();
    await page.waitForFunction(() => window.layer.state.get()['session']?.['chosenPlan'] === 'solo');
    await page.close();
  });
});
