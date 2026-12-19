// Run with `node` or `bun`: node scoped-probe.mjs <server module> <definition.json>. Prints one JSON line.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NAMES = ['window', 'document', 'navigator', 'customElements', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'ResizeObserver'];
const snapshot = () => Object.fromEntries(NAMES.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
const same = (a, b) => NAMES.every(name => a[name]?.value === b[name]?.value && a[name]?.get === b[name]?.get && (a[name] === undefined) === (b[name] === undefined));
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

console.log(JSON.stringify({ hadWindow, afterImport, afterRegister, afterRender, windowAfter: typeof globalThis.window, drewFields: ids.length >= 2, repeatable: a1 === a2, otherDiffers: a1 !== b1, nested }));
