/**
 * Pulling a drawer sheet closed, and the other way to close it that needs no pulling (WCAG 2.5.7).
 * Run in a real DOM (happy-dom), in its own process, by `drag.test.ts`. It prints one JSON line of what was seen.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'PointerEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

const wait = (): Promise<void> => new Promise(done => setTimeout(done, 0));

function drawer(side: string): { block: HTMLElement; dialog: HTMLDialogElement; closes: number[] } {
  const block = document.createElement('ir-drawer');
  block.setAttribute('title', 'Filters');
  block.setAttribute('closelabel', 'Close');
  block.setAttribute('side', side);
  block.setAttribute('open', 'true');
  const closes: number[] = [];
  block.addEventListener('close', () => closes.push(1));
  document.body.append(block);
  const dialog = block.querySelector('dialog') as HTMLDialogElement;
  // The page is not laid out here, so the sheet is given a size: 300 wide and 400 tall.
  Object.defineProperty(dialog, 'offsetWidth', { value: 300 });
  Object.defineProperty(dialog, 'offsetHeight', { value: 400 });
  return { block, dialog, closes };
}

function pointer(target: Element, type: string, x: number, y: number): void {
  target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }));
}

// A short pull from the end edge: the sheet goes back and stays open.
const end = drawer('end');
await wait();
pointer(end.dialog, 'pointerdown', 10, 10);
pointer(end.dialog, 'pointermove', 60, 10);
const midway = end.dialog.style.translate;
pointer(end.dialog, 'pointerup', 60, 10);
const shortPull = { open: end.dialog.open, placedBack: end.dialog.style.translate === '', midway, heard: end.closes.length };

// A long pull the way it came in (towards the end edge): the sheet closes and the page hears one close.
pointer(end.dialog, 'pointerdown', 10, 10);
pointer(end.dialog, 'pointerup', 210, 10);
await wait();
const longPull = { open: end.dialog.open, heard: end.closes.length };

// Pulling the wrong way does nothing.
const wrong = drawer('end');
await wait();
pointer(wrong.dialog, 'pointerdown', 200, 10);
pointer(wrong.dialog, 'pointerup', 0, 10);
const wrongWay = { open: wrong.dialog.open };

// A press that starts on a control is never a pull.
const onControl = drawer('end');
await wait();
const closeButton = onControl.block.querySelector('ir-close-button button') as HTMLElement;
pointer(closeButton, 'pointerdown', 10, 10);
pointer(onControl.dialog, 'pointerup', 290, 10);
const controlPress = { open: onControl.dialog.open };

// A bottom sheet closes by pulling down.
const bottom = drawer('bottom');
await wait();
pointer(bottom.dialog, 'pointerdown', 10, 10);
pointer(bottom.dialog, 'pointerup', 10, 200);
await wait();
const bottomPull = { open: bottom.dialog.open };

// The way that needs no pulling: the close button does the same, and the page hears the same close.
const instead = drawer('end');
await wait();
(instead.block.querySelector('ir-close-button button') as HTMLElement).click();
await wait();
const closeButtonWay = { open: instead.dialog.open, heard: instead.closes.length };

console.log(JSON.stringify({ shortPull, longPull, wrongWay, controlPress, bottomPull, closeButtonWay }));
await window.happyDOM.close();
