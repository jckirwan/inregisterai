/**
 * The `paged-list` recipe over a signed-in visitor's own call (0088, 0092), drawn by `ir-page` in a fake DOM: a link opened
 * while the gateway is still asked, sign-out on page 3, and the next person. Run by `paged-visitor.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/books?page=3' });
const names = ['window', 'document', 'navigator', 'location', 'history', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLAnchorElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment', 'localStorage', 'sessionStorage'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
const errors: string[] = [];
console.warn = () => {};
console.error = (...said: unknown[]) => void errors.push(said.map(String).join(' ').slice(0, 300));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definePage } = await import('../../src/render/page-element.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { stateAt } = await import('../../src/contract/store.ts');
const { webBundle } = await import('../../../generate/src/web.ts');
const { visitorPaged } = await import('../paged-definition.ts');
definePage();

const built = webBundle(visitorPaged()) as never as { contract: Record<string, never>; plan: never };
let who = 'ana';
let answering: (() => void) | undefined;
const asked: string[] = [];
const made = (keepAs: string): ReturnType<typeof createContractLayer> =>
  createContractLayer({
  client: {
    call: async (_name: string, given: { q: string; page: number }) => {
      asked.push(`${who} ${given.q} ${given.page}`);
      // Ana has five pages. Ben has two, so page 3 is past the end of his.
      return { rows: [{ key: '1', cells: [`${who} row ${given.page}`, 'x', '2000'] }], total: who === 'ben' ? 15 : 45, pages: who === 'ben' ? 2 : 5 };
    },
    session: () =>
      new Promise(done => {
        const answer = (): void => done(who === '' ? { signedIn: false } : { signedIn: true, subject: who });
        if (answering === undefined) answering = answer;
        else answer();
      }),
    signOut: async () => void (who = ''),
  } as never,
  state: built.contract['state'] as never,
  actions: built.contract['actions'] as never,
  calls: built.contract['calls'] as never,
  apis: built.contract['apis'] as never,
  plan: built.plan,
  keepAs,
  throwOnDrawing: false,
});

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 8; turn += 1) await new Promise(done => setTimeout(done, 15));
};
type Layer = ReturnType<typeof createContractLayer>;
type Page = HTMLElement & { definition: unknown; contract: unknown };
const draw = (of: Layer): Page => {
  const page = document.createElement('ir-page') as Page;
  page.definition = built;
  page.contract = of;
  page.setAttribute('page', 'books-page');
  page.setAttribute('lang', 'en');
  document.body.append(page);
  return page;
};
const layer = made('paged-visitor');
const page = draw(layer);
await settle();
const see = (of: Layer = layer, on: Page = page) => ({
  rows: /(?:ana|ben) row \d/.exec(on.textContent ?? '')?.[0] ?? null,
  address: `${window.location.pathname}${window.location.search}`,
  q: (stateAt(of.state.get(), 'books.words.q') as string | undefined) ?? null,
  typed: (on.querySelector('input') as HTMLInputElement | null)?.value ?? null,
  page: (stateAt(of.state.get(), 'books.page') as number | undefined) ?? null,
});
const report: Record<string, unknown> = {};
// The link is opened before the gateway has said who this is.
report['asking'] = see();
answering?.();
await settle();
report['ana'] = see();
// She searches, which starts at page 1, and turns to page 3 again.
await layer.run({ action: 'books.find', args: { q: 'private' } });
await settle();
await layer.run({ action: 'books.toPage', args: { page: 3 } });
await settle();
report['searched'] = see();
await layer.visitor.signOut();
await settle();
report['signedOut'] = see();
who = 'ben';
const from = asked.length;
await layer.visitor.check();
await settle();
report['ben'] = see();
report['askedForBen'] = [...new Set(asked.slice(from))];
// A link opened by someone who is signed out, who then signs in: it still says what it said.
page.remove();
layer.close();
window.history.replaceState(null, '', '/books?sort=year&page=2');
who = '';
const second = made('paged-visitor-link');
const linked = draw(second);
await settle();
report['linkSignedOut'] = see(second, linked);
who = 'ana';
await second.visitor.check();
await settle();
report['linkSignedIn'] = see(second, linked);
// A host that draws with `drawPage`, as the React demo does: what was typed goes when the visitor leaves.
const { drawPage } = await import('../../src/render/render-page.ts');
linked.remove();
second.close();
const third = made('paged-visitor-drawn');
who = 'ana';
await third.visitor.check();
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: built as never, page: 'books-page', language: 'en', state: third.state.get() });
third.state.subscribe(state => drawn.update(state));
await settle();
const input = (): HTMLInputElement => target.querySelector('input') as HTMLInputElement;
input().value = 'ana private words';
report['drawnBefore'] = input().value;
await third.visitor.signOut();
await settle();
report['drawnAfter'] = input().value;
// A handle whose drawing has left the page draws nothing back, whatever it is told.
const { forgetPage } = await import('../../src/render/render-page.ts');
who = 'ana';
await third.visitor.check();
const host = document.createElement('div');
document.body.append(host);
const data = { books: { rows: [{ key: '1', cells: ['ana row 9', 'x', '2000'] }], total: 1, pages: 1 } };
const given = { definition: built as never, page: 'books-page', language: 'en', data, status: { books: 'ready' as const } };
const gone = drawPage(host, { ...given, state: third.state.get() });
await settle();
forgetPage(host);
gone.update({ ...third.state.get() });
gone.loaded(data, { books: 'ready' }, { ...third.state.get() });
await settle();
report['forgotten'] = host.textContent ?? '';
// One drawn again on the same element is the one that hears, for the old handle too.
const first = drawPage(host, { ...given, state: third.state.get() });
forgetPage(host);
drawPage(host, { ...given, data: {}, status: { books: 'pending' }, state: third.state.get() });
first.update({ ...third.state.get() });
await settle();
report['movedOn'] = /ana row 9/.test(host.textContent ?? '');
// What was the first visitor's, handed in late, after the second has signed in.
forgetPage(host);
who = 'ana';
await third.visitor.check();
const hers = third.state.get();
const hersRows = { ...given, state: hers };
const early = drawPage(host, hersRows);
await third.visitor.signOut();
who = 'ben';
await third.visitor.check();
const his = drawPage(host, { ...given, data: {}, status: { books: 'pending' }, state: third.state.get() });
await settle();
early.loaded(data, { books: 'ready' });
early.loaded(data, { books: 'ready' }, third.state.get());
await settle();
report['lateData'] = /ana row 9/.test(host.textContent ?? '');
early.update(hers);
await settle();
his.loaded(data, { books: 'ready' }, hers);
his.update(hers);
await settle();
report['olderState'] = /ana row 9/.test(host.textContent ?? '');
// A page a server drew for the first visitor, still waking when they leave: what the server drew goes at once, with what was
// typed on it, and nothing handed over for them is drawn (0147).
const { register } = await import('../../src/blocks/register.ts');
who = 'ana';
await third.visitor.check();
register({ name: 'late-atom', element: class extends HTMLElement {} } as never);
const later = { ...built, entries: { ...(built as never as { entries: object }).entries, 'late-atom': { name: 'late-atom', level: 'atom', kind: 'coded' } } };
const served = document.createElement('div');
served.dataset['irPage'] = 'books-page';
served.innerHTML = '<ir-late-atom>ana row 9</ir-late-atom><input name="q">';
document.body.append(served);
(served.querySelector('input') as HTMLInputElement).value = 'ana private words';
const waking = drawPage(served, { ...given, definition: later as never, state: third.state.get(), inSteps: true });
report['waking'] = served.hasAttribute('data-ir-drawing') && /ana row 9/.test(served.textContent ?? '');
await third.visitor.signOut();
waking.update(third.state.get());
report['leftWaking'] = { hers: /ana row 9/.test(served.textContent ?? ''), typed: [...served.querySelectorAll('input')].some(one => one.value === 'ana private words'), drawing: served.hasAttribute('data-ir-drawing'), drawn: served.childElementCount > 0 };
waking.loaded(data, { books: 'ready' }, hers);
await settle();
report['lateWaking'] = /ana row 9/.test(served.textContent ?? '');
// The same, asked for again without `inSteps` once she has left: the page is drawn at once, and nothing of hers is kept either.
who = 'ana';
await third.visitor.check();
register({ name: 'later-atom', element: class extends HTMLElement {} } as never);
const latest = { ...later, entries: { ...later.entries, 'later-atom': { name: 'later-atom', level: 'atom', kind: 'coded' } } };
const again = document.createElement('div');
again.dataset['irPage'] = 'books-page';
again.innerHTML = '<ir-later-atom>ana row 9</ir-later-atom><input name="q">';
document.body.append(again);
(again.querySelector('input') as HTMLInputElement).value = 'ana private words';
const old = drawPage(again, { ...given, definition: latest as never, state: third.state.get(), inSteps: true });
report['wakingAgain'] = again.hasAttribute('data-ir-drawing');
await third.visitor.signOut();
// No data is handed over with it: whose it was is the caller's to know, and hers is not drawn here.
drawPage(again, { definition: latest as never, page: 'books-page', language: 'en', state: third.state.get() });
report['leftAtOnce'] = { hers: /ana row 9/.test(again.textContent ?? ''), typed: [...again.querySelectorAll('input')].some(one => one.value === 'ana private words'), drawing: again.hasAttribute('data-ir-drawing'), drawn: again.childElementCount > 0 };
// Her rows, handed late to the handle from while it woke, with no state to tell whose they are: not drawn.
old.loaded(data, { books: 'ready' });
await settle();
report['lateAtOnce'] = /ana row 9/.test(again.textContent ?? '');
report['errors'] = [...new Set(errors)];
console.log(JSON.stringify(report));
process.exit(0);
