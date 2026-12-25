/**
 * What goes from a table's cells (issue 362), drawn by the live runtime in a fake DOM (happy-dom): a row that goes is taken
 * away whole, and everything else that goes is taken out, wherever it sits: in a cell, in a part's shadow root, in an
 * overlay, or moved somewhere else, and even when the table throws. Run in its own process by `table-leaving.test.ts`.
 * Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLDialogElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'matchMedia', 'CSSStyleSheet'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition: bundle } = await import('../../src/definition.ts');
const { installBlocksStylesheet } = await import('../../src/stylesheet.ts');
const { RELEASE_VERSION } = await import('../../src/release.ts');
const { expandItems, expandNode, expandSchema } = await import('../../../definition/src/shorthand.ts');
// With a sheet installed, a part draws in a shadow root, as it does on a site.
installBlocksStylesheet({ css: `:root { --ir-release: "${RELEASE_VERSION}"; }`, mode: 'production' });

const record = { key: 'string', 'show?': 'boolean', items: ['string'] };
const entries: Record<string, unknown> = { ...bundle.entries };
const card = (name: string, level: string, more: Record<string, unknown>, composition: unknown[]): void => {
  entries[name] = { name, level, kind: 'composition', purpose: name, file: `compositions/${name}.json`, ...more, composition: composition.map(node => expandNode(node, entries as never)) };
};
card('tags', 'block', { props: expandSchema({ items: ['string'] }) }, [{ text: { each: '@props.items', as: 'item', key: '@item', text: '@item' } }]);
card('cells-row', 'block', { props: expandSchema({ record, 'name?': 'string' }) }, [
  // The row is known by its first block, so this one stays.
  { text: { text: '@props.record.key' } },
  // Swapped by `when`, straight in its cell.
  { text: { text: '#t.late', when: '@props.record.show', otherwise: [{ text: { text: '#t.early' } }] } },
  // A part that is itself shown by `when`, with what the visitor may see.
  { text: { part: true, text: '@props.name', when: '@props.name' } },
  // A part holding a list that shrinks.
  { tags: { part: true, items: '@props.record.items' } },
  // A dialog opened from the row, with something of the visitor's in it.
  { overlay: { open: true, body: [{ text: { part: true, text: '@props.name', when: '@props.name' } }] } },
]);
card('cells-table', 'block', { props: expandSchema({ rows: [record], 'name?': 'string' }) }, [
  { table: { caption: '#t.caption', headers: Array.from({ length: 4 }, () => ({ text: { text: '#t.caption' } })), cells: [{ 'cells-row': { each: '@props.rows', as: 'record', key: '@record.key', record: '@record', name: '@props.name' } }] } },
]);
card('cells-page', 'page', { route: '/cells', frame: 'plain' }, [{ 'cells-table': { rows: '@state.list.rows', name: '@state.list.name' } }]);

const definition = {
  ...bundle,
  entries,
  words: { ...bundle.words, en: { ...bundle.words['en'], 't.caption': 'Cells', 't.late': 'late', 't.early': 'early' } },
  contract: { state: expandItems({ list: { purpose: 'The rows.', shape: { rows: [record], name: 'string' }, initial: { rows: [], name: '' } } }, 'state/list.json'), actions: {}, calls: {} },
};
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 20));
const state = (rows: unknown[], name: string): Record<string, unknown> => ({ list: { rows, name } });
const before = [
  { key: 'a', show: false, items: ['one', 'two'] },
  { key: 'b', show: false, items: ['gone-item'] },
  { key: 'c', show: false, items: [] },
];
const after = [{ key: 'a', show: true, items: ['one'] }, before[2]];

/** Every element of a tree, through shadow roots. */
const all = (from: ParentNode): Element[] => [...from.querySelectorAll('*')].flatMap(one => [one, ...(one.shadowRoot === null ? [] : all(one.shadowRoot))]);
const words = (from: ParentNode, wanted: string): number => all(from).filter(one => one.localName === 'p' && one.textContent === wanted).length;

const open = async () => {
  const target = document.createElement('div');
  document.body.append(target);
  const drawn = drawPage(target, { definition: definition as never, page: 'cells-page', language: 'en', state: state(before, 'ada') });
  await tick();
  return { target, drawn, rows: (): Element[] => [...target.querySelectorAll('tbody > tr')] };
};
const counts = (from: ParentNode) => ({ name: words(from, 'ada'), one: words(from, 'one'), two: words(from, 'two'), goneItem: words(from, 'gone-item'), early: words(from, 'early'), late: words(from, 'late') });

const one = await open();
const [first, gone] = one.rows();
const kept = first?.querySelector('ir-text');
const shown = counts(one.target);
// Every class written on the table or its block, even one that says what was there.
const written: MutationRecord[] = [];
const classes = new MutationObserver(records => written.push(...records));
for (const element of one.target.querySelectorAll('ir-table, table')) classes.observe(element, { attributes: true, attributeFilter: ['class'] });
one.drawn.update(state(after, 'ada'));
await tick();
written.push(...classes.takeRecords());
classes.disconnect();
const changed = counts(one.target);
const rows = { same: one.rows()[0] === first, sameBlock: one.rows()[0]?.querySelector('ir-text') === kept, goneConnected: gone?.isConnected, goneCells: gone?.querySelectorAll(':scope > td > *').length };
// Sign-out: the visitor's name leaves state, and the rows stay.
one.drawn.update(state(after, ''));
await tick();
const signedOut = counts(one.target);
one.target.remove();

// Moved somewhere else by another script, then gone.
const two = await open();
const moved = two.rows()[0]?.children[1]?.firstElementChild as Element;
document.body.append(moved);
two.drawn.update(state(after, 'ada'));
await tick();
const movedStays = moved.isConnected;
two.target.remove();

// The table throws half way through its update.
const three = await open();
const proto = customElements.get('ir-table')?.prototype as unknown as { takeHeld: () => boolean };
const takeHeld = proto.takeHeld;
proto.takeHeld = () => {
  throw new Error('boom');
};
let threw = false;
try {
  three.drawn.update(state(after, ''));
} catch {
  threw = true;
}
proto.takeHeld = takeHeld;
await tick();
const thrown = counts(three.target);

console.log(JSON.stringify({ shown, changed, signedOut, rows, written: written.length, movedStays, threw, thrown, errors }));
