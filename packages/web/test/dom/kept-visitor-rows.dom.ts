/**
 * Rows kept while a newer answer loads (0088) are never kept past the visitor they belong to (0060, 0075). The same steps
 * under `ir-page`, under `ir-page` placed by Vue, and under React's `usePageData`, in a fake DOM. Run by
 * `kept-visitor-rows.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/' });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'HTMLImageElement', 'SVGElement', 'DocumentFragment', 'localStorage', 'sessionStorage'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
if (!('CSS' in globalThis)) Reflect.set(globalThis, 'CSS', { supports: () => false, escape: (text: string) => text });
if (!('IntersectionObserver' in globalThis)) Reflect.set(globalThis, 'IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
console.warn = () => {};
console.error = () => {};

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { definePage } = await import('../../src/render/page-element.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { withStateAt } = await import('../../src/contract/store.ts');
const { loadDefinition } = await import('@inregister/definition');
const { webBundle } = await import('../../../generate/src/web.ts');
definePage();

const sample = loadDefinition(join(ROOT, 'definition'));
const bind = (path: string): { $bind: string } => ({ $bind: path });
const input = { page: bind('state.list.page') };
const answer = { type: 'object', properties: { name: { type: 'string' } } };
const takes = { type: 'object', properties: { page: { type: 'integer' } } };
const built = webBundle({
  ...sample,
  manifest: { ...sample.manifest, signIn: 'step-page' },
  entries: {
    ...sample.entries,
    'step-page': { ...sample.entries['team-page'], name: 'step-page', route: '/step', data: {}, composition: [{ use: 'text', text: { text: 'Sign in' } }] },
    'team-page': { ...sample.entries['team-page'], data: { me: { call: 'me.list', input }, pub: { call: 'pub.list', input } }, composition: [{ use: 'text', text: { text: bind('data.me.name') } }, { use: 'text', text: { text: bind('data.pub.name') } }] },
  },
  contract: {
    ...sample.contract,
    apis: { account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
    calls: {
      ...sample.contract.calls,
      'me.list': { purpose: 'Mine.', backend: { method: 'GET', path: '/mine', api: 'account' }, takes, returns: answer },
      'pub.list': { purpose: 'Public.', backend: { method: 'GET', path: '/public' }, takes, returns: answer },
    },
    state: { ...sample.contract.state, list: { purpose: 'The page asked for.', shape: { type: 'object', properties: { page: { type: 'integer' } } }, initial: { page: 1 } } },
    actions: { ...sample.contract.actions, toPage: { purpose: 'Goes to a page.', sets: { 'list.page': bind('args.page') } } },
  },
} as never) as unknown as { contract: Record<string, never> };

const settle = async (turns = 4): Promise<void> => {
  for (let turn = 0; turn < turns; turn += 1) await new Promise(done => setTimeout(done, 10));
};

type Layer = ReturnType<typeof createContractLayer>;
interface Host {
  /** What the person can see of each list. */
  see(): string;
  close(): void;
}

const shown = (text: string): string => `${/(?:ana|ben) \d/.exec(text)?.[0] ?? '-'} | ${/public \d/.exec(text)?.[0] ?? '-'}`;

const element = async (layer: Layer): Promise<Host> => {
  const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
  page.definition = built;
  page.contract = layer;
  page.setAttribute('page', 'team-page');
  document.body.append(page);
  return { see: () => shown(page.textContent ?? ''), close: () => page.remove() };
};

const vue = async (layer: Layer): Promise<Host> => {
  const { createApp, h } = await import('vue');
  const root = document.createElement('div');
  document.body.append(root);
  const app = createApp({ render: () => h('ir-page', { definition: built, contract: layer, page: 'team-page' }) });
  app.mount(root);
  return {
    see: () => shown(root.textContent ?? ''),
    close: () => {
      app.unmount();
      root.remove();
    },
  };
};

const react = async (layer: Layer): Promise<Host> => {
  const { createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { ContractProvider, usePageData } = await import('../../src/adapters/react.ts');
  const card = (built as unknown as { entries: Record<string, never> }).entries['team-page'];
  function View() {
    const loaded = usePageData(card);
    const name = (of: string): string => (loaded.data[of] as { name?: string } | undefined)?.name ?? '-';
    return createElement('p', null, `${name('me')} | ${name('pub')}`);
  }
  const root = document.createElement('div');
  document.body.append(root);
  const made = createRoot(root as unknown as globalThis.Element);
  made.render(createElement(ContractProvider, { layer: layer as never }, createElement(View)));
  return {
    see: () => shown(root.textContent ?? ''),
    close: () => {
      made.unmount();
      root.remove();
    },
  };
};

const hosts = { element, vue, react };
const hows = ['signed out while page 2 is pending', 'signed out after page 2 failed', 'signed out while the input has no value', 'another visitor while page 2 is pending'] as const;
const report: Record<string, Record<string, unknown>> = {};
let primed: unknown;

for (const [kind, mount] of Object.entries(hosts)) {
  report[kind] = {};
  for (const [at, how] of hows.entries()) {
    let cookie = 'ana';
    let out = false;
    const held: { name: string; page: number; give: () => void; fail: () => void }[] = [];
    const layer = createContractLayer({
      client: {
        call: (name: string, given: { page: number }) =>
          new Promise((resolve, reject) => {
            const who = name === 'me.list' ? cookie : 'public';
            held.push({ name, page: given.page, give: () => resolve({ name: `${who} ${given.page}` }), fail: () => reject(new Error('down')) });
          }),
        session: async () => (out ? { signedIn: false } : { signedIn: true, subject: cookie }),
        signOut: async () => void (out = true),
      } as never,
      state: built.contract['state'] as never,
      actions: built.contract['actions'] as never,
      calls: built.contract['calls'] as never,
      apis: built.contract['apis'] as never,
      keepAs: `rows-${kind}-${at}`,
      throwOnDrawing: false,
    });
    const host = await mount(layer);
    await settle();
    for (const one of held) one.give();
    await settle();
    const before = host.see();
    if (kind === 'element' && at === 0) primed = { mine: layer.prime('me.list', { page: 9 }, { name: 'ben 9' }), public: layer.prime('pub.list', { page: 9 }, { name: 'public 9' }) };
    if (how === 'signed out while the input has no value') layer.state.set(withStateAt(layer.state.get(), 'list.page', undefined));
    else await layer.run({ action: 'toPage', args: { page: 2 } });
    await settle();
    if (how === 'signed out after page 2 failed') for (const one of held) if (one.name === 'me.list' && one.page === 2) one.fail();
    await settle();
    const waiting = host.see();
    if (how === 'another visitor while page 2 is pending') {
      cookie = 'ben';
      await layer.visitor.check();
    } else await layer.visitor.signOut();
    await settle();
    report[kind][how] = { before, waiting, after: host.see() };
    host.close();
    layer.close();
  }
}

console.log(JSON.stringify({ report, primed }));
process.exit(0);
