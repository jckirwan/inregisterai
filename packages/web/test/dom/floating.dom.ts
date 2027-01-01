/**
 * The settings of 0199, each behaviour attached by hand in a fake DOM (happy-dom). Run in its own process by
 * `floating.test.ts`. Prints one JSON line with what it saw.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'getComputedStyle', 'HTMLInputElement', 'HTMLDialogElement', 'DOMRect'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const { behaviour: anchor } = await import('../../src/behaviours/anchor-position.ts');
const { behaviour: disclose } = await import('../../src/behaviours/disclose.ts');
const { behaviour: dismiss } = await import('../../src/behaviours/dismiss.ts');
const { behaviour: tip } = await import('../../src/behaviours/hover-tip.ts');
type Behaviour = typeof anchor;
type Context = Parameters<Behaviour['attach']>[0];

const wait = (): Promise<void> => new Promise(done => setTimeout(done, 5));
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, id: string, into: HTMLElement = document.body): HTMLElementTagNameMap[K] => {
  const made = document.createElement(tag);
  made.id = id;
  into.append(made);
  return made;
};

/** Attaches a behaviour to an element, keeping what it raises as words. */
function attach(behaviour: Behaviour, element: HTMLElement, reads: Record<string, unknown>) {
  const raised: string[] = [];
  const context = {
    element,
    control: () => element,
    controlOf: (one: HTMLElement) => one,
    items: () => [],
    cells: () => [],
    raise: (_: string, detail: Record<string, unknown> = {}) => void raised.push(String(detail['open'] ?? detail['reason'] ?? '')),
    motion: () => 0,
    lessMotion: () => true,
    time: () => 0,
    announce: () => {},
    rightToLeft: () => false,
  } as unknown as Context;
  const one = behaviour.attach(context);
  one.update(reads);
  return { raised, update: (next: Record<string, unknown>) => one.update(next), take: () => raised.splice(0) };
}

const pointer = (type: string, on: Element, pointerType = 'mouse'): void => void on.dispatchEvent(new PointerEvent(type, { pointerType, bubbles: false }));
const key = (on: Element, name: string, more: KeyboardEventInit = {}): void => void on.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }));

const seen: Record<string, unknown> = {};

const box = make('div', 'box');
const placed = attach(anchor, box, { anchor: 'late', arrow: false });
const without = box.hasAttribute('data-ir-unanchored');
const off = box.hasAttribute('data-ir-nopoint');
make('button', 'late');
await wait();
seen['unanchored'] = { without, with: box.hasAttribute('data-ir-unanchored') };
placed.update({ anchor: 'late' });
seen['point'] = { off, left: box.hasAttribute('data-ir-nopoint') };

const button = make('button', 'open');
const panel = make('div', 'panel');
const shown = attach(disclose, button, { open: false, panel: 'panel', hover: true });
pointer('pointerenter', button);
await wait();
const rested = shown.take();
shown.update({ open: true, panel: 'panel', hover: true });
shown.take();
pointer('pointerdown', button);
button.dispatchEvent(new CustomEvent('press'));
const kept = shown.take();
shown.update({ open: false, panel: 'panel', hover: true });
shown.take();
pointer('pointerenter', button);
await wait();
shown.take();
shown.update({ open: true, panel: 'panel', hover: true });
shown.take();
key(document.body, 'Escape');
seen['hover'] = { rested, kept, escaped: shown.take() };
shown.update({ open: false, panel: 'panel', hover: true });
shown.take();
pointer('pointerenter', button, 'touch');
await wait();
seen['touch'] = shown.take();
panel.remove();

const field = make('input', 'field');
const second = make('button', 'second');
make('div', 'days');
const beside = attach(disclose, second, { open: false, panel: 'days', from: 'field' });
field.dispatchEvent(new MouseEvent('click', { bubbles: true }));
const press = beside.take();
key(field, 'ArrowDown', { altKey: true });
const keyed = beside.take();
key(field, 'ArrowDown');
seen['from'] = { press, key: keyed, plain: beside.take() };

const picks = make('div', 'picks');
const radio = make('input', 'radio', picks);
radio.type = 'radio';
const closing = attach(dismiss, picks, { active: true, onpick: true });
key(radio, 'ArrowDown');
radio.click();
await wait();
const arrows = closing.take();
pointer('pointerdown', picks);
radio.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
radio.click();
await wait();
seen['pick'] = { arrows, press: closing.take() };

const about = make('button', 'about');
const note = make('div', 'note');
const noted = attach(tip, note, { open: false, trigger: 'about', focusonly: true });
pointer('pointerenter', about);
await wait();
const byPointer = noted.take();
about.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
seen['focusonly'] = { pointer: byPointer, focus: noted.take() };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
