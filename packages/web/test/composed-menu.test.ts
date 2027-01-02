import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Seen = Record<string, any> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composed-menu.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('the menu is a composition of a button, a card and a stack with the menu look (0053, 0055)', () => {
  test('its card has no code, keeps its tap, its label and its items, and says nothing on the console', () => {
    const card = SAMPLE.entries['menu'];
    expect([card?.kind, card?.level, card?.targets, card?.slots]).toEqual(['composition', 'block', undefined, ['items']]);
    expect(Object.keys((card?.props as { properties?: object } | undefined)?.properties ?? {})).toEqual(['focuslist', 'field', 'tap', 'itempadding', 'panelwidth', 'keepopen', 'align', 'side', 'badgecount', 'badgetone', 'hover', 'openonfocus', 'ticks', 'alignoffset', 'edgepadding', 'openonhover']);
    expect(card?.text?.['label']?.required).toBe(true);
    expect(seen['drawn']).toMatchObject({ list: true, coded: 0 });
    expect(seen.errors).toEqual([]);
  });

  test('closed, the button says it opens a menu, collapsed, and the list is hidden and named by the button', () => {
    expect(seen['closed']).toMatchObject({ hidden: true, haspopup: 'menu', expanded: 'false', labelled: true });
    expect(seen['closed']['tap']).toContain('ir-tap-roomy');
  });

  test('a press opens it: every item is a menu item, one stop for Tab, and focus is on the first', () => {
    expect(seen['open']).toMatchObject({ hidden: false, expanded: 'true', roles: ['menuitem', 'menuitem', 'menuitem'], tabindex: [0, -1, -1], first: 'Edit' });
  });

  test('the arrow keys, Home, End and typing move between items, and wrap round', () => {
    expect(seen['walk']).toEqual(['Duplicate', 'Delete', 'Edit', 'Delete', 'Edit', 'Delete', 'Delete', 'Duplicate']);
  });

  test('Escape closes it and puts focus back on the button', () => {
    expect(seen['escape']).toEqual({ hidden: true, focusBack: true });
  });

  test('the Down arrow on the button opens it at the first item, the Up arrow at the last', () => {
    expect(seen['downOpens']).toEqual({ hidden: false, at: 'Edit' });
    expect(seen['upOpens']).toEqual({ hidden: false, at: 'Delete' });
  });

  test('Tab closes it and carries on', () => {
    expect(seen['tabCloses']).toEqual({ hidden: true });
  });

  test('pressing an item does its action, closes the menu and puts focus back on the button', () => {
    expect(seen['afterPress']).toEqual({ hidden: true, pressed: ['Duplicate'], focusBack: true });
  });

  test('its items are drawn as rows of a list, from brand settings, with no gap between them', () => {
    const rows = seen['open']['rows'] as string[];
    // One class draws the rows (#530). What it draws is measured in styles-as-classes.test.ts.
    for (const name of ['ir:max-h-(--list-height-max)', 'ir:ir-menu-rows', 'ir:[&_button]:ir-focus-inset']) expect(rows).toContain(name);
    expect(rows.filter(name => /^ir-gap-[1-9]/.test(name))).toEqual([]);
  });
});
