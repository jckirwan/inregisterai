/**
 * The overlay and option-group atoms (#173), drawn in a real DOM (happy-dom).
 * Run in its own process by `overlay-and-option-group.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLDialogElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'MutationObserver'] as const;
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

// The overlay's parts (0056): a top, a body and a footer, each holding what its slot holds.
const framed = document.createElement('ir-overlay');
framed.setAttribute('labelledby', 'framed-title');
framed.setAttribute('resettabs', 'true');
const placedIn = (slot: string, words: string): HTMLElement => {
  const one = document.createElement('p');
  one.dataset.irSlot = slot;
  one.textContent = words;
  framed.append(one);
  return one;
};
const head = placedIn('top', 'Title');
head.id = 'framed-title';
const words = placedIn('body', 'Words');
const tabs = document.createElement('div');
tabs.setAttribute('role', 'tablist');
const firsts: number[] = [];
tabs.addEventListener('ir-first', event => firsts.push(event.bubbles ? 2 : 1));
words.append(tabs);
document.body.append(framed);
const framedDialog = framed.querySelector('dialog') as HTMLDialogElement;
const part = (name: string): HTMLElement => framedDialog.querySelector(`:scope > [data-ir-part=${name}]`) as HTMLElement;
const partsAt = { order: [...framedDialog.children].map(one => (one as HTMLElement).dataset.irPart), head: head.parentElement === part('top'), words: words.parentElement === part('body') };
const emptyFooter = { hidden: part('footer').hidden, classes: part('footer').className, topHidden: part('top').hidden };
// A footer placed later goes in its part, after the body, and the parts share the padding.
const action = placedIn('footer', 'Done');
await wait();
const placedLater = { inFooter: action.parentElement === part('footer'), footerHidden: part('footer').hidden };
framed.setAttribute('padding', '5');
await wait();
const shared = { top: part('top').className, body: part('body').className, footer: part('footer').className };
// Only the body scrolls: a region named as the window is, reached with the Tab key, holding its own fade.
framed.setAttribute('scrolling', 'body');
await wait();
const scrollsBody = { dialog: framedDialog.className, role: part('body').getAttribute('role'), tab: part('body').tabIndex, named: part('body').getAttribute('aria-labelledby'), classes: part('body').className, footer: part('footer').className };
// Each time it opens, every set of tabs inside is sent back to its first tab, before it shows.
framed.setAttribute('open', 'true');
framed.setAttribute('open', 'false');
framed.setAttribute('open', 'true');
const resets = [...firsts];
framed.setAttribute('open', 'false');
// A body with nothing after it: an empty top takes no room, and the body takes the padding all round.
const bare = document.createElement('ir-overlay');
bare.setAttribute('label', 'Bare');
bare.append(Object.assign(document.createElement('p'), { textContent: 'Only words' }));
document.body.append(bare);
const bareDialog = bare.querySelector('dialog') as HTMLDialogElement;
const bareParts = { topHidden: (bareDialog.querySelector('[data-ir-part=top]') as HTMLElement).hidden, body: (bareDialog.querySelector('[data-ir-part=body]') as HTMLElement).className };
// Against a side: on the inverse surface, sliding in at the spring pace, only the corners that face the page rounded.
const sided = document.createElement('ir-overlay');
sided.setAttribute('label', 'Side');
for (const [name, value] of [['side', 'end'], ['motion', 'spring'], ['surface', 'inverse'], ['round', 'card'], ['width', 'small']] as const) sided.setAttribute(name, value);
document.body.append(sided);
const sidedDialog = sided.querySelector('dialog') as HTMLDialogElement;
const side = { classes: sidedDialog.className, swapped: sidedDialog.style.getPropertyValue('--color-overlay'), words: sidedDialog.style.getPropertyValue('--color-text') };
sided.setAttribute('motion', 'none');
sided.setAttribute('side', 'bottom');
const bottom = sidedDialog.className;
// Centred again, the edge and the size of its words are steps; a height step stands the parts in a column.
const centred = document.createElement('ir-overlay');
centred.setAttribute('label', 'Centred');
for (const [name, value] of [['edge', 'strong'], ['size', 'small'], ['height', 'half']] as const) centred.setAttribute(name, value);
document.body.append(centred);
const centredLooks = (centred.querySelector('dialog') as HTMLDialogElement).className;
const parts = { partsAt, emptyFooter, placedLater, shared, scrollsBody, resets, bareParts, side, bottom, centredLooks };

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
      childInside: dialog?.contains(child) === true,
      bodyLooks: dialog?.querySelector("[data-ir-part=body]")?.className ?? "",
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
    parts,
  }),
);
