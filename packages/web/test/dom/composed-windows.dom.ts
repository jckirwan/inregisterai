/**
 * The dialog and the drawer as compositions (0056): overlays on the stack, opened by their handles, drawn by the live runtime in a
 * fake DOM (happy-dom). They must do all the coded ones did. Run in its own process by `composed-windows.test.ts`. Prints one JSON
 * line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');

const words = (text: string): Record<string, unknown> => ({ use: 'text', text: { text } });
const page = {
  name: 'windows-test',
  level: 'page',
  kind: 'composition',
  route: '/windows-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'button', text: { label: 'Open the dialog' }, on: { press: { open: 'edit' } } },
    {
      use: 'dialog',
      handle: 'edit',
      props: { scrolling: 'body', resettabs: true, closetap: 'roomy', titlesize: 'lede sm:heading', titleleading: 'snug lg:normal', titletone: 'accent', padding: '4 md:5' },
      text: { title: 'Edit the plan', closelabel: 'Close' },
      slots: { head: [words('A lead')], body: [words('Body words')], footer: [{ use: 'button', text: { label: 'Save' }, on: { press: { close: 'edit' } } }] },
    },
    { use: 'dialog', handle: 'bare', text: { title: 'Bare', closelabel: 'Close' }, slots: { body: [words('Only words')] } },
    { use: 'button', text: { label: 'Open the drawer' }, on: { press: { open: 'side' } } },
    {
      use: 'drawer',
      handle: 'side',
      print: 'show',
      props: { titleicon: 'download', titletone: 'accent', titlesize: 'title lg:heading', titleleading: 'tight', surface: 'inverse', closetap: 'compact' },
      text: { title: 'Filters', closelabel: 'Close' },
      slots: { body: [words('Drawer words')] },
    },
    { use: 'drawer', handle: 'left', props: { side: 'start', motion: 'fade' }, text: { title: 'Left', closelabel: 'Close' } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
useDefinition(definition as never);

const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name });

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 20));
const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(' ').filter(name => name !== '');
await tick();

const [edit, bare, side, left] = [...target.querySelectorAll('ir-overlay')] as HTMLElement[];
const dialogOf = (one: HTMLElement | undefined): HTMLDialogElement => one?.querySelector('dialog') as HTMLDialogElement;
const part = (one: HTMLElement | undefined, name: string): HTMLElement => dialogOf(one).querySelector(`:scope > [data-ir-part=${name}]`) as HTMLElement;
const [openDialog, openDrawer] = [...target.querySelectorAll(':scope ir-button button')].filter(one => /Open the/.test(one.textContent ?? '')) as HTMLButtonElement[];
const seen: Record<string, unknown> = {};

const heading = edit?.querySelector('h2');
const closer = edit?.querySelector('ir-button[iconframe=square]');
seen['dialog'] = {
  overlays: target.querySelectorAll('ir-overlay').length,
  coded: target.querySelectorAll('ir-dialog, ir-drawer').length,
  open: dialogOf(edit).open,
  named: dialogOf(edit).getAttribute('aria-labelledby') === edit?.querySelector('ir-heading')?.id && heading?.textContent === 'Edit the plan',
  rank: heading?.localName,
  title: classes(heading),
  closeTap: classes(closer),
  closeLabel: closer?.querySelector('button')?.getAttribute('aria-label') ?? null,
  saveTap: classes(part(edit, 'footer').querySelector('ir-button')),
  head: part(edit, 'top').textContent?.includes('A lead') === true,
  body: part(edit, 'body').textContent?.includes('Body words') === true,
  region: { role: part(edit, 'body').getAttribute('role'), tab: part(edit, 'body').tabIndex, named: part(edit, 'body').getAttribute('aria-labelledby') === dialogOf(edit).getAttribute('aria-labelledby') },
  footer: part(edit, 'footer').textContent?.includes('Save') === true,
  padding: classes(part(edit, 'top')),
  resets: edit?.getAttribute('resettabs'),
  dialogClasses: classes(dialogOf(edit)),
};
seen['bare'] = {
  // With no head given, the row that holds it is not drawn; with no footer, the footer part holds nothing.
  headRows: part(bare, 'top').querySelectorAll('ir-stack > ir-row').length,
  footerEmpty: part(bare, 'footer').childElementCount === 0,
};

// The page's button opens it by its handle, from the keyboard: focus on it first, as a person's press would.
openDialog?.focus();
openDialog?.click();
await tick();
seen['opened'] = { open: dialogOf(edit).open };
// Escape: the browser's cancel, which dismiss holds; the stack closes it, and focus goes back to the button.
dialogOf(edit).dispatchEvent(new Event('cancel', { cancelable: true }));
await tick();
await tick();
seen['escaped'] = { open: dialogOf(edit).open, focusBack: document.activeElement === openDialog };
// Opened again, its own close button closes it.
openDialog?.click();
await tick();
(closer?.querySelector('button') as HTMLButtonElement).click();
await tick();
seen['closedByButton'] = { open: dialogOf(edit).open };
// The page's footer button closes it by its handle.
openDialog?.click();
await tick();
(part(edit, 'footer').querySelector('ir-button button') as HTMLButtonElement).click();
await tick();
seen['closedByPage'] = { open: dialogOf(edit).open };

const sideHeading = side?.querySelector('h2');
seen['drawer'] = {
  open: dialogOf(side).open,
  classes: classes(dialogOf(side)),
  leftClasses: classes(dialogOf(left)),
  title: classes(sideHeading),
  icon: sideHeading?.querySelector('[data-ir-icon]')?.getAttribute('data-ir-icon') ?? null,
  iconHidden: sideHeading?.querySelector('[data-ir-icon]')?.getAttribute('aria-hidden') ?? null,
  surface: dialogOf(side).style.getPropertyValue('--color-overlay'),
  closeTap: classes(side?.querySelector('ir-button[iconframe=square]')),
  print: side?.getAttribute('data-ir-print') ?? null,
  body: part(side, 'body').textContent?.includes('Drawer words') === true,
};
openDrawer?.click();
await tick();
seen['drawerOpened'] = { open: dialogOf(side).open };
dialogOf(side).dispatchEvent(new Event('cancel', { cancelable: true }));
await tick();
seen['drawerEscaped'] = { open: dialogOf(side).open };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
