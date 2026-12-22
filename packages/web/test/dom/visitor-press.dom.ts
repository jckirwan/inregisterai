/**
 * A press made while sign-in is still being checked (0075), in a fake DOM, run by `visitor-press.test.ts`: the page is
 * drawn with the starting values, the press waits, and its binds are worked out again from the visitor's kept state.
 * Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment', 'localStorage', 'sessionStorage'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definePage } = await import('../../src/render/page-element.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { webBundle } = await import('../../../generate/src/web.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const home = sample.entries['team-page'];
if (home === undefined || home.level !== 'page') throw new Error('no team page');
const button = { use: 'button', text: { label: 'Add c' }, on: { press: { action: 'saved.set', args: { ids: { $bind: 'state.saved.ids', via: 'added', args: { with: ['c'] } } } } } };
const definition = {
  ...sample,
  entries: { ...sample.entries, 'team-page': { ...home, data: {}, composition: [button] } },
  contract: {
    ...sample.contract,
    apis: { account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' as const } } },
    state: { ...sample.contract.state, saved: { purpose: 'Saved.', shape: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' } } } }, initial: { ids: [] }, keep: 'browser' as const, visitor: true } },
    actions: { ...sample.contract.actions, 'saved.set': { purpose: 'Saves.', sets: { 'saved.ids': { $bind: 'args.ids' } } } },
  },
};
const built = webBundle(definition as never) as unknown as { contract: Record<string, never> };

localStorage.setItem('press:visitor-owner', 'ana');
localStorage.setItem('press:saved', '{"ids":["a","b"]}');
let answer: () => void = () => undefined;
const answered = new Promise<void>(done => (answer = done));
const { contract } = built;
const layer = createContractLayer({ client: { call: async () => ({}), session: async () => (await answered, { signedIn: true, subject: 'ana' }) } as never, state: contract['state'] as never, actions: contract['actions'] as never, calls: contract['calls'] as never, apis: contract['apis'] as never, keepAs: 'press', throwOnDrawing: false });
const outcomes: string[] = [];
layer.onOutcome(outcome => outcomes.push(outcome.status));

definePage();
const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
page.definition = built;
page.contract = layer;
page.setAttribute('page', 'team-page');
page.setAttribute('lang', 'en');
document.body.append(page);
const settle = (): Promise<void> => new Promise(done => setTimeout(done, 60));
await settle();
const pressable = page.querySelector('button');
pressable?.click();
await settle();
const held = localStorage.getItem('press:saved');
answer();
await settle();
console.log(JSON.stringify({ drawn: pressable !== null, held, outcomes, kept: localStorage.getItem('press:saved') }));
process.exit(0);
