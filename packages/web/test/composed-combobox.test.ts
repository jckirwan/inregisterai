import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

/** What `dom/composed-combobox.dom.ts` saw. */
let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composed-combobox.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('the combobox card (#174, 0053)', () => {
  const card = SAMPLE.entries['combobox'];

  test('is a composition, with no code of its own', () => {
    expect({ level: card?.level, kind: card?.kind, targets: card?.targets }).toEqual({ level: 'block', kind: 'composition', targets: undefined });
  });

  test('keeps its public name, settings, slot and event', () => {
    expect(Object.keys(card?.props?.properties ?? {}).sort()).toEqual(['autoselect', 'chosen', 'descriptions', 'disabled', 'field', 'iconsize', 'icontone', 'multiple', 'name', 'openonfocus', 'paddingblock', 'required', 'size', 'tabtakes', 'tap', 'value']);
    expect(card?.slots).toEqual(['options', 'start', 'end']);
    expect(Object.keys(card?.events ?? {})).toEqual(['change', 'picks']);
  });

  test('needs the words a screen reader hears: its label, and the count of choices that fit', () => {
    for (const slot of ['label', 'result', 'results']) expect({ slot, required: card?.text?.[slot]?.required }).toEqual({ slot, required: true });
  });

  test('is made of a text field and a stack with the options look, with its behaviours', () => {
    const uses: string[] = [];
    const behaviours: string[] = [];
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (typeof value === 'object' && value !== null) {
        const node = value as { use?: unknown; behaviours?: { use: string }[] };
        if (typeof node.use === 'string') uses.push(node.use);
        for (const one of node.behaviours ?? []) behaviours.push(one.use);
        Object.values(value).forEach(visit);
      }
    };
    visit(card?.composition);
    expect([...new Set(uses)].filter(name => !behaviours.includes(name)).sort()).toEqual(['announce', 'card', 'stack', 'text', 'text-field']);
    expect(behaviours).toEqual(['live-value', 'filter', 'active-descendant', 'anchor-position', 'anchor-position']);
  });
});

describe('the composed combobox, held to every check the coded one passed', () => {
  test('the input has the combobox role, points at its list, and is a field like any other', () => {
    expect(seen['static']).toEqual({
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
      options: 5,
      // The use with no label draws no field.
      noLabelDrawn: 1,
      arrowHidden: 'true',
    });
  });

  test('typing keeps the choices that contain what was typed, whatever the letter case, and says how many', () => {
    expect(seen['filtered']).toEqual({ options: ['Amsterdam'], expanded: 'true', hidden: false, active: null, said: '1 choice' });
    expect(seen['allA']).toEqual({ options: ['Auckland', 'Madrid', 'Paris', 'Amsterdam', 'Athens'], said: '5 choices' });
    expect(seen['none']).toEqual({ options: [], hidden: true, expanded: 'false', said: '0 choices' });
  });

  test('the typed words are drawn heavier in each choice, and the one taken has a tick', () => {
    expect(seen['heavier']).toEqual(['Am']);
    expect(seen['tick']).toEqual(['Auckland:true']);
  });

  test('the list keeps the overlay box, a choice draws what was typed heavier without changing its words, and the chosen one has a tick', () => {
    expect(seen['looks']).toEqual({ listKeepsItsClasses: true, noCardBar: true, marked: { text: 'Madrid', heavy: 'dr', ticks: 0 }, chosenTick: { text: 'Paris', ticks: 1, aria: 'false' } });
  });

  test('the arrow keys move the active choice, wrap round, and leave focus in the field', () => {
    expect(seen['walk']).toEqual(['Auckland', 'Madrid', 'Auckland', 'Athens']);
    expect(seen['selectedMarks']).toBe(1);
    expect(seen['focusStays']).toBe(true);
  });

  test('Home and End go back to the words in the field, with no choice active', () => {
    expect(seen['home']).toEqual({ active: null, open: 'true' });
    expect(seen['end']).toEqual({ active: null, open: 'true' });
  });

  test('Enter takes the active choice and says so, and only then', () => {
    expect(seen['enterPrevented']).toBe(true);
    expect(seen['afterEnter']).toEqual({ value: 'Auckland', hidden: true, expanded: 'false', heard: ['Auckland'] });
    expect(seen['enterNothing']).toBe(false);
  });

  test('Escape closes the list, and a second Escape clears the field', () => {
    expect(seen['escOne']).toEqual({ value: 'par', hidden: true, expanded: 'false' });
    expect(seen['escTwo']).toEqual({ value: '', hidden: true, heard: ['Auckland', ''] });
  });

  test('pressing a choice takes it, and never takes focus from the field', () => {
    expect(seen['pressKeepsFocus']).toBe(true);
    expect(seen['clicked']).toEqual({ value: 'Athens', hidden: true, heard: ['Auckland', '', 'Athens'] });
  });

  test('Tab closes the list and keeps what was typed', () => {
    expect(seen['tabbed']).toEqual({ value: 'ma', hidden: true });
  });

  test('Up from the field goes to the last choice', () => {
    expect(seen['upFromField']).toBe('Athens');
  });

  test('a press on an empty field opens the whole list', () => {
    expect(seen['clickEmpty']).toEqual({ hidden: false, options: 5 });
  });

  test('drawn again with new words and a new label, it keeps its field and list, and never overwrites typing', () => {
    expect(seen['redraw']).toEqual({ given: { value: 'Paris', heard: ['Auckland', '', 'Athens'] }, sameInput: true, typedKept: 'Pa', label: 'Town', sameList: true });
  });

  test('says nothing on the console', () => {
    expect(seen['errors']).toEqual([]);
  });
});
