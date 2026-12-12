/** The page the real browser loads: the blocks, then the React scenario. The runner reads `window.report`. */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { run } from '../../apps/react-demo/test/scenario.ts';

defineBlocks();
void run().then(report => {
  Reflect.set(window, 'report', report);
});
