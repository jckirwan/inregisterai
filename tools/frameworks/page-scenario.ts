/**
 * A plain page, drawn by `ir-page` from a contract layer, with one slow call and one call that fails (#147), and a list whose
 * buttons open a dialog through an action written in the shorthand, `"@args.id"` (#137). It does not assert: two runners do.
 * `packages/web/test/dom/page-calls.dom.ts` runs it in a fake DOM for `bun test`, and `run.ts` runs it in a real browser.
 *
 * The calls answer when the scenario says so, not after a time, so both runners see the same steps.
 */
import { expandItems } from '../../packages/definition/src/shorthand.ts';
import { createContractLayer } from '../../packages/web/src/contract/layer.ts';
import { definePage } from '../../packages/web/src/render/page-element.ts';
import type { Report } from '../../apps/react-demo/test/scenario.ts';

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));

/** A promise and the means to end it. */
function later<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (error: Error) => void } {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const equals = (path: string, to: string): unknown => ({ $bind: path, via: 'equals', args: { to } });

/** The test page: written in the long form, as the loader gives it. */
const PAGE = {
  name: 'calls-page',
  level: 'page',
  kind: 'composition',
  route: '/calls',
  purpose: 'Test page.',
  frame: 'plain',
  data: { people: { call: 'people.list' }, notes: { call: 'notes.list' } },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'text', text: { text: 'Always here' } },
          // The composed breadcrumb and navbar (0055), drawn through the page as a framework draws any composition.
          {
            use: 'breadcrumb',
            text: { label: 'Trail' },
            slots: { items: ['/', '/atoms', '/calls'].map((to, index) => ({ use: 'link', props: { to }, text: { label: `Step ${index + 1}` } })) },
          },
          // The composed pagination and segmented (#174): mark-current marks the place, pick-one names the radio group.
          {
            use: 'pagination',
            props: { current: 2 },
            text: { label: 'Pages' },
            slots: { items: ['/a', '/b', '/c', '/d'].map((to, index) => ({ use: 'link', props: { to }, text: { label: ['Previous', '1', '2', 'Next'][index] ?? '' } })) },
          },
          {
            use: 'segmented',
            text: { label: 'Billing' },
            slots: { items: ['month', 'year'].map(value => ({ use: 'radio', props: { name: 'billing', value }, text: { label: value } })) },
          },
          {
            use: 'navbar',
            text: { label: 'Main', togglelabel: 'Menu' },
            slots: { brand: [{ use: 'text', text: { text: 'Brand' } }], links: [{ use: 'link', props: { to: '/' }, text: { label: 'Home' } }] },
          },
          { use: 'text-field', props: { name: 'note', field: 'note' }, text: { label: 'Note' } },
          { use: 'busy', when: equals('status.people', 'pending'), text: { label: 'Loading people' } },
          // Reads the call's data, so it is not drawn until the call answers: never a count with nothing in it.
          { use: 'text', text: { text: { $bind: 'data.people.length' } } },
          {
            use: 'button',
            each: { $bind: 'data.people' },
            as: 'person',
            text: { label: { $bind: 'person.name' } },
            // The dialog is opened by its handle on the overlay stack (0056); the action only remembers the item.
            on: { press: [{ action: 'view.open', args: { id: { $bind: 'person.id' } } }, { open: 'view' }] },
          },
          { use: 'busy', when: equals('status.notes', 'pending'), text: { label: 'Loading notes' } },
          { use: 'text', when: equals('status.notes', 'error'), text: { text: 'The notes could not be loaded.' } },
          { use: 'text', each: { $bind: 'data.notes' }, as: 'note', text: { text: { $bind: 'note' } } },
          {
            use: 'accordion',
            props: {
              sections: [
                { key: 'a', summary: 'Question a', body: 'Answer a' },
                { key: 'b', summary: 'Question b', body: 'Answer b' },
                { key: 'c', summary: 'Question c', body: 'Answer c' },
              ],
            },
          },
          // The composed tabs and sortable list (#174): select-one, roving-focus and reorder over atoms.
          {
            use: 'tabs',
            props: { tabs: ['a', 'b', 'c'].map(key => ({ key, label: `Tab ${key}` })), look: 'pill', labels: 'numbered' },
            text: { label: 'Plan' },
            slots: { panels: ['a', 'b', 'c'].map(key => ({ use: 'text', key, text: { text: `Panel ${key}` } })) },
          },
          {
            use: 'sortable-list',
            props: { entries: ['a', 'b', 'c'].map(key => ({ key, label: key })) },
            text: { label: 'Steps', moveuplabel: 'Move up', movedownlabel: 'Move down', positionlabel: 'Position', oflabel: 'of' },
          },
          {
            use: 'dialog',
            handle: 'view',
            props: { resettabs: true },
            text: { title: { $bind: 'state.view.item' }, closelabel: 'Close' },
            slots: {
              body: [
                { use: 'text', text: { text: { $bind: 'state.view.item' } } },
                // A dialog that resets its tabs opens on the first tab each time.
                { use: 'tabs', props: { tabs: ['x', 'y', 'z'].map(key => ({ key, label: `Part ${key}` })) }, text: { label: 'Parts' } },
              ],
            },
          },
        ],
      },
    },
  ],
};

/** The owner of the dialog's state, as its file is written: in the shorthand a page uses. */
const VIEW = {
  slices: { view: { purpose: 'Test.', shape: { type: 'object', properties: { item: { type: 'string' } }, required: ['item'] }, initial: { item: '' } } },
  actions: {
    'view.open': { purpose: 'Remembers the item to show.', takes: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }, sets: { 'view.item': '@args.id' } },
  },
};

export async function run(bundle: Readonly<Record<string, unknown>> & { readonly entries: Readonly<Record<string, unknown>> }): Promise<Report> {
  const checks: Record<string, unknown> = {};
  const errors: string[] = [];
  const warnings: string[] = [];
  const warn = console.warn;
  const error = console.error;
  console.warn = (...parts: unknown[]) => warnings.push(parts.map(String).join(' '));
  // The failed call is said on the console. That is wanted, so it is kept apart from real errors.
  const said: string[] = [];
  console.error = (...parts: unknown[]) => said.push(parts.map(String).join(' '));
  try {
    definePage();
    const people = later<unknown>();
    const notes = later<unknown>();
    const answers: Record<string, Promise<unknown>> = { 'people.list': people.promise, 'notes.list': notes.promise };
    const client = { call: (name: string) => answers[name] ?? Promise.reject(new Error(`no call ${name}`)) };
    const state = expandItems(VIEW.slices, 'state/view.json');
    const actions = expandItems(VIEW.actions, 'state/view.json');
    const person = { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } }, required: ['id', 'name'] };
    const calls = {
      'people.list': { purpose: 'x', returns: { type: 'array', items: person }, wait: 15_000 },
      'notes.list': { purpose: 'x', returns: { type: 'array', items: { type: 'string' } }, wait: 15_000 },
    };
    const definition = { ...bundle, entries: { ...bundle.entries, [PAGE.name]: PAGE }, contract: { calls, state, actions } };
    const layer = createContractLayer({ client: client as never, state: state as never, actions: actions as never, calls: calls as never, keepAs: 'page-scenario' });

    const host = document.createElement('ir-page') as HTMLElement & { definition: unknown; contract: unknown };
    host.definition = definition;
    host.contract = layer;
    host.setAttribute('page', PAGE.name);
    const statuses: string[] = [];
    host.addEventListener('ir-data', event => statuses.push(`${(event as CustomEvent<{ name: string; status: string }>).detail.name}:${(event as CustomEvent<{ status: string }>).detail.status}`));
    document.body.append(host);
    await settle();

    const busy = (): string[] => [...host.querySelectorAll('ir-busy')].map(item => item.getAttribute('label') ?? '');
    // The people's buttons: not the buttons of a set of tabs, nor the icon buttons of the sortable list and the dialog.
    const personButtons = (): Element[] => [...host.querySelectorAll('ir-button:not([iconframe])')].filter(item => item.closest('[role=tablist]') === null);
    const names = (): string[] => personButtons().map(item => item.getAttribute('label') ?? '');
    const failed = (): boolean => [...host.querySelectorAll('ir-text')].some(item => item.getAttribute('text') === 'The notes could not be loaded.');
    const always = host.querySelector('ir-text[text="Always here"]');
    const counts = (): string[] => [...host.querySelectorAll('ir-text')].map(item => item.getAttribute('text') ?? '').filter(text => /^\d+$/.test(text));
    const look = (): unknown => ({ busy: busy(), people: names(), counts: counts(), failed: failed() });

    checks['firstPaint'] = { always: always !== null, ...(look() as object) };
    checks['waitingFirst'] = host.dataset['irWaiting'] ?? '';
    const trail = host.querySelector('nav[aria-label="Trail"]');
    const trailLinks = [...(trail?.querySelectorAll('ir-link') ?? [])];
    const pageLinks = [...(host.querySelector('nav[aria-label="Pages"]')?.querySelectorAll('a') ?? [])];
    checks['pagination'] = {
      current: pageLinks.map(anchor => anchor.getAttribute('aria-current') ?? '-').join(','),
      chevrons: pageLinks.map(anchor => anchor.querySelector('[data-ir-chevron]')?.getAttribute('data-ir-chevron') ?? '-').join(','),
    };
    const segments = host.querySelector('[role="radiogroup"]');
    checks['segmented'] = { label: segments?.getAttribute('aria-label') ?? '', radios: segments?.querySelectorAll('input[type="radio"]').length ?? 0 };
    checks['breadcrumb'] = {
      list: trail?.querySelector('[role="list"]') !== null,
      current: trailLinks.map(link => link.querySelector('a')?.getAttribute('aria-current') ?? '-').join(','),
      separators: trailLinks.map(link => (link.nextElementSibling?.matches('[data-ir-separator]') === true ? 1 : 0)).join(','),
    };
    const links = host.querySelector('ir-region[data-ir-fold]');
    const toggle = host.querySelector('ir-button[data-ir-fold-toggle] button') as HTMLButtonElement | null;
    const fold = (): unknown => ({ fold: links?.getAttribute('data-ir-fold'), open: links?.hasAttribute('data-ir-open'), expanded: toggle?.getAttribute('aria-expanded'), controls: links !== null && toggle?.getAttribute('aria-controls') === links.id });
    checks['navbarClosed'] = fold();
    toggle?.click();
    await settle();
    checks['navbarOpened'] = fold();
    toggle?.click();
    await settle();
    checks['busyIsStatus'] = [...host.querySelectorAll('ir-busy')].every(item => item.querySelector('[role="status"]') !== null);

    const field = host.querySelector('input[name="note"]') as HTMLInputElement | null;
    field?.focus();

    notes.reject(new Error('The notes service is down.'));
    await settle();
    checks['afterFailure'] = look();

    people.resolve([
      { id: 'ada', name: 'Ada' },
      { id: 'grace', name: 'Grace' },
    ]);
    await settle();
    checks['afterAnswer'] = look();
    checks['waitingAfter'] = host.dataset['irWaiting'] ?? '';
    checks['sameAlways'] = always !== null && host.querySelector('ir-text[text="Always here"]') === always;
    checks['focusKept'] = field !== null && document.activeElement === field;

    const grace = personButtons()[1]?.querySelector('button');
    grace?.click();
    await settle();
    const dialog = host.querySelector('ir-overlay');
    checks['dialogTitle'] = dialog?.querySelector('ir-heading')?.getAttribute('text') ?? '';
    checks['dialogOpen'] = dialog?.querySelector('dialog')?.open === true;
    checks['storedItem'] = (layer.state.get()['view'] as { item?: unknown } | undefined)?.item;

    const parts = (): Element | null => dialog?.querySelector('[role=tablist]') ?? null;
    const chosenIn = (list: Element | null | undefined): string => [...(list?.querySelectorAll('[role=tab]') ?? [])].map(tab => tab.getAttribute('aria-selected')).join(',');
    (parts()?.querySelectorAll('[role=tab]')[2] as HTMLElement | undefined)?.click();
    await settle();
    const picked = chosenIn(parts());
    (dialog?.querySelector('ir-button[iconframe=square] button') as HTMLElement | null)?.click();
    await settle();
    const closed = dialog?.querySelector('dialog')?.open === false;
    grace?.click();
    await settle();
    checks['dialogTabsFirst'] = `${picked}|${closed}|${chosenIn(parts())}`;
    // Close it again: a modal dialog leaves the page behind it inert, and the checks below move focus there.
    (dialog?.querySelector('ir-button[iconframe=square] button') as HTMLElement | null)?.click();
    await settle();

    // The composed tabs: a named tab list, the arrow keys choose at once and focus follows, and the chosen panel alone shows.
    const plan = [...host.querySelectorAll('[role=tablist]')].find(list => dialog === null || !dialog.contains(list));
    const tabs = (): HTMLElement[] => [...(plan?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
    const panels = (): string => tabs().map(tab => (document.getElementById(tab.getAttribute('aria-controls') ?? '')?.hidden === false ? tab.textContent?.trim().slice(-1) : '-')).join('');
    const heard: unknown[] = [];
    plan?.closest('ir-stack')?.addEventListener('change', event => heard.push((event as CustomEvent).detail));
    tabs()[0]?.focus();
    tabs()[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    await settle();
    checks['tabs'] = {
      name: document.getElementById(plan?.getAttribute('aria-labelledby') ?? '')?.textContent?.trim(),
      chosen: chosenIn(plan),
      focus: tabs().indexOf(document.activeElement as HTMLElement),
      panels: panels(),
      heard,
      numbered: plan?.className.includes('ir-tabs-numbered') === true,
    };

    // The composed sortable list: a move keeps focus on the button used, says the new place, and the list keeps its own order.
    const steps = host.querySelector('ir-list[role=list][aria-labelledby]');
    const items = (): string => [...(steps?.querySelectorAll(':scope > [role=listitem] ir-text') ?? [])].map(item => item.getAttribute('text')).join(',');
    const moves = (): HTMLElement[] => [...(steps?.querySelectorAll<HTMLElement>('ir-button[move]') ?? [])];
    const moved: unknown[] = [];
    steps?.addEventListener('reorder', event => moved.push((event as CustomEvent).detail));
    const down = moves()[1]?.querySelector('button');
    down?.focus();
    down?.click();
    await settle();
    checks['sortable'] = {
      items: items(),
      inert: moves().map(one => (one.hasAttribute('inert') ? '-' : one.getAttribute('move')?.charAt(0))).join(''),
      focus: (document.activeElement as HTMLElement | null)?.closest('ir-button')?.getAttribute('label') ?? '',
      spoken: steps?.closest('ir-stack')?.querySelector('ir-announce')?.getAttribute('text') ?? '',
      moved,
    };

    const sections = [...host.querySelectorAll('details')];
    const groups = sections.map(item => item.getAttribute('name') ?? '');
    checks['accordionJoins'] = groups.length === 3 && new Set(groups).size === 1 && groups[0] !== '';
    // Opening one closes the other: the browser's own exclusive details, with no script.
    sections[0]?.setAttribute('open', '');
    sections[1]?.setAttribute('open', '');
    await settle();
    checks['accordionOpensOne'] = sections.filter(item => item.open).map(item => item.querySelector('summary')?.textContent?.trim().slice(-1)).join(',');

    if (statuses.join(',') !== 'notes:error,people:ready') errors.push(`ir-data said ${statuses.join(',')}`);
    if (!said.some(line => line.includes('"notes.list"') && line.includes('The notes service is down.'))) errors.push(`the failed call was not said on the console: ${said.join(' | ')}`);
    for (const line of said) if (!line.includes('"notes.list"')) errors.push(line);
    layer.close();
    host.remove();
  } catch (thrown) {
    errors.push(String(thrown));
  } finally {
    console.warn = warn;
    console.error = error;
  }
  // The layer is given no plan here on purpose, so it says so once.
  return { checks, errors, warnings: warnings.filter(line => !line.includes('given no plan')) };
}
