/**
 * A whole list page written only in the definition (0074), drawn by the live runtime in a fake DOM (happy-dom): the filters,
 * the sort and the count, what keeps focus, and which rows are touched when one filter changes. Run in its own process by
 * `list-page.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { useDefinition } = await import('../../src/defaults.ts');
const { definition: bundle } = await import('../../src/definition.ts');
const { listCards, listContract, records, WORDS_OF_PAGE } = await import('../../../../tools/state-cost/list-page.ts');

const definition = {
  ...bundle,
  entries: { ...bundle.entries, ...listCards(bundle.entries as never) },
  words: { ...bundle.words, en: { ...bundle.words['en'], ...WORDS_OF_PAGE } },
  contract: listContract(),
};
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
const data = { records: records(40) };
let state: Record<string, unknown> = { list: { marked: [], note: '' } };
const drawn = drawPage(target, { definition: definition as never, page: 'list-page', language: 'en', data, state });
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 20));
await tick();

const table = (): HTMLTableElement => target.querySelector('table') as HTMLTableElement;
const rows = (): HTMLTableRowElement[] => [...table().querySelectorAll<HTMLTableRowElement>('tbody > tr')];
const column = (at: number): string[] => rows().map(row => (row.children[at]?.textContent ?? '').trim());
const named = <T extends Element>(name: string): T[] => [...target.querySelectorAll<T>(`input[name="${name}"], select[name="${name}"]`)] as T[];
const counts = (): string[] => {
  const stack = table().closest('ir-table')?.parentElement as Element;
  return [...stack.querySelectorAll(':scope > ir-text')].map(text => (text.textContent ?? '').trim());
};
const setCount = (): string => {
  const table = target.querySelector('ir-table')?.parentElement as Element;
  let at = table.previousElementSibling;
  while (at !== null && at.localName !== 'ir-text') at = at.previousElementSibling;
  return (at?.textContent ?? '').trim();
};
const unreadable = (): number => [...target.querySelectorAll('ir-text')].filter(text => text.textContent?.includes('not a number')).length;

/** Types into a field as a person does: the words, then the input event. */
async function type(name: string, words: string): Promise<void> {
  const input = named<HTMLInputElement>(name)[0] as HTMLInputElement;
  input.focus();
  input.value = words;
  input.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  await tick();
}
async function press(input: HTMLInputElement): Promise<void> {
  input.click();
  await tick();
}
async function choose(name: string, value: string): Promise<void> {
  const select = named<HTMLSelectElement>(name)[0] as HTMLSelectElement;
  select.value = value;
  select.dispatchEvent(new window.Event('change', { bubbles: true }) as unknown as Event);
  await tick();
}

/** What a change did to the table: rows that are new, rows that are gone, and changes inside rows that stayed. */
async function watched(change: () => Promise<void>): Promise<{ added: number; removed: number; inside: number }> {
  const before = new Set<Node>(rows());
  const wasLast = rows().at(-1);
  const records: MutationRecord[] = [];
  const observer = new window.MutationObserver(found => records.push(...(found as unknown as MutationRecord[])));
  observer.observe(table() as never, { subtree: true, childList: true, attributes: true, characterData: true });
  await change();
  observer.disconnect();
  const after = new Set<Node>(rows());
  const kept = [...before].filter(row => after.has(row));
  // A plain table's last row carries the brand's last rule, so the row that stops or starts being last has its class written.
  const isLast = rows().at(-1);
  const lastRule = (record: MutationRecord): boolean => record.type === 'attributes' && record.attributeName === 'class' && (record.target.parentNode === wasLast || record.target.parentNode === isLast);
  const inside = records.filter(record => !lastRule(record) && kept.some(row => row.contains(record.target))).length;
  return { added: [...after].filter(row => !before.has(row)).length, removed: [...before].filter(row => !after.has(row)).length, inside };
}

/** Whether the counts shown only go one way. A missing page count is written as words and is left out here. */
const ordered = (counts: readonly string[], turn: 1 | -1): boolean => counts.map(words => Number(words.replaceAll(',', ''))).filter(Number.isFinite).every((count, at, all) => at === 0 || turn * (count - (all[at - 1] as number)) >= 0);

const seen: Record<string, unknown> = {};
seen['start'] = { rows: rows().length, counts: counts(), set: setCount(), columns: rows()[0]?.children.length, unreadable: unreadable() };

const min = (): HTMLInputElement => named<HTMLInputElement>('pagesMin')[0] as HTMLInputElement;
const field = min();
seen['bounded'] = await watched(() => type('pagesMin', '1k'));
seen['afterBound'] = { rows: rows().length, counts: counts(), set: setCount(), sameField: min() === field, focused: document.activeElement === field, value: field.value, least: Math.min(...column(3).map(words => Number(words.replaceAll(',', '')))) };
// The same bound written another way filters the same rows: nothing in the table is touched.
seen['rewritten'] = await watched(() => type('pagesMin', '1,000'));
await type('pagesMin', 'lots');
seen['unreadable'] = { rows: rows().length, messages: unreadable(), focused: document.activeElement === field };
await type('pagesMin', '');

// A note in the same slice as what was marked: the list is handed the whole slice, and nothing is drawn again.
const slice = await watched(async () => {
  state = { list: { marked: [], note: 'seen' } };
  field.focus();
  drawn.update(state);
  await tick();
});
seen['slice'] = { ...slice, focused: document.activeElement === field, sameField: min() === field };

const marked = await watched(async () => {
  state = { list: { marked: ['b0', 'b1'], note: 'seen' } };
  drawn.update(state);
  await tick();
});
seen['marked'] = { ...marked, rows: rows().length };
await press(named<HTMLInputElement>('marked')[0] as HTMLInputElement);
seen['shown'] = rows().length;

await choose('genre', 'Poetry');
seen['genre'] = { rows: rows().length, genres: [...new Set(column(2))] };
await choose('genre', '');
const format = named<HTMLInputElement>('formats');
await press(format[0] as HTMLInputElement);
seen['format'] = { choices: format.length, formats: [...new Set(column(5))], sameBoxes: named('formats')[0] === format[0] };
await press(format[0] as HTMLInputElement);
await press(named<HTMLInputElement>('signed')[0] as HTMLInputElement);
seen['signed'] = rows().length;
await press(named<HTMLInputElement>('signed')[0] as HTMLInputElement);
seen['signedOff'] = rows().length;
await type('words', 'QUI');
seen['words'] = { rows: rows().length, all: column(0).every(name => name.startsWith('Quiet')) };
await type('words', '');

await choose('by', 'pages');
const ascending = column(3);
seen['ascending'] = { first: ascending[0], last: ascending[ascending.length - 1], ordered: ordered(ascending, 1) };
await press(named<HTMLInputElement>('descending')[0] as HTMLInputElement);
const descending = column(3);
seen['descending'] = { last: descending[descending.length - 1], ordered: ordered(descending, -1) };

// A record that changes reaches its own row, and no other row is touched.
const next = records(40);
next[3] = { ...next[3], publisher: 'Changed Publisher' };
const one = await watched(async () => {
  drawn.loaded({ records: next }, { records: 'ready' });
  await tick();
});
seen['oneRecord'] = { ...one, shows: column(6).includes('Changed Publisher') };

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
