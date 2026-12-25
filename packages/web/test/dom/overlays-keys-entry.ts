/**
 * The page `overlays-keys.test.ts` loads in Chromium: a drawer of controls, a dialog asked for over it, and a command menu
 * made of a field, a list of choices in groups and the behaviours.
 */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { overlayStack } from '../../src/contract/overlays.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const option = (value: string, label: string) => ({ option: { value, label } });
const radio = (value: string) => ({ radio: { name: 'theme', value, label: value, look: 'card', content: [{ text: { text: `picture of ${value}` } }] } });

const commands = {
  name: 't-commands',
  level: 'block',
  kind: 'composition',
  purpose: 'A command menu.',
  local: { typed: { shape: 'string', start: '' }, more: { shape: 'boolean', start: false } },
  events: { pick: { value: 'string' } },
  composition: [
    {
      stack: {
        gap: 2,
        children: [
          {
            'text-field': {
              name: 'command',
              kind: 'search',
              label: 'Command',
              handle: 'field',
              'on value': { set: { 'local.typed': '@event.value' } },
              behaviours: [{ 'live-value': {} }],
            },
          },
          { button: { label: 'More', 'on press': { set: { 'local.more': true } } } },
          {
            stack: {
              look: 'menu',
              gap: 0,
              handle: 'list',
              behaviours: [{ filter: { typed: '@local.typed' } }, { 'active-descendant': { field: '@handle.field', open: true, stays: true } }],
              'on take': { raise: { pick: { value: '@event.value' } } },
              children: [
                { 'option-group': { label: 'Places', options: [{ option: { value: 'theme:darker', label: 'Darker', when: '@local.more' } }, option('/tasks', 'Tasks'), option('/apps', 'Apps')] } },
                { 'option-group': { label: 'Look', options: [option('theme:dark', 'Dark')] } },
              ],
            },
          },
        ],
      },
    },
  ],
};

const written = {
  name: 't-page',
  level: 'page',
  kind: 'composition',
  route: '/t',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { button: { label: 'Open menu', 'on press': { open: 'menu' } } },
    { button: { label: 'Open search', behaviours: [{ shortcut: { keys: 'Mod+K' } }], 'on press': { open: 'search' } } },
    { 'text-field': { name: 'other', label: 'Other' } },
    {
      drawer: {
        handle: 'menu',
        title: 'Menu',
        closelabel: 'Close menu',
        body: [radio('light'), radio('dark'), { slider: { name: 'size', label: 'Size', min: 0, max: 100, value: 10 } }, { button: { label: 'Sign out', 'on press': { open: 'confirm' } } }],
      },
    },
    { dialog: { handle: 'confirm', stacking: true, title: 'Sign out?', closelabel: 'Keep me in', body: [{ text: { text: 'Words' } }] } },
    { dialog: { handle: 'search', title: 'Search', closelabel: 'Close search', body: [{ 't-commands': { 'on pick': { raise: 'picked' } } }] } },
  ],
};

const problems: string[] = [];
const cards = { ...bundle.entries } as Record<string, never>;
const made = expandCardComposition(commands as never, cards as never, problems) as never;
const page = expandCardComposition(written as never, { ...cards, 't-commands': made } as never, problems) as never;
const definition = { ...bundle, entries: { ...bundle.entries, 't-commands': made, 't-page': page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
const picked: string[] = [];
target.addEventListener('pick', event => picked.push((event as CustomEvent<{ value: string }>).detail.value), true);
target.addEventListener('take', event => picked.push((event as CustomEvent<{ value: string }>).detail.value), true);
drawPage(target, { definition: definition as never, page: 't-page' });
const stack = overlayStack();
Reflect.set(window, 'test', {
  stack,
  picked,
  problems,
  /** Code closes an overlay by its handle and moves at once, as a site's own router would. */
  closeAndMove: (handle: string, to: string) => {
    stack.close(handle);
    history.pushState(null, '', to);
  },
});
document.body.dataset.ready = 'true';
