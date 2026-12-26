/**
 * A page taken live, over newer app state that the site does not take (0060, 0124). The real layer under `ir-page`, the
 * real followers and a stand-in registry, in a fake DOM. Run by `live-page-route.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment', 'localStorage', 'sessionStorage'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
const said: string[] = [];
console.warn = (line: unknown) => void said.push(String(line));
console.error = (line: unknown) => void said.push(String(line));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definePage } = await import('../../src/render/page-element.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { followDefinition } = await import('../../src/follow-definition.ts');
const { followRegistry } = await import('../../src/follow.ts');
const { standInRegistry } = await import('../stand-in-registry.ts');
const { loadDefinition } = await import('@inregister/definition');
const { check } = await import('../../../check/src/index.ts');
const { webBundle } = await import('../../../generate/src/web.ts');
definePage();

type Loose = Record<string, unknown>;
const sample = loadDefinition(join(ROOT, 'definition'));
const bind = (path: string): Loose => ({ $bind: path });
const object = { type: 'object', properties: { name: { type: 'string' } } };
const slice = (more: Loose = {}): Loose => ({ purpose: 'Test.', shape: object, initial: { name: '' }, keep: 'browser', ...more });
const saves = (path: string): Loose => ({ purpose: 'Saves.', takes: object, sets: { [path]: bind('args.name') } });
const call = (more: Loose): Loose => ({ purpose: 'Reads.', backend: { method: 'GET', path: '/news' }, returns: object, ...more });

interface Change {
  /** Over the built contract. */
  readonly state?: Loose;
  readonly actions?: Loose;
  readonly calls?: Loose;
  /** What the button of the page hands `note.save`. Left out, the page has no button. */
  readonly button?: unknown;
}

const define = (change: Change = {}) => {
  const button = 'button' in change ? change.button : 'typed';
  const owned = {
    slices: { account: slice({ visitor: true }), note: slice(), ...change.state } as Loose,
    actions: { 'account.save': saves('account.name'), 'note.save': saves('note.name'), ...change.actions } as Loose,
  };
  return {
    ...sample,
    manifest: { ...sample.manifest, signIn: 'step-page' },
    entries: {
      ...sample.entries,
      'step-page': { ...sample.entries['team-page'], name: 'step-page', route: '/step', data: {}, composition: [{ use: 'text', text: { text: 'Sign in' } }] },
      'team-page': {
        ...sample.entries['team-page'],
        data: { me: { call: 'me.get' }, news: { call: 'news.get' } },
        composition: [
          { use: 'text', text: { text: bind('data.news.name') } },
          ...(button === undefined ? [] : [{ use: 'button', text: { label: 'Keep' }, on: { press: { action: 'note.save', args: { name: button } } } }]),
        ],
      },
    },
    owners: { ...sample.owners, account: { name: 'account', file: 'contract/state/account.json', purpose: 'Test.', extra: [], slices: { account: owned.slices['account'] }, actions: { 'account.save': owned.actions['account.save'] } }, note: { name: 'note', file: 'contract/state/note.json', purpose: 'Test.', extra: [], slices: { note: owned.slices['note'] }, actions: { 'note.save': owned.actions['note.save'] } } },
    contract: {
      ...sample.contract,
      apis: { account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
      calls: { ...sample.contract.calls, 'me.get': call({ backend: { method: 'GET', path: '/me', api: 'account' } }), 'news.get': call({}), ...change.calls },
      state: { ...sample.contract.state, ...owned.slices },
      actions: { ...sample.contract.actions, ...owned.actions },
    },
  } as never;
};

const theirs = bind('data.me.name');
const CHANGES: Record<string, Change> = {
  'the slice the press writes is marked as theirs': { button: theirs, state: { note: slice({ visitor: true }) } },
  'the action no longer writes the public slice': { button: theirs, actions: { 'note.save': { purpose: 'Sends.', takes: object, call: 'news.get' } } },
  'the call the page shows is marked as theirs': { button: undefined, calls: { 'news.get': call({ visitor: true }) } },
  'the call the page shows goes to the visitor’s API': { button: undefined, calls: { 'news.get': call({ backend: { method: 'GET', path: '/news', api: 'account' } }) } },
};
/** What the check refuses, one line each. The built definition's own lines, for its typed words and made-up paths, are no part of this. */
const errors = (definition: ReturnType<typeof define>): string[] => check(definition).filter(problem => problem.severity === 'error').map(problem => `${problem.code} ${problem.message}`);
const asBuilt = errors(define({ button: 'typed' }));
const PATHS = ['followDefinition', 'followRegistry'] as const;

const settle = async (turns = 4): Promise<void> => {
  for (let turn = 0; turn < turns; turn += 1) await new Promise(done => setTimeout(done, 10));
};
const until = async (test: () => boolean): Promise<void> => {
  for (let turn = 0; turn < 500 && !test(); turn += 1) await settle(1);
  if (!test()) throw new Error('timed out');
};

const built = webBundle(define()) as never as { contract: Record<string, never>; plan: never; index: unknown };
const report: Record<string, unknown> = {};

for (const [kind, path] of PATHS.entries()) {
  for (const [at, how] of Object.keys(CHANGES).entries()) {
    const next = webBundle(define(CHANGES[how])) as never as Record<string, unknown>;
    const registry = standInRegistry();
    registry.serve(next);
    let cookie = 'vq7';
    let out = false;
    const asked: string[] = [];
    const keepAs = `route-${kind}-${at}`;
    const layer = createContractLayer({
      client: {
        call: async (name: string) => {
          asked.push(name);
          return { name: name === 'me.get' ? `${cookie} herself` : out || !how.startsWith('the call') ? 'news for anyone' : `news for ${cookie}` };
        },
        session: async () => (out ? { signedIn: false } : { signedIn: true, subject: cookie }),
        signOut: async () => void (out = true),
      } as never,
      state: built.contract['state'] as never,
      actions: built.contract['actions'] as never,
      calls: built.contract['calls'] as never,
      apis: built.contract['apis'] as never,
      constraints: built.contract['constraints'] as never,
      plan: built.plan,
      keepAs,
    });
    const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
    // What the page asked of the layer, in order, once the newer definition was taken.
    const order: string[] = [];
    let taken = false;
    let askedBefore = 0;
    page.definition = built;
    page.contract = {
      ...layer,
      heed: (contract: never) => (taken && order.push('heed'), layer.heed(contract)),
      enter: (name: string) => (taken && order.push('enter'), layer.enter(name)),
      query: (name: string, input?: unknown) => (taken && name === 'news.get' && order.push('ask'), layer.query(name, input as never)),
    };
    page.setAttribute('page', 'team-page');
    document.body.append(page);
    await until(() => (page.textContent ?? '').includes('news for'));

    const take = (definition: unknown): void => {
      askedBefore = asked.filter(name => name === 'news.get').length;
      taken = true;
      page.definition = definition;
    };
    const stop =
      path === 'followDefinition'
        ? followDefinition(registry.url, { built: built as never, onDefinition: take, onApp: app => layer.setContract(app.contract, app.plan) })
        : followRegistry(registry.url, { keys: ['definition'], onState: state => take(JSON.parse(state.value)) });
    await until(() => taken);
    await settle();

    const button = page.querySelector('button');
    button?.click();
    await settle();
    const pressed = JSON.stringify([layer.state.get()['note'], localStorage.getItem(`${keepAs}:note`)]);
    await layer.visitor.signOut();
    await settle();
    report[`${path}: ${how}`] = {
      pressed: button !== null,
      beforeLeaving: pressed.includes('herself'),
      left: JSON.stringify([{ ...localStorage }, { ...sessionStorage }, layer.state.get(), page.textContent]).includes('vq7'),
      readFirst: order[0] === 'heed',
      askedAgain: asked.filter(name => name === 'news.get').length - askedBefore,
      held: JSON.stringify([layer.query('news.get').get().value ?? null]).includes('vq7'),
      door: errors(define(CHANGES[how])).filter(problem => !asBuilt.includes(problem)),
      said: said.splice(0).filter(line => line.includes('until a build')).length,
    };
    stop();
    page.remove();
    layer.close();
    registry.stop();
  }
}

/** The same pages with the mark left off: what the door says of them. */
const unmarked = errors(define({ button: theirs })).filter(problem => !asBuilt.includes(problem)).map(problem => problem.slice(0, 5));

console.log(JSON.stringify({ report, unmarked }));
process.exit(0);
