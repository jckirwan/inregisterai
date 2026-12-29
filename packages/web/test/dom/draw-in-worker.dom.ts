/** The scope of a worker once it draws blocks. Run in its own process by `draw-in-worker.test.ts`. Prints what is left in it. */
import '../../src/server/dom.ts';
import { serveBlocks } from '../../src/server/draw-in-worker.ts';

const scope = { onmessage: null, postMessage: () => undefined, fetch: () => 'out', WebSocket: class {}, importScripts: () => 'out', Worker: class {} };
serveBlocks(scope as unknown as Parameters<typeof serveBlocks>[0]);
let put = 'refused';
try {
  scope.fetch = () => 'out again';
  put = typeof scope.fetch;
} catch {
  // As it should be.
}
console.log(JSON.stringify({ left: Object.entries(scope).flatMap(([name, value]) => (value === undefined ? [] : [name])), put }));
