/** The page `visitor-browser.test.ts` serves: the real layer and `ir-page`, with the session in a cookie. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { definePage } from '../../src/render/page-element.ts';

registerOwnBlocks();
definePage();
const built = (await (await fetch('/bundle')).json()) as { contract: Record<string, never> };
const { contract } = built;
const ask = async (path: string): Promise<never> => (await (await fetch(path, { cache: 'no-store' })).json()) as never;
const layer = createContractLayer({
  client: { call: () => ask('/me'), session: () => ask('/session'), signOut: async () => undefined } as never,
  state: contract['state'] as never, actions: contract['actions'] as never, calls: contract['calls'] as never, apis: contract['apis'] as never,
});
const page = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
page.definition = built;
page.contract = layer;
page.setAttribute('page', 'team-page');
page.setAttribute('lang', 'en');
document.body.append(page);
const shows: boolean[] = [];
addEventListener('pageshow', event => shows.push((event as PageTransitionEvent).persisted));
Reflect.set(window, 'test', { layer, shows, check: () => layer.visitor.check() });
