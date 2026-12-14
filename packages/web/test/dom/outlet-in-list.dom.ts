/**
 * Slot content that a composition draws once for each item of its own list (an outlet inside an `each`) gets one set of ids
 * per item, from the item's key, and keeps them when the list reorders (0053). Run in a fake DOM (happy-dom), in its own
 * process, by `outlet-in-list.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
// Development: a taken id stops the drawing, so a clash cannot pass unseen.
process.env.NODE_ENV = 'development';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

/** A composition that repeats what the page gives it, once for each of its own items. */
const repeater = {
  name: 'repeater',
  level: 'molecule',
  kind: 'composition',
  purpose: 'Test composition.',
  props: { type: 'object', properties: { items: { type: 'array', items: { type: 'string' } } }, required: ['items'] },
  slots: ['body'],
  composition: [{ use: 'stack', each: { $bind: 'props.items' }, as: 'item', key: { $bind: 'item' }, slots: { items: [{ outlet: 'body' }] } }],
};
const page = {
  name: 'repeat-page',
  level: 'page',
  kind: 'composition',
  route: '/repeat',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [{ use: 'repeater', props: { items: { $bind: 'state.list.items' } }, slots: { body: [{ use: 'text', handle: 'note', text: { text: 'Note' } }] } }],
};
const definition = {
  ...bundle,
  entries: { ...bundle.entries, [repeater.name]: repeater, [page.name]: page },
  contract: { calls: {}, actions: {}, state: { list: { purpose: 'Test.', shape: { type: 'object', properties: { items: { type: 'array', items: { type: 'string' } } } }, initial: { items: [] } } } },
} as never;

const host = document.createElement('div');
document.body.append(host);
const seen: Record<string, unknown> = {};
try {
  const drawn = drawPage(host, { definition, page: 'repeat-page', state: { list: { items: ['a', 'b'] } } });
  const ids = (): string[] => [...host.querySelectorAll('ir-text[id]')].map(text => text.id);
  const first = ids();
  seen['two'] = first.length === 2 && first[0] !== first[1];
  drawn.update({ list: { items: ['b', 'a'] } });
  seen['keptOnReorder'] = JSON.stringify(ids()) === JSON.stringify([first[1], first[0]]);
} catch (thrown) {
  seen['error'] = String(thrown);
}
console.log(JSON.stringify(seen));
await window.happyDOM.close();
