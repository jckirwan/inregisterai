/** The page `focus-keys.test.ts` loads in a browser. Each case is a small page, named in the address, drawn as a site draws it. */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { definePage, IrPage } from '../../src/render/page-element.ts';
import { drawPage } from '../../src/render/render-page.ts';

defineBlocks();
definePage();

interface Case {
  readonly composition: readonly unknown[];
  /** Blocks the page uses, as their cards are written. */
  readonly cards?: readonly { readonly name: string }[];
  readonly state?: Record<string, unknown>;
  readonly actions?: Record<string, unknown>;
}

declare const CASES: Record<string, Case>;
const written = CASES[new URLSearchParams(location.search).get('case') ?? ''] as Case;

const problems: string[] = [];
const entries: Record<string, unknown> = { ...bundle.entries };
for (const card of written.cards ?? []) entries[card.name] = expandCardComposition(card as never, entries as never, problems);
entries['t-page'] = expandCardComposition({ name: 't-page', level: 'page', kind: 'composition', route: '/t', purpose: 'Test page.', frame: 'plain', composition: written.composition } as never, entries as never, problems);
const definition = { ...bundle, entries };
useDefinition(definition as never);

const calls: { settle(fails: boolean): void }[] = [];
const said: unknown[] = [];
Reflect.set(window, 'problems', problems);
Reflect.set(window, 'calls', calls);
Reflect.set(window, 'said', said);
for (const name of ['move', 'pin', 'change', 'dismiss', 'press', 'reach', 'unpick']) document.addEventListener(name, event => said.push([name, (event as CustomEvent).detail]), true);

if (written.state === undefined) {
  const target = document.createElement('div');
  document.body.append(target);
  drawPage(target, { definition: definition as never, page: 't-page' });
} else {
  const layer = createContractLayer({
    client: { call: () => new Promise((resolve, reject) => calls.push({ settle: fails => (fails ? reject(new Error('Failed.')) : resolve({})) })) } as never,
    state: written.state as never,
    actions: written.actions as never,
    calls: { 'files.save': {} } as never,
  });
  Reflect.set(window, 'layer', layer);
  const element = document.createElement('ir-page') as IrPage;
  Object.assign(element, { definition, contract: layer });
  element.setAttribute('page', 't-page');
  document.body.append(element);
}
document.body.dataset.ready = 'true';
