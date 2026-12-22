/**
 * What goes from a table's cells (issue 362), drawn by the live runtime in a fake DOM (happy-dom): a row that goes is taken
 * away whole, and a block swapped by `when` in a row that stays is taken out of its cell. Run in its own process by
 * `table-leaving.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { definition: bundle } = await import('../../src/definition.ts');
const { expandItems, expandNode, expandSchema } = await import('../../../definition/src/shorthand.ts');

const record = { key: 'string', 'late?': 'boolean' };
const entries: Record<string, unknown> = { ...bundle.entries };
const card = (name: string, level: string, more: Record<string, unknown>, composition: unknown[]): void => {
  entries[name] = { name, level, kind: 'composition', purpose: name, file: `compositions/${name}.json`, ...more, composition: composition.map(node => expandNode(node, entries as never)) };
};
card('cells-row', 'block', { props: expandSchema({ record }) }, [{ text: { text: '@props.record.key' } }, { text: { text: '#t.late', when: '@props.record.late', otherwise: [{ text: { text: '#t.early' } }] } }]);
card('cells-table', 'block', { props: expandSchema({ rows: [record] }) }, [
  { table: { caption: '#t.caption', headers: [{ text: { text: '#t.caption' } }, { text: { text: '#t.caption' } }], cells: [{ 'cells-row': { each: '@props.rows', as: 'record', key: '@record.key', record: '@record' } }] } },
]);
card('cells-page', 'page', { route: '/cells', frame: 'plain' }, [{ 'cells-table': { rows: '@state.list.rows' } }]);

const definition = {
  ...bundle,
  entries,
  words: { ...bundle.words, en: { ...bundle.words['en'], 't.caption': 'Cells', 't.late': 'late', 't.early': 'early' } },
  contract: { state: expandItems({ list: { purpose: 'The rows.', shape: { rows: [record] }, initial: { rows: [] } } }, 'state/list.json'), actions: {}, calls: {} },
};
const target = document.createElement('div');
document.body.append(target);
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 20));
const state = (rows: unknown[]): Record<string, unknown> => ({ list: { rows } });
const drawn = drawPage(target, { definition: definition as never, page: 'cells-page', language: 'en', state: state([{ key: 'a' }, { key: 'b' }, { key: 'c' }]) });
await tick();

const rows = (): Element[] => [...target.querySelectorAll('tbody > tr')];
const shown = (): string[] => rows().map(row => [...row.children].map(cell => `${cell.childElementCount}:${cell.textContent?.trim()}`).join(' '));
const [first, gone] = rows();
const kept = first?.querySelector('ir-text');
drawn.update(state([{ key: 'a', late: true }, { key: 'c' }]));
await tick();

console.log(JSON.stringify({ shown: shown(), sameRow: rows()[0] === first, sameBlock: rows()[0]?.querySelector('ir-text') === kept, goneRow: { connected: gone?.isConnected, blocks: gone?.querySelectorAll('ir-text').length }, errors }));
