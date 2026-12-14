import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

interface Seen {
  table: {
    captionText: string;
    captionIsLabel: boolean;
    boxScrolls: boolean;
    boxTabIndex: string;
    boxRole: string;
    columnHeaders: string[][];
    rowHeaders: string[][];
    rows: string[][];
    cellTags: string[];
    numericCells: boolean[];
    numericHead: boolean[];
    hasTable: boolean;
    unnamedDrawn: boolean;
    unnamedMissing: string;
    headlessDrawn: boolean;
    headlessMissing: string;
  };
  disclosure: { tags: string[]; summary: string; name: string; open: boolean; body: boolean; namelessDrawn: boolean; namelessMissing: string };
  accordion: { groups: string[]; sameGroup: boolean; manyGroups: (string | null)[] };
  pagination: { nav: string; listTag: string; links: number; buttons: number; current: (string | null)[]; chevrons: number[] };
  fields: Record<string, Record<string, string | null>>;
}

let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'more-blocks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('the cards of the new blocks', () => {
  const card = (name: string) => SAMPLE.entries[name];

  test('each is on the shared list at the level it was planned for', () => {
    expect(['table', 'disclosure'].map(name => [name, card(name)?.level, card(name)?.kind])).toEqual([
      ['table', 'atom', 'coded'],
      ['disclosure', 'atom', 'coded'],
    ]);
    expect(['accordion', 'breadcrumb', 'pagination', 'alert'].map(name => [name, card(name)?.level, card(name)?.kind])).toEqual([
      ['accordion', 'molecule', 'coded'],
      ['breadcrumb', 'molecule', 'composition'],
      ['pagination', 'molecule', 'coded'],
      ['alert', 'molecule', 'composition'],
    ]);
  });

  test('the words a screen reader needs are required text slots', () => {
    const needed: Readonly<Record<string, readonly string[]>> = {
      table: ['caption'],
      disclosure: ['summary'],
      breadcrumb: ['label'],
      pagination: ['label'],
      alert: ['headline', 'toneword'],
    };
    for (const [name, slots] of Object.entries(needed)) {
      for (const slot of slots) expect({ name, slot, required: card(name)?.text?.[slot]?.required }).toEqual({ name, slot, required: true });
    }
  });

  test('the molecules say what they are made from', () => {
    expect(card('accordion')?.madeFrom).toEqual(['disclosure']);
    expect(card('pagination')?.madeFrom).toEqual(['link']);
  });

  test('pagination says why it uses links and not buttons', () => {
    expect(card('pagination')?.purpose).toContain('links, not buttons');
  });

  test('toast stays left out, and the alert is not one', () => {
    expect(SAMPLE.leftOut.map(item => item.name)).toContain('toast');
    expect(card('alert')?.purpose).toContain('stays');
  });

  test('the empty state is a composition, not a coded block', () => {
    expect(card('empty-state')?.kind).toBe('composition');
    expect(card('empty-state')?.slots).toEqual(['action']);
  });

  test('a text field takes six kinds', () => {
    expect(card('text-field')?.props?.properties?.['kind']?.enum).toEqual(['text', 'email', 'search', 'tel', 'url', 'password']);
  });
});

describe('table', () => {
  test('is a real table with a caption that also names its scrolling box', () => {
    expect(seen.table.hasTable).toBe(true);
    expect(seen.table.captionText).toBe('Plans');
    expect(seen.table.captionIsLabel).toBe(true);
    expect(seen.table.boxRole).toBe('region');
    expect(seen.table.boxTabIndex).toBe('0');
  });

  test('scrolls sideways inside its own box', () => {
    expect(seen.table.boxScrolls).toBe(true);
  });

  test('gives every column a header with scope col', () => {
    expect(seen.table.columnHeaders).toEqual([['Plan', 'col'], ['Seats', 'col'], ['Price', 'col']]);
  });

  test('puts cells in rows by the number of columns, and fills a short row out', () => {
    expect(seen.table.rows).toEqual([['Starter', '1', '9'], ['Team', '10', '']]);
  });

  test('makes the first cell of a row its header, with scope row', () => {
    expect(seen.table.rowHeaders).toEqual([['Starter', 'row'], ['Team', 'row']]);
    expect(seen.table.cellTags).toEqual(['th', 'td', 'td']);
  });

  test('sets numbers at the end, in the columns named', () => {
    expect(seen.table.numericHead).toEqual([false, true, true]);
    expect(seen.table.numericCells).toEqual([true, true, true, true]);
  });

  test('is not drawn without a caption, or without headers', () => {
    expect([seen.table.unnamedDrawn, seen.table.unnamedMissing]).toEqual([false, 'caption']);
    expect([seen.table.headlessDrawn, seen.table.headlessMissing]).toEqual([false, 'headers']);
  });
});

describe('disclosure', () => {
  test('is the browser details and summary, with its body inside', () => {
    expect(seen.disclosure.tags).toEqual(['details', 'summary']);
    expect(seen.disclosure.summary).toBe('More');
    expect(seen.disclosure.body).toBe(true);
  });

  test('passes its group on as the native name, and starts open when asked', () => {
    expect(seen.disclosure.name).toBe('faq');
    expect(seen.disclosure.open).toBe(true);
  });

  test('is not drawn without a summary', () => {
    expect([seen.disclosure.namelessDrawn, seen.disclosure.namelessMissing]).toEqual([false, 'summary']);
  });
});

describe('accordion', () => {
  test('gives every disclosure the same native name, so one is open at a time', () => {
    expect(seen.accordion.sameGroup).toBe(true);
  });

  test('takes the name away with many, so any number can be open', () => {
    expect(seen.accordion.manyGroups).toEqual([null, null, null]);
  });
});

describe('pagination', () => {
  test('previous carries a hidden chevron and numbers do not', () => {
    expect(seen.pagination.chevrons).toEqual([1, 0, 0]);
  });

  test('is itself a labelled navigation of links, and no buttons', () => {
    expect(seen.pagination.nav).toBe('Pages');
    expect(seen.pagination.listTag).toBe('navigation');
    expect(seen.pagination.links).toBe(3);
    expect(seen.pagination.buttons).toBe(0);
  });

  test('marks the link in the current place as the current page', () => {
    expect(seen.pagination.current).toEqual([null, 'page', null]);
  });
});

describe('text field kinds', () => {
  test('each kind sets the input type, the keyboard and the autofill hint', () => {
    const f = seen.fields;
    expect(f['text']).toMatchObject({ type: 'text', inputmode: null, autocomplete: null });
    expect(f['email']).toMatchObject({ type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off' });
    expect(f['search']).toMatchObject({ type: 'search', inputmode: 'search', enterkeyhint: 'search' });
    expect(f['tel']).toMatchObject({ type: 'tel', inputmode: 'tel', autocomplete: 'tel' });
    expect(f['url']).toMatchObject({ type: 'url', inputmode: 'url', autocomplete: 'url', spellcheck: 'false' });
    expect(f['password']).toMatchObject({ type: 'password', autocomplete: 'current-password', spellcheck: 'false' });
  });

  test('a kind it does not know is plain text', () => {
    expect(seen.fields['nonsense']).toMatchObject({ type: 'text', inputmode: null, autocomplete: null });
  });
});
