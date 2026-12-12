/** The page the real browser loads: the blocks, then the React and Vue scenarios. The runner reads `window.report` and `window.vueReport`. */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { run } from '../../apps/react-demo/test/scenario.ts';
import { run as runVue } from './vue-scenario.ts';

defineBlocks();
void run()
  .then(report => {
    Reflect.set(window, 'report', report);
    return runVue();
  })
  .then(report => {
    Reflect.set(window, 'vueReport', report);
  });
