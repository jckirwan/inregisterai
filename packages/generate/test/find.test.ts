import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { findRecipes, loadRecipes } from '../../service/src/recipes.ts';
import { find, formatFound } from '../src/find.ts';
import { generate } from '../src/index.ts';
import { sharedList, webRegistrations } from '../src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const LIST = sharedList(SAMPLE);
/** What a registry with the product's atoms and behaviours and no recipe registered holds (0062). */
const ATOMS = { ...LIST, entries: LIST.entries.filter(entry => entry.level === 'atom') };
const RECIPES = loadRecipes(join(ROOT, 'recipes'));
const CLI = join(ROOT, 'packages', 'generate', 'src', 'find-cli.ts');

describe('the shared list as written out', () => {
  test('every entry says which targets can draw it', () => {
    expect(LIST.targets).toEqual(['web']);
    for (const entry of LIST.entries) expect({ name: entry.name, targets: entry.targets }).toEqual({ name: entry.name, targets: ['web'] });
  });

  test('a coded group carries what it is made from', () => {
    // Every product group that drew others is a composition now (0053, #174), so the sample has no coded card with a
    // madeFrom. A company's own coded block may still have one: give a coded card one and the list carries it.
    const own = sharedList({ ...SAMPLE, entries: { ...SAMPLE.entries, select: { ...SAMPLE.entries['select']!, madeFrom: ['option'] } } });
    expect(own.entries.find(entry => entry.name === 'select')?.madeFrom).toEqual(['option']);
    const combobox = LIST.entries.find(entry => entry.name === 'combobox');
    expect(combobox?.aliases).toContain('autocomplete-field');
  });

  test('the left-out list is written out too', () => {
    expect(LIST.leftOut.map(item => item.name)).toEqual(['hover-card', 'auto-playing-carousel']);
  });

  test('the file the generator writes is this list', () => {
    const file = generate(SAMPLE).find(item => item.path === 'registry/shared-list.json');
    expect(JSON.parse(String(file?.content ?? ''))).toEqual(JSON.parse(JSON.stringify(LIST)));
  });
});

describe('the one list of web registrations', () => {
  const written = webRegistrations(SAMPLE, join(ROOT, 'generated'));

  test('it has one register call for each coded card, and nothing else gets in', () => {
    const coded = Object.values(SAMPLE.entries)
      .filter(card => card.kind === 'coded')
      .map(card => card.name)
      .sort();
    const calls = [...written.matchAll(/register\(\{ name: '([a-z-]+)'/g)].map(match => match[1]);
    expect(calls).toEqual(coded);
    // The tooltip left the sample's own coded blocks for a composition (#226); close-button and icon-button became recipes over button (#291).
    // The plot and the schedule (0180, 0182).
    // The atoms of 0.25.0 (0199 to 0219).
    expect(coded.length).toBe(87);
  });

  test('a block from outside the product is written the same way as one inside it', () => {
    expect(written).toContain("import { IrOverlay } from '../../packages/web/src/blocks/overlay';");
    expect(written).toContain("import { IrWordmark } from '../../registered/wordmark/web';");
    expect(written).toContain("register({ name: 'wordmark', element: IrWordmark });");
  });
});

describe('asking the list a question', () => {
  test('finds a block by its name', () => {
    const result = find(LIST, 'dialog');
    expect(result.found[0]).toEqual({
      name: 'dialog',
      level: 'block',
      purpose: SAMPLE.entries['dialog']?.purpose ?? '',
      kind: 'composition',
      targets: ['web'],
      aliases: ['modal', 'modal-dialog', 'popup'],
      props: ['width', 'place', 'size', 'height', 'backdropblur', 'backdrop', 'titlesize', 'titleleading', 'titleweight', 'titleface', 'titleunseen', 'titlecase', 'titletracking', 'titletone', 'padding', 'round', 'edge', 'scrolling', 'resettabs', 'stacking', 'footerbar', 'closetap', 'closeemphasis', 'closebutton', 'alert', 'firstfocus', 'outside', 'modal', 'bare', 'giveway'],
      text: ['title', 'description', 'closelabel'],
      slots: ['body', 'footer', 'head'],
      events: [],
      print: 'hidden',
      matched: 'name',
    });
  });

  for (const [asked, name] of [
    ['modal', 'dialog'],
    ['skeleton', 'placeholder'],
    ['spinner', 'busy'],
    ['separator', 'divider'],
    ['textarea', 'text-area'],
    ['toggle', 'switch'],
    ['dropdown', 'select'],
  ] as const) {
    test(`finds "${name}" when asked for "${asked}"`, () => {
      const first = find(LIST, asked).found[0];
      expect({ name: first?.name, matched: first?.matched }).toEqual({ name, matched: 'alias' });
    });
  }

  test('finds a block by what it is for', () => {
    expect(find(LIST, 'screen reader change').found.map(item => item.name)).toContain('announce');
    expect(find(LIST, 'plans').found.map(item => item.name)).toContain('pricing-table');
  });

  test('answers for a left-out name, with the reason and what to use', () => {
    const result = find(LIST, 'hover-card');
    expect(result.leftOut[0]?.name).toBe('hover-card');
    expect(result.leftOut[0]?.use).toEqual(['popover']);
    expect(formatFound(result)).toContain('"hover-card" is left out on purpose. Content that shows only when the pointer rests');
    // Toast came back as a composition (0061): asking for it, or a snackbar, finds it.
    expect(find(LIST, 'snackbar').leftOut).toEqual([]);
    expect(find(LIST, 'snackbar').found.map(item => item.name)).toContain('toast');
  });

  test('answers for the other left-out names, by name and by another name', () => {
    const asked: readonly (readonly [string, string, readonly string[]])[] = [
      ['hovercard', 'hover-card', ['popover']],
      ['auto-carousel', 'auto-playing-carousel', ['list']],
    ];
    for (const [word, name, use] of asked) {
      const result = find(LIST, word);
      expect(result.leftOut[0]?.name).toBe(name);
      expect(result.leftOut[0]?.use).toEqual(use);
      expect(formatFound(result)).toContain(`"${name}" is left out on purpose.`);
    }
  });

  test('a custom select is no longer left out: it finds the select the page draws from a button and a listbox (#227)', () => {
    const result = find(LIST, 'custom-select');
    expect(result.leftOut).toEqual([]);
    expect(result.found[0]?.name).toBe('listbox-select');
  });

  test('says so when nothing matches', () => {
    const result = find(LIST, 'zzzz');
    expect(result.found).toEqual([]);
    expect(formatFound(result)).toBe('Nothing on the shared list matches "zzzz".');
  });

  test('the answer for a person names level, kind and targets', () => {
    const text = formatFound(find(LIST, 'tooltip'));
    expect(text).toContain('tooltip  (block, composition)');
    expect(text).toContain('drawn by:    web');
    expect(text).toContain('also called: tip, hover-text, hint-bubble');
  });

  test('the command prints JSON for an AI tool', () => {
    const run = Bun.spawnSync(['bun', CLI, 'modal', '--json'], { cwd: ROOT });
    const parsed = JSON.parse(run.stdout.toString()) as { found: { name: string; targets: string[] }[] };
    expect(run.exitCode).toBe(0);
    expect(parsed.found[0]?.name).toBe('dialog');
    expect(parsed.found[0]?.targets).toEqual(['web']);
  });
});

describe("a tool asks in a person's words, and the right thing comes first", () => {
  const first = (list: typeof LIST, asked: string) => find(list, asked).found[0]?.name;

  for (const [asked, sample, atoms] of [
    ['call to action section', 'stack', 'stack'],
    ['filled section', 'stack', 'stack'],
    ['star that stays pressed', 'toggle-button', 'toggle-button'],
    ['star', 'toggle-button', 'toggle-button'],
    ['favourite', 'toggle-button', 'toggle-button'],
    ['favorite', 'toggle-button', 'toggle-button'],
    ['bookmark', 'toggle-button', 'toggle-button'],
    ['stepper', 'step-marker', 'list'],
    ['step marker', 'step-marker', 'list'],
  ] as const) {
    test(`"${asked}" gives ${sample}, and with atoms only ${atoms}`, () => {
      expect({ sample: first(LIST, asked), atoms: first(ATOMS, asked) }).toEqual({ sample, atoms });
    });
  }

  test('the recipes answer "stepper", "step marker" and "paged list" first', () => {
    for (const [asked, name] of [['stepper', 'step-marker'], ['step marker', 'step-marker'], ['paged list', 'paged-list']] as const) expect({ asked, first: findRecipes(RECIPES, asked)[0]?.name }).toEqual({ asked, first: name });
  });

  // `find` lists what the registry holds before the recipes, so the atom it puts first says which recipe to take instead.
  test('with atoms only, the first answer to "paged list" names the paged-list recipe', () => {
    expect(find(ATOMS, 'paged list').found[0]?.purpose).toContain('paged-list recipe');
  });
});

describe('a text field used to filter (issue 375)', () => {
  test('find, asked for a search box, gives the text field and says how to filter as a person types', () => {
    const found = find(LIST, 'search box').found.find(one => one.name === 'text-field');
    expect(found?.purpose).toContain('live-value');
    expect(found?.purpose).toContain('change');
  });
});
