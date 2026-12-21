/**
 * The overlays a common UI kit has, built from atoms and behaviours (#226): the tooltip, a popover whose panel is a dialog, a menu
 * whose words and lines stay what they are, the dialog's alert kind, description, first focus and leaving out its close button, a
 * drawer's footer, a trigger that shows only its icon, and the toast. Drawn by the live runtime in a fake DOM (happy-dom). Run in
 * its own process by `overlay-parity.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

// The browser's popover, stood in for: shown puts the panel in the top layer.
const proto: object = Reflect.get(window.HTMLElement, 'prototype');
Reflect.set(proto, 'showPopover', function (this: HTMLElement) {
  this.dataset.top = 'yes';
});
Reflect.set(proto, 'hidePopover', function (this: HTMLElement) {
  delete this.dataset.top;
});
// The brand's times, short so the test does not wait: the tip shows after 30ms, and a toast stays 120ms.
// The fake DOM does not pass custom properties down, so the brand's two times are read through a stand-in.
const times: Readonly<Record<string, string>> = { '--tip-wait': '30ms', '--notice-time': '120ms' };
const computed = window.getComputedStyle.bind(window);
Reflect.set(globalThis, 'getComputedStyle', (element: Element) => {
  const style = computed(element as never);
  return new Proxy(style, { get: (on, name) => (name === 'getPropertyValue' ? (property: string) => times[property] ?? on.getPropertyValue(property) : Reflect.get(on, name)) });
});

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

const bind = (path: string): unknown => ({ $bind: path });
const words = (text: string): Record<string, unknown> => ({ use: 'text', text: { text } });
const button = (label: string, on?: unknown): Record<string, unknown> => ({ use: 'button', text: { label }, ...(on === undefined ? {} : { on: { press: on } }) });

/** A toast the page shows with a button and puts away when the toast says, noting why. */
const toastDemo = {
  name: 'toast-demo',
  level: 'block',
  kind: 'composition',
  purpose: 'Shows a toast.',
  local: { shown: { shape: { type: 'boolean' }, start: false }, why: { shape: { type: 'string' }, start: 'none' } },
  composition: [
    { use: 'button', text: { label: 'Save' }, on: { press: { set: { 'local.shown': true } } } },
    { use: 'text', handle: 'why', text: { text: bind('local.why') } },
    {
      use: 'toast',
      props: { shown: bind('local.shown') },
      text: { message: 'Saved', closelabel: 'Put away' },
      slots: { action: [button('Undo')] },
      on: { dismiss: { set: { 'local.shown': false, 'local.why': bind('event.reason') } } },
    },
  ],
};

const page = {
  name: 'parity-test',
  level: 'page',
  kind: 'composition',
  route: '/parity-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'tooltip', text: { text: 'Deletes the row' }, slots: { trigger: [{ use: 'button', props: { iconframe: 'padded', icon: 'info' }, text: { label: 'Delete' } }] } },
    { use: 'popover', text: { label: 'Open panel' }, slots: { body: [words('Panel words')] } },
    { use: 'popover', reach: { trigger: { icon: 'info', iconalone: true } }, text: { label: 'More' }, slots: { body: [words('Icon panel')] } },
    { use: 'menu', text: { label: 'Actions' }, slots: { items: [words('My account'), button('Edit'), { use: 'divider' }, button('Delete')] } },
    button('Open alert', { open: 'confirm' }),
    {
      use: 'dialog',
      handle: 'confirm',
      props: { alert: true, firstfocus: 'footer', closebutton: 'none' },
      text: { title: 'Delete it?', description: 'This cannot be undone.', closelabel: 'Close' },
      slots: { footer: [button('Cancel', { close: 'confirm' }), button('Continue', { close: 'confirm' })] },
    },
    button('Open profile', { open: 'profile' }),
    {
      use: 'dialog',
      handle: 'profile',
      props: { firstfocus: 'body' },
      text: { title: 'Profile', closelabel: 'Close' },
      slots: { body: [{ use: 'text-field', props: { name: 'name' }, text: { label: 'Name' } }] },
    },
    button('Open drawer', { open: 'side' }),
    {
      use: 'drawer',
      handle: 'side',
      props: { firstfocus: 'window' },
      text: { title: 'Goal', description: 'Set your daily goal.', closelabel: 'Close' },
      slots: { body: [words('Drawer words')], footer: [button('Done', { close: 'side' })] },
    },
    { use: 'toast-demo' },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [toastDemo.name]: toastDemo, [page.name]: page } };
useDefinition(definition as never);

const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name });

const wait = (ms = 20): Promise<void> => new Promise(done => setTimeout(done, ms));
const attr = (element: Element | null | undefined, name: string): string | null => element?.getAttribute(name) ?? null;
const key = (on: Element, name: string): void => void on.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const pointer = (on: Element, type: string): void => void on.dispatchEvent(new PointerEvent(type, { bubbles: type !== 'pointerenter' && type !== 'pointerleave' }));
const press = (label: string): HTMLButtonElement => [...target.querySelectorAll<HTMLButtonElement>('button')].find(one => one.textContent?.trim() === label || one.getAttribute('aria-label') === label) as HTMLButtonElement;
await wait();
const seen: Record<string, unknown> = {};

// The tooltip: a note tied to its trigger, shown on focus at once and on hover after the brand's wait, put away by Escape.
const tipButton = target.querySelector('ir-button[iconframe=padded] button') as HTMLButtonElement;
const note = document.getElementById(attr(tipButton, 'aria-describedby') ?? '') as HTMLElement | null;
const tipTrigger = tipButton.closest('ir-row') as HTMLElement;
seen['tip'] = { role: attr(note, 'role'), hidden: note?.hidden ?? null, words: note?.textContent?.trim() ?? null, surface: (note?.className ?? '').includes('ir:bg-(--tip-surface)'), coded: target.querySelectorAll('ir-tooltip').length };
tipButton.focus();
tipButton.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
await wait();
const onFocus = note?.hidden === false;
// A browser fires its own `toggle` on a panel in the top layer, with no detail; it must not put the tip away.
note?.dispatchEvent(new Event('toggle'));
await wait();
const nativeToggle = note?.hidden === false;
key(tipButton, 'Escape');
await wait();
const afterEscape = note?.hidden === true;
pointer(tipTrigger, 'pointerenter');
await wait(5);
const beforeWait = note?.hidden === true;
await wait(60);
const afterWait = note?.hidden === false;
pointer(tipTrigger, 'pointerleave');
pointer(note as HTMLElement, 'pointerenter');
await wait(200);
const hoverable = note?.hidden === false;
pointer(note as HTMLElement, 'pointerleave');
await wait(200);
seen['tipShown'] = { onFocus, nativeToggle, afterEscape, beforeWait, afterWait, hoverable, gone: note?.hidden === true };

// The popover's panel is a dialog named by its button; opening moves focus into it, and Escape there brings focus back.
const opener = press('Open panel');
const panel = document.getElementById(attr(opener, 'aria-controls') ?? '') as HTMLElement;
opener.focus();
opener.click();
await wait();
seen['popover'] = { role: attr(panel, 'role'), named: attr(panel, 'aria-labelledby') === opener.closest('ir-button')?.id, focusInside: document.activeElement === panel, focusable: attr(panel, 'tabindex') };
key(panel, 'Escape');
await wait();
seen['popoverClosed'] = { hidden: panel.hidden, focusBack: document.activeElement === opener };

// A trigger may show only its icon: its words stay as its name, out of sight.
const more = [...target.querySelectorAll<HTMLButtonElement>('ir-button button')].find(one => one.textContent?.includes('More')) as HTMLButtonElement;
const moreWords = [...more.querySelectorAll('span')].find(one => one.textContent === 'More');
seen['iconAlone'] = { icon: more.querySelector('[data-ir-icon]') !== null, wordsHidden: (moreWords?.className ?? '').includes('ir:sr-only'), arrow: more.querySelector('.ir\\:ir-motion-turn') !== null };

// A menu's words and lines are not menu items: only what can be pressed is.
const actions = press('Actions');
actions.click();
await wait();
const list = document.getElementById(attr(actions, 'aria-controls') ?? '')?.querySelector('ir-stack') as HTMLElement;
const roles = [...list.querySelectorAll('ir-text p, ir-button button, ir-divider hr')].map(one => `${one.localName}:${attr(one, 'role') ?? '-'}`);
seen['menu'] = { roles };
key(document.activeElement as HTMLElement, 'Escape');
await wait();

// The alert dialog: role alertdialog, described by its words, focus on its first footer button, and no close button.
const dialogOf = (title: string): HTMLDialogElement => [...target.querySelectorAll<HTMLDialogElement>('ir-overlay dialog')].find(one => one.querySelector('h2')?.textContent === title) as HTMLDialogElement;
const alert = dialogOf('Delete it?');
const said = document.getElementById(attr(alert, 'aria-describedby') ?? '');
const alertOpener = press('Open alert');
alertOpener.focus();
alertOpener.click();
await wait();
seen['alert'] = { role: attr(alert, 'role'), open: alert.open, described: said?.textContent?.trim() ?? null, first: document.activeElement?.textContent?.trim() ?? null, closers: alert.querySelectorAll('ir-button[iconframe=square]').length };
press('Cancel').click();
await wait();

// First focus on the body: the field, not the close button.
const profile = dialogOf('Profile');
press('Open profile').click();
await wait();
seen['profile'] = { first: document.activeElement?.localName ?? null, inside: profile.contains(document.activeElement), closers: profile.querySelectorAll('ir-button[iconframe=square]').length, described: attr(profile, 'aria-describedby') };
profile.dispatchEvent(new Event('cancel', { cancelable: true }));
await wait();

// The drawer has a footer, and may put first focus on the window itself.
const side = dialogOf('Goal');
press('Open drawer').click();
await wait();
const footer = side.querySelector(':scope > [data-ir-part=footer]');
seen['drawer'] = { footer: footer?.textContent?.includes('Done') === true, first: document.activeElement === side, described: document.getElementById(attr(side, 'aria-describedby') ?? '')?.textContent?.trim() ?? null };
press('Done').click();
await wait();

// The toast: a polite live region, there before the note is; the note goes by itself after the brand's time, waits while
// pointed at or focused, and goes at once when its close button is pressed.
const region = target.querySelector('[role=status]');
seen['toastRegion'] = { live: attr(region, 'aria-live'), empty: (region?.textContent ?? '').trim() === '', print: region?.closest('[data-ir-print]')?.getAttribute('data-ir-print') ?? null };
const whyNow = (): string => [...target.querySelectorAll('ir-text p')].map(one => one.textContent ?? '').find(text => ['none', 'time', 'close'].includes(text)) ?? '';
press('Save').click();
await wait();
const shown = (region?.textContent ?? '').includes('Saved');
const undo = region?.querySelector('ir-button')?.textContent?.includes('Undo') === true;
await wait(200);
const timedOut = { gone: !(region?.textContent ?? '').includes('Saved'), why: whyNow() };
press('Save').click();
await wait();
const toastCard = region?.querySelector('ir-card') as HTMLElement;
pointer(toastCard, 'pointerenter');
await wait(200);
const held = (region?.textContent ?? '').includes('Saved');
pointer(toastCard, 'pointerleave');
await wait(200);
const goneAfterLeave = !(region?.textContent ?? '').includes('Saved');
press('Save').click();
await wait();
press('Put away').click();
await wait();
seen['toast'] = { shown, undo, timedOut, held, goneAfterLeave, closed: !(region?.textContent ?? '').includes('Saved'), why: whyNow() };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
