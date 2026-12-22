/**
 * The long table (`table-page.ts`, issue 362) as the state-cost gate loads it: once drawn by the product, and once as plain
 * DOM that makes the same change by hand, on the same stylesheet, so the two differ only in what does the work.
 */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { definition as bundle } from '../../packages/web/src/definition.ts';
import { drawPage } from '../../packages/web/src/render/render-page.ts';
import { TABLE_WORDS, tableCards, tableRecords } from './table-page.ts';

/** An element as plain data: its tag, its attributes, and what it holds. */
type Spec = string | readonly [string, readonly (readonly [string, string])[], readonly Spec[]];

/** The drawn page as plain data: what it holds, each row by its record, and the attributes of the element it is drawn into. */
interface Copy {
  readonly page: Spec;
  readonly rows: readonly Spec[];
  readonly root: readonly (readonly [string, string])[];
}

const records = tableRecords();
const target = document.createElement('div');
document.body.append(target);

/** Makes the change, lets what it queued run, lays the page out, and says how long that took. */
async function timed(change: () => void): Promise<number> {
  const started = performance.now();
  change();
  await Promise.resolve();
  void document.body.offsetHeight;
  return performance.now() - started;
}

const control = (name: string): HTMLInputElement => target.querySelector(`input[name="${name}"]`) as HTMLInputElement;
const act = {
  early: (): void => control('early').click(),
  sorted: (): void => control('sorted').click(),
  words: (value: string): void => {
    const input = control('words');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  },
};
const run = (name: keyof typeof act, value = ''): Promise<number> => timed(() => act[name](value));
const count = (): number => target.querySelectorAll('tbody > tr').length;

/** The plain page never defines the blocks, so elements with their names stay plain, and the stylesheet matches them the same. */
function spec(node: Node): Spec {
  if (!(node instanceof Element)) return node.textContent ?? '';
  return [node.localName, [...node.attributes].map(one => [one.name, one.value] as const), [...node.childNodes].filter(one => one.nodeType !== 8).map(spec)];
}

function build(from: Spec): Node {
  if (typeof from === 'string') return document.createTextNode(from);
  const [tag, attributes, children] = from;
  const element = tag === 'svg' || tag === 'path' || tag === 'use' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [name, value] of attributes) element.setAttribute(name, value);
  for (const child of children) element.append(build(child));
  return element;
}

Reflect.set(window, 'table', {
  drawn(): Promise<number> {
    defineBlocks();
    const definition = { ...bundle, entries: { ...bundle.entries, ...tableCards(bundle.entries as never) }, words: { ...bundle.words, en: { ...bundle.words['en'], ...TABLE_WORDS } } } as never;
    return timed(() => {
      drawPage(target, { definition, page: 'long-page', language: 'en', data: { records }, state: {} });
    });
  },
  run,
  count,
  /** The page as plain data, and each row by its record. */
  snapshot(): Copy {
    const rows = [...target.querySelectorAll('tbody > tr')].map(spec);
    const body = target.querySelector('tbody') as HTMLElement;
    const held = [...body.children];
    body.replaceChildren();
    const page = spec(target.firstElementChild as Element);
    body.append(...held);
    return { page, rows, root: [...target.attributes].map(one => [one.name, one.value] as const) };
  },

  /** The plain page: the same elements made by hand, and the same three changes made to them by hand. */
  plain({ page, rows, root }: Copy): number {
    for (const [name, value] of root) target.setAttribute(name, value);
    target.append(build(page));
    const body = target.querySelector('tbody') as HTMLTableSectionElement;
    const kept = new Map<string, HTMLElement>();
    const state = { words: '', early: false, sorted: false };
    const move = (body as unknown as { moveBefore?: (node: Node, before: Node | null) => void }).moveBefore;
    const draw = (): void => {
      let wanted = records.filter(one => (one['title'] as string).includes(state.words) && (!state.early || one['early'] === true));
      if (state.sorted) wanted = [...wanted].sort((a, b) => (a['rank'] as number) - (b['rank'] as number));
      const keys = new Set(wanted.map(one => one['key'] as string));
      for (const [key, row] of kept) if (!keys.has(key)) (row.remove(), kept.delete(key));
      let at = body.firstChild;
      for (const one of wanted) {
        const key = one['key'] as string;
        let row = kept.get(key);
        if (row === undefined) kept.set(key, (row = build(rows[Number(key.slice(1))] as Spec) as HTMLElement));
        if (row === at) at = row.nextSibling;
        else if (move !== undefined && row.parentNode === body) move.call(body, row, at);
        else body.insertBefore(row, at);
      }
    };
    control('words').addEventListener('input', event => ((state.words = (event.target as HTMLInputElement).value), draw()));
    control('early').addEventListener('click', () => ((state.early = !state.early), draw()));
    control('sorted').addEventListener('click', () => ((state.sorted = !state.sorted), draw()));
    const started = performance.now();
    draw();
    void document.body.offsetHeight;
    return performance.now() - started;
  },
});
Reflect.set(window, 'ready', true);
