/**
 * The selection blocks that are compositions now (#174, 0053), drawn by the live runtime in a fake DOM (happy-dom): the
 * accordion. Each is used twice on one page, its list is changed, added to and reordered through shared state, and its
 * setting is turned. Run in its own process by `composed-selection.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { loadDefinition } = await import('@inregister/definition');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { generate } = await import('../../../generate/src/index.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const page = {
  name: 'selection-test',
  level: 'page',
  kind: 'composition',
  route: '/selection-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'accordion', props: { sections: bind('state.t.sections'), many: bind('state.t.many') } },
    { use: 'accordion', props: { sections: bind('state.t.sections') } },
    {
      use: 'accordion',
      props: { sections: bind('state.t.sections') },
      // Blocks the page keys to a section are drawn in that section (0057).
      slots: {
        panels: [
          { use: 'link', key: 'b', props: { to: '/b' }, text: { label: 'Link b' } },
          { use: 'text', key: 'a', text: { text: 'Extra a' } },
          { use: 'text', key: 'a', text: { text: 'More a' } },
          { use: 'text', key: 'z', text: { text: 'Nowhere' } },
        ],
      },
    },
    {
      // No selected given: the set keeps its own choice (0057). A panel holds any blocks the page keys to its tab.
      use: 'tab-set',
      props: { tabs: [{ key: 'one', label: 'One', body: 'Body one' }, { key: 'two', label: 'Two' }] },
      text: { title: 'Own' },
      slots: { panels: [{ use: 'image', key: 'two', props: { name: 'landscape' } }] },
    },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page } };

const section = (key: string): { key: string; summary: string; body: string } => ({ key, summary: `Question ${key}`, body: `Answer ${key}` });
interface T {
  sections: ReturnType<typeof section>[];
  many: boolean;
}
let state: { t: T } = { t: { sections: ['a', 'b', 'c'].map(section), many: false } };
const target = document.createElement('div');
document.body.append(target);
const drawn = drawPage(target, { definition: definition as never, page: page.name, state });
const set = (change: Partial<T>): void => {
  state = { t: { ...state.t, ...change } };
  drawn.update(state);
};
const tick = (): Promise<void> => new Promise(done => setTimeout(done, 0));
await tick();

const stacks = (): HTMLElement[] => [...target.children].filter((one): one is HTMLElement => one instanceof HTMLElement && one.localName === 'ir-stack');
const groupsOf = (stack: HTMLElement | undefined): (string | null)[] => [...(stack?.querySelectorAll('details') ?? [])].map(one => one.getAttribute('name'));
const summaries = (stack: HTMLElement | undefined): string[] => [...(stack?.querySelectorAll('summary') ?? [])].map(one => one.textContent?.trim() ?? '');
const seen: Record<string, unknown> = {};

{
  const [first, second] = stacks();
  const one = groupsOf(first);
  const two = groupsOf(second);
  seen['accordion'] = {
    drawn: summaries(first),
    oneGroup: one.length === 3 && new Set(one).size === 1 && (one[0] ?? '') !== '',
    // The group is made from the stack's handle, so two accordions on one page never share one.
    twoCopiesApart: one[0] !== two[0] && (two[0] ?? '') !== '',
    // The stack carries the id the group is made from, so the group points at something real.
    groupIsStackId: one[0] === first?.id,
  };
  const keptDetails = first?.querySelectorAll('details')[2];
  set({ sections: ['c', 'a', 'b', 'd'].map(section) });
  await tick();
  const after = groupsOf(stacks()[0]);
  seen['accordionChanged'] = {
    drawn: summaries(stacks()[0]),
    // A section added later joins the same group.
    addedJoins: after.length === 4 && new Set(after).size === 1 && after[0] === one[0],
    // A section that moved keeps its element, so one a person opened stays open.
    keptOnReorder: stacks()[0]?.querySelectorAll('details')[0] === keptDetails,
  };
  set({ many: true });
  await tick();
  seen['accordionMany'] = groupsOf(stacks()[0]);
  set({ many: false });
  await tick();
  seen['accordionBack'] = new Set(groupsOf(stacks()[0])).size === 1 && groupsOf(stacks()[0])[0] === one[0];
}

{
  const third = stacks()[2];
  const words = (): string[][] => [...(third?.querySelectorAll('details') ?? [])].map(one => [...one.querySelectorAll('ir-text, ir-link')].map(block => block.textContent?.trim() ?? ''));
  const link = third?.querySelector('ir-link');
  set({ sections: [section('b'), section('a'), { key: 'e', summary: 'Question e' } as never] });
  await tick();
  seen['accordionPanels'] = { drawn: words(), linkKept: third?.querySelector('ir-link') === link };
}

{
  const row = target.querySelector('[role=tablist]') as HTMLElement;
  const tabs = (): HTMLElement[] => [...row.querySelectorAll<HTMLElement>('[role=tab]')];
  const panels = (): HTMLElement[] => [...target.querySelectorAll<HTMLElement>('[role=tabpanel]')];
  const shown = (): string => panels().map(panel => (panel.hidden ? '-' : 'x')).join('');
  const picture = (): HTMLImageElement | null => panels()[1]?.querySelector('img') ?? null;
  const held = (): boolean => picture()?.hasAttribute('data-ir-src') === true && !picture()?.hasAttribute('src');
  const start = { shown: shown(), selected: tabs().map(tab => tab.getAttribute('aria-selected')).join(','), held: held() };
  tabs()[1]?.click();
  await tick();
  const chosen = { shown: shown(), selected: tabs().map(tab => tab.getAttribute('aria-selected')).join(','), stops: tabs().map(tab => tab.getAttribute('tabindex')).join(','), held: held(), words: panels()[1]?.textContent?.trim() ?? '' };
  // A window that resets its tabs on opening asks the tab list for its first tab.
  const heard: string[] = [];
  row.addEventListener('choose', event => heard.push(String((event as CustomEvent<{ key: string }>).detail.key)));
  row.dispatchEvent(new Event('ir-first'));
  await tick();
  seen['tabSet'] = { start, chosen, reset: { shown: shown(), stops: tabs().map(tab => tab.getAttribute('tabindex')).join(','), heard } };
}

seen['errors'] = errors;
console.log(JSON.stringify(seen));
process.exit(0);
