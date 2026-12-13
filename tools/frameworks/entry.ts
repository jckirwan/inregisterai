/** The page the real browser loads: the blocks, then the React, Vue and plain page scenarios. The runner reads `window.report`, `window.vueReport` and `window.pageReport`. */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { definition } from '../../packages/web/src/definition.ts';
import { run } from '../../apps/react-demo/test/scenario.ts';
import { run as runVue } from './vue-scenario.ts';
import { run as runPage } from './page-scenario.ts';

defineBlocks();
void run()
  .then(report => {
    Reflect.set(window, 'report', report);
    return runVue();
  })
  .then(report => {
    Reflect.set(window, 'vueReport', report);
    return runPage(definition);
  })
  .then(report => {
    Reflect.set(window, 'pageReport', report);
  });
