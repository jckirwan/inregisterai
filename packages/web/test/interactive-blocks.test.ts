import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

/** What the DOM script saw. Each part is checked below. */
type Seen = Record<string, Record<string, unknown>>;

let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'interactive-blocks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('the cards of the interactive blocks', () => {
  const card = (name: string) => SAMPLE.entries[name];

  test('each is on the shared list at the level it was planned for', () => {
    const levels = ['popover', 'menu', 'drawer', 'tabs', 'combobox', 'navbar', 'sidebar'].map(name => [name, card(name)?.level, card(name)?.kind]);
    expect(levels).toEqual([
      ['popover', 'molecule', 'coded'],
      ['menu', 'molecule', 'coded'],
      ['drawer', 'molecule', 'coded'],
      ['tabs', 'molecule', 'coded'],
      ['combobox', 'molecule', 'coded'],
      ['navbar', 'organism', 'coded'],
      ['sidebar', 'organism', 'coded'],
    ]);
  });

  test('the words a screen reader needs are required text slots', () => {
    const needed: Readonly<Record<string, readonly string[]>> = {
      popover: ['label'],
      menu: ['label'],
      drawer: ['title', 'closelabel'],
      tabs: ['label'],
      combobox: ['label'],
      navbar: ['label', 'togglelabel'],
      sidebar: ['label', 'togglelabel'],
    };
    for (const [name, slots] of Object.entries(needed)) {
      for (const slot of slots) expect({ name, slot, required: card(name)?.text?.[slot]?.required }).toEqual({ name, slot, required: true });
    }
  });

  test('they say what they are made from', () => {
    expect(card('popover')?.madeFrom).toEqual(['button']);
    expect(card('menu')?.madeFrom).toEqual(['button']);
    expect(card('drawer')?.madeFrom).toEqual(['heading', 'close-button', 'icon']);
    expect(card('drawer')?.builtOn).toBe('dialog');
    expect(card('tabs')?.madeFrom).toEqual(['button', 'disclosure']);
    expect(card('combobox')?.madeFrom).toEqual(['text-field', 'option']);
    expect(card('navbar')?.madeFrom).toEqual(['region', 'row', 'icon-button']);
    expect(card('sidebar')?.madeFrom).toEqual(['region', 'list', 'icon-button', 'heading', 'link']);
  });

  test('the slots are the ones the blocks read', () => {
    expect(card('popover')?.slots).toEqual(['body']);
    expect(card('menu')?.slots).toEqual(['items']);
    expect(card('tabs')?.slots).toEqual(['items']);
    expect(card('combobox')?.slots).toEqual(['options']);
    expect(card('navbar')?.slots).toEqual(['brand', 'links', 'actions']);
    expect(card('sidebar')?.slots).toEqual(['groups']);
  });

  test('the combobox is a field: it takes a name, a field name, a value and a tap step, and raises change', () => {
    expect(Object.keys(card('combobox')?.props?.properties ?? {}).sort()).toEqual(['field', 'name', 'required', 'tap', 'value']);
    expect(Object.keys(card('combobox')?.events ?? {})).toEqual(['change']);
  });

  test('the combobox and suggestions each say when to use which', () => {
    expect(card('combobox')?.purpose).toContain('use suggestions');
    expect(card('suggestions')?.purpose).toContain('use combobox');
    expect(card('suggestions')?.aliases).not.toContain('combobox');
  });

  test('the checkbox takes a mixed setting', () => {
    expect(card('checkbox')?.props?.properties?.['mixed']?.type).toBe('boolean');
  });

  test('the atoms page shows each one, in every language', () => {
    const shown = new Set<string>();
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (typeof value === 'object' && value !== null) {
        const use = (value as { use?: unknown }).use;
        if (typeof use === 'string') shown.add(use);
        Object.values(value).forEach(visit);
      }
    };
    visit(SAMPLE.entries['atoms-page']?.composition);
    for (const name of ['popover', 'menu', 'drawer', 'tabs', 'combobox', 'navbar', 'sidebar']) expect({ name, shown: shown.has(name) }).toEqual({ name, shown: true });
    for (const language of SAMPLE.manifest.languages) {
      const content = SAMPLE.content['atoms']?.[language] as { molecules?: Record<string, unknown>; organisms?: Record<string, unknown> } | undefined;
      for (const name of ['popover', 'menu', 'drawer', 'tabs', 'combobox']) expect({ language, name, has: content?.molecules?.[name] !== undefined }).toEqual({ language, name, has: true });
      for (const name of ['navbar', 'sidebar']) expect({ language, name, has: content?.organisms?.[name] !== undefined }).toEqual({ language, name, has: true });
    }
  });
});

describe('popover', () => {
  test('is a button and a closed panel, tied to each other', () => {
    expect(seen['popover']?.['before']).toEqual({ hidden: true, expanded: 'false', controls: true });
    expect(seen['popover']?.['trigger']).toBe('Open panel');
    expect(seen['popover']?.['role']).toBe('group');
    expect(seen['popover']?.['name']).toBe('Open panel');
  });

  test('opens when the button is pressed, and may hold things to press', () => {
    expect(seen['popover']?.['open']).toEqual({ hidden: false, expanded: 'true' });
    expect(seen['popover']?.['body']).toBe('Inside wordsInside button');
    expect(seen['popover']?.['inner']).toBe(1);
  });

  test('closes on Escape and puts focus back on the button', () => {
    expect(seen['popover']?.['closed']).toEqual({ hidden: true, expanded: 'false', focusBack: true });
  });

  test('closes on a click away', () => {
    expect(seen['popover']?.['away']).toEqual({ hidden: true });
  });

  test('with the browser popover, the panel is an auto popover and the button points at it', () => {
    expect(seen['popover']?.['native']).toEqual({ popover: 'auto', target: true, hidden: false });
  });

  test('with no label nothing is drawn', () => {
    expect(seen['popover']?.['drawn']).toBe(false);
    expect(seen['popover']?.['missing']).toBe('label');
  });
});

describe('menu', () => {
  test('is a button that has a menu, closed to start', () => {
    expect(seen['menu']?.['closed']).toEqual({ hidden: true, haspopup: 'menu', expanded: 'false', labelled: true });
  });

  test('opens on press with the roles menu and menuitem, and focus on the first item', () => {
    expect(seen['menu']?.['open']).toEqual({ hidden: false, expanded: 'true', roles: ['menuitem', 'menuitem', 'menuitem'], tabindex: [0, -1, -1], first: 'Edit' });
  });

  test('the arrow keys, Home, End and typing move between items, and wrap round', () => {
    expect(seen['menu']?.['walk']).toEqual(['Duplicate', 'Delete', 'Edit', 'Delete', 'Edit', 'Delete', 'Delete', 'Duplicate']);
  });

  test('Escape closes it and puts focus back on the button', () => {
    expect(seen['menu']?.['esc']).toEqual({ hidden: true, focusBack: true });
  });

  test('Down on the button opens it at the first item, and Up at the last', () => {
    expect(seen['menu']?.['downOpens']).toEqual({ hidden: false, at: 'Edit' });
    expect(seen['menu']?.['upOpens']).toEqual({ hidden: false, at: 'Delete' });
  });

  test('Tab closes it', () => {
    expect(seen['menu']?.['tabCloses']).toEqual({ hidden: true, focusBack: true });
  });

  test('pressing an item does its action and closes the menu', () => {
    expect(seen['menu']?.['afterPress']).toEqual({ hidden: true, pressed: ['Duplicate'], focusBack: true });
  });

  test('with no label nothing is drawn', () => {
    expect(seen['menu']?.['drawn']).toBe(false);
    expect(seen['menu']?.['missing']).toBe('label');
  });
});

describe('drawer', () => {
  test('is the browser dialog, named by its heading, with a close button', () => {
    expect(seen['drawer']).toMatchObject({ tag: 'dialog', open: true, labelled: true, heading: 'Filters', closeLabel: 'Close', body: true });
  });

  test('slides in from the end, or the start, and on the brand motion settings', () => {
    expect(seen['drawer']).toMatchObject({ end: true, start: true, slides: true });
  });

  test('raises close when it is closed, and opens again', () => {
    expect(seen['drawer']?.['closed']).toEqual({ open: false, heard: 1 });
    expect(seen['drawer']?.['reopened']).toBe(true);
  });

  test('with no close label nothing is drawn', () => {
    expect(seen['drawer']).toMatchObject({ nothingDrawn: true, nothingMissing: 'closelabel' });
  });
});

describe('tabs', () => {
  test('makes a tablist of tabs, each naming its panel, with the first chosen', () => {
    expect(seen['tabs']?.['static']).toEqual({
      listLabel: 'Plan',
      roles: ['tab', 'tab', 'tab'],
      words: ['Overview', 'Features', 'Pricing'],
      panelNames: [true, true, true],
      controls: [true, true, true],
      panelWords: ['Overview words', 'Features words', 'Pricing words'],
      disclosuresShown: 0,
      panelTabindex: [0, 0, 0],
    });
    expect(seen['tabs']?.['start']).toMatchObject({ selected: ['true', 'false', 'false'], tabindex: [0, -1, -1], hidden: [false, true, true] });
  });

  test('the arrow keys move and choose at once, Home and End jump, and the ends wrap round', () => {
    expect(seen['tabs']?.['walk']).toEqual(['["false","true","false"]', '["false","false","true"]', '["true","false","false"]', '["false","false","true"]', '["true","false","false"]']);
    expect(seen['tabs']?.['focusFollows']).toBe('Overview');
  });

  test('pressing a tab chooses it and shows only its panel', () => {
    expect(seen['tabs']?.['clicked']).toMatchObject({ selected: ['false', 'false', 'true'], tabindex: [-1, -1, 0], hidden: [true, true, false] });
  });

  test('in a language that reads the other way, Left goes forward', () => {
    expect(seen['tabs']?.['rtlSelected']).toEqual(['false', 'true', 'false']);
  });

  test('with no label, or no items, nothing is drawn', () => {
    expect(seen['tabs']).toMatchObject({ noItems: 'items', noLabel: 'label' });
  });
});

describe('combobox', () => {
  test('the input has the combobox role, points at its list, and is a field like any other', () => {
    expect(seen['combobox']?.['static']).toEqual({
      role: 'combobox',
      autocompleteKind: 'list',
      controls: true,
      expanded: 'false',
      hidden: true,
      name: 'city',
      id: 'city',
      describedBy: 'city-hint',
      required: true,
      labelFor: 'city',
      labelWords: 'City',
      autocomplete: 'off',
      listboxTag: 'div',
      noLabelDrawn: false,
    });
  });

  test('typing keeps the choices that contain what was typed, whatever the letter case', () => {
    expect(seen['combobox']?.['filtered']).toEqual({ options: ['Amsterdam'], expanded: 'true', hidden: false, active: null });
    expect(seen['combobox']?.['allA']).toEqual(['Auckland', 'Madrid', 'Paris', 'Amsterdam', 'Athens']);
    expect(seen['combobox']?.['none']).toEqual({ options: [], hidden: true, expanded: 'false' });
  });

  test('the arrow keys move the active choice, wrap round, and leave focus in the field', () => {
    expect(seen['combobox']?.['walk']).toEqual(['Auckland', 'Madrid', 'Auckland', 'Athens']);
    expect(seen['combobox']?.['selectedMarks']).toBe(1);
    expect(seen['combobox']?.['focusStays']).toBe(true);
  });

  test('Enter takes the active choice and says so, and only then', () => {
    expect(seen['combobox']?.['enterPrevented']).toBe(true);
    expect(seen['combobox']?.['afterEnter']).toEqual({ value: 'Auckland', hidden: true, expanded: 'false', heard: ['Auckland'] });
    expect(seen['combobox']?.['enterNothing']).toBe(false);
  });

  test('Escape closes the list, and a second Escape clears the field', () => {
    expect(seen['combobox']?.['escOne']).toEqual({ value: 'par', hidden: true });
    expect(seen['combobox']?.['escTwo']).toEqual({ value: '', heard: ['Auckland', ''] });
  });

  test('pressing a choice takes it', () => {
    expect(seen['combobox']?.['clicked']).toEqual({ value: 'Athens', hidden: true, heard: ['Auckland', '', 'Athens'] });
  });

  test('Tab closes the list and keeps what was typed', () => {
    expect(seen['combobox']?.['tabbed']).toEqual({ value: 'ma', hidden: true });
  });

  test('Up from the field goes to the last choice', () => {
    expect(seen['combobox']?.['wasWorked']).toEqual({ upFromField: 'Athens' });
  });
});

describe('navbar', () => {
  test('is a header holding the brand, a labelled navigation of links, and the actions', () => {
    expect(seen['navbar']?.['shape']).toEqual({
      header: true,
      navLabel: 'Main',
      controls: true,
      toggleLabel: 'Menu',
      toggleIcon: 'menu',
      toggleHiddenWide: true,
      links: ['Home', 'Atoms', 'Here'],
      linksInNav: 3,
      current: [null, null, 'page'],
      brandInHeader: true,
      action: 'Sign in',
      container: true,
      tooNarrowDrawn: false,
      missing: 'togglelabel',
    });
  });

  test('the links start folded, and the toggle says so and opens them', () => {
    expect(seen['navbar']?.['closed']).toEqual({ expanded: 'false', folded: true });
    expect(seen['navbar']?.['open']).toEqual({ expanded: 'true', folded: false });
  });

  test('Escape folds them and puts focus back on the toggle', () => {
    expect(seen['navbar']?.['escape']).toEqual({ expanded: 'false', folded: true, focusBack: true });
  });
});

describe('sidebar', () => {
  test('groups the links under their headings, as lists named by them, with the current page marked', () => {
    expect(seen['sidebar']?.['shape']).toEqual({
      navLabel: 'Section',
      groups: 2,
      headings: ['Start', 'More'],
      listItems: [2, 1],
      listNames: [true, true],
      current: [null, 'page', null],
      expanded: 'true',
      controls: true,
      hidden: false,
      toggleLabel: 'Menu',
    });
  });

  test('the toggle folds it to a rail, and opens it again', () => {
    expect(seen['sidebar']?.['folded']).toEqual({ expanded: 'false', hidden: true, rail: true });
    expect(seen['sidebar']?.['opened']).toEqual({ expanded: 'true', hidden: false });
  });

  test('collapsed starts it folded', () => {
    expect(seen['sidebar']?.['startsFolded']).toEqual({ hidden: true, expanded: 'false' });
  });

  test('with no toggle label nothing is drawn', () => {
    expect(seen['sidebar']?.['wordless']).toEqual({ drawn: false, missing: 'togglelabel' });
  });
});

describe('checkbox, mixed', () => {
  test('sets the input indeterminate property, and no aria-checked on a native input', () => {
    expect(seen['mixed']?.['state']).toEqual({ before: true, plain: false, ariaChecked: null });
  });

  test('keeps the in-between state when another setting changes, but not after the person has settled it', () => {
    expect(seen['mixed']?.['kept']).toBe(true);
    expect(seen['mixed']?.['chosen']).toBe(false);
    expect(seen['mixed']?.['again']).toBe(true);
  });
});

describe('the look of the floating boxes', () => {
  test('the shared box keeps the classes a block gave it, and is not drawn as a card', () => {
    const looks = seen['looks'] ?? {};
    expect(looks['menuKeepsItsClasses']).toBe(true);
    expect(looks['listKeepsItsClasses']).toBe(true);
    expect(looks['noCardBar']).toBe(true);
  });

  test('menu items are drawn as rows, and the buttons that open a box are as wide as their words', () => {
    const looks = seen['looks'] ?? {};
    expect(looks['menuItemIsARow']).toBe(true);
    expect(looks['triggerIsNatural']).toEqual([true, true]);
  });

  test('a choice draws what was typed heavier, and the chosen one shows a tick, without changing its words', () => {
    const looks = seen['looks'] ?? {};
    expect(looks['marked']).toEqual({ text: 'Madrid', heavy: 'dr', ticks: 0 });
    expect(looks['chosenTick']).toEqual({ text: 'Paris', ticks: 1, aria: 'false' });
  });

  test('every brand sets the shadow and the row fill, and the text on the row fill has a floor', () => {
    for (const id of Object.keys(SAMPLE.brands)) {
      expect({ id, shadow: SAMPLE.brands[id]?.['--overlay-shadow'] !== undefined, fill: SAMPLE.brands[id]?.['--highlight-surface'] !== undefined }).toEqual({ id, shadow: true, fill: true });
    }
    expect(SAMPLE.floors.some(floor => floor.text === '--color-text' && floor.on === '--highlight-surface' && floor.min >= 4.5)).toBe(true);
  });

  test('every brand names the colour scheme the browser draws its own parts in', () => {
    for (const id of Object.keys(SAMPLE.brands)) {
      expect(['light', 'dark'].includes(SAMPLE.brands[id]?.['--color-scheme'] ?? '')).toBe(true);
    }
  });

  test('every brand sets the shape of an avatar and the style of a quote', () => {
    for (const id of Object.keys(SAMPLE.brands)) {
      expect(SAMPLE.brands[id]?.['--radius-avatar']).toBeTruthy();
      expect(['normal', 'italic'].includes(SAMPLE.brands[id]?.['--quote-style'] ?? '')).toBe(true);
    }
  });
});

