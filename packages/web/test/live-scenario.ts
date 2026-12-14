/**
 * One live, keyed runtime (0053, answers 5 and 8). The same page is hosted three ways: by `ir-page` in plain HTML, by a React 19
 * component and by a Vue 3 component, each of which hands the page new data and draws it again in its own way. A person types
 * into fields while the values beside them change, while a keyed list reorders and loses an item, while a composite is given
 * new settings, and while the language changes.
 *
 * It does not assert: two runners do. `dom/live-runtime.dom.ts` runs it in a fake DOM for `bun test`, and
 * `tools/frameworks/run.ts` runs it in a real browser (issue 184), where focus and moving a node behave as a person's browser does.
 */
import { createElement, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { createApp, h, ref, watch } from 'vue';
import { drawPage } from '../src/render/render-page.ts';
import { definePage } from '../src/render/page-element.ts';
import { useDefinition } from '../src/defaults.ts';

export { LIVE_EXPECTED, LIVE_HOSTS } from './live-expected.ts';


interface Item {
  readonly id: string;
  readonly label: string;
}
interface Box {
  readonly count: number;
  readonly open: boolean;
  readonly items: readonly Item[];
  readonly people: readonly { id: string; name: string; role: string }[];
}

/** The test page, in the long form. Every value that changes comes from `data.box`, which each host hands in. */
const page = {
  name: 'live-page',
  level: 'page',
  kind: 'composition',
  route: '/live',
  purpose: 'Test page.',
  frame: 'plain',
  data: { box: { call: 'box.get' } },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'text-field', props: { name: 'note' }, text: { label: { $word: 'live.note' } } },
          { use: 'text', props: { tone: 'muted' }, text: { text: { $bind: 'data.box.count' } } },
          {
            use: 'stack',
            when: { $bind: 'data.box.open' },
            slots: {
              items: [
                { use: 'text-field', props: { name: 'inner' }, text: { label: { $word: 'live.note' } } },
                { use: 'text', text: { text: { $bind: 'data.box.count' } } },
              ],
            },
          },
          {
            use: 'stack',
            each: { $bind: 'data.box.items' },
            as: 'item',
            key: { $bind: 'item.id' },
            slots: {
              items: [
                { use: 'text-field', props: { name: { $bind: 'item.id' } }, text: { label: { $bind: 'item.label' } } },
                { use: 'text', text: { text: { $bind: 'item.label' } } },
              ],
            },
          },
          {
            use: 'team-list',
            props: { people: { $bind: 'data.box.people' } },
            text: { title: { $word: 'live.note' }, inviteLabel: { $word: 'live.note' }, inviteButton: { $word: 'live.note' } },
          },
        ],
      },
    },
  ],
};
const item = (id: string): Item => ({ id, label: `Item ${id}` });
const ada = { id: 'ada', name: 'Ada', role: 'owner' };
const bo = { id: 'bo', name: 'Bo', role: 'editor' };
const start: Box = { count: 1, open: true, items: [item('a'), item('b'), item('c')], people: [ada] };

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 30));

/** A host draws the page, and hands it new data or a new language in its own way. */
interface Host {
  readonly root: HTMLElement;
  give(box: Box): Promise<void>;
  speak(language: string): Promise<void>;
  end(): void;
}

function plainHost(definition: unknown): Host {
  definePage();
  const element = document.createElement('ir-page') as HTMLElement & { definition: unknown; data: unknown };
  element.definition = definition;
  element.data = { box: start };
  element.setAttribute('page', page.name);
  element.setAttribute('lang', 'en');
  document.body.append(element);
  return {
    root: element,
    async give(box) {
      element.data = { box };
      await settle();
    },
    async speak(language) {
      element.setAttribute('lang', language);
      await settle();
    },
    end: () => element.remove(),
  };
}

function reactHost(definition: unknown): Host {
  const element = document.createElement('div');
  document.body.append(element);
  const root = createRoot(element);
  let box = start;
  let language = 'en';
  // The plainest React host: it draws the page again whenever what it hands in changes.
  const Page = (props: { box: Box; language: string }) => {
    const target = useRef<HTMLDivElement>(null);
    useEffect(() => {
      if (target.current !== null) drawPage(target.current, { definition: definition as never, page: page.name, language: props.language, data: { box: props.box } });
    }, [props.box, props.language]);
    return createElement('div', { ref: target });
  };
  const render = async (): Promise<void> => {
    root.render(createElement(Page, { box, language }));
    await settle();
  };
  return {
    root: element,
    async give(next) {
      box = next;
      await render();
    },
    async speak(next) {
      language = next;
      await render();
    },
    end: () => root.unmount(),
    ...{ first: render },
  } as Host & { first: () => Promise<void> };
}

function vueHost(definition: unknown): Host {
  const element = document.createElement('div');
  document.body.append(element);
  const box = ref<Box>(start);
  const language = ref('en');
  const app = createApp({
    setup() {
      const target = ref<HTMLElement | null>(null);
      // The plainest Vue host: it draws the page again whenever what it hands in changes.
      watch(
        [target, box, language],
        () => {
          if (target.value !== null) drawPage(target.value, { definition: definition as never, page: page.name, language: language.value, data: { box: box.value } });
        },
        { flush: 'post' },
      );
      return () => h('div', { ref: target });
    },
  });
  app.mount(element);
  return {
    root: element,
    async give(next) {
      box.value = next;
      await settle();
    },
    async speak(next) {
      language.value = next;
      await settle();
    },
    end: () => app.unmount(),
  };
}

const field = (root: HTMLElement, name: string): HTMLInputElement | null => root.querySelector(`input[name="${name}"]`);
const type = (input: HTMLInputElement | null, words: string): void => {
  input?.focus();
  if (input !== null) input.value = words;
};
/** The element that holds each list item, by its key, read from the field inside it. */
const itemHolders = (root: HTMLElement): Map<string, Element> => {
  const found = new Map<string, Element>();
  for (const id of ['a', 'b', 'c']) {
    const holder = field(root, id)?.closest('ir-stack');
    if (holder !== null && holder !== undefined) found.set(id, holder);
  }
  return found;
};
const order = (root: HTMLElement): string => [...root.querySelectorAll('input')].map(input => input.name).filter(name => name.length === 1).join(',');

async function scenario(host: Host): Promise<Record<string, unknown>> {
  const root = host.root;
  const seen: Record<string, unknown> = {};

  // A value beside a field changes.
  const note = field(root, 'note');
  type(note, 'typed note');
  await host.give({ ...start, count: 2 });
  const beside = [...root.querySelectorAll('ir-text')].map(text => text.getAttribute('text'));
  seen['beside'] = { same: field(root, 'note') === note, focused: document.activeElement === note, typed: note?.value, shown: beside.includes('2') };

  // A field inside a part shown by `when`, while a value inside the same part changes.
  const inner = field(root, 'inner');
  type(inner, 'typed inner');
  await host.give({ ...start, count: 3 });
  seen['when'] = { same: field(root, 'inner') === inner, focused: document.activeElement === inner, typed: inner?.value, noteKept: note?.value };

  // A keyed list reorders: no item is made again, and the focused one keeps its words.
  const before = itemHolders(root);
  const b = field(root, 'b');
  type(b, 'typed b');
  await host.give({ ...start, count: 3, items: [item('c'), item('a'), item('b')] });
  const after = itemHolders(root);
  seen['reorder'] = {
    order: order(root),
    sameItems: ['a', 'b', 'c'].every(id => before.get(id) !== undefined && before.get(id) === after.get(id)),
    focused: document.activeElement === b,
    typed: b?.value,
  };

  // An item goes. The others stay, with what was typed into them.
  const c = field(root, 'c');
  type(c, 'typed c');
  await host.give({ ...start, count: 3, items: [item('c'), item('b')] });
  const left = itemHolders(root);
  seen['remove'] = {
    order: order(root),
    sameItems: left.get('b') === after.get('b') && left.get('c') === after.get('c'),
    gone: left.has('a') === false,
    focused: document.activeElement === c,
    typed: [b?.value, c?.value],
  };

  // A composite is given a new setting: its own field stays.
  const email = field(root, 'email');
  type(email, 'ada@example.com');
  await host.give({ ...start, count: 3, items: [item('c'), item('b')], people: [ada, bo] });
  seen['composite'] = {
    same: field(root, 'email') === email,
    focused: document.activeElement === email,
    typed: email?.value,
    rows: root.querySelectorAll('ir-badge').length,
  };

  // The language changes. Nothing is drawn again from the top: the words change in place.
  await host.speak('fr');
  seen['language'] = {
    same: field(root, 'email') === email && field(root, 'note') === note,
    focused: document.activeElement === email,
    typed: [note?.value, email?.value],
    lang: root.querySelector('[lang]')?.getAttribute('lang') ?? root.getAttribute('lang'),
    label: root.querySelector('ir-text-field[name="note"]')?.getAttribute('label'),
  };
  host.end();
  return seen;
}

/** Runs the steps under each host in turn, on the bundle given, and gives what each saw, with anything said on the console. */
export async function run(bundle: Readonly<Record<string, unknown>> & { readonly entries: Readonly<Record<string, unknown>> }): Promise<Record<string, unknown> & { errors: string[] }> {
  const words = (bundle['words'] ?? {}) as Record<string, Record<string, unknown>>;
  const definition = {
    ...bundle,
    entries: { ...bundle.entries, [page.name]: page },
    words: Object.fromEntries(Object.entries(words).map(([language, list]) => [language, { ...list, 'live.note': `Note (${language})` }])),
  };
  useDefinition(definition as never);
  const errors: string[] = [];
  const error = console.error;
  console.error = (...parts: unknown[]) => errors.push(parts.map(String).join(' '));
  const report: Record<string, unknown> = {};
  try {
    const plain = plainHost(definition);
    await settle();
    report['plain'] = await scenario(plain);
    const react = reactHost(definition) as Host & { first: () => Promise<void> };
    await react.first();
    report['react'] = await scenario(react);
    const vue = vueHost(definition);
    await settle();
    report['vue'] = await scenario(vue);
  } catch (thrown) {
    errors.push(String(thrown instanceof Error ? thrown.stack : thrown));
  } finally {
    console.error = error;
  }
  return { ...report, errors };
}
