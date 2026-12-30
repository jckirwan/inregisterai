/** What `draw-block.test.ts` loads in Chromium over the post a server drew: one contract layer, and every block taken over at once. */
import { createContractLayer, definition as sample, drawBlocks } from '../../src/index.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { POST, withPostBlocks } from './block-post.ts';

registerOwnBlocks();
const definition = withPostBlocks(sample);
const { state, actions, calls, constraints } = definition.contract;
const layer = createContractLayer({ state, actions, calls, ...(constraints === undefined ? {} : { constraints }), ...(definition.plan === undefined ? {} : { plan: definition.plan }) });
Object.assign(window, {
  layer,
  take: (inSteps: boolean, only?: readonly string[]) => drawBlocks(POST.filter(one => only?.includes(one.id) !== false), { definition, inSteps, onAction: request => layer.run(request) }),
});
