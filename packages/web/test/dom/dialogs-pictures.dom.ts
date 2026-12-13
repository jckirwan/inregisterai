/**
 * Dialogs, drawers, tabs and pictures (#130, #131), drawn and used in a real DOM (happy-dom).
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

// ---- pictures in a hidden tab panel ----
const tabs = make('tabs', { label: 'Places' });
for (const summary of ['First', 'Second']) {
  const part = make('disclosure', { summary });
  part.append(make('image', { name: 'landscape' }));
  tabs.append(part);
}
document.body.append(tabs);
await wait();
const panels = (): HTMLElement[] => [...tabs.querySelectorAll<HTMLElement>('[role=tabpanel]')];
const pictureIn = (panel: HTMLElement | undefined): { src: string | null; held: string | null; complete: boolean } => {
  const img = panel?.querySelector('img');
  return { src: img?.getAttribute('src') ?? null, held: img?.getAttribute('data-ir-src') ?? null, complete: img === null || img === undefined || !img.hasAttribute('src') };
};
const before = panels().map(pictureIn);
// A picture drawn again while its panel is hidden is held too.
panels()[1]?.querySelector('ir-image')?.setAttribute('fit', 'contain');
await wait();
const redrawn = pictureIn(panels()[1]);
tabs.querySelectorAll<HTMLButtonElement>('[role=tab]')[1]?.click();
await wait();
const after = panels().map(pictureIn);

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

// ---- tabs: face, case, tracking and a row that scrolls ----
const lookTabs = make('tabs', { label: 'Looks', face: 'code', case: 'upper', tracking: 'wider', overflow: 'scroll' });
for (const summary of ['One', 'Two', 'Three']) lookTabs.append(make('disclosure', { summary }));
const plainTabs = make('tabs', { label: 'Plain' });
for (const summary of ['One', 'Two']) plainTabs.append(make('disclosure', { summary }));
document.body.append(lookTabs, plainTabs);
await wait();
const tabLooks = {
  list: classes(lookTabs.querySelector('[role=tablist]')),
  plainList: classes(plainTabs.querySelector('[role=tablist]')),
  buttons: [...lookTabs.querySelectorAll('[role=tablist] > ir-button')].map(button => [button.getAttribute('case'), button.getAttribute('tracking')]),
  faces: [...lookTabs.querySelectorAll('[role=tab]')].map(control => classes(control).filter(name => name.startsWith('ir-face-'))),
  plainFaces: [...plainTabs.querySelectorAll('[role=tab]')].flatMap(control => classes(control).filter(name => name.startsWith('ir-face-'))),
};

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

// ---- lightbox: a picture that opens full size ----
const lightbox = make('lightbox', { name: 'landscape', openlabel: 'Show the picture full size', closelabel: 'Close', ratio: 'wide', width: 'card', backing: 'raised', backdropblur: 'soft' });
const unlabelled = make('lightbox', { name: 'landscape' });
document.body.append(lightbox, unlabelled);
await wait();
const view = lightbox.querySelector('dialog') as HTMLDialogElement;
const full = view.querySelector('ir-image img') as HTMLImageElement | null;
const thumb = lightbox.querySelector(':scope > ir-image img') as HTMLImageElement | null;
const opener = lightbox.querySelector(':scope > ir-icon-button button') as HTMLButtonElement | null;
const lightboxBefore = {
  host: classes(lightbox),
  thumb: { src: thumb?.getAttribute('src') ?? null, classes: classes(thumb) },
  opener: { label: opener?.getAttribute('aria-label') ?? null, icon: lightbox.querySelector(':scope > ir-icon-button')?.getAttribute('icon') ?? null },
  full: { src: full?.getAttribute('src') ?? null, held: full?.getAttribute('data-ir-src') ?? null, classes: classes(full) },
  view: { open: view.open, labelledBy: view.getAttribute('aria-labelledby') === full?.id && full?.id !== '', name: full?.alt ?? null, classes: classes(view) },
  closeLabel: view.querySelector('ir-close-button button')?.getAttribute('aria-label') ?? null,
  missing: unlabelled.dataset['irMissing'] ?? null,
};
opener?.click();
await wait();
const lightboxOpen = { open: view.open, src: full?.getAttribute('src') ?? null, held: full?.getAttribute('data-ir-src') ?? null };
(view.querySelector('ir-close-button button') as HTMLButtonElement | null)?.click();
await wait();
const lightboxClosed = { open: view.open, focus: document.activeElement === opener, src: full?.getAttribute('src') ?? null };

console.log(
  JSON.stringify({
    hiddenPanel: { before, redrawn, after },
    dialogs,
    titleFaceTakenOff,
    drawers,
    drawerBackToPage,
    tabLooks,
    scrollBoxes,
    images,
    richPictures,
    lightbox: { before: lightboxBefore, open: lightboxOpen, closed: lightboxClosed },
  }),
);
