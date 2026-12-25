/**
 * A list bound to a site's own atom and then cleared, each way a page clears a value (happy-dom). Run in its own process by
 * `own-atoms.test.ts`. It prints one JSON line of what each atom showed and held.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
const { generate } = await import(join(ROOT, 'packages', 'generate', 'src', 'index.ts'));
const { drawPage } = await import('../../src/render/render-page.ts');
const { IrBlock, reflect } = await import('../../src/blocks/base.ts');
const { register } = await import('../../src/blocks/register.ts');

const shows = (value: unknown): string => (Array.isArray(value) ? value.join(',') : String(value));
class Rows extends IrBlock {
  static readonly observedAttributes = ['rows'] as const;
  declare rows: unknown;
  protected override update(): void {
    this.textContent = shows(this.rows);
  }
}
reflect(Rows);
/** One with an accessor of its own, which the atom's author wrote in place of `reflect`. */
class Own extends IrBlock {
  static readonly observedAttributes = [] as const;
  #rows: unknown;
  set rows(next: unknown) {
    this.#rows = next;
    if (this.isConnected) this.update();
  }
  get rows(): unknown {
    return this.#rows;
  }
  protected override update(): void {
    this.textContent = this.#rows === null || this.#rows === undefined ? '' : shows(this.#rows);
  }
}
register({ name: 'x-rows', element: Rows });
register({ name: 'x-own', element: Own });

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find((file: { path: string }) => file.path === 'web/definition.json')?.content as string) ?? '{}') as { entries: Record<string, object> };
const card = (name: string): object => ({ name, level: 'atom', kind: 'coded', purpose: 'Rows.', props: { type: 'object', properties: { rows: {} } } });
const bound = (path: string): object => ({ $bind: path });
const both = (path: string, more: object = {}): object[] => ['x-rows', 'x-own'].map(use => ({ use, props: { rows: bound(path) }, ...more }));
const page = (composition: object[]): object => ({ name: 'rows-page', level: 'page', kind: 'composition', route: '/rows', purpose: 'Rows.', composition });
const definitionOf = (composition: object[]): never => ({ ...bundle, entries: { ...bundle.entries, 'x-rows': card('x-rows'), 'x-own': card('x-own'), 'rows-page': page(composition) } }) as never;

/** What each atom on the page shows, and what it holds. */
const seen = (host: Element): unknown[] => [...host.querySelectorAll('ir-x-rows, ir-x-own')].map(one => [one.textContent, (one as unknown as { rows: unknown }).rows ?? '', one.getAttribute('rows')]);
function draw(composition: object[], state: object): { host: HTMLElement; update(next: object): void } {
  const host = document.createElement('div');
  document.body.append(host);
  const drawn = drawPage(host, { definition: definitionOf(composition), page: 'rows-page', state: state as never });
  return { host, update: next => drawn.update(next as never) };
}

const out: Record<string, unknown> = {};
const LIST = ['secret', 'rows'];

for (const [label, cleared] of [['null', { s: { rows: null } }], ['undefined', { s: {} }], ['text', { s: { rows: 'none' } }]] as const) {
  const one = draw(both('state.s.rows'), { s: { rows: LIST } });
  const before = seen(one.host);
  one.update(cleared);
  out[label] = { before, after: seen(one.host) };
}

// `when` goes off and comes back with nothing to show.
const when = draw(both('state.s.rows', { when: bound('state.s.on') }), { s: { on: true, rows: LIST } });
when.update({ s: { on: false } });
const gone = seen(when.host);
when.update({ s: { on: true } });
out['when'] = { gone, back: seen(when.host) };

// An item goes, and a key is used again for a row with no list.
const repeated = both('item.rows').map(node => ({ use: 'stack', each: bound('state.s.items'), as: 'item', key: bound('item.id'), slots: { items: [node] } }));
const items = draw(repeated, { s: { items: [{ id: 1, rows: LIST }, { id: 2, rows: ['two'] }] } });
items.update({ s: { items: [{ id: 2, rows: ['two'] }] } });
const oneGone = seen(items.host);
items.update({ s: { items: [{ id: 2 }] } });
out['each'] = { oneGone, reused: seen(items.host) };

// A visitor signs out: the data is gone from the state the page is given, with the store's count of who left.
const visitor = draw(both('state.s.rows'), { s: { rows: LIST } });
const held = [...visitor.host.querySelectorAll('ir-x-rows, ir-x-own')];
visitor.update({ s: {} });
out['signOut'] = { page: seen(visitor.host), elements: held.map(one => [one.textContent, (one as unknown as { rows: unknown }).rows ?? '']) };

console.log(JSON.stringify(out));
process.exit(0);
