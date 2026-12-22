/**
 * The list page (`list-page.ts`, 0074) as the state-cost gate loads it in a real browser: 350 records, thirteen filters and
 * twenty columns. It counts how often each list helper is worked out, and which rows of the table a change touched.
 */
import { defineBlocks } from '../../packages/web/src/index.ts';
import { definition as bundle } from '../../packages/web/src/definition.ts';
import { HELPERS } from '../../packages/web/src/helpers.ts';
import type { HelperCode } from '../../packages/web/src/helpers.ts';
import { drawPage } from '../../packages/web/src/render/render-page.ts';
import { listCards, listContract, records, WORDS_OF_PAGE } from './list-page.ts';

defineBlocks();

/** How often each list helper's code ran since the last look. */
const ran: Record<string, number> = {};
const helpers = HELPERS as unknown as Record<string, HelperCode>;
for (const name of ['where', 'sorted', 'values']) {
  const code = helpers[name] as HelperCode;
  helpers[name] = (value, args, language) => {
    ran[name] = (ran[name] ?? 0) + 1;
    return code(value, args, language);
  };
}

const definition = {
  ...bundle,
  entries: { ...bundle.entries, ...listCards(bundle.entries as never) },
  words: { ...bundle.words, en: { ...bundle.words['en'], ...WORDS_OF_PAGE } },
  contract: listContract(),
} as never;

const data = { records: records(350) };
let state: Record<string, unknown> = { list: { marked: [], note: '' } };
const target = document.createElement('div');
document.body.append(target);
let drawn: ReturnType<typeof drawPage> | undefined;

const rows = (): HTMLTableRowElement[] => [...target.querySelectorAll<HTMLTableRowElement>('tbody > tr')];
const control = (name: string): HTMLInputElement => target.querySelector(`input[name="${name}"], select[name="${name}"]`) as HTMLInputElement;

let before = new Set<Node>();
let records_: MutationRecord[] = [];
let wasLast: Node | undefined;
let watcher: MutationObserver | undefined;

/** Makes the change, lays the page out, and says how long that took. */
function timed(change: () => void): number {
  const started = performance.now();
  change();
  void document.body.offsetHeight;
  return performance.now() - started;
}

Reflect.set(window, 'list', {
  draw(): number {
    return timed(() => {
      drawn = drawPage(target, { definition, page: 'list-page', language: 'en', data, state });
    });
  },
  arm(): void {
    before = new Set(rows());
    wasLast = rows().at(-1);
    records_ = [];
    for (const name of Object.keys(ran)) delete ran[name];
    watcher = new MutationObserver(found => records_.push(...found));
    watcher.observe(target.querySelector('table') as HTMLTableElement, { subtree: true, childList: true, attributes: true, characterData: true });
  },
  report() {
    records_.push(...(watcher?.takeRecords() ?? []));
    watcher?.disconnect();
    const after = new Set<Node>(rows());
    const kept = [...before].filter(row => after.has(row));
    return {
      rows: after.size,
      added: [...after].filter(row => !before.has(row)).length,
      removed: [...before].filter(row => !after.has(row)).length,
      // The row that stops or starts being last has the class of the brand's last rule written: its look did change.
      inside: records_.filter(record => !(record.type === 'attributes' && record.attributeName === 'class' && (record.target.parentNode === wasLast || record.target.parentNode === rows().at(-1))) && kept.some(row => row.contains(record.target))).length,
      ran: { ...ran },
      focused: (document.activeElement as HTMLInputElement | null)?.name ?? '',
    };
  },
  /** Types the whole value of a field at once, as a paste does, and times it. */
  type(name: string, words: string): number {
    const input = control(name);
    input.focus();
    return timed(() => {
      input.value = words;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  },
  press: (name: string): number => timed(() => control(name).click()),
  choose(name: string, value: string): number {
    const select = control(name) as unknown as HTMLSelectElement;
    return timed(() => {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  },
  share(marked: string[], note: string): number {
    state = { list: { marked, note } };
    return timed(() => drawn?.update(state));
  },
});
Reflect.set(window, 'ready', true);
