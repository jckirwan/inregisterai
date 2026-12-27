import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Seen = Record<string, any> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composed-choices.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('menus and choices are compositions of atoms and behaviours (#227, 0053)', () => {
  test('the new parts have no code of their own, and nothing is said on the console', () => {
    for (const name of ['listbox-select', 'menubar', 'toggle-group', 'nav-disclosure']) {
      const card = SAMPLE.entries[name];
      expect([name, card?.kind, card?.level, card?.targets]).toEqual([name, 'composition', 'block', undefined]);
    }
    for (const name of ['pick-option', 'menubar-role', 'press-one']) expect(SAMPLE.behaviours?.[name]?.targets?.['web']).toContain(`behaviours/${name}.ts`);
    expect(seen.errors).toEqual([]);
  });

  test('a menu tells each item what it is: an action, a box that ticks, a radio, or the button of a submenu; a group and a divider are not items', () => {
    expect(seen['kinds']).toEqual({
      roles: ['menuitem:Profile', 'menuitem:Billing', 'menuitemcheckbox:Status bar', 'menuitemradio:Top', 'menuitemradio:Bottom', 'menuitem:More tools'],
      group: 'group',
      separator: 'separator',
      first: 'Profile',
    });
  });

  test('the arrow keys pass over the group title and the divider, and see into the group', () => {
    expect(seen['kindsWalk']).toEqual(['Billing', 'Status bar', 'Top', 'Bottom', 'More tools', 'Profile']);
  });

  test('Enter ticks a box, as Space does, and keeps the menu open', () => {
    expect(seen['tick']).toEqual({ on: 'Status bar', checked: true, open: true });
  });

  test('picking a radio closes the menu, the one already picked too; keepopen keeps it, and a box always does', () => {
    expect(seen['pickRadio']).toEqual({ closed: true, checked: true, back: true });
    expect(seen['pickAgain']).toEqual({ closed: true, checked: true, back: true });
    expect(seen['pickKept']).toEqual({ closed: false, checked: true, back: false });
    expect(seen['tickClick']).toEqual({ closed: false });
  });

  test('Right on a submenu button opens it beside at its first item; Left puts it away and goes back, keeping the menu open', () => {
    expect(seen['submenu']).toEqual({ button: 'More tools', haspopup: 'menu', opened: 'true', at: 'Save page' });
    expect(seen['submenuBack']).toEqual({ closed: true, at: 'More tools', outerOpen: true });
  });

  test('a menubar is named, its buttons are menu items, and it is one stop for Tab', () => {
    expect(seen['menubar']).toEqual({ name: 'Editor', roles: ['menuitem', 'menuitem'], tabindex: [0, -1] });
  });

  test('in a menubar Left and Right move and wrap, Down opens, and an open menu is carried across', () => {
    expect(seen['menubarKeys']).toEqual({ moved: 'Edit', wrapped: 'File', inFile: 'New tab', carried: 'Undo', editOpen: 'true', fileOpen: 'false', tabindex: [-1, 0] });
  });

  test('the select the page draws: its button is a combobox named by the label, showing the chosen words, opening a listbox', () => {
    expect(seen['select']).toEqual({ role: 'combobox', haspopup: 'listbox', expanded: 'false', name: 'Fruit', listName: 'Fruit', shows: 'Banana', hidden: true });
  });

  test('with its label inside, the label rests until something is picked and then rises', () => {
    expect(seen['inside']).toEqual({ resting: 'label-resting', raised: 'label-raised', above: 'none' });
  });

  test('it opens at the chosen option, marked and ticked', () => {
    expect(seen['selectOpen']).toEqual({ expanded: 'true', at: 'Banana', selected: ['false', 'true', 'false'], ticked: [false, true, false], shown: [true, true, true] });
  });

  test('the arrows and a letter move; Space picks, closes, goes back to the button and says it changed', () => {
    expect(seen['selectPick']).toEqual({ down: 'Blueberry', typed: 'Banana', shows: 'Blueberry', closed: true, back: true, selected: ['false', 'false', 'true'], changes: [{ action: 'fruit', value: 'blueberry' }] });
  });

  test('options in named groups are one list: the arrows and a letter cross them, and titles and dividers are no option', () => {
    expect(seen['grouped']).toEqual({
      options: ['pie', 'stew', 'tart', 'fool'],
      groups: ['Mains', 'Sweets'],
      quiet: ['none', 'none'],
      opened: 'pie',
      walked: ['stew', 'tart', 'fool', 'pie'],
      lettered: 'tart',
      shows: 'tart',
      selected: ['false', 'false', 'true', 'false'],
    });
  });

  test('a toggle group is a named group of buttons, each its own Tab stop, with at most one pressed', () => {
    expect(seen['toggles']).toEqual({ role: 'group', name: 'Alignment', pressed: ['true', 'false', 'false'], tabindex: [0, 0, 0] });
    expect(seen['togglesPress']).toEqual({
      afterThird: ['false', 'false', 'true'],
      afterAgain: ['false', 'false', 'false'],
      changes: [
        { action: 'align', key: '3', index: 3 },
        { action: 'align', key: '', index: 0 },
      ],
    });
  });

  test('a navigation disclosure shows a list of links with no menu roles; Escape closes it and goes back to its button', () => {
    expect(seen['nav']).toEqual({ expanded: 'true', haspopup: null, shown: true, list: 'list', items: 2, menus: 0 });
    expect(seen['navEscape']).toEqual({ hidden: true, back: true });
  });

  test('the select button draws one arrow, and a pressed toggle shows its tick unless it says mark none', () => {
    expect(seen['arrows']).toEqual({ select: 1 });
    expect(seen['ticks']).toEqual({ plain: 0, left: 1, plainPressed: 'true' });
  });

  test('a behaviour read given a shared word is handed its words in the page language', () => {
    expect(seen['worded']).toBe('Choisir');
  });
});
