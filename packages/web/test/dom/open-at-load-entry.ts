/** The page `open-at-load.test.ts` loads in a browser: a tooltip and a panel that the page binds open from the start. */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const beside = (handle: string) => ({ 'anchor-position': { anchor: `@handle.${handle}`, active: true } });

const written = {
  name: 't-page',
  level: 'page',
  kind: 'composition',
  route: '/t',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { row: { fit: true, handle: 'thing', children: [{ button: { label: 'Thing' } }] } },
    { card: { emphasis: 'tip', handle: 'note', behaviours: [{ 'hover-tip': { open: true, trigger: '@handle.thing' } }, beside('thing')], children: [{ text: { text: 'A note' } }] } },
    { row: { fit: true, handle: 'other', children: [{ button: { label: 'Other' } }] } },
    { card: { emphasis: 'overlay', handle: 'panel', behaviours: [beside('other')], children: [{ text: { text: 'A panel' } }] } },
    { card: { behaviours: [{ 'dialog-role': { alert: true, title: '@handle.question', describedby: '@handle.more' } }], children: [{ text: { handle: 'question', text: 'Stay signed in?' } }, { text: { handle: 'more', text: 'You are signed out otherwise.' } }] } },
  ],
};

const problems: string[] = [];
const page = expandCardComposition(written as never, bundle.entries as never, problems) as never;
const definition = { ...bundle, entries: { ...bundle.entries, 't-page': page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: 't-page' });
Reflect.set(window, 'problems', problems);
document.body.dataset.ready = 'true';
