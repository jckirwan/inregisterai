/**
 * Several steps for one event, drawn by the live runtime in a fake DOM (happy-dom). A button inside an edit window asks for an
 * action, marks a value of its own, raises its event and closes the window, in that order. An action that fails stops the steps
 * after it. Run in its own process by `steps.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { createOverlayStack } = await import('../../src/contract/overlays.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const plain = { shape: 'plain', required: true, purpose: 'Words.' };

/** An edit window whose save button does four things, in order. */
const editor = {
  name: 'step-editor',
  level: 'block',
  kind: 'composition',
  purpose: 'Edits one thing.',
  text: { title: plain, save: plain, saved: plain },
  local: { saved: { shape: { type: 'boolean' }, start: false } },
  events: { saved: { type: 'object', properties: { saved: { type: 'boolean' } } } },
  composition: [
    {
      use: 'overlay',
      handle: 'window',
      text: { label: bind('text.title') },
      slots: {
        body: [
          { use: 'text', when: bind('local.saved'), text: { text: bind('text.saved') } },
          {
            use: 'button',
            text: { label: bind('text.save') },
            on: { press: [{ action: 'team.save' }, { set: { 'local.saved': true } }, { raise: 'saved', args: { saved: bind('local.saved') } }, { close: 'window' }] },
          },
        ],
      },
    },
  ],
};

const page = {
  name: 'steps-test',
  level: 'page',
  kind: 'composition',
  route: '/steps-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'button', text: { label: 'Edit' }, on: { press: [{ action: 'team.opened' }, { open: 'edit' }] } },
    { use: 'step-editor', handle: 'edit', text: { title: 'Edit', save: 'Save', saved: 'Saved' }, on: { saved: { action: 'team.heard', args: { saved: bind('event.saved') } } } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page, [editor.name]: editor } };

const fakeWindow = { history: { state: null, pushState: () => undefined, go: () => undefined, back: () => undefined }, addEventListener: () => undefined, removeEventListener: () => undefined };
const overlays = createOverlayStack({ document: document as unknown as Document, window: fakeWindow as never });

/** Every step, in the order it ran: an action by its name, and what the stack and the window held when it was asked. */
const order: string[] = [];
/** The save action waiting on the test: it neither works nor fails until the test says, so no timer decides the order. */
let held: { done: (value: undefined) => void; fail: (reason: Error) => void } | undefined;
const target = document.createElement('div');
document.body.append(target);
drawPage(target, {
  definition: definition as never,
  page: page.name,
  overlays,
  onAction: ({ action, args }) => {
    order.push(`${action}${Object.keys(args).length > 0 ? ` ${JSON.stringify(args)}` : ''} open=${overlays.opened().length}`);
    if (action !== 'team.save') return undefined;
    // The save is still running until the test lets it go: the steps after it wait for it.
    return new Promise<undefined>((done, fail) => void (held = { done, fail }));
  },
});

const tick = (wait = 0): Promise<void> => new Promise(done => setTimeout(done, wait));
const button = (label: string): HTMLButtonElement => [...target.querySelectorAll<HTMLButtonElement>('ir-button button')].find(one => one.textContent?.trim() === label) as HTMLButtonElement;
const saidSaved = (): boolean => [...target.querySelectorAll('ir-text')].some(one => one.textContent === 'Saved');
const seen: Record<string, unknown> = {};
await tick();

// The page's button asks for an action, then opens the window.
button('Edit').click();
await tick();
seen['open'] = { order: [...order], open: overlays.opened().length };

// The save button: the action first; the rest wait until it has worked.
order.length = 0;
button('Save').click();
await tick();
const during = { order: [...order], saved: saidSaved(), open: overlays.opened().length };
held?.done(undefined);
await tick();
seen['save'] = { during, after: { order: [...order], open: overlays.opened().length } };

// An action that fails stops the steps after it: the window stays open, and nothing is raised.
button('Edit').click();
await tick();
order.length = 0;
button('Save').click();
await tick();
held?.fail(new Error('refused'));
await tick();
seen['failed'] = { order: [...order], open: overlays.opened().length };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
