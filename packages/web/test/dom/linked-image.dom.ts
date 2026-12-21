/**
 * The linked image (#268): an outside-link holding an image, pointed at the picture's own file by `picture-file`, so the
 * image atom draws no link of its own (0053, 0068). Drawn by the live runtime in a fake DOM (happy-dom). Run in its own
 * process by `linked-image.test.ts`. Prints one JSON line.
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
const { runHelper } = await import('../../src/helpers.ts');

const page = {
  name: 'linked-image-test',
  level: 'page',
  kind: 'composition',
  route: '/linked-image-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'linked-image', props: { name: 'landscape', opens: 'new', maxheight: 'short' }, text: { newwindowlabel: 'opens in a new window' } },
    { use: 'linked-image', props: { name: 'logo', brand: 'b' } },
    { use: 'linked-image', props: { name: 'logo' } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name, language: 'en' });
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));
await tick();

const images = bundle.images?.items ?? {};
const urls = {
  landscape: images['landscape']?.variants['default']?.url ?? null,
  logoDefault: images['logo']?.variants['default']?.url ?? null,
  logoB: images['logo']?.variants['b']?.url ?? null,
};
const links = [...target.querySelectorAll('ir-outside-link')].map(host => {
  const anchors = host.querySelectorAll('a');
  const anchor = anchors[0];
  return {
    anchors: anchors.length,
    href: anchor?.getAttribute('href') ?? null,
    target: anchor?.getAttribute('target') ?? null,
    alts: [...(anchor?.querySelectorAll('img') ?? [])].map(picture => picture.getAttribute('alt')),
    hint: anchor?.querySelector('[data-ir-newwindow]')?.textContent?.trim() ?? null,
    ownLinksInImage: host.querySelectorAll('ir-image a').length,
  };
});
const helper = {
  landscape: runHelper('picture-file', 'landscape', {}),
  logoB: runHelper('picture-file', 'logo', { brand: 'b' }),
  logoNoSuchBrand: runHelper('picture-file', 'logo', { brand: 'zz' }),
  missing: runHelper('picture-file', 'no-such-picture', {}),
};
console.log(JSON.stringify({ urls, links, helper, errors }));
