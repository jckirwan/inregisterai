/**
 * Vue owns the children of a list atom (#106). The sortable list is a composition now (#174), drawn through a page, and its
 * check is in `page-scenario.ts`; what Vue still owns is the items of the atoms a composition is made of. Vue draws the list
 * from its own array with keys, adds, removes and reorders items, and the list keeps every item's role where it stands, with
 * nothing moved by the block.
 *
 * Vue's keyed patch moves nodes in its own way (it inserts before the next sibling it knows), so this is not a copy of the React
 * proof. It does not assert: `packages/web/test/vue.test.ts` runs it in a fake DOM, `tools/frameworks/run.ts` in a real browser.
 */
import { createApp, h, nextTick, ref } from 'vue';
import type { Report } from '../../apps/react-demo/test/scenario.ts';

/** What the list looks like after each step. */
export const VUE_EXPECTED: Readonly<Record<string, unknown>> = {
  listStart: 'a,b,c',
  listChanged: 'd,c,a,e',
  listRoles: true,
  listRole: 'list',
  listKept: true,
  listAgain: 'e,x,d',
};

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));

export async function run(): Promise<Report> {
  const checks: Record<string, unknown> = {};
  const errors: string[] = [];
  const warnings: string[] = [];
  const warn = console.warn;
  console.warn = (...parts: unknown[]) => warnings.push(parts.map(String).join(' '));

  const keys = ref<string[]>(['a', 'b', 'c']);
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp({
    render: () => h('ir-list', { kind: 'bare' }, keys.value.map(key => h('ir-text', { key, text: key }))),
  });
  app.config.errorHandler = error => errors.push(`vue: ${String(error)}`);
  app.config.warnHandler = message => errors.push(`vue warning: ${message}`);

  const redraw = async (next: string[]): Promise<void> => {
    keys.value = next;
    await nextTick();
    await settle();
  };
  const inPlace = (list: Element): string => [...list.querySelectorAll(':scope > ir-text')].map(child => child.getAttribute('text')).join(',');

  try {
    app.mount(host);
    await settle();
    const list = host.firstElementChild as HTMLElement;
    checks['listStart'] = inPlace(list);
    const kept = list.querySelector('ir-text[text="c"]');
    // The page adds, removes and reorders its items by key.
    await redraw(['a', 'c']);
    await redraw(['d', 'c', 'a', 'e']);
    checks['listChanged'] = inPlace(list);
    checks['listRoles'] = [...list.querySelectorAll(':scope > ir-text')].every(child => child.getAttribute('role') === 'listitem');
    checks['listRole'] = list.getAttribute('role');
    checks['listKept'] = kept !== null && list.querySelector('ir-text[text="c"]') === kept;
    await redraw(['e', 'x', 'd']);
    checks['listAgain'] = inPlace(list);
  } catch (error) {
    errors.push(`scenario: ${String(error)}`);
  } finally {
    app.unmount();
    host.remove();
    console.warn = warn;
  }
  return { checks, errors, warnings };
}
