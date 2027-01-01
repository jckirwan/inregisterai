/**
 * A block shown by `when` arrives with its `enter` step and goes with its `leave` step. Run in a real DOM (happy-dom),
 * in its own process, by `enter-leave.test.ts`. It prints one JSON line with what it saw.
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
const page = {
  name: 'motion-page',
  level: 'page',
  kind: 'composition',
  route: '/motion',
  purpose: 'Test page.',
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'text', when: { $bind: 'state.flag.on' }, enter: 'rise', leave: 'fade', text: { text: 'shown' } },
          { use: 'text', when: { $bind: 'state.flag.on' }, text: { text: 'plain' } },
        ],
      },
    },
  ],
};
const definition = {
  ...bundle,
  entries: { ...bundle.entries, [page.name]: page },
  contract: { calls: {}, actions: {}, state: { flag: { purpose: 'Test.', shape: { on: 'string' }, initial: { on: '' } } } },
};

const host = document.createElement('div');
document.body.append(host);
const drawn = drawPage(host as never, { page: 'motion-page', definition: definition as never, state: { flag: { on: '' } } });
const texts = (): Element[] => [...host.querySelectorAll('ir-text')];
const none = texts().length;

drawn.update({ flag: { on: 'yes' } });
const arrived = texts().map(one => one.getAttribute('data-ir-enter'));

drawn.update({ flag: { on: '' } });
const going = texts().map(one => ({ leave: one.getAttribute('data-ir-leave'), inert: one.hasAttribute('inert'), hidden: one.getAttribute('aria-hidden') }));
// A block that never plays an animation is still taken out, after the longest wait there is for one (0201).
await new Promise(done => setTimeout(done, 2700));
const gone = texts().length;

console.log(JSON.stringify({ none, arrived, going, gone }));
await window.happyDOM.close();
