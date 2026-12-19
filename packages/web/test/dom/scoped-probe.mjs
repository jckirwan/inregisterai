// Run with `node` or `bun`: node scoped-probe.mjs <server module> <definition.json>. Prints one JSON line.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NAMES = ['window', 'document', 'navigator', 'customElements', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'ResizeObserver'];
const snapshot = () => Object.fromEntries(NAMES.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
const same = (a, b) => NAMES.every(name => a[name]?.value === b[name]?.value && a[name]?.get === b[name]?.get && (a[name] === undefined) === (b[name] === undefined));
const errors = [];
process.on('uncaughtException', error => errors.push(`uncaught: ${error?.message ?? error}`));
process.on('unhandledRejection', error => errors.push(`rejected: ${error?.message ?? error}`));
const before = snapshot();
const hadWindow = typeof globalThis.window;

const [, , modulePath, definitionPath] = process.argv;
const server = await import(pathToFileURL(modulePath).href);
const afterImport = same(before, snapshot());
server.registerOwnBlocks?.();
const afterRegister = same(before, snapshot());

const bundle = JSON.parse(readFileSync(definitionPath, 'utf8'));
const field = (name, label) => ({ use: 'text-field', props: { name }, text: { label: { $bind: label } } });
const page = (name, extra) => ({
  name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.',
  content: { key: name, handedIn: true, shape: { type: 'object', properties: { title: { type: 'string' }, one: { type: 'string' }, two: { type: 'string' } }, required: ['title', 'one', 'two'] } },
  composition: [{ use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.title' } } }, field(`${name}-a`, 'content.one'), field(`${name}-b`, 'content.two'), ...extra],
});
const pages = [page('first-page', []), page('second-page', [])];
const definition = { ...bundle, entries: { ...bundle.entries, ...Object.fromEntries(pages.map(p => [p.name, p])) } };
const draw = (name, title) => server.renderPageToHtml({ definition, page: name, content: { title, one: 'One', two: 'Two' } });

const a1 = draw('first-page', 'A');
const afterRender = same(before, snapshot());
const b1 = draw('second-page', 'B');
const a2 = draw('first-page', 'A');
const ids = [...a1.matchAll(/ir-text-field-\d+/g)].map(m => m[0]);

let nested;
if (server.withServerDom !== undefined) {
  // A drawing inside another drawing, and inside a scope that has numbered ids of its own.
  let inner;
  let outerNext;
  const outer = server.withServerDom(() =>
    server.withIds(() => {
      server.nextId('outer');
      const first = draw('first-page', 'A');
      inner = server.withServerDom(() => draw('first-page', 'A'));
      outerNext = server.nextId('outer');
      return first;
    }),
  );
  nested = { outerSame: outer === a1, innerSame: inner === a1, outerKeepsCount: outerNext === 'outer-2', restored: same(before, snapshot()) };
}

// Every page of the definition, drawn with the blocks that defer work (frames, timers, observers, microtasks).
let drawn = 0;
for (const entry of Object.values(bundle.entries)) {
  if (entry?.level !== 'page') continue;
  try {
    server.renderPageToHtml({ definition, page: entry.name, content: bundle.content[entry.content?.key]?.en ?? {} });
    drawn += 1;
  } catch {
    // A page that needs content it was not given is not a failure here.
  }
}
const heavy = { ...page('deferring-page', []), composition: [{ use: 'container', container: 'page', props: { max: 'xl' }, slots: { body: [{ use: 'masonry', props: { columns: '1 @3xl/page:2', fill: 'in-turn' }, slots: { items: [{ use: 'text', text: { text: { $bind: 'content.title' } } }] } }, { use: 'row', slots: { items: [{ use: 'text', text: { text: { $bind: 'content.title' } } }] } }] } }] };
try {
  server.renderPageToHtml({ definition: { ...bundle, entries: { ...bundle.entries, 'deferring-page': heavy } }, page: 'deferring-page', content: { title: 'T', one: 'One', two: 'Two' } });
} catch {}
// Wait several turns: a callback left behind by a drawing would run now, with no document, and throw.
await new Promise(resolve => setTimeout(resolve, 50));
for (let turn = 0; turn < 5; turn += 1) await new Promise(resolve => setImmediate(resolve));
await Promise.resolve();
const afterTurns = same(before, snapshot());

// A block that throws while a page is drawn still gives back the globals, and the next drawing works.
let thrown;
if (server.withServerDom !== undefined) {
  try {
    server.withServerDom(() => {
      class Boom extends HTMLElement {
        connectedCallback() {
          throw new Error('boom');
        }
      }
      customElements.define('ir-boom-probe', Boom);
      document.body.append(document.createElement('ir-boom-probe'));
    });
  } catch {}
  thrown = { restored: same(before, snapshot()), nextDraws: draw('first-page', 'A') === a1 };
}

console.log(JSON.stringify({ errors, drawnPages: drawn > 0, afterTurns, thrown, hadWindow, afterImport, afterRegister, afterRender, windowAfter: typeof globalThis.window, drewFields: ids.length >= 2, repeatable: a1 === a2, otherDiffers: a1 !== b1, nested }));
