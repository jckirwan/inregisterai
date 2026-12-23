/**
 * What the cache and storage hold once a visitor has gone (0060, 0075, 0092): a kept slice, a component of the site's own
 * that asks with a value from it through `useQuery`, and public questions asked with and without an input. Run by
 * `visitor-cache.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://site.example/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'localStorage', 'sessionStorage'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => {};
console.error = () => {};

const { createElement, useSyncExternalStore } = await import('react');
const { createRoot } = await import('react-dom/client');
const { ContractProvider, useQuery } = await import('../../src/adapters/react.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { stateAt } = await import('../../src/contract/store.ts');

const settle = async (turns = 6): Promise<void> => {
  for (let turn = 0; turn < turns; turn += 1) await new Promise(done => setTimeout(done, 10));
};
const bind = (path: string): { $bind: string } => ({ $bind: path });
const shape = { type: 'object', properties: { area: { type: 'string' } } };
const answer = { type: 'object', properties: { name: { type: 'string' } } };
const slice = (keep: string): Record<string, unknown> => ({ purpose: 'The visitor\'s place.', shape, initial: { area: '' }, visitor: true, keep });

/** Who the gateway says is signed in: nobody when empty. */
let who = 'ana';
const asked: string[] = [];

const made = (keepAs: string): ReturnType<typeof createContractLayer> =>
  createContractLayer({
    client: {
      call: async (name: string, input?: { area?: string }) => {
        asked.push(`${name} ${input?.area ?? ''}`.trim());
        return { name: `${name} ${input?.area ?? ''}`.trim() };
      },
      session: async () => (who === '' ? { signedIn: false } : { signedIn: true, subject: who }),
      signOut: async () => void (who = ''),
    } as never,
    state: { saved: slice('browser'), tabbed: slice('tab'), seen: { purpose: 'Anyone\'s.', shape, initial: { area: '' } } } as never,
    actions: { touch: { purpose: 'Writes elsewhere.', sets: { 'seen.area': 'yes' } }, save: { purpose: 'Saves.', sets: { 'saved.area': bind('args.area') } }, saveTab: { purpose: 'Saves.', sets: { 'tabbed.area': bind('args.area') } } } as never,
    apis: { account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
    calls: {
      'me.get': { purpose: 'Mine.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: answer },
      'near.list': { purpose: 'By place.', backend: { method: 'GET', path: '/near' }, takes: shape, returns: answer },
      'all.list': { purpose: 'Everything.', backend: { method: 'GET', path: '/all' }, returns: answer },
    } as never,
    keepAs,
    throwOnDrawing: false,
  });

// A kept slice: the page is closed while ana is signed in, then opened again as ben, or signed out.
const kept: Record<string, unknown> = {};
for (const next of ['ana', 'ben', '']) {
  const keepAs = `kept-${next || 'out'}`;
  who = 'ana';
  const first = made(keepAs);
  await first.visitor.check();
  await first.run({ action: 'save', args: { area: 'anas-town' } });
  await first.run({ action: 'saveTab', args: { area: 'anas-street' } });
  await settle();
  first.close();
  who = next;
  const second = made(keepAs);
  await second.visitor.check();
  // A write elsewhere brings the slices in, as a page's first use of them would. What they start with is what matters.
  await second.run({ action: 'touch', args: {} });
  await settle();
  const held = [second.state.get()].map(state => [stateAt(state, 'saved.area'), stateAt(state, 'tabbed.area')])[0];
  const stored = `${localStorage.getItem(`${keepAs}:saved`) ?? ''}${sessionStorage.getItem(`${keepAs}:tabbed`) ?? ''}`;
  kept[next || 'out'] = { held, anaStored: stored.includes('anas-') };
  second.close();
}

// A component of the site's own, asking with a value from the visitor's slice.
const used: Record<string, unknown> = {};
for (const next of ['', 'ben']) {
  who = 'ana';
  const layer = made(`used-${next || 'out'}`);
  await layer.visitor.check();
  await layer.run({ action: 'save', args: { area: '' } });
  function View() {
    const area = useSyncExternalStore(layer.state.subscribe, () => (stateAt(layer.state.get(), 'saved.area') as string | undefined) ?? '');
    const near = useQuery('near.list', { area });
    const all = useQuery('all.list');
    return createElement('p', null, `${(near.value as { name?: string } | undefined)?.name ?? '-'} | ${(all.value as { name?: string } | undefined)?.name ?? '-'}`);
  }
  const root = document.createElement('div');
  document.body.append(root);
  const tree = createRoot(root as unknown as globalThis.Element);
  tree.render(createElement(ContractProvider, { layer: layer as never }, createElement(View)));
  await settle();
  await layer.run({ action: 'save', args: { area: 'anas-town' } });
  await settle();
  // A second public question with an input that no one is listening to any more.
  await layer.query('near.list', { area: 'anas-other' }).refetch();
  await settle();
  const before = root.textContent;
  const from = asked.length;
  if (next === '') await layer.visitor.signOut();
  else {
    who = next;
    await layer.visitor.check();
  }
  await settle();
  used[next || 'out'] = {
    before,
    after: root.textContent,
    askedAfter: asked.slice(from).sort(),
    held: [layer.query('near.list', { area: 'anas-town' }).get().value ?? null, layer.query('near.list', { area: 'anas-other' }).get().value ?? null],
    publicKept: layer.query('all.list').get().status,
  };
  tree.unmount();
  root.remove();
  layer.close();
}

console.log(JSON.stringify({ kept, used }));
process.exit(0);
