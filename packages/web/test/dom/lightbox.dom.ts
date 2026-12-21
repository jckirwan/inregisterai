/**
 * The lightbox as a composition (0053): a layer with an image and an icon button, and an overlay on the stack holding a close
 * button and the full picture, drawn by the live runtime in a fake DOM (happy-dom). It must do all the coded lightbox did. Run
 * in its own process by `lightbox.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const page = {
  name: 'lightbox-test',
  level: 'page',
  kind: 'composition',
  route: '/lightbox-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'button', text: { label: 'Before' } },
    {
      use: 'lightbox',
      props: { name: 'landscape', ratio: 'wide', width: 'card', backing: 'raised', backdropblur: 'soft', tap: 'roomy' },
      text: { openlabel: 'Show the picture full size', closelabel: 'Close' },
    },
    { use: 'lightbox', props: { name: 'landscape' }, text: { openlabel: 'Second', closelabel: 'Close' } },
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

const layer = target.querySelector('ir-layer') as HTMLElement;
const thumb = layer.querySelector('ir-image img') as HTMLImageElement | null;
const opener = layer.querySelector('ir-button[iconframe=padded] button') as HTMLButtonElement;
const overlay = target.querySelector('ir-overlay') as HTMLElement;
const view = overlay.querySelector('dialog') as HTMLDialogElement;
const full = view.querySelector('ir-image img') as HTMLImageElement | null;
const closer = view.querySelector('ir-button[iconframe=square] button') as HTMLButtonElement;
const seen: Record<string, unknown> = {};

seen['before'] = {
  layer: classes(layer),
  thumbImage: classes(layer.querySelector('ir-image')),
  thumb: { src: thumb?.getAttribute('src') ?? null, classes: classes(thumb) },
  opener: { label: opener.getAttribute('aria-label'), icon: layer.querySelector('ir-button[iconframe=padded]')?.getAttribute('icon') ?? null, tap: classes(opener).some(name => name.includes('tap-roomy')) || classes(layer.querySelector('ir-button[iconframe=padded]')).some(name => name.includes('tap-roomy')) },
  full: { src: full?.getAttribute('src') ?? null, held: full?.getAttribute('data-ir-src') ?? null },
  view: { open: view.open, labelledBy: (view.getAttribute('aria-labelledby') ?? '') !== '' && document.getElementById(view.getAttribute('aria-labelledby') ?? '')?.contains(full) === true, name: full?.alt ?? null, classes: classes(view), body: classes(view.querySelector('[data-ir-part=body]')) },
  closeLabel: closer.getAttribute('aria-label'),
};

// The button opens the full view, from the keyboard: focus on it first, as a person's press would.
opener.focus();
opener.click();
await tick();
seen['open'] = { open: view.open, src: full?.getAttribute('src') ?? null, held: full?.getAttribute('data-ir-src') ?? null };

// The close button closes it, and focus goes back to the button that opened it.
closer.click();
await tick();
await tick();
seen['closed'] = { open: view.open, focus: document.activeElement === opener, src: full?.getAttribute('src') ?? null };

// Pressing the picture opens it too.
(layer.querySelector('ir-image') as HTMLElement).click();
await tick();
seen['picturePress'] = { open: view.open };

// Escape closes it: the browser's cancel, which dismiss holds, and the stack closes it.
view.dispatchEvent(new Event('cancel', { cancelable: true }));
await tick();
seen['escape'] = { open: view.open };

// Two lightboxes keep their own views.
const second = target.querySelectorAll('ir-layer')[1]?.querySelector('ir-button[iconframe=padded] button') as HTMLButtonElement;
second.focus();
second.click();
await tick();
const views = [...target.querySelectorAll('ir-overlay dialog')] as HTMLDialogElement[];
seen['two'] = { first: views[0]?.open, second: views[1]?.open };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
