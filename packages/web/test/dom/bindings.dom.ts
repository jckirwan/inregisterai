/**
 * Shared state updates a drawn page in place. Run in a real DOM (happy-dom), in its own process, by `bindings.test.ts`.
 * It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { createStore, initialState, applySets } = await import('../../src/contract/store.ts');
const { generate } = await import('../../../generate/src/index.ts');

// The sample's cards, with one test page: a radio set whose choice is shared state, a part shown only for the chosen one,
// and a text field, so typing and focus can be checked.
const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse(generate(sample).find(file => file.path === 'web/definition.json')?.content as string ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };
const page = {
  name: 'picker-page',
  level: 'page',
  kind: 'composition',
  route: '/picker',
  purpose: 'Test page.',
  content: {
    key: 'picker',
    handedIn: true,
    shape: {
      type: 'object',
      properties: {
        label: { type: 'string' },
        choices: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, name: { type: 'string' } }, required: ['key', 'name'] } },
      },
      required: ['label', 'choices'],
    },
  },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'text-field', props: { name: 'note', field: 'note' }, text: { label: { $bind: 'content.label' } } },
          {
            use: 'radio',
            each: { $bind: 'content.choices' },
            as: 'choice',
            props: { name: 'pick', value: { $bind: 'choice.key' }, checked: { $bind: 'choice.key', via: 'equals', args: { to: { $bind: 'state.picker.chosen' } } } },
            text: { label: { $bind: 'choice.name' } },
            on: { change: { action: 'picker.choose', args: { chosen: { $bind: 'event.value' } } } },
          },
          {
            use: 'text',
            each: { $bind: 'content.choices' },
            as: 'choice',
            when: { $bind: 'choice.key', via: 'equals', args: { to: { $bind: 'state.picker.chosen' } } },
            text: { text: { $bind: 'choice.name' } },
          },
        ],
      },
    },
  ],
};
const definition = {
  ...bundle,
  entries: { ...bundle.entries, [page.name]: page },
  contract: {
    calls: {},
    actions: { 'picker.choose': { purpose: 'Chooses.', sets: { 'picker.chosen': { $bind: 'args.chosen' } } } },
    state: { picker: { purpose: 'Test.', shape: { type: 'object', properties: { chosen: { type: 'string' } }, required: ['chosen'] }, initial: { chosen: 'a' } } },
  },
};

const store = createStore(initialState(definition.contract.state as never));
const host = document.createElement('div');
document.body.append(host);
const drawn = drawPage(host as never, {
  page: 'picker-page',
  definition: definition as never,
  content: { label: 'Note', choices: [{ key: 'a', name: 'Apple' }, { key: 'b', name: 'Banana' }] },
  state: store.get(),
  onAction: request => store.set(applySets(store.get(), { 'picker.chosen': { $bind: 'args.chosen' } }, { args: request.args })),
});
store.subscribe(next => drawn.update(next));

const elementsBefore = [...host.querySelectorAll('*')];
const field = host.querySelector('input[name="note"]') as HTMLInputElement | null;
field?.focus();
if (field !== null) field.value = 'typed by a person';
const shown = (): string[] => [...host.querySelectorAll('ir-text')].map(text => text.getAttribute('text') ?? '');
const checked = (): boolean[] => [...host.querySelectorAll('input[type="radio"]')].map(radio => (radio as HTMLInputElement).checked);
const before = { shown: shown(), checked: checked() };

// A person picks Banana.
const banana = host.querySelectorAll('input[type="radio"]')[1] as HTMLInputElement | undefined;
banana?.click();
await new Promise(resolve => setTimeout(resolve, 0));

const elementsAfter = new Set(host.querySelectorAll('*'));
// Every element that was there before and is not inside the part that is shown only for one choice is still the same element.
const replaced = elementsBefore.filter(element => !elementsAfter.has(element) && element.localName !== 'ir-text' && element.closest?.('ir-text') === null).length;

console.log(
  JSON.stringify({
    before,
    after: { shown: shown(), checked: checked() },
    state: store.get(),
    replaced,
    sameField: host.querySelector('input[name="note"]') === field,
    typed: field?.value,
    focusKept: document.activeElement === field || document.activeElement === banana,
  }),
);
await window.happyDOM.close();
