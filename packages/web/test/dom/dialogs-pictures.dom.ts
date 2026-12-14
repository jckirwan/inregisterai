/**
 * Dialogs, drawers and pictures (#130, #131), drawn and used in a real DOM (happy-dom).
 * Run in its own process by `dialogs-pictures.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'HTMLImageElement', 'HTMLDialogElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
useDefinition(definition);
defineRegistered();

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 60));

function make(tag: string, attributes: Readonly<Record<string, string>> = {}, slot?: string): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  return element;
}

const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(' ').filter(name => name !== '');

// Pictures in a hidden tab panel, and the looks of the tabs, are proved on the composed tabs (#174): tabs-sortable.dom.ts.

// ---- dialog: height, blur and the look of its title ----
const dialogOf = (block: HTMLElement): HTMLDialogElement => block.querySelector('dialog') as HTMLDialogElement;
const plainDialog = make('dialog', { title: 'Plain', closelabel: 'Close' });
const dressedDialog = make('dialog', { title: 'Dressed', closelabel: 'Close', height: 'tall', backdropblur: 'soft', titleface: 'code', titlecase: 'upper', titletracking: 'wide', titlesize: 'lede' });
const fullDialog = make('dialog', { title: 'Full', closelabel: 'Close', width: 'full', height: 'tall' });
document.body.append(plainDialog, dressedDialog, fullDialog);
await wait();
const headingOf = (block: HTMLElement): Element | null => block.querySelector('ir-heading');
const dialogs = {
  plain: { classes: classes(dialogOf(plainDialog)), heading: ['face', 'case', 'tracking', 'size'].map(name => headingOf(plainDialog)?.getAttribute(name) ?? null) },
  dressed: { classes: classes(dialogOf(dressedDialog)), heading: ['face', 'case', 'tracking', 'size'].map(name => headingOf(dressedDialog)?.getAttribute(name) ?? null), bodyGrows: classes(dialogOf(dressedDialog).children[1]).includes('ir:grow') },
  full: classes(dialogOf(fullDialog)),
};
dressedDialog.removeAttribute('titleface');
await wait();
const titleFaceTakenOff = headingOf(dressedDialog)?.getAttribute('face') ?? null;

// ---- drawer: a surface for one drawer ----
const plainDrawer = make('drawer', { title: 'Menu', closelabel: 'Close' });
const inverseDrawer = make('drawer', { title: 'Menu', closelabel: 'Close', surface: 'inverse', backdropblur: 'strong', titlecase: 'upper' });
const raisedDrawer = make('drawer', { title: 'Menu', closelabel: 'Close', surface: 'raised' });
document.body.append(plainDrawer, inverseDrawer, raisedDrawer);
await wait();
const inverseDialog = dialogOf(inverseDrawer);
const drawers = {
  plain: { classes: classes(dialogOf(plainDrawer)), swaps: dialogOf(plainDrawer).style.getPropertyValue('--color-text') },
  inverse: { classes: classes(inverseDialog), text: inverseDialog.style.getPropertyValue('--color-text'), surface: inverseDialog.style.getPropertyValue('--color-surface'), kept: inverseDrawer.style.getPropertyValue('--ir-page-surface'), titleCase: headingOf(inverseDrawer)?.getAttribute('case') ?? null },
  raised: classes(dialogOf(raisedDrawer)),
};
inverseDrawer.setAttribute('surface', 'page');
await wait();
const drawerBackToPage = { classes: classes(inverseDialog), text: inverseDialog.style.getPropertyValue('--color-text'), kept: inverseDrawer.style.getPropertyValue('--ir-page-surface') };

// ---- scroll box: a fade above its end ----
const fadeBox = make('scroll-box', { label: 'Notes', fade: 'raised' });
const plainBox = make('scroll-box', { label: 'Notes' });
document.body.append(fadeBox, plainBox);
await wait();
const scrollBoxes = { fade: classes(fadeBox), plain: classes(plainBox), plainEnd: plainBox.hasAttribute('data-ir-end') };

// ---- image: a backing and room round it ----
const backed = make('image', { name: 'landscape', backing: 'inverse', padding: '3' });
const bare = make('image', { name: 'landscape' });
document.body.append(backed, bare);
await wait();
const images = { backed: classes(backed.querySelector('img')), bare: classes(bare.querySelector('img')) };

// ---- rich text: one look for its pictures ----
const rich = make('rich-text', { picturebacking: 'raised', picturepadding: '4', pictureround: 'card', pictureedge: 'true' });
(rich as unknown as { value: unknown }).value = [{ image: 'landscape' }, { parts: [{ text: 'Words' }] }];
const plainRich = make('rich-text');
(plainRich as unknown as { value: unknown }).value = [{ image: 'landscape' }];
document.body.append(rich, plainRich);
await wait();
const richPictures = { dressed: classes(rich.querySelector('img')), plain: classes(plainRich.querySelector('img')) };

console.log(
  JSON.stringify({
    dialogs,
    titleFaceTakenOff,
    drawers,
    drawerBackToPage,
    scrollBoxes,
    images,
    richPictures,
  }),
);
