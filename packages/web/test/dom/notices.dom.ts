/**
 * The notices recipe (0187), drawn by the live runtime in a fake DOM (happy-dom): a press anywhere raises a note with its own
 * words, another changes it, several wait their turn past the limit, a press closes one and a time closes another. Run in its
 * own process by `notices.test.ts`. Prints one JSON line with what it saw.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

// The fake DOM does not pass custom properties down, so the brand's time is read through a stand-in: a note stays 250ms.
const computed = window.getComputedStyle.bind(window);
Reflect.set(globalThis, 'getComputedStyle', (element: Element) => {
  const style = computed(element as never);
  return new Proxy(style, { get: (on, name) => (name === 'getPropertyValue' ? (property: string) => (property === '--notice-time' ? '250ms' : on.getPropertyValue(property)) : Reflect.get(on, name)) });
});

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { expandCardComposition, expandCardShapes } = await import('../../../definition/src/shorthand.ts');

const written = JSON.parse(readFileSync(join(ROOT, 'recipes', 'notices', 'blocks', 'notices.json'), 'utf8'));
const card = expandCardComposition(expandCardShapes(written, []) as never, bundle.entries as never, []) as unknown as { name: string };

const bind = (path: string): unknown => ({ $bind: path });
const button = (label: string, action: string, args: Record<string, unknown>): Record<string, unknown> => ({ use: 'button', text: { label }, on: { press: { action, args } } });
const page = {
  name: 'notes-test',
  level: 'page',
  kind: 'composition',
  route: '/notes-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    button('First', 'notes.raise', { key: 'one', message: 'First note' }),
    button('Second', 'notes.raise', { key: 'two', message: 'Second note', stay: 'until-closed' }),
    button('Third', 'notes.raise', { key: 'three', message: 'Third note', stay: 'until-closed', action: 'Undo' }),
    button('Change', 'notes.change', { key: 'two', message: 'Second, changed' }),
    button('Late', 'notes.change', { key: 'gone', message: 'Never shown' }),
    {
      use: card.name,
      props: { notes: bind('state.notes.list'), limit: 2 },
      text: { closelabel: 'Dismiss' },
      on: { close: { action: 'notes.close', args: { key: bind('event.key') } }, act: { action: 'notes.close', args: { key: bind('event.key') } } },
    },
  ],
};

const fields = { key: bind('args.key'), message: bind('args.message'), stay: bind('args.stay'), action: bind('args.action') };
const takes = { type: 'object', properties: { key: { type: 'string' }, message: { type: 'string' }, stay: { type: 'string' }, action: { type: 'string' } } };
const slices = { notes: { purpose: 'Test.', shape: { type: 'object', properties: { list: { type: 'array', items: takes } } }, initial: { list: [] } } };
const layer = createContractLayer({
  client: { call: () => Promise.resolve({}) } as never,
  state: slices as never,
  actions: {
    'notes.raise': { purpose: 'x', takes, sets: { 'notes.list': { $put: fields } } },
    'notes.change': { purpose: 'x', takes, sets: { 'notes.list': { $change: fields } } },
    'notes.close': { purpose: 'x', takes, sets: { 'notes.list': { $drop: bind('args.key') } } },
  } as never,
  calls: {} as never,
});

const definition = { ...bundle, entries: { ...bundle.entries, [card.name]: card, [page.name]: page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: definition as never, page: page.name, state: layer.state.get(), onAction: request => layer.run(request) });
layer.state.subscribe(state => drawn.update(state));

const wait = (ms = 20): Promise<void> => new Promise(done => setTimeout(done, ms));
const press = async (label: string): Promise<void> => {
  ([...target.querySelectorAll<HTMLButtonElement>('button')].find(one => one.textContent?.trim() === label || one.getAttribute('aria-label') === label) as HTMLButtonElement).click();
  await wait();
};
const region = (): HTMLElement => target.querySelector('[aria-live]') as HTMLElement;
const notes = (): string[] => [...region().querySelectorAll('ir-card')].map(one => one.querySelector('ir-text')?.textContent?.trim() ?? '');
await wait();
const seen: Record<string, unknown> = { before: notes(), live: region().getAttribute('aria-live') };
await press('First');
await press('Second');
await press('Third');
seen['limited'] = notes();
await press('Late');
seen['late'] = (layer.state.get() as { notes: { list: unknown[] } }).notes.list.length;
await press('Change');
seen['changed'] = notes();
await wait(350);
seen['timed'] = notes();
await press('Dismiss');
seen['closed'] = notes();
await press('Undo');
seen['acted'] = notes();
seen['errors'] = errors;
console.log(JSON.stringify(seen));
process.exit(0);
