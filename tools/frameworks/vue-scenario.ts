/**
 * Vue owns the children of the sortable list (#106). The same steps as the sortable list part of the React scenario
 * (`apps/react-demo/test/scenario.ts`): Vue draws the list from its own array with keys, adds, removes and reorders items, a
 * person moves one with its button, the page hears `reorder`, puts its array in that order, and Vue draws it again.
 *
 * Vue's keyed patch moves nodes in its own way (it inserts before the next sibling it knows), so this is not a copy of the React
 * proof. It does not assert: `packages/web/test/vue.test.ts` runs it in a fake DOM, `tools/frameworks/run.ts` in a real browser.
 */
import { createApp, h, nextTick, ref } from 'vue';
import type { Report } from '../../apps/react-demo/test/scenario.ts';

/** What the list looks like after each step. The React scenario's sortable checks promise the same. */
export const VUE_EXPECTED: Readonly<Record<string, unknown>> = {
  sortableStart: 'd,c,a,e',
  sortableRoles: true,
  sortableButtons: 4,
  sortableMovedShown: 'c,d,a,e',
  sortableMovedHeard: '[1,0,2,3]',
  sortableFollowsPage: 'c,d,a,e|c,d,a,e',
  sortableChanged: 'e,x,d',
  sortableButtonsFollow: 'Move down e,Move up x,Move down x,Move up d',
  sortableOwns: 'e,x,d',
  sortableKeyMoves: 'e,d,x',
  sortableSpoken: 'Position 3 of 3',
};

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));

export async function run(): Promise<Report> {
  const checks: Record<string, unknown> = {};
  const errors: string[] = [];
  const warnings: string[] = [];
  const warn = console.warn;
  console.warn = (...parts: unknown[]) => warnings.push(parts.map(String).join(' '));

  const keys = ref<string[]>(['a', 'b', 'c']);
  let moved: number[] = [];
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp({
    render: () =>
      h(
        'ir-sortable-list',
        {
          label: 'Steps',
          moveuplabel: 'Move up',
          movedownlabel: 'Move down',
          positionlabel: 'Position',
          oflabel: 'of',
          // Vue listens to a custom element's own event by `on` and its name.
          onReorder: (event: CustomEvent<{ order: number[] }>) => {
            moved = event.detail.order;
          },
        },
        keys.value.map(key => h('ir-text', { key, text: key })),
      ),
  });
  app.config.errorHandler = error => errors.push(`vue: ${String(error)}`);
  app.config.warnHandler = message => errors.push(`vue warning: ${message}`);

  const redraw = async (next: string[]): Promise<void> => {
    keys.value = next;
    await nextTick();
    await settle();
  };
  const shown = (list: Element): string =>
    [...list.querySelectorAll(':scope > ir-text')]
      .sort((x, y) => Number((x as HTMLElement).style.order) - Number((y as HTMLElement).style.order))
      .map(child => child.getAttribute('text'))
      .join(',');
  const inPlace = (list: Element): string => [...list.querySelectorAll(':scope > ir-text')].map(child => child.getAttribute('text')).join(',');
  const buttonLabels = (list: Element): string => [...list.querySelectorAll('[data-ir-move]')].filter(one => !one.hasAttribute('inert')).map(one => one.getAttribute('label')).join(',');

  try {
    app.mount(host);
    await settle();
    const list = host.firstElementChild as HTMLElement;
    // The page adds, removes and reorders its items by key.
    await redraw(['a', 'c']);
    await redraw(['d', 'c', 'a', 'e']);
    checks['sortableStart'] = shown(list);
    checks['sortableRoles'] = [...list.querySelectorAll(':scope > ir-text')].every(child => child.getAttribute('role') === 'listitem');
    checks['sortableButtons'] = list.querySelectorAll('[data-ir-controls]').length;
    // A person moves an item with its button. The page hears the new order, and draws its items that way.
    (list.querySelector('[data-ir-move=down]') as HTMLElement | null)?.dispatchEvent(new CustomEvent('press'));
    await settle();
    checks['sortableMovedShown'] = shown(list);
    checks['sortableMovedHeard'] = JSON.stringify(moved);
    await redraw(moved.map(place => ['d', 'c', 'a', 'e'][place] ?? ''));
    checks['sortableFollowsPage'] = `${shown(list)}|${inPlace(list)}`;
    await redraw(['e', 'x', 'd']);
    checks['sortableChanged'] = shown(list);
    checks['sortableButtonsFollow'] = buttonLabels(list);
    checks['sortableOwns'] = (list.querySelector('[role=list]')?.getAttribute('aria-owns') ?? '').split(' ').map(id => list.querySelector(`[id="${id}"]`)?.getAttribute('text')).join(',');
    // Alt with Down on the item that has focus moves it, and the page follows again.
    const second = [...list.querySelectorAll<HTMLElement>(':scope > ir-text')].find(child => child.getAttribute('text') === 'x');
    second?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true }));
    await settle();
    await redraw(moved.map(place => ['e', 'x', 'd'][place] ?? ''));
    checks['sortableKeyMoves'] = `${shown(list)}`;
    checks['sortableSpoken'] = list.querySelector('ir-announce')?.getAttribute('text') ?? '';
  } catch (error) {
    errors.push(`scenario: ${String(error)}`);
  } finally {
    app.unmount();
    host.remove();
    console.warn = warn;
  }
  return { checks, errors, warnings };
}
