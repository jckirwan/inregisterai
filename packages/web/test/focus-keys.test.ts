import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/** Focus, keys, notes, busy covers, a scrolling chat, a pinned bar and toolbars, each as a small page in Chromium (0243). */
const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');
const recipe = (name: string): { name: string } => JSON.parse(readFileSync(join(ROOT, 'recipes', name, 'blocks', `${name}.json`), 'utf8'));
const block = (name: string, composition: unknown[], extra: Record<string, unknown> = {}) => ({ name, level: 'block', kind: 'composition', purpose: 'Test.', props: {}, text: {}, ...extra, composition });
const words = { text: { text: 'Words. '.repeat(400) } };

const plain = (n: number) => ({ card: { kind: 'article', children: [{ text: { text: `Message ${n}` } }] } });
const disclosure = (summary: string) => ({ disclosure: { summary, rank: 3, body: [{ text: { text: 'Body' } }] } });

const step = (n: number) => ({ card: { emphasis: 'overlay', handle: `note${n}`, when: { '@local.step': 'match', to: n, then: true, else: false }, behaviours: [{ 'dialog-role': { title: `@handle.t${n}` } }, { 'anchor-position': { anchor: `@handle.target${n}`, active: true, spotlight: true } }, { dismiss: { active: true, outside: false } }, { 'trap-focus': { active: true } }, { 'focus-restore': { active: true, into: true } }], 'on dismiss': { set: { 'local.step': 0 } }, children: [{ heading: { rank: 2, text: `Step ${n}`, handle: `t${n}` } }, { button: { label: `Next ${n}`, 'on press': { set: { 'local.step': n + 1 } } } }] } });
const tour = { name: 't-tour', level: 'block', kind: 'composition', purpose: 'x', local: { step: 0 }, props: {}, text: {}, composition: [{ stack: { children: [{ button: { label: 'Start', 'on press': { set: { 'local.step': 1 } } } }, { button: { label: 'T1', handle: 'target1' } }, { button: { label: 'T2', handle: 'target2' } }, { button: { label: 'T3', handle: 'target3' } }, step(1), step(2), step(3)] } }] };

const msgs = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => ({ key: `m${a + i}`, words: `Message ${a + i}` }));
const msgShape = { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, words: { type: 'string' } } } };
const state = { chat: { purpose: 'x', shape: { type: 'object', properties: { list: msgShape, at: { type: 'string' } } }, initial: { list: msgs(20, 40), at: '' } } };
const actions = { 'chat.take': { purpose: 'x', takes: { type: 'object', properties: { list: msgShape } }, sets: { 'chat.list': { $bind: 'args.list' } } }, 'chat.go': { purpose: 'x', takes: { type: 'object', properties: { at: { type: 'string' } } }, sets: { 'chat.at': { $bind: 'args.at' } } } };
const item = { card: { each: '@state.chat.list', as: 'm', key: '@m.key', children: [{ text: { text: '@m.words' } }] } };

const chat = (inner: unknown) => [{ 'scroll-box': { label: 'Chat', behaviours: [{ 'scroll-to': { key: '@state.chat.at', keeps: true, peek: 4 } }], children: [inner] } }];

const radio = (v: string, k: string) => ({ row: { gap: 2, children: [{ radio: { name: 'q', value: v, label: `Choice ${v}`, handle: v, behaviours: [{ shortcut: { keys: k, within: '@handle.box' } }] } }, { key: { text: k } }] } });
const letters = { name: 't-q', level: 'block', kind: 'composition', purpose: 'x', props: {}, text: {}, composition: [{ stack: { handle: 'box', children: [radio('one', 'a'), radio('two', '2'), { row: { children: [{ button: { label: 'Back', behaviours: [{ shortcut: { keys: 'ArrowLeft', within: '@handle.box' } }], 'on press': { set: { 'local.n': 1 } } } }, { button: { label: 'Fwd', behaviours: [{ shortcut: { keys: 'ArrowRight', within: '@handle.box' } }], 'on press': { set: { 'local.n': 2 } } } }] } }, { text: { text: '@local.n' } }] } }], local: { n: 'none' } };
const bar = { name: 't-bar', level: 'block', kind: 'composition', purpose: 'x', props: { first: { type: 'string' } }, text: {}, slots: ['items'], composition: [{ row: { behaviours: [{ 'toolbar-role': { label: 'Tools', first: '@props.first' } }], children: [{ outlet: 'items' }] } }] };
const opt = (v: string) => ({ 'toggle-button': { label: v, key: v } });

const r = (v: string) => ({ radio: { name: 'al', value: v, label: v } });

const b = (l: string) => ({ button: { label: l, icon: 'close' } });
const menu = { name: 't-auto', level: 'block', kind: 'composition', purpose: 'x', props: {}, text: {}, local: { q: '' }, composition: [{ stack: { children: [{ 'text-field': { name: 'q', label: 'Search', handle: 'q', 'on change': { set: { 'local.q': '@event.value' } } } }, { stack: { behaviours: [{ filter: { typed: '@local.q' } }, 'menu-role', { 'roving-focus': { orientation: 'vertical', from: '@handle.q' } }], children: [b('Apple'), b('Banana'), b('Cherry')] } }] } }] };

const panel = (beh: unknown) => ({ name: 't-p', level: 'block', kind: 'composition', purpose: 'x', local: { open: false }, props: { home: { type: 'string' } }, text: {}, composition: [{ stack: { children: [{ button: { label: 'Open', 'on press': { set: { 'local.open': true } } } }, { button: { label: 'Near' } }, { card: { when: '@local.open', behaviours: [beh], children: [{ button: { label: 'Other' } }, { 'text-field': { name: 'n', label: 'Name', focusfirst: true } }, { button: { label: 'Close', 'on press': { set: { 'local.open': false } } } }] } }] } }] });
const outer = { name: 't-o', level: 'block', kind: 'composition', purpose: 'x', props: { home: { type: 'string' } }, text: {}, local: { open: false }, composition: [{ stack: { children: [{ button: { label: 'Open', 'on press': { set: { 'local.open': true } } } }, { card: { when: '@local.open', behaviours: [{ 'focus-restore': { active: true, into: true, back: '@props.home' } }], children: [{ button: { label: 'Close', 'on press': { set: { 'local.open': false } } } }] } }] } }] };

const notices = recipe('notices');
const shape = { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, message: { type: 'string' }, stay: { type: 'string' } } } };
const noteState = { notes: { purpose: 'x', shape: { type: 'object', properties: { list: shape } }, initial: { list: [] } } };
const s = { type: 'string' };
const noteActions = { 'notes.save': { purpose: 'x', call: 'files.save', takes: { type: 'object', properties: { waiting: s, done: s, broke: s, key: s } }, before: { 'notes.list': { $put: { key: { $bind: 'args.key' }, message: { $bind: 'args.waiting' }, stay: 'until-closed' } } }, sets: { 'notes.list': { $change: { key: { $bind: 'args.key' }, message: { $bind: 'args.done' }, stay: 'regular' } } }, failed: { 'notes.list': { $change: { key: { $bind: 'args.key' }, message: { $bind: 'args.broke' } } } } } };
const save = (k: string) => ({ button: { label: `Save ${k}`, 'on press': { 'notes.save': { key: k, waiting: `Saving ${k}`, done: `Saved ${k}`, broke: `Could not save ${k}` } } } });
const use = { notices: { notes: '@state.notes.list', closelabel: 'Dismiss', cornerlabel: 'Notifications', notelabel: 'Notification', jumpkeys: 'F8' } };
const figures = { card: { children: [{ text: { text: 'Figures' } }, { button: { label: 'Refresh' } }] } };
const cover = { stack: { wash: 'scrim', scrim: 'light', spread: 'center', align: 'center', when: '@local.busy', children: [{ busy: { label: 'Loading' } }] } };
const spin = (whole: boolean) => ({ name: 't-spin', level: 'block', kind: 'composition', purpose: 'x', local: { busy: false }, props: {}, text: {}, composition: [{ stack: { children: [{ button: { label: 'Go', 'on press': { set: { 'local.busy': true } } } }, { layer: { waiting: '@local.busy', wholescreen: whole, fill: [figures, cover] } }] } }] });
const radios = { composition: [{ row: { behaviours: [{ 'toolbar-role': { label: 'Tools' } }], children: [{ row: { behaviours: [{ 'pick-one': { label: 'Align', unpick: true } }], children: [r('left'), r('mid'), r('right')] } }] } }] };

const CASES = {
  log: { composition: [{ card: { kind: 'log', behaviours: [{ 'roving-focus': { orientation: 'vertical' } }], children: [plain(1), plain(2), plain(3)] } }] },
  headers: { composition: [{ stack: { behaviours: [{ 'roving-focus': { orientation: 'vertical', eachstop: true } }], children: [disclosure('One'), disclosure('Two')] } }] },
  tour: { cards: [tour], composition: [{ use: 't-tour' }] },
  chat: { state, actions, composition: chat(item) },
  columns: { state, actions, composition: chat({ columns: { columns: '1', items: [item] } }) },
  letters: { cards: [letters], composition: [{ use: 't-q' }] },
  toolbar: { cards: [bar], composition: [{ use: 't-bar', props: { first: '2' }, slots: { items: [opt('one'), opt('two'), opt('three')] } }] },
  radios,
  search: { cards: [menu], composition: [{ use: 't-auto' }] },
  opens: { cards: [panel({ 'focus-restore': { active: true, into: true, giveback: false } })], composition: [{ use: 't-p' }] },
  outside: { cards: [outer], composition: [{ button: { label: 'Home', handle: 'home' } }, { 't-o': { home: '@handle.home' } }] },
  goes: { composition: [{ button: { label: 'Go to list', behaviours: [{ 'hold-focus': { to: '@handle.list', move: true } }] } }, { text: { text: 'Between' } }, { stack: { handle: 'list', children: [{ button: { label: 'First' } }] } }] },
  notes: { cards: [notices], state: noteState, actions: noteActions, composition: [save('a'), save('b'), use] },
  cover: { cards: [spin(true)], composition: [{ use: 't-spin' }] },
  pinnedrow: { composition: [words, { stack: { align: 'start', children: [{ bar: { pinpast: true, hug: true, children: [{ button: { label: 'Act' } }] } }] } }, words, words] },
  pinned: { composition: [words, { stack: { children: [{ bar: { pinpast: true, children: [{ button: { label: 'Act' } }] } }, { text: { text: 'Under the bar' } }] } }, words, words] },
};

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-focus-keys-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'focus-keys-entry.ts'), '--target=browser', `--outdir=${out}`, '--splitting', '--define', `CASES=${JSON.stringify(CASES)}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('.js')) return new Response(Bun.file(join(out, pathname.slice(1))), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Keys</title><link rel="stylesheet" href="/atoms.css"><link rel="stylesheet" href="/brands.css"></head><body><script type="module" src="/focus-keys-entry.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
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
const wait = (page: Page): Promise<void> => page.waitForTimeout(200);

async function open(name: keyof typeof CASES): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  page.setDefaultTimeout(8000);
  await page.goto(`http://localhost:${server.port}/t?case=${name}`);
  await page.waitForSelector('body[data-ready]');
  await wait(page);
  expect(await run<string[]>(page, 'window.problems')).toEqual([]);
  return page;
}

/** What has focus: its element and its words or name. */
const at = (page: Page): Promise<string> => run(page, `(() => { const a = document.activeElement; return a === document.body ? 'body' : a.localName + ':' + (a.getAttribute('aria-label') ?? (a.textContent || a.value || '')).trim(); })()`);
const press = async (page: Page, key: string): Promise<string> => {
  await page.keyboard.press(key);
  await wait(page);
  return at(page);
};
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

describe('arrow keys', () => {
  test('move between the messages of a log', async () => {
    const page = await open('log');
    expect(await press(page, 'Tab')).toBe('ir-card:Message 1');
    expect(await press(page, 'ArrowDown')).toBe('ir-card:Message 2');
    expect(await press(page, 'End')).toBe('ir-card:Message 3');
    await page.close();
  }, 30_000);

  test('move between the headers of disclosures', async () => {
    const page = await open('headers');
    expect(await press(page, 'Tab')).toBe('button:One');
    expect(await press(page, 'ArrowDown')).toBe('button:Two');
    expect(await press(page, 'Home')).toBe('button:One');
    await page.close();
  }, 30_000);

  test('go from a search field into a menu, and typing goes back', async () => {
    const page = await open('search');
    await press(page, 'Tab');
    expect(await press(page, 'ArrowDown')).toBe('button:Apple');
    expect(await press(page, 'ArrowDown')).toBe('button:Banana');
    await press(page, 'b');
    expect(await run(page, `[document.activeElement.localName, document.activeElement.value]`)).toEqual(['input', 'b']);
    await page.close();
  }, 30_000);
});

describe('single keys inside a part', () => {
  test('a letter or a number picks a radio, and the arrows press a button', async () => {
    const page = await open('letters');
    const checked = () => run<string>(page, `[...document.querySelectorAll('input:checked')].map(one => one.value).join()`);
    await page.keyboard.press('a');
    expect(await checked()).toBe('');
    await page.keyboard.press('Tab');
    await page.keyboard.press('2');
    expect(await checked()).toBe('two');
    await page.keyboard.press('a');
    expect(await checked()).toBe('one');
    await button(page, 'Back').focus();
    const said = () => run<string>(page, `document.querySelector('ir-stack').textContent`);
    await press(page, 'ArrowRight');
    expect(await said()).toEndWith('2');
    await press(page, 'ArrowLeft');
    expect(await said()).toEndWith('1');
    await page.evaluate(`document.querySelector('[data-ir-page]').dir = 'rtl'`);
    await press(page, 'ArrowLeft');
    expect(await said()).toEndWith('2');
    await page.close();
  }, 30_000);
});

describe('focus', () => {
  test('Escape in a tour gives focus back to the button that began it, from a later step too', async () => {
    const page = await open('tour');
    await button(page, 'Start').focus();
    await press(page, 'Enter');
    expect(await press(page, 'Enter')).toBe('button:Next 2');
    expect(await press(page, 'Escape')).toBe('button:Start');
    await page.close();
  }, 30_000);

  test('goes into what opens without being given back', async () => {
    const page = await open('opens');
    await button(page, 'Open').focus();
    expect(await press(page, 'Enter')).toStartWith('input:');
    // Nothing is put back, so closing leaves focus to the page, which takes the nearest place.
    await button(page, 'Close').click();
    await wait(page);
    expect(await at(page)).toBe('button:Near');
    await page.close();
  }, 30_000);

  test('goes back to a part outside the block that the page names', async () => {
    const page = await open('outside');
    await button(page, 'Open').click();
    await wait(page);
    await button(page, 'Close').click();
    await wait(page);
    expect(await at(page)).toBe('button:Home');
    await page.close();
  }, 30_000);

  test('a button takes focus to a part, by key', async () => {
    const page = await open('goes');
    await button(page, 'Go to list').focus();
    expect(await press(page, 'Enter')).toBe('button:First');
    await page.close();
  }, 30_000);
});

describe('toolbars', () => {
  test('the page names the item that holds the first stop', async () => {
    const page = await open('toolbar');
    expect(await press(page, 'Tab')).toBe('button:two');
    await page.close();
  }, 30_000);

  test('the chosen radio is let go by Enter, Space or a press', async () => {
    const page = await open('radios');
    const checked = () => run<string>(page, `[...document.querySelectorAll('input:checked')].map(one => one.value).join()`);
    await page.keyboard.press('Tab');
    const seen: string[] = [];
    for (const key of ['Enter', 'Enter', 'Space', 'Space']) {
      await page.keyboard.press(key);
      seen.push(await checked());
    }
    await page.getByText('mid').click();
    seen.push(await checked());
    await page.getByText('mid').click();
    seen.push(await checked());
    expect(seen).toEqual(['left', '', 'left', '', 'mid', '']);
    expect(await run(page, `window.said.filter(one => one[0] === 'unpick').map(one => one[1].value)`)).toEqual(['left', 'left', 'mid']);
    await page.close();
  }, 30_000);
});

describe('a chat that scrolls', () => {
  for (const name of ['chat', 'columns'] as const) {
    test(`${name}: keeps the place, brings a message near the top with a peek, a short last one too`, async () => {
      const page = await open(name);
      const where = (words: string) => run<number>(page, `(() => { const box = document.querySelector('ir-scroll-box'); const card = [...box.querySelectorAll('ir-card')].find(one => one.textContent === '${words}'); return Math.round(card.getBoundingClientRect().top - box.getBoundingClientRect().top); })()`);
      const act = async (action: string, args: unknown) => {
        await page.evaluate(([action, args]) => (window as unknown as { layer: { run(request: unknown): unknown } }).layer.run({ action, args }), [action, args] as const);
        await page.waitForTimeout(700);
      };
      await page.evaluate(`document.querySelector('ir-scroll-box').scrollTop = 300`);
      await wait(page);
      const before = await where('Message 25');
      await act('chat.take', { list: msgs(0, 40) });
      expect(await where('Message 25')).toBe(before);
      await act('chat.go', { at: 'm30' });
      const near = await where('Message 30');
      expect(near).toBeGreaterThan(8);
      expect(near).toBeLessThan(40);
      await act('chat.take', { list: msgs(0, 41) });
      await act('chat.go', { at: 'm40' });
      expect(await where('Message 40')).toBe(near);
      await act('chat.take', { list: msgs(0, 46) });
      expect(await where('Message 40')).toBe(near);
      expect(await run(page, `document.querySelector('ir-scroll-box').style.paddingBlockEnd`)).toBe('');
      await page.close();
    }, 60_000);
  }
});

describe('notes and covers', () => {
  test('a press raises a note that follows how the call ends, and F8 goes to the corner', async () => {
    const page = await open('notes');
    const notes = () => run<string[]>(page, `[...document.querySelectorAll('ir-card')].map(one => one.textContent)`);
    const settle = async (index: number, fails: boolean) => {
      await page.evaluate(`window.calls[${index}].settle(${fails})`);
      await wait(page);
    };
    await button(page, 'Save a').click();
    await wait(page);
    expect(await notes()).toEqual(['Saving a']);
    await settle(0, false);
    await button(page, 'Save b').click();
    await wait(page);
    await settle(1, true);
    expect(await notes()).toEqual(['Saved a', 'Could not save b']);
    await button(page, 'Save a').focus();
    expect(await press(page, 'F8')).toBe('ir-stack:Notifications');
    expect(await press(page, 'Tab')).toBe('ir-card:Notification');
    await page.close();
  }, 30_000);

  test('a waiting layer dims the screen and stops presses, with no window', async () => {
    const page = await open('cover');
    await button(page, 'Go').click();
    await wait(page);
    expect(await run(page, `(() => { const cover = document.querySelector('ir-busy').parentElement; const box = cover.getBoundingClientRect(); return { inert: document.querySelector('ir-card').inert, over: [box.width, box.height], dimmed: getComputedStyle(cover).backgroundColor !== 'rgba(0, 0, 0, 0)', dialogs: document.querySelectorAll('dialog').length }; })()`)).toEqual({ inert: true, over: [900, 600], dimmed: true, dialogs: 0 });
    await page.close();
  }, 30_000);
});

describe('a bar with pinpast', () => {
  test('keeps its size in a stack that does not stretch it, through a change of width', async () => {
    const page = await open('pinnedrow');
    const see = () => run<number[]>(page, `(() => { const box = document.querySelector('ir-bar').getBoundingClientRect(); return [Math.round(box.width), Math.round(box.left), Math.round(box.top)]; })()`);
    const [width, left, top] = await see();
    await page.evaluate(`scrollTo(0, ${top! + 500})`);
    await wait(page);
    expect(await see()).toEqual([width!, left!, 0]);
    await page.setViewportSize({ width: 700, height: 600 });
    await wait(page);
    // It stood at the end of the line, so it stays there.
    expect(await see()).toEqual([width!, left! - 200, 0]);
    expect(await run(page, `window.said.filter(one => one[0] === 'pin').map(one => one[1].pinned)`)).toEqual([true]);
    await page.close();
  }, 30_000);

  test('holds once its place is passed, keeps that place, and says so', async () => {
    const page = await open('pinned');
    const see = () => run<unknown[]>(page, `(() => { const bar = document.querySelector('ir-bar'); return [getComputedStyle(bar).position, Math.round(bar.getBoundingClientRect().top), document.documentElement.scrollHeight]; })()`);
    const [position, top, height] = await see();
    expect(position).toBe('relative');
    await page.evaluate(`scrollTo(0, ${Number(top) + 500})`);
    await wait(page);
    expect(await see()).toEqual(['fixed', 0, height as number]);
    await page.evaluate('scrollTo(0, 0)');
    await wait(page);
    expect(await see()).toEqual([position, top, height]);
    expect(await run(page, `window.said.filter(one => one[0] === 'pin').map(one => one[1].pinned)`)).toEqual([true, false]);
    await page.close();
  }, 30_000);
});
