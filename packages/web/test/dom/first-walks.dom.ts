/**
 * What a page's behaviours say as it is first drawn (issue 445), in a fake DOM (happy-dom): each may set a local value, and the
 * walks they ask for are made as one. Run in its own process by `first-walks.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
const matchMedia = (query: string): MediaQueryList => ({ media: query, matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList;
Reflect.set(globalThis, 'matchMedia', matchMedia);
Reflect.set(window, 'matchMedia', matchMedia);

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawNow } = await import('../../src/render/render-page.ts');
const { registerBehaviour } = await import('../../src/public.ts');
const bundle = (await Bun.file(join(ROOT, 'generated', 'web', 'definition.json')).json()) as Record<string, unknown> & { entries: Record<string, unknown>; behaviours: Record<string, unknown> };

/** Says one word as it is first settled, as a filter says its count and a list its chosen one. */
registerBehaviour({
  name: 'says',
  attach(context) {
    let said = false;
    return {
      update() {
        if (said) return;
        said = true;
        context.raise('said', { word: 'heard' });
      },
      detach() {},
    };
  },
});

const bind = (path: string): unknown => ({ $bind: path });
/** Hears its own word, and shows it. */
const speaker = {
  name: 'speaker', level: 'block', kind: 'composition', purpose: 'Test.', props: { word: { type: 'string' } }, events: { first: {} }, local: { heard: { type: 'string', start: 'nothing' } },
  composition: [
    { use: 'stack', behaviours: [{ use: 'says' }], on: { said: { set: { 'local.heard': bind('event.word') } } }, slots: { items: [{ use: 'text', text: { text: bind('local.heard') } }] } },
  ],
};
/** Tells the page round it, which hands a new word to the next one. */
const teller = { ...speaker, name: 'teller', composition: [{ use: 'stack', behaviours: [{ use: 'says' }], on: { said: { raise: 'first' } }, slots: { items: [] } }] };
/** Shows the word it was handed when it heard its own. */
const reader = { ...speaker, name: 'reader', composition: [{ ...speaker.composition[0], on: { said: { set: { 'local.heard': bind('props.word') } } } }] };
const chain = {
  name: 'chain', level: 'block', kind: 'composition', purpose: 'Test.', props: {}, local: { word: { type: 'string', start: 'old' } },
  composition: [
    { use: 'teller', props: { word: '' }, on: { first: { set: { 'local.word': 'new' } } } },
    { use: 'reader', props: { word: bind('local.word') } },
  ],
};

let walks = 0;
/** Read once each time the page is walked. */
const counted = { use: 'text', get props() {
  walks += 1;
  return { size: 'small' };
} };
const page = (name: string, composition: unknown[]): unknown => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.', frame: 'plain', composition });
const speakers = [1, 2, 3, 4].map(() => ({ use: 'speaker', props: { word: '' } }));
const definition = {
  ...bundle,
  behaviours: { ...bundle.behaviours, says: { name: 'says', purpose: 'Test.', reads: {}, events: { said: {} } } },
  entries: { ...bundle.entries, speaker, teller, reader, chain, speakers: page('speakers', [counted, ...speakers]), chained: page('chained', [{ use: 'chain' }]) },
} as never;

const words = (target: HTMLElement): (string | null)[] => [...target.querySelectorAll('ir-text')].map(one => one.getAttribute('text')).filter(one => one !== null);
const target = (): HTMLElement => document.body.appendChild(document.createElement('div'));
const seen: Record<string, unknown> = {};

/** How many times one walk reads the counted node, whatever the drawer does with it. */
const plain = target();
const drawn = drawNow(plain, { page: 'speakers', definition });
const first = { walks, words: words(plain) };
walks = 0;
drawn.update({});
const one = walks;
walks = 0;
drawNow(target(), { page: 'chained', definition });
seen['chained'] = words(document.body.lastElementChild as HTMLElement);

// The number of reads as it is made, with nothing said: the same page with no speakers.
walks = 0;
drawNow(target(), { page: 'quiet', definition: { ...(definition as object), entries: { ...(definition as { entries: object }).entries, quiet: page('quiet', [counted]) } } as never });
const made = walks;
seen['atOnce'] = { words: first.words, walks: (first.walks - made) / one };

// Over HTML a server sent, once its atoms have woken: what they say waits for the next turn.
const served = target();
served.dataset['irPage'] = 'speakers';
served.append(document.createElement('p'));
walks = 0;
drawNow(served, { page: 'speakers', definition }, undefined, true);
const now = { words: words(served), walks: (walks - made) / one, drawing: served.hasAttribute('data-ir-drawing') };
await new Promise(done => setTimeout(done, 20));
seen['served'] = { now, later: { words: words(served), walks: (walks - made) / one, drawing: served.hasAttribute('data-ir-drawing') } };

console.log(JSON.stringify(seen));
process.exit(0);
