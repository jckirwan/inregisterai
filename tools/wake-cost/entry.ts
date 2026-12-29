/**
 * Wakes a server's page as a site does (issue 422), in the order of the guide in docs/using-in-a-site.md, with a mark at each
 * part: the contract layer and its answers, defining the atoms, and the first draw over the server's elements.
 *
 * It wakes the page in whichever of the two ways the page is written for: an `ir-page`, or an element a site with a framework of
 * its own draws into with `drawPage` (issue 441).
 */
import { createContractLayer, definePage, drawPage, stylesReady, useDefinition } from '../../packages/web/src/public.ts';
import { registerOwnBlocks } from '../../generated/web/registered.ts';
import { answers, PAGE } from './page.ts';

registerOwnBlocks();

const spent = { define: 0, layer: 0, draw: 0, live: 0, records: 0, asked: 0 };
Reflect.set(window, 'spent', spent);
const define = customElements.define.bind(customElements);
customElements.define = (name, element, options) => {
  const from = performance.now();
  define(name, element, options);
  // The page's own element is not an atom: it draws nothing as it is defined.
  if (name !== 'ir-page') spent.define += performance.now() - from;
};

/** Each call answers after a round trip, with the same words in new objects. */
const asked: Record<string, number> = {};
const client = {
  call: (name: string): Promise<unknown> => {
    asked[name] = (asked[name] ?? 0) + 1;
    spent.asked = Math.max(...Object.values(asked));
    return new Promise(resolve => setTimeout(() => resolve(answers()[name]), 150));
  },
};

const [definition, given] = [(await (await fetch('/definition.json')).json()) as never, answers()];
await stylesReady();
// The next turn, so the wake is a task of its own and not the end of the stylesheets'. With `--late` it is after they have been
// applied, as when a site's script is slower to come than its stylesheets.
setTimeout(() => {
  performance.mark('wake');
  useDefinition(definition);
  const from = performance.now();
  const made = createContractLayer({ ...(definition as { contract: object }).contract, client } as never);
  const layer = {
    ...made,
    // The page draws inside this, so it says how long that took, and when the page was live.
    whileDrawing<T>(draw: () => T): T {
      const [start, defined] = [performance.now(), spent.define];
      const drawn = made.whileDrawing(draw);
      spent.draw += performance.now() - start - (spent.define - defined);
      spent.live = performance.now() - from;
      setTimeout(() => seen.observe(page, { subtree: true, childList: true, characterData: true, attributes: true }));
      return drawn;
    },
  };
  for (const [call, answer] of Object.entries(given)) layer.prime(call, undefined, answer);
  spent.layer = performance.now() - from;
  const page = document.querySelector('[data-ir-page]') as HTMLElement & { contract: unknown };
  const seen = new MutationObserver(records => (spent.records += records.length));
  if (page.localName === 'ir-page') {
    definePage();
    page.contract = layer;
  } else {
    // As a framework does: the page is drawn in one effect, and its data is handed over again in the next.
    const names = Object.keys(given).map(call => call.split('.')[0] as string);
    const status = Object.fromEntries(names.map(name => [name, 'ready' as const]));
    const data = (): Record<string, unknown> => Object.fromEntries(names.map(name => [name, given[`${name}.list`]]));
    layer.enter(PAGE);
    const drawn = made.whileDrawing(() => drawPage(page, { page: PAGE, language: 'en', data: data(), status, state: layer.state.get(), inSteps: true, onAction: request => layer.run(request) }));
    drawn.loaded(data(), { ...status }, layer.state.get());
    const live = (): void => void (spent.live = performance.now() - from);
    if (page.hasAttribute('data-ir-drawing')) new MutationObserver((_, watch) => (watch.disconnect(), live())).observe(page, { attributeFilter: ['data-ir-drawing'] });
    else live();
  }
  setTimeout(() => layer.invalidate(Object.keys(given)));
}, location.search === '?late' ? 700 : 0);
