/** The script `lane-state-browser.test.ts` loads: one page, drawn as a site draws it, with its own contract layer. */
import { createContractLayer } from '../../src/contract/layer.ts';
import { useDefinition } from '../../src/defaults.ts';
import { defineBlocks } from '../../src/index.ts';
import { definePage, type IrPage } from '../../src/render/page-element.ts';

const bundle = (await (await fetch('/bundle')).json()) as Parameters<typeof useDefinition>[0];
useDefinition(bundle);
defineBlocks();
definePage();
const { contract } = bundle;
const layer = createContractLayer({
  client: { call: () => Promise.resolve({ ok: true }) } as never,
  state: contract.state,
  actions: contract.actions,
  calls: contract.calls,
  constraints: contract.constraints ?? {},
});
const page = document.createElement('ir-page') as IrPage;
page.setAttribute('page', 'try-page');
page.definition = bundle;
page.contract = layer;
document.body.append(page);
