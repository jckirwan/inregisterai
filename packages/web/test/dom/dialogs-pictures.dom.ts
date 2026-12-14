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

// ---- the composed dialog and drawer (0056), drawn through a page as any composition is ----
const { drawPage } = await import('../../src/render/render-page.ts');
const uses = (name: string, list: readonly Record<string, string>[]): Record<string, unknown>[] => list.map(props => ({ use: name, props, text: { title: 'Menu', closelabel: 'Close' } }));
/** Draws a page of uses, and gives back each one's overlay, in order. */
function drawUses(page: string, composition: Record<string, unknown>[]): HTMLElement[] {
  const target = document.createElement('div');
  document.body.append(target);
  const entry = { name: page, level: 'page', kind: 'composition', route: `/${page}`, purpose: 'Test page.', frame: 'plain', composition };
  drawPage(target, { definition: { ...definition, entries: { ...definition.entries, [page]: entry } } as never, page });
  return [...target.querySelectorAll<HTMLElement>('ir-overlay')];
}

// ---- dialog: height, blur and the look of its title ----
const dialogOf = (block: HTMLElement): HTMLDialogElement => block.querySelector('dialog') as HTMLDialogElement;
// One page holds every window, so each part's id, made from its place, is its own.
const windows = drawUses('windows', [
  ...uses('dialog', [{}, { height: 'tall', backdropblur: 'soft', titleface: 'code', titlecase: 'upper', titletracking: 'wide', titlesize: 'lede' }, { width: 'full', height: 'tall' }, { height: 'tall', titlecase: 'upper' }]),
  ...uses('drawer', [{}, { surface: 'inverse', backdropblur: 'strong', titlecase: 'upper' }, { surface: 'raised' }, { surface: 'page' }]),
]);
const [plainDialog, dressedDialog, fullDialog, faceless, plainDrawer, inverseDrawer, raisedDrawer, pageDrawer] = windows as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
await wait();
const headingOf = (block: HTMLElement): Element | null => block.querySelector('ir-heading');
const dialogs = {
  plain: { classes: classes(dialogOf(plainDialog)), heading: ['face', 'case', 'tracking', 'size'].map(name => headingOf(plainDialog)?.getAttribute(name) ?? null) },
  dressed: { classes: classes(dialogOf(dressedDialog)), heading: ['face', 'case', 'tracking', 'size'].map(name => headingOf(dressedDialog)?.getAttribute(name) ?? null), bodyGrows: classes(dialogOf(dressedDialog).children[1]).includes('ir:grow') },
  full: classes(dialogOf(fullDialog)),
};
const titleFaceTakenOff = headingOf(faceless)?.getAttribute('face') ?? null;

// ---- drawer: a surface for one drawer ----
const inverseDialog = dialogOf(inverseDrawer);
const drawers = {
  plain: { classes: classes(dialogOf(plainDrawer)), swaps: dialogOf(plainDrawer).style.getPropertyValue('--color-text') },
  inverse: { classes: classes(inverseDialog), text: inverseDialog.style.getPropertyValue('--color-text'), surface: inverseDialog.style.getPropertyValue('--color-surface'), kept: inverseDrawer.style.getPropertyValue('--ir-page-surface'), titleCase: headingOf(inverseDrawer)?.getAttribute('case') ?? null },
  raised: classes(dialogOf(raisedDrawer)),
};
// An overlay changed from inverse to another surface takes the swaps away.
inverseDrawer.setAttribute('surface', 'page');
await wait();
const drawerBackToPage = { classes: classes(inverseDialog), text: inverseDialog.style.getPropertyValue('--color-text'), kept: inverseDrawer.style.getPropertyValue('--ir-page-surface'), page: classes(dialogOf(pageDrawer)) };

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
