/** The page `paged-list.test.ts` loads in Chromium: the paged list sample, a layer and `ir-page`, moved between as a site does. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { definePage, IrPage } from '../../src/render/page-element.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { useDefinition } from '../../src/defaults.ts';
import type { WebDefinition } from '../../src/definition.ts';
import { clickedRoute, routeOf } from '../../src/routing.ts';
import { defineBlocks } from '../../src/index.ts';
import { answer, type Asked } from './paged-list-backend.ts';

interface Waiting {
  readonly input: Asked;
  settle(fails: boolean): void;
}

async function start(): Promise<void> {
  const definition = (await (await fetch('/definition.json')).json()) as WebDefinition;
  registerOwnBlocks();
  useDefinition(definition);
  defineBlocks();
  definePage();

  const asked: Asked[] = [];
  const waiting: Waiting[] = [];
  /** `auto` answers after a short wait. `hold` keeps each question until the test answers it, in any order. */
  let mode: 'auto' | 'hold' = 'auto';
  const client = {
    call(_name: string, input: unknown): Promise<unknown> {
      const given = structuredClone(input) as Asked;
      asked.push(given);
      return new Promise((resolve, reject) => {
        const settle = (fails: boolean): void => (fails ? reject(new Error('The API failed.')) : resolve(answer(given)));
        if (mode === 'auto') setTimeout(() => settle(false), 30);
        else waiting.push({ input: given, settle });
      });
    },
  };
  const { contract, plan } = definition;
  const layer = createContractLayer({ client: client as never, state: contract.state, actions: contract.actions, calls: contract.calls, ...(plan === undefined ? {} : { plan }) });
  const served = Reflect.get(window, 'served') as { input: Asked; answer: unknown } | undefined;
  if (served !== undefined) (layer as { prime?: (call: string, input: unknown, value: unknown) => void }).prime?.('books.search', served.input, served.answer);

  const host = document.getElementById('site') as HTMLElement;
  let page = host.querySelector('ir-page') as IrPage | null;
  const fresh = page === null;
  page ??= document.createElement('ir-page') as IrPage;
  page.setAttribute('route', routeOf(location.pathname));
  page.definition = definition;
  page.contract = layer;
  if (fresh) host.append(page);

  // What a site does with a link: push the whole address, show its page and tell the layer.
  document.addEventListener('click', event => {
    const route = clickedRoute(definition, event);
    if (route === undefined) return;
    event.preventDefault();
    const link = (event.target as Element).closest('a') as HTMLAnchorElement;
    history.pushState(null, '', link.href);
    page?.setAttribute('route', route);
    layer.addressChanged();
  });
  addEventListener('popstate', () => page?.setAttribute('route', routeOf(location.pathname)));

  Reflect.set(window, 'test', {
    asked: () => asked,
    state: () => (layer.state.get() as Record<string, unknown>)['books'],
    hold: (next: 'auto' | 'hold') => void (mode = next),
    waiting: () => waiting.map(one => one.input),
    settle: (at: number, fails = false) => waiting.splice(at, 1)[0]?.settle(fails),
  });
}
void start();
