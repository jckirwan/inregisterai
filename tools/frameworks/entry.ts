/**
 * The page the real browser loads: the blocks, then the React, Vue and plain page scenarios, the live runtime's focus steps under
 * each host, and drawing every page once and adopting a server's HTML (issue 184). The runner reads `window.report`,
 * `window.vueReport`, `window.pageReport`, `window.liveReport` and `window.drawReport`; `pageReport` is set last.
 */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { definition } from '../../packages/web/src/definition.ts';
import { run } from '../../apps/react-demo/test/scenario.ts';
import { run as runVue } from './vue-scenario.ts';
import { run as runPage } from './page-scenario.ts';
import { run as runLive } from '../../packages/web/test/live-scenario.ts';
import { run as runDraw } from '../../packages/web/test/draw-scenario.ts';

defineBlocks();
void run()
  .then(report => {
    Reflect.set(window, 'report', report);
    return runVue();
  })
  .then(report => {
    Reflect.set(window, 'vueReport', report);
    return runLive(definition as never);
  })
  .then(report => {
    Reflect.set(window, 'liveReport', report);
    return runDraw(definition as never);
  })
  .then(report => {
    Reflect.set(window, 'drawReport', report);
    return runPage(definition);
  })
  .then(report => {
    Reflect.set(window, 'pageReport', report);
  });
