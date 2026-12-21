/**
 * Pulling a drawer sheet closed, and the other way to close it that needs no pulling (WCAG 2.5.7). The drawer is a composition
 * (0056): an overlay on the stack with the swipe-dismiss behaviour, opened by its handle.
 * Run in a real DOM (happy-dom), in its own process, by `drag.test.ts`. It prints one JSON line of what was seen.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLDialogElement', 'Element', 'Node', 'Comment', 'Text', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'FocusEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { drawPage } = await import('../../src/render/render-page.ts');
useDefinition(definition);
defineRegistered();

const wait = (): Promise<void> => new Promise(done => setTimeout(done, 10));

const cases = [
  ['short', 'end'],
  ['wrong', 'end'],
  ['control', 'end'],
  ['bottom', 'bottom'],
  ['instead', 'end'],
] as const;
const page = {
  name: 'drag-test',
  level: 'page',
  kind: 'composition',
  route: '/drag-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: cases.flatMap(([handle, side]) => [
    { use: 'button', text: { label: `Open ${handle}` }, on: { press: { open: handle } } },
    { use: 'drawer', handle, props: { side }, text: { title: 'Filters', closelabel: 'Close' } },
  ]),
};
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: { ...definition, entries: { ...definition.entries, [page.name]: page } } as never, page: page.name });
await wait();

/** Opens one drawer by its button, and gives back its dialog, sized as a laid-out page would: 300 wide and 400 tall. */
async function drawer(index: number): Promise<HTMLDialogElement> {
  (target.querySelectorAll('ir-button:not([iconframe]) button')[index] as HTMLElement).click();
  await wait();
  const dialog = target.querySelectorAll('ir-overlay dialog')[index] as HTMLDialogElement;
  Object.defineProperty(dialog, 'offsetWidth', { value: 300, configurable: true });
  Object.defineProperty(dialog, 'offsetHeight', { value: 400, configurable: true });
  // Its box too, so a press inside it is not taken by dismiss as a press outside.
  dialog.getBoundingClientRect = () => ({ left: 0, top: 0, right: 300, bottom: 400, width: 300, height: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  return dialog;
}

function pointer(on: Element, type: string, x: number, y: number): void {
  on.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }));
}

// A short pull from the end edge: the sheet goes back and stays open.
const end = await drawer(0);
pointer(end, 'pointerdown', 10, 10);
pointer(end, 'pointermove', 60, 10);
const midway = end.style.translate;
pointer(end, 'pointerup', 60, 10);
await wait();
const shortPull = { open: end.open, placedBack: end.style.translate === '', midway };

// A long pull the way it came in (towards the end edge): the stack closes it.
pointer(end, 'pointerdown', 10, 10);
pointer(end, 'pointerup', 210, 10);
await wait();
const longPull = { open: end.open };

// Pulling the wrong way does nothing.
const wrong = await drawer(1);
pointer(wrong, 'pointerdown', 200, 10);
pointer(wrong, 'pointerup', 0, 10);
await wait();
const wrongWay = { open: wrong.open };
wrong.close();
await wait();

// A press that starts on a control is never a pull.
const onControl = await drawer(2);
const closeButton = onControl.querySelector('ir-button[iconframe=square] button') as HTMLElement;
pointer(closeButton, 'pointerdown', 10, 10);
pointer(onControl, 'pointerup', 290, 10);
await wait();
const controlPress = { open: onControl.open };
onControl.close();
await wait();

// A bottom sheet closes by pulling down.
const bottom = await drawer(3);
pointer(bottom, 'pointerdown', 10, 10);
pointer(bottom, 'pointerup', 10, 200);
await wait();
const bottomPull = { open: bottom.open };

// The way that needs no pulling: the close button does the same.
const instead = await drawer(4);
(instead.querySelector('ir-button[iconframe=square] button') as HTMLElement).click();
await wait();
const closeButtonWay = { open: instead.open, wasOpen: true };

console.log(JSON.stringify({ shortPull, longPull, wrongWay, controlPress, bottomPull, closeButtonWay }));
await window.happyDOM.close();
