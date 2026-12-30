/** The scope of a worker once it draws blocks. Run in its own process by `draw-in-worker.test.ts`. Prints what is left in it. */
import '../../src/server/dom.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { definition } from '../../src/definition.ts';
import { serveBlocks } from '../../src/server/draw-in-worker.ts';

registerOwnBlocks();
const said: { id: number; error?: string; drawn?: object }[] = [];
const scope = { onmessage: null, postMessage: (one: (typeof said)[number]) => said.push(one), fetch: () => 'out', WebSocket: class {}, importScripts: () => 'out', Worker: class {} };
serveBlocks(scope as unknown as Parameters<typeof serveBlocks>[0]);
let put = 'refused';
try {
  scope.fetch = () => 'out again';
  put = typeof scope.fetch;
} catch {
  // As it should be.
}
const ask = scope.onmessage as unknown as (event: { data: object }) => void;
ask({ data: { definition } });
const card = (features: unknown): object => ({ id: 'post-1', block: 'plan-card', props: { plan: { id: 'a', name: 'A', features } }, text: { chooseLabel: 'Choose' } });
let nest: unknown = 'x';
for (let deep = 0; deep < 2_000; deep += 1) nest = [nest];
const heavy = {
  fits: card(['One']),
  list: card(Array.from({ length: 50_000 }, (_, at) => `f${at}`)),
  text: card(['x'.repeat(10_001)]),
  texts: card(Array.from({ length: 100 }, () => 'x'.repeat(9_000))),
  all: { ...card([]), slots: Object.fromEntries(Array.from({ length: 30 }, (_, at) => [`s${at}`, Array.from({ length: 200 }, () => 1)])) },
  deep: card(nest),
  // Small to send and large once it is written: each `"` is six bytes.
  html: card(Array.from({ length: 26 }, () => '"'.repeat(10_000))),
};
const from = performance.now();
Object.values(heavy).forEach((values, id) => ask({ data: { id, values } }));
const answers = Object.fromEntries(Object.keys(heavy).map((name, at) => [name, said[at]?.error ?? 'drawn']));
const quick = performance.now() - from < 5_000;
console.log(JSON.stringify({ left: Object.entries(scope).flatMap(([name, value]) => (value === undefined ? [] : [name])), put, answers, quick }));
