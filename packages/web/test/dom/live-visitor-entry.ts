/**
 * The page `live-visitor-browser.test.ts` serves: the real layer, made from what the site was built with, with the session
 * in a cookie. The test hands it newer app state, as `followDefinition` would.
 */
import { createContractLayer } from '../../src/contract/layer.ts';
import { stateAt } from '../../src/contract/store.ts';
import { built } from './live-visitor-def.ts';

const ask = async (path: string): Promise<never> => (await (await fetch(path, { cache: 'no-store' })).json()) as never;
const { contract, plan, apis } = built();
const layer = createContractLayer({ ...contract, plan, apis, keepAs: 'live', client: { call: async () => ({}), session: () => ask('/session'), signOut: async () => undefined } as never });
const seen: string[] = [];
layer.state.subscribe(state => {
  seen.push(JSON.stringify(state));
  document.body.textContent = `${stateAt(state, 'visitor.status')} ${stateAt(state, 'account.name') ?? ''}`;
});
const shows: boolean[] = [];
addEventListener('pageshow', event => shows.push((event as PageTransitionEvent).persisted));
void layer.visitor.check();
Reflect.set(window, 'test', { layer, shows, seen });
