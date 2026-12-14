/**
 * The tap size of a control a block draws itself (#163), in a real DOM (happy-dom). Run in its own process by
 * `own-taps.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'HTMLImageElement', 'HTMLDialogElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { definition } = await import('../../src/definition.ts');
const { useDefinition } = await import('../../src/defaults.ts');
useDefinition(definition);
defineRegistered();

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));

function make(tag: string, attributes: Readonly<Record<string, string>> = {}, slot?: string): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  return element;
}

const taps = (element: Element | null | undefined): string[] => [...(element?.classList ?? [])].filter(name => name.startsWith('ir-tap-'));

/** What one block's own control looks like: its tap step, its tap class, and the page's own button inside, which must not change. */
interface Seen {
  tap: string | null;
  classes: string[];
  density?: string | null;
  size?: string | null;
  readsTap?: boolean;
  page?: string[];
}

const out: Record<string, Seen[]> = {};

/** Draws a block, then sets the setting, changes it, and takes it off, noting the control each time. */
async function follow(name: string, block: HTMLElement, setting: string, control: () => Element | null | undefined): Promise<void> {
  const page = block.querySelector('ir-button[data-page]');
  const look = (): Seen => {
    const one = control();
    return {
      tap: one?.getAttribute('tap') ?? null,
      classes: taps(one),
      density: one?.getAttribute('density') ?? null,
      size: one?.getAttribute('size') ?? null,
      readsTap: one?.querySelector('button')?.classList.contains('ir:min-h-ir-tap') ?? false,
      page: [...taps(page), ...taps(block)],
    };
  };
  document.body.append(block);
  await wait();
  const seen = [look()];
  block.setAttribute(setting, 'roomy');
  await wait();
  seen.push(look());
  block.setAttribute(setting, 'compact');
  await wait();
  seen.push(look());
  block.removeAttribute(setting);
  await wait();
  seen.push(look());
  out[name] = seen;
}

const pageButton = (slot?: string): HTMLElement => {
  const button = make('button', { label: 'Save' }, slot);
  button.dataset.page = '';
  return button;
};

const dialog = make('dialog', { title: 'Edit', closelabel: 'Close' });
dialog.append(pageButton('footer'));
await follow('dialog', dialog, 'closetap', () => dialog.querySelector('ir-close-button'));

const drawer = make('drawer', { title: 'Menu', closelabel: 'Close' });
drawer.append(pageButton());
await follow('drawer', drawer, 'closetap', () => drawer.querySelector('ir-close-button'));

const navbar = make('navbar', { label: 'Main', togglelabel: 'Menu' });
navbar.append(pageButton('actions'));
await follow('navbar', navbar, 'toggletap', () => navbar.querySelector('ir-icon-button'));

const sidebar = make('sidebar', { label: 'Section', togglelabel: 'Fold' });
await follow('sidebar', sidebar, 'toggletap', () => sidebar.querySelector('ir-icon-button'));

const popover = make('popover', { label: 'More' });
popover.append(pageButton());
await follow('popover', popover, 'buttontap', () => popover.querySelector('ir-button[data-ir-opens]'));

const sortable = make('sortable-list', { label: 'Order', moveuplabel: 'Up', movedownlabel: 'Down', positionlabel: 'Position', oflabel: 'of' });
for (const word of ['One', 'Two']) sortable.append(make('text', { text: word }, 'items'));
await follow('sortable', sortable, 'movetap', () => sortable.querySelector('[data-ir-move=down]'));

// A lightbox and a tag take `tap` themselves: its class on the block reaches every control they draw.
const lightbox = make('lightbox', { name: 'landscape', openlabel: 'Open', closelabel: 'Close' });
await follow('lightbox', lightbox, 'tap', () => lightbox);

const tag = make('tag', { label: 'Red', removelabel: 'Remove red' });
await follow('tag', tag, 'tap', () => tag);
const tagButton = (): string[] => [...(tag.querySelector('button')?.classList ?? [])];
tag.setAttribute('tap', 'roomy');
await wait();
const tagRoomy = tagButton();
tag.removeAttribute('tap');
await wait();
const tagPlain = tagButton();

console.log(JSON.stringify({ ...out, tagButton: { roomy: tagRoomy, plain: tagPlain } }));
