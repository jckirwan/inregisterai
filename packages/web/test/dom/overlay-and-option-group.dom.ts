/**
 * The overlay and option-group atoms (#173), drawn in a real DOM (happy-dom).
 * Run in its own process by `overlay-and-option-group.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLDialogElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 50));

// An overlay with a label and one child, closed at first.
const overlay = document.createElement('ir-overlay');
overlay.setAttribute('label', 'A note');
overlay.setAttribute('aria-describedby', 'note-body');
const child = document.createElement('p');
child.id = 'note-body';
child.textContent = 'Words';
overlay.append(child);
document.body.append(overlay);
const dialog = overlay.querySelector('dialog');
const closes: number[] = [];
overlay.addEventListener('close', () => closes.push(1));

const closedAtFirst = dialog?.open ?? null;
overlay.setAttribute('open', 'true');
const openedOnTrue = dialog?.open ?? null;
// A redraw for another setting keeps the same dialog and does not close it.
overlay.setAttribute('width', 'small');
overlay.setAttribute('padding', '5');
overlay.setAttribute('round', 'control');
overlay.setAttribute('backdropblur', 'soft');
const keptOnRedraw = overlay.querySelector('dialog') === dialog;
const stillOpen = dialog?.open ?? null;
const looks = dialog?.className ?? '';
// The browser closes it (Escape, or a form inside): the overlay raises close, and keeps open as the page set it.
dialog?.close();
await wait();
const raisedOnBrowserClose = closes.length;
const openAttributeAfter = overlay.getAttribute('open');
// A redraw while open is still true does not open it again: open is read only when it changes.
overlay.setAttribute('width', 'regular');
const reopenedByRedraw = dialog?.open ?? null;
// The page sets it back, then opens it again.
overlay.setAttribute('open', 'false');
await wait();
const raisedOnPageClose = closes.length;
overlay.setAttribute('open', 'true');
const reopened = dialog?.open ?? null;
overlay.setAttribute('open', 'false');
await wait();
const closedByPage = dialog?.open ?? null;
const raisedAfterPage = closes.length;

// A full width takes no rounded corners.
overlay.setAttribute('width', 'full');
const fullLooks = dialog?.className ?? '';

// An option group: a group named by its label, laid out in a row, its options left where the page put them.
const group = document.createElement('ir-option-group');
group.setAttribute('label', 'Size');
group.setAttribute('direction', 'row');
const options = ['Small', 'Medium'].map(word => {
  const option = document.createElement('ir-toggle-button');
  option.setAttribute('label', word);
  group.append(option);
  return option;
});
document.body.append(group);
const groupStart = { role: group.getAttribute('role'), name: group.getAttribute('aria-label'), looks: group.className, childrenKept: options.every(option => option.parentElement === group) };
// A behaviour sets the role: the group never takes it back.
group.setAttribute('role', 'listbox');
group.setAttribute('gap', '4');
group.setAttribute('label', 'Sizes');
const groupTold = { role: group.getAttribute('role'), name: group.getAttribute('aria-label'), looks: group.className };
group.removeAttribute('label');
const groupNameless = { name: group.getAttribute('aria-label'), missing: group.dataset.irMissing ?? null };

console.log(
  JSON.stringify({
    overlay: {
      tag: dialog?.localName ?? null,
      childInside: child.parentElement === dialog,
      name: dialog?.getAttribute('aria-label') ?? null,
      describedOnDialog: dialog?.getAttribute('aria-describedby') ?? null,
      describedOnBlock: overlay.getAttribute('aria-describedby'),
      closedAtFirst,
      openedOnTrue,
      keptOnRedraw,
      stillOpen,
      looks,
      raisedOnBrowserClose,
      openAttributeAfter,
      reopenedByRedraw,
      raisedOnPageClose,
      reopened,
      closedByPage,
      raisedAfterPage,
      fullLooks,
    },
    group: { start: groupStart, told: groupTold, nameless: groupNameless },
  }),
);
