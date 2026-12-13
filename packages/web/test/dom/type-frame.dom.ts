/**
 * Type steps per screen (#145) and the page backdrop apart from the frame (#146), drawn in a real DOM (happy-dom).
 * Run in its own process by `type-frame.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');
defineRegistered();

function block(tag: string, attributes: Readonly<Record<string, string>> = {}): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

const classes = (element: Element | null | undefined): string[] => (element?.getAttribute('class') ?? '').split(/\s+/).filter(one => one !== '');
const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 50));

// Text and headings with a step per screen, a plain step, and none.
const textPerScreen = block('text', { text: 'Card', size: 'small lg:body', leading: 'normal lg:snug' });
const textLede = block('text', { text: 'Lede', size: 'lede lg:title' });
const textPlain = block('text', { text: 'Plain', size: 'lede' });
const textNone = block('text', { text: 'None' });
const headingPerScreen = block('heading', { text: 'Title', rank: '3', size: 'title md:heading', leading: 'snug lg:tight' });
const headingDisplay = block('heading', { text: 'Big', rank: '1', size: 'heading lg:display' });
const headingNone = block('heading', { text: 'Rank', rank: '2' });
const headingBad = block('heading', { text: 'Bad', rank: '2', size: '18px lg:20px' });
const dialog = block('dialog', { title: 'Terms', closelabel: 'Close', titlesize: 'lede sm:heading', titleleading: 'snug lg:normal' });
const drawer = block('drawer', { title: 'Filters', closelabel: 'Close', titlesize: 'title lg:heading', titleleading: 'tight' });

await wait();

// Pages: full, plain, plain with its backdrop, and full without it.
const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content as string ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
const page = (name: string, more: Record<string, unknown> = {}): Record<string, unknown> => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.', ...more, composition: [{ use: 'text', text: { text: 'Hello' } }] });
const definition = {
  ...bundle,
  entries: { ...bundle.entries, full: page('full'), plain: page('plain', { frame: 'plain' }), glows: page('glows', { frame: 'plain', backdrop: true }), still: page('still', { backdrop: false }) },
};
const host = document.createElement('div');
document.body.append(host);
const drawn: Record<string, { classes: string[]; canvas: boolean }> = {};
// Drawn one after another into the same element, so each must take off what the one before it added.
for (const name of ['full', 'plain', 'glows', 'still', 'plain']) {
  drawPage(host as never, { page: name, definition: definition as never });
  drawn[name] = { classes: classes(host), canvas: host.dataset.irCanvas !== undefined };
}

console.log(
  JSON.stringify({
    text: { perScreen: classes(textPerScreen.querySelector('p')), lede: classes(textLede.querySelector('p')), plain: classes(textPlain.querySelector('p')), none: classes(textNone.querySelector('p')) },
    heading: { perScreen: classes(headingPerScreen.querySelector('h3')), display: classes(headingDisplay.querySelector('h1')), none: classes(headingNone.querySelector('h2')), bad: classes(headingBad.querySelector('h2')) },
    dialogTitle: classes(dialog.querySelector('h2')),
    drawerTitle: classes(drawer.querySelector('h2')),
    pages: drawn,
  }),
);
await window.happyDOM.close();
