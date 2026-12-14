/**
 * An open disclosure stays open when what its part reads changes, and when the whole page is drawn again. Neither draws it
 * again: the runtime keeps the element (0053). Run in a real DOM (happy-dom),
 * in its own process, by `bindings.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content as string ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
// One disclosure that starts shut, inside a part that reads the shared state `flag.on`, and one outside any such part.
const page = {
  name: 'fold-page',
  level: 'page',
  kind: 'composition',
  route: '/fold',
  purpose: 'Test page.',
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'disclosure', text: { summary: 'Outside' }, slots: { body: [{ use: 'text', text: { text: 'outside body' } }] } },
          { use: 'disclosure', when: { $bind: 'state.flag.on' }, text: { summary: 'Inside' }, slots: { body: [{ use: 'text', text: { text: 'inside body' } }] } },
        ],
      },
    },
  ],
};
const definition = {
  ...bundle,
  entries: { ...bundle.entries, [page.name]: page },
  contract: { calls: {}, actions: {}, state: { flag: { purpose: 'Test.', shape: { on: 'string' }, initial: { on: 'yes' } } } },
};

const host = document.createElement('div');
document.body.append(host);
const options = { page: 'fold-page', definition: definition as never, state: { flag: { on: 'yes' } } };
const drawn = drawPage(host as never, options);
const details = (): HTMLDetailsElement[] => [...host.querySelectorAll('details')] as unknown as HTMLDetailsElement[];
const openFlags = (): boolean[] => details().map(each => each.open);

const start = openFlags();
for (const each of details()) each.open = true;
const inside = details()[1];

// Shared state the part reads changes, from one truthy value to another. The part stays as it is.
drawn.update({ flag: { on: 'still yes' } });
const afterRegion = openFlags();
const regionKept = details()[1] === inside;

// The same page is drawn again from the top.
drawPage(host as never, { ...options, state: { flag: { on: 'yes' } } });
const afterPage = openFlags();
const pageKept = details()[1] === inside;

console.log(JSON.stringify({ start, afterRegion, regionKept, afterPage, pageKept }));
await window.happyDOM.close();
