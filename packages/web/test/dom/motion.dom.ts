/**
 * Drives the motion, focus and timing behaviours (0201) in a DOM (happy-dom), each on a plain element with a context of its own.
 * Run in its own process by `motion.test.ts`. It prints one line of JSON with what it saw.
 */
import { Window } from 'happy-dom';
import type { Behaviour, BehaviourContext } from '../../src/behaviours/behaviour.ts';

const window = new Window({ url: 'http://localhost/here', width: 1024, height: 768 });
const names = ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'HTMLDialogElement', 'HTMLInputElement', 'getComputedStyle'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const { behaviour: holdFocus } = await import('../../src/behaviours/hold-focus.ts');
const { behaviour: revertAfter } = await import('../../src/behaviours/revert-after.ts');
const { behaviour: advanceValue } = await import('../../src/behaviours/advance-value.ts');
const { behaviour: tellArrival } = await import('../../src/behaviours/tell-arrival.ts');
const { behaviour: liveRegion } = await import('../../src/behaviours/live-region.ts');
const { behaviour: focusRestore } = await import('../../src/behaviours/focus-restore.ts');

const wait = (ms = 15): Promise<void> => new Promise(done => setTimeout(done, ms));
const make = (tag: string, id: string): HTMLElement => {
  const one = document.createElement(tag);
  one.id = id;
  document.body.append(one);
  return one;
};
const attach = (behaviour: Behaviour, element: HTMLElement): { attached: ReturnType<Behaviour['attach']>; said: string[] } => {
  const said: string[] = [];
  const context = {
    element,
    control: () => element,
    controlOf: (one: HTMLElement) => one,
    items: () => [],
    cells: () => [],
    raise: (name: string, detail?: object) => void said.push(`${name} ${JSON.stringify(detail ?? {})}`),
    motion: () => 0,
    lessMotion: () => true,
    time: (_name: string, fallback: number) => fallback,
    announce: () => undefined,
    rightToLeft: () => false,
  } as unknown as BehaviourContext;
  return { attached: behaviour.attach(context), said };
};
const seen: Record<string, unknown> = {};

// hold-focus: a press by pointer leaves focus in the field, a press by key does not move it there.
const field = make('input', 'field');
const eye = make('button', 'eye');
attach(holdFocus, eye).attached.update({ to: 'field' });
field.focus();
const down = new window.MouseEvent('mousedown', { bubbles: true, cancelable: true });
eye.dispatchEvent(down as never);
seen['held'] = down.defaultPrevented;
eye.focus();
eye.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 0 }) as never);
seen['byKey'] = document.activeElement?.id;
eye.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1 }) as never);
seen['byPointer'] = document.activeElement?.id;

// revert-after: done after the named moment.
const reverting = attach(revertAfter, make('button', 'copy'));
reverting.attached.update({ active: true, after: 'brief' });
await wait(500);
seen['early'] = [...reverting.said];
await wait(700);
seen['late'] = [...reverting.said];

// advance-value: it moves on, then fills and is done.
const advancing = attach(advanceValue, make('div', 'bar'));
advancing.attached.update({ active: true });
await wait(50);
advancing.attached.update({ active: false });
await wait(600);
seen['advance'] = advancing.said;

// tell-arrival: with no motion both of a pair come at once.
const arriving = attach(tellArrival, make('div', 'part'));
arriving.attached.update({});
await wait();
arriving.attached.leaving?.();
seen['arrival'] = arriving.said.map(one => one.split(' ')[0]);

// live-region: newonly says only what arrives.
const region = make('div', 'region');
const live = attach(liveRegion, region).attached;
live.update({ newonly: true });
seen['newest'] = region.getAttribute('aria-atomic');
live.update({});
seen['whole'] = region.getAttribute('aria-atomic');

// focus-restore: a press that closes the atom gives focus back once the press ends.
const opener = make('button', 'opener');
const panel = make('div', 'panel');
const inside = document.createElement('button');
panel.append(inside);
const restoring = attach(focusRestore, panel).attached;
opener.focus();
restoring.update({ active: true });
inside.focus();
window.dispatchEvent(new window.PointerEvent('pointerdown'));
restoring.update({ active: false });
await wait();
inside.blur();
window.dispatchEvent(new window.PointerEvent('pointerup'));
await wait();
seen['restored'] = document.activeElement?.id;

console.log(JSON.stringify(seen));
process.exit(0);
