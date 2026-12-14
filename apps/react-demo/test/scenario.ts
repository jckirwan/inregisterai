/**
 * React owns the children of the blocks. This file draws blocks from React 19 and then adds, removes, reorders and re-renders their
 * children, the way an app does, and reports what the page looks like afterwards. It does not assert: two runners do.
 * `packages/web/test/dom/react.dom.ts` runs it in a fake DOM for `bun test`, and `tools/frameworks/run.ts` runs it in a real browser.
 *
 * It uses only the globals the page has (`document`, `MutationObserver`), so the same file runs in both.
 */
import { createElement as h, type ReactElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

export interface Report {
  /** Each check by name. A check is a plain value the runner compares. */
  readonly checks: Record<string, unknown>;
  /** Anything React or a block threw, with where it happened. */
  readonly errors: string[];
  /** What the blocks said in the console. */
  readonly warnings: string[];
}

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));

function texts(parent: Element, selector: string): string[] {
  return [...parent.querySelectorAll(selector)].map(item => item.getAttribute('text') ?? item.getAttribute('summary') ?? item.textContent ?? '');
}

export async function run(): Promise<Report> {
  const checks: Record<string, unknown> = {};
  const errors: string[] = [];
  const warnings: string[] = [];
  const warn = console.warn;
  console.warn = (...parts: unknown[]) => warnings.push(parts.map(String).join(' '));
  const onError = (event: unknown): void => {
    errors.push(`window error: ${String((event as { message?: string }).message ?? event)}`);
  };
  globalThis.addEventListener?.('error', onError);

  /** One React root in its own box. `draw` renders, and waits for the blocks to settle. */
  function stage(): { host: HTMLElement; draw: (tree: ReactNode) => Promise<void>; end: () => Promise<void> } {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host, { onUncaughtError: error => errors.push(`uncaught: ${String(error)}`), onCaughtError: error => errors.push(`caught: ${String(error)}`) });
    return {
      host,
      draw: async tree => {
        try {
          flushSync(() => root.render(tree));
        } catch (error) {
          errors.push(`render: ${String(error)}`);
        }
        await settle();
      },
      end: async () => {
        try {
          flushSync(() => root.unmount());
        } catch (error) {
          errors.push(`unmount: ${String(error)}`);
        }
        host.remove();
        await settle();
      },
    };
  }

  const text = (key: string, label = key): ReactElement => h('ir-text', { key, text: label });
  const orderOf = (host: Element, selector: string): string => texts(host, selector).join(',');

  // ---- 2.2: className set by React ----
  {
    const s = stage();
    const reference = document.createElement('ir-card');
    document.body.append(reference);
    const painted = [...reference.classList];
    await s.draw(h('ir-card', { className: 'first' }, text('a')));
    const card = s.host.firstElementChild as HTMLElement;
    await s.draw(h('ir-card', { className: 'second third' }, text('a')));
    await s.draw(h('ir-card', { className: undefined }, text('a')));
    checks['classNameKeepsLook'] = painted.length > 0 && painted.every(name => card.classList.contains(name));
    reference.remove();
    await s.end();
  }

  // ---- free blocks: the page may add, remove and reorder ----
  {
    const s = stage();
    const items = (keys: string[]): ReactElement => h('ir-list', { 'aria-label': 'Steps' }, ...keys.map(key => text(key)));
    await s.draw(items(['a', 'b', 'c']));
    const list = s.host.firstElementChild as HTMLElement;
    await s.draw(items(['a', 'c']));
    await s.draw(items(['d', 'c', 'a', 'e']));
    checks['listOrder'] = orderOf(list, ':scope > ir-text');
    checks['listRoles'] = [...list.children].every(child => child.getAttribute('role') === 'listitem');
    checks['listLabelKept'] = list.getAttribute('aria-label') === 'Steps' && list.getAttribute('role') === 'list';
    await s.end();
  }
  {
    const s = stage();
    const pairs = (keys: string[]): ReactElement =>
      h(
        'ir-term-list',
        null,
        ...keys.map(key => h('ir-text', { key: `n${key}`, text: `Name ${key}`, 'data-ir-slot': 'names' })),
        ...keys.map(key => h('ir-text', { key: `v${key}`, text: `Value ${key}`, 'data-ir-slot': 'values' })),
      );
    await s.draw(pairs(['a', 'b', 'c']));
    const list = s.host.firstElementChild as HTMLElement;
    await s.draw(pairs(['c', 'a']));
    await s.draw(pairs(['b', 'c', 'a', 'd']));
    const ordered = [...list.children].sort((x, y) => Number((x as HTMLElement).style.order) - Number((y as HTMLElement).style.order)).map(child => child.getAttribute('text'));
    checks['termListPairs'] = ordered.join(',');
    await s.end();
  }
  {
    const s = stage();
    const steps = (keys: string[], onReorder?: (order: number[]) => void): ReactElement =>
      h(
        'ir-sortable-list',
        { label: 'Steps', moveuplabel: 'Move up', movedownlabel: 'Move down', positionlabel: 'Position', oflabel: 'of', ref: (node: HTMLElement | null) => node !== null && onReorder !== undefined && node.addEventListener('reorder', event => onReorder((event as CustomEvent<{ order: number[] }>).detail.order)) },
        ...keys.map(key => text(key)),
      );
    const shown = (list: Element): string =>
      [...list.querySelectorAll(':scope > ir-text')]
        .sort((x, y) => Number((x as HTMLElement).style.order) - Number((y as HTMLElement).style.order))
        .map(child => child.getAttribute('text'))
        .join(',');
    const buttonLabels = (list: Element): string => [...list.querySelectorAll('[data-ir-move]')].filter(one => !one.hasAttribute('inert')).map(one => one.getAttribute('label')).join(',');
    let keys = ['a', 'b', 'c'];
    let moved: number[] = [];
    const redraw = async (next: string[]): Promise<void> => {
      keys = next;
      await s.draw(steps(keys, order => (moved = order)));
    };
    await redraw(['a', 'b', 'c']);
    const list = s.host.firstElementChild as HTMLElement;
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
    checks['sortableFollowsPage'] = `${shown(list)}|${orderOf(list, ':scope > ir-text')}`;
    await redraw(['e', 'x', 'd']);
    checks['sortableChanged'] = shown(list);
    checks['sortableButtonsFollow'] = buttonLabels(list);
    checks['sortableOwns'] = (list.querySelector('[role=list]')?.getAttribute('aria-owns') ?? '').split(' ').map(id => list.querySelector(`[id="${id}"]`)?.getAttribute('text')).join(',');
    await s.end();
  }
  {
    const s = stage();
    // A list with the trail look (0055), whose links React owns: the list keeps one symbol between two links as React adds,
    // removes and reorders them. The composed breadcrumb is a composition, drawn through a page; the ir-page scenario proves it.
    const trail = (keys: string[]): ReactElement => h('ir-list', { look: 'trail' }, ...keys.map(key => h('ir-link', { key, to: `/${key}`, label: key })));
    await s.draw(trail(['home', 'atoms', 'table']));
    const list = s.host.firstElementChild as HTMLElement;
    await s.draw(trail(['home', 'atoms']));
    await s.draw(trail(['home', 'x', 'y', 'z']));
    const links = [...list.querySelectorAll('ir-link')];
    checks['trailLinks'] = links.map(link => link.getAttribute('label')).join(',');
    checks['trailSeparators'] = links.map(link => (link.nextElementSibling?.matches('[data-ir-separator]') === true ? 1 : 0)).join(',');
    checks['trailRoles'] = list.getAttribute('role') === 'list' && links.every(link => link.getAttribute('role') === 'listitem');
    await s.end();
  }
  {
    const s = stage();
    const pages = (keys: string[], current: number): ReactElement => h('ir-pagination', { label: 'Pages', current }, ...keys.map(key => h('ir-link', { key, to: `/${key}`, label: key })));
    await s.draw(pages(['1', '2', '3'], 2));
    const nav = s.host.firstElementChild as HTMLElement;
    await s.draw(pages(['3', '1', '2', '4'], 4));
    checks['paginationCurrent'] = [...nav.querySelectorAll('ir-link')].map(link => link.querySelector('a')?.getAttribute('aria-current') ?? '-').join(',');
    await s.end();
  }
  {
    const s = stage();
    const stack = (keys: string[]): ReactElement => h('ir-accordion', null, ...keys.map(key => h('ir-disclosure', { key, summary: key }, h('div', null, text(`t${key}`)))));
    await s.draw(stack(['a', 'b']));
    const accordion = s.host.firstElementChild as HTMLElement;
    await s.draw(stack(['b', 'c', 'a']));
    const groups = [...accordion.querySelectorAll(':scope > ir-disclosure')].map(item => item.getAttribute('group') ?? '');
    checks['accordionJoins'] = groups.length === 3 && new Set(groups).size === 1 && groups[0] !== '';
    await s.end();
  }
  for (const tag of ['ir-row', 'ir-stack', 'ir-card', 'ir-columns', 'ir-masonry', 'ir-container']) {
    const s = stage();
    const body = (keys: string[]): ReactElement => h(tag, null, ...keys.map(key => text(key)));
    await s.draw(body(['a', 'b', 'c']));
    const block = s.host.firstElementChild as HTMLElement;
    await s.draw(body(['c', 'a']));
    await s.draw(body(['d', 'a', 'c', 'b']));
    checks[`free:${tag}`] = orderOf(block, ':scope > ir-text');
    await s.end();
  }
  {
    const s = stage();
    const choose = (keys: string[]): ReactElement => h('ir-select', { field: 'f', name: 'f' }, ...keys.map(key => h('ir-option', { key, value: key, label: key })));
    await s.draw(choose(['a', 'b']));
    const select = s.host.firstElementChild as HTMLElement;
    await s.draw(choose(['b', 'c', 'a']));
    checks['selectOptions'] = [...select.querySelectorAll('option')].map(option => option.value).join(',');
    await s.end();
  }

  // ---- keyed: tabs ----
  {
    const s = stage();
    const tabs = (keys: string[], selected?: number): ReactElement =>
      h('ir-tabs', { label: 'Plan', selected }, ...keys.map(key => h('ir-disclosure', { key, summary: `Tab ${key}` }, h('div', null, text(`p${key}`, `Panel ${key}`)))));
    await s.draw(tabs(['a', 'b', 'c']));
    const block = s.host.firstElementChild as HTMLElement;
    const names = (): string => [...block.querySelectorAll('[role=tablist] button')].map(button => button.textContent).join(',');
    const panels = (): string => [...block.querySelectorAll('[role=tabpanel]')].map(panel => panel.textContent).join(',');
    const chosen = (): string => [...block.querySelectorAll('[role=tablist] button')].map(button => button.getAttribute('aria-selected')).join(',');
    checks['tabsStart'] = `${names()}|${panels()}|${chosen()}`;
    await s.draw(tabs(['a', 'c']));
    checks['tabsRemoved'] = `${names()}|${panels()}`;
    await s.draw(tabs(['d', 'c', 'a', 'e']));
    checks['tabsReordered'] = `${names()}|${panels()}`;
    await s.draw(tabs(['d', 'c', 'a', 'e'], 3));
    checks['tabsControlled'] = chosen();
    // Taking the chosen tab away leaves another one chosen, and a click is raised as change.
    await s.draw(tabs(['d', 'c', 'e']));
    checks['tabsChosenGone'] = chosen();
    const heard: unknown[] = [];
    block.addEventListener('change', event => heard.push((event as CustomEvent).detail));
    (block.querySelectorAll('[role=tablist] button')[2] as HTMLElement | undefined)?.click();
    await settle();
    checks['tabsChange'] = JSON.stringify(heard);
    checks['tabsClicked'] = chosen();
    checks['tabsSelectedAttr'] = block.getAttribute('selected');
    checks['tabsSourcesKept'] = block.querySelectorAll(':scope > ir-disclosure').length;
    await s.end();
  }

  // ---- a dialog with resettabs opens on the first tab each time, not the one chosen last (#142) ----
  {
    const s = stage();
    const dialog = (open: boolean): ReactElement =>
      h(
        'ir-dialog',
        { title: 'Plan', closelabel: 'Close', open: open ? 'true' : 'false', resettabs: 'true' },
        h('ir-tabs', { label: 'Parts' }, ...['a', 'b', 'c'].map(key => h('ir-disclosure', { key, summary: `Part ${key}` }, h('div', null, text(`d${key}`, `Part ${key} in full`))))),
      );
    await s.draw(dialog(true));
    const chosen = (): string => [...s.host.querySelectorAll('[role=tablist] button')].map(button => button.getAttribute('aria-selected')).join(',');
    (s.host.querySelectorAll('[role=tablist] button')[2] as HTMLElement | undefined)?.click();
    await settle();
    const picked = chosen();
    await s.draw(dialog(false));
    await s.draw(dialog(true));
    checks['dialogTabsFirst'] = `${picked}|${chosen()}`;
    await s.draw(dialog(false));
    await s.end();
  }

  // ---- stable: one wrapper child, whose own children the page changes freely ----
  const stable: readonly [string, Record<string, string>][] = [
    ['ir-disclosure', { summary: 'More' }],
    ['ir-dialog', { title: 'Hello', closelabel: 'Close' }],
    ['ir-drawer', { title: 'Hello', closelabel: 'Close' }],
    ['ir-popover', { label: 'Open' }],
    ['ir-menu', { label: 'Actions' }],
    ['ir-form', { label: 'Sign up' }],
    ['ir-field-group', { legend: 'Details' }],
    ['ir-figure', {}],
    ['ir-region', { kind: 'main' }],
  ];
  for (const [tag, attributes] of stable) {
    const s = stage();
    const inside = (keys: string[]): ReactElement => h(tag, attributes, h('div', { key: 'one' }, ...keys.map(key => text(key))));
    await s.draw(inside(['a', 'b', 'c']));
    const block = s.host.firstElementChild as HTMLElement;
    await s.draw(inside(['c', 'a']));
    await s.draw(inside(['d', 'a', 'c', 'b']));
    checks[`stable:${tag}`] = orderOf(block, 'ir-text');
    await s.end();
  }
  // A block drawn again with a new key, which is what a page does when it must change a stable block's own children.
  {
    const s = stage();
    const again = (key: string, keys: string[]): ReactElement => h('ir-region', { key, kind: 'main' }, ...keys.map(item => text(item)));
    await s.draw(again('one', ['a', 'b']));
    await s.draw(again('two', ['b', 'c', 'a']));
    checks['stableNewKey'] = orderOf(s.host, 'ir-text');
    await s.end();
  }
  // A child added to a stable block is not placed, and the block says so once.
  {
    const s = stage();
    const open = (extra: boolean): ReactElement => h('ir-region', { kind: 'main' }, h('div', { key: 'one' }, text('a')), extra ? text('late') : null);
    await s.draw(open(false));
    const before = warnings.length;
    await s.draw(open(true));
    await s.draw(open(false));
    await s.draw(open(true));
    checks['stableWarns'] = warnings.length - before === 1 && warnings.at(-1)?.includes('ir-region') === true;
    await s.end();
  }

  // ---- 2.6: a page that sets state from outside after the first draw ----
  {
    const s = stage();
    const fold = (open: boolean): ReactElement => h('ir-disclosure', { summary: 'More', open: String(open) }, h('div', null, text('a')));
    await s.draw(fold(false));
    const block = s.host.firstElementChild as HTMLElement;
    const details = block.querySelector('details') as HTMLDetailsElement;
    await s.draw(fold(true));
    const opened = details.open;
    await s.draw(fold(false));
    const closed = details.open;
    checks['disclosureControlled'] = `${opened},${closed}`;
    const heard: unknown[] = [];
    block.addEventListener('change', event => heard.push((event as CustomEvent).detail));
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    checks['disclosureChange'] = JSON.stringify(heard);
    checks['disclosureReflects'] = block.getAttribute('open');
    await s.end();
  }
  {
    const s = stage();
    const field = (value: string): ReactElement => h('ir-text-field', { label: 'Name', name: 'n', field: 'n', value });
    await s.draw(field('Ada'));
    const input = s.host.querySelector('input') as HTMLInputElement;
    await s.draw(field('Grace'));
    checks['fieldValueFollows'] = input.value;
    await s.end();
  }
  // ---- a tap step on one use (0029): React sets it, changes it, takes it away, and sets className beside it ----
  {
    const s = stage();
    const button = (tap: string | undefined, className: string): ReactElement => h('ir-button', { label: 'Go', tap, className });
    await s.draw(button('roomy', 'first'));
    const block = s.host.firstElementChild as HTMLElement;
    const tapOf = (): string => [...block.classList].filter(name => name.startsWith('ir-tap-')).join(',') || '-';
    const seen = [tapOf()];
    await s.draw(button('roomy', 'second'));
    seen.push(tapOf());
    await s.draw(button('compact', 'second'));
    seen.push(tapOf());
    await s.draw(button(undefined, 'second'));
    seen.push(tapOf());
    checks['tapFollowsReact'] = seen.join('|');
    await s.end();
  }
  // ---- controls and pictures (0048): React sets a new tab and takes it away, and a bare close symbol keeps its tone ----
  {
    const s = stage();
    const link = (opens: string | undefined): ReactElement => h('ir-outside-link', { label: 'Profile', href: 'https://example.com', icon: 'next', opens, newwindowlabel: 'opens in a new window' });
    await s.draw(link('new'));
    const anchor = (): string => {
      const found = s.host.querySelector('a');
      return `${found?.getAttribute('target') ?? '-'},${found?.getAttribute('rel') ?? '-'},${found?.textContent ?? ''}`;
    };
    const seen = [anchor()];
    await s.draw(link(undefined));
    seen.push(anchor());
    checks['newTabFollowsReact'] = seen.join('|');
    await s.draw(h('ir-close-button', { label: 'Close', emphasis: 'text', icontone: 'accent' }));
    const close = s.host.querySelector('ir-close-button button');
    checks['bareCloseInReact'] = `${close?.getAttribute('aria-label') ?? ''},${close?.querySelector('[data-ir-icon]')?.classList.contains('ir-icontone-accent') === true}`;
    await s.end();
  }

  console.warn = warn;
  globalThis.removeEventListener?.('error', onError);
  return { checks, errors, warnings };
}
