import { describe, expect, test } from 'bun:test';
import { openByHandle, windowsIn, type JsonFiles } from '../src/open-by-handle.ts';

/** A small definition written the old way: a dialog opened by a shared value, and a drawer whose open action sets more. */
function sample(): JsonFiles {
  const dialogCard = { name: 'dialog', kind: 'composition', composition: [{ overlay: { handle: 'window' } }] };
  const drawerCard = { name: 'drawer', kind: 'composition', composition: [{ overlay: { handle: 'window' } }] };
  const twoRoots = { name: 'two', kind: 'composition', composition: [{ overlay: {} }, { text: {} }] };
  const page = {
    name: 'home',
    composition: [
      { button: { label: '#open', 'on press': 'ui.openDialog' } },
      {
        dialog: {
          open: '@state.ui.dialogOpen',
          title: '#title',
          'on close': 'ui.closeDialog',
          footer: [{ button: { label: '#done', 'on press': 'ui.closeDialog' } }],
        },
      },
      { button: { label: '#menu', 'on press': { 'ui.openDrawer': { from: 'menu' } } } },
      { drawer: { open: '@state.ui.drawerOpen', handle: 'side', 'on close': 'ui.closeDrawer', children: [] } },
      { text: { text: '@state.ui.count' } },
      { dialog: { open: true, title: '#odd' } },
    ],
  };
  const state = {
    slices: { ui: { shape: { dialogOpen: 'boolean', drawerOpen: 'boolean', from: 'string', count: 'number' }, initial: { dialogOpen: false, drawerOpen: false, from: '', count: 0 } } },
    actions: {
      'ui.openDialog': { sets: { 'ui.dialogOpen': true } },
      'ui.closeDialog': { sets: { 'ui.dialogOpen': false } },
      'ui.openDrawer': { takes: { from: 'string' }, sets: { 'ui.drawerOpen': true, 'ui.from': '@args.from' } },
      'ui.closeDrawer': { sets: { 'ui.drawerOpen': false } },
    },
  };
  return new Map<string, unknown>([
    ['blocks/dialog.json', dialogCard],
    ['blocks/drawer.json', drawerCard],
    ['compositions/two.json', twoRoots],
    ['pages/home.json', page],
    ['state/ui.json', state],
  ]);
}

describe('the codemod for record 0056: a window is opened by its handle', () => {
  test('a composition whose root is one overlay is a window; one with two roots is not', () => {
    expect([...windowsIn(sample())].sort()).toEqual(['dialog', 'drawer', 'overlay']);
  });

  const result = openByHandle(sample());
  const page = result.changed.get('pages/home.json') as { composition: Record<string, Record<string, unknown>>[] };
  const state = result.changed.get('state/ui.json') as { slices: { ui: { shape: Record<string, string>; initial: Record<string, unknown> } }; actions: Record<string, { sets: Record<string, unknown> }> };

  test('the window loses open and on close, and keeps its handle or takes one from the value', () => {
    expect(page.composition[1]?.['dialog']).toEqual({ title: '#title', footer: [{ button: { label: '#done', 'on press': { close: 'dialog' } } }], handle: 'dialog' });
    expect(page.composition[3]?.['drawer']).toEqual({ children: [], handle: 'side' });
  });

  test('an action that only opened or closed it becomes an open or close step', () => {
    expect(page.composition[0]?.['button']?.['on press']).toEqual({ open: 'dialog' });
  });

  test('an action that sets more stays, with the open step after it, and stops setting the value', () => {
    expect(page.composition[2]?.['button']?.['on press']).toEqual([{ 'ui.openDrawer': { from: 'menu' } }, { open: 'side' }]);
    expect(state.actions['ui.openDrawer']?.sets).toEqual({ 'ui.from': '@args.from' });
  });

  test('values nothing reads leave their slice, and actions that set only them leave the state file', () => {
    expect(Object.keys(state.slices.ui.shape)).toEqual(['from', 'count']);
    expect(Object.keys(state.slices.ui.initial)).toEqual(['from', 'count']);
    expect(Object.keys(state.actions).sort()).toEqual(['ui.openDrawer']);
  });

  test('an open that is not one shared value is left alone, with the reason', () => {
    expect(page.composition[5]?.['dialog']).toEqual({ open: true, title: '#odd' });
    expect(result.left).toEqual([expect.stringContaining('pages/home.json: "dialog" has open true, which is not one shared value') as unknown as string]);
    expect(result.moved).toHaveLength(2);
  });

  test('the files given are not changed, and a definition with nothing to move changes nothing', () => {
    const given = sample();
    openByHandle(given);
    expect((given.get('pages/home.json') as { composition: Record<string, Record<string, unknown>>[] }).composition[1]?.['dialog']?.['open']).toBe('@state.ui.dialogOpen');
    const again = openByHandle(new Map([...given].map(([file, content]) => [file, result.changed.get(file) ?? content])));
    expect(again.moved).toEqual([]);
  });
});
