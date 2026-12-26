/** The page `constraints-browser.test.ts` loads in Chromium: the sample's sign-up, with its own contract and words. */
import { definePage, IrPage } from '../../src/render/page-element.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { defineBlocks } from '../../src/index.ts';
import { definition } from '../../src/definition.ts';

defineBlocks();
definePage();
const sent: unknown[] = [];
const { contract, plan } = definition;
const layer = createContractLayer({
  client: { call: (name: string, input: unknown) => (sent.push([name, input]), Promise.resolve({ ok: true })) } as never,
  state: contract.state,
  actions: contract.actions,
  calls: contract.calls,
  constraints: contract.constraints ?? {},
  ...(plan === undefined ? {} : { plan }),
});

const language = new URLSearchParams(location.search).get('lang') ?? 'en';
const page = document.createElement('ir-page') as IrPage;
page.setAttribute('page', 'home-page');
page.setAttribute('lang', language);
page.contract = layer;
document.body.append(page);
Reflect.set(window, 'test', { sent: () => sent });
