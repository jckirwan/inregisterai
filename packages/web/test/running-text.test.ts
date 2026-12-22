import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Rich {
  readonly classes: string;
  readonly links: number;
  readonly target: string | null;
  readonly rel: string | null;
  readonly said: string | null;
  readonly arrow: string | null;
  readonly underline: string | null;
  readonly arrowBox: string | null;
  readonly arrowClasses: string | null;
  readonly boldClasses: string | null;
  readonly text: string;
}
interface Table {
  readonly head: string;
  readonly bold: number;
  readonly links: number;
}
interface Seen {
  readonly plain: Rich;
  readonly leading: Rich;
  readonly screens: Rich;
  readonly fresh: Rich;
  readonly untold: Rich;
  readonly here: Rich;
  readonly unsafe: Rich;
  readonly bold: Rich;
  readonly stepped: Rich;
  readonly list: string;
  readonly listLeading: string;
  readonly listFine: string;
  readonly listMarker: string;
  readonly table: Table;
  readonly muted: Table;
  readonly errors: readonly string[];
}

let seen: Seen;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'running-text.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

const words = (classes: string): string[] => classes.split(' ');

describe('rich text takes the leading of running text (#352)', () => {
  test('nothing set adds no line height', () => {
    expect(seen.plain.classes).not.toContain('leading');
  });

  test('a step, or a step per screen', () => {
    expect(words(seen.leading.classes)).toContain('ir-leading-loose');
    expect(words(seen.screens.classes)).toEqual(expect.arrayContaining(['ir-leading-snug', 'ir:lg:ir-leading-loose']));
  });
});

describe('a link in rich text that opens a new window (#352)', () => {
  test('it carries the rel, the words for a screen reader and the arrow', () => {
    expect(seen.fresh.target).toBe('_blank');
    expect(seen.fresh.rel).toBe('noopener noreferrer');
    expect(seen.fresh.said).toBe(' opens in a new window');
    expect(seen.fresh.arrow).toBe('true');
  });

  test('with no words, or opens here, it opens here and draws nothing more', () => {
    for (const one of [seen.untold, seen.here, seen.plain]) {
      expect(one.links).toBe(1);
      expect([one.target, one.rel, one.said, one.arrow]).toEqual([null, null, null, null]);
    }
  });

  test('an address that is not allowed is plain words, with no arrow', () => {
    expect(seen.unsafe.links).toBe(0);
    expect(seen.unsafe.text).not.toContain('new window');
  });
});

describe('the arrow and bold words in running text (#352)', () => {
  test('the arrow sits in a box of no height, so it never changes a line', () => {
    expect(words(seen.fresh.arrowBox ?? '')).toEqual(expect.arrayContaining(['ir:h-0', 'ir:align-middle']));
  });

  test('with nothing set the arrow is the brand icon size in the colour of the words', () => {
    expect(words(seen.fresh.arrowClasses ?? '')).toContain('ir:size-ir-icon');
    expect(seen.fresh.arrowClasses).not.toContain('ir-icontone');
  });

  test('it takes a step of the icon and tone scales', () => {
    expect(words(seen.stepped.arrowClasses ?? '')).toEqual(expect.arrayContaining(['ir-iconsize-small', 'ir-icontone-muted']));
    expect(words(seen.stepped.arrowClasses ?? '')).not.toContain('ir:size-ir-icon');
  });

  test("bold words are the brand's bold weight", () => {
    expect(seen.bold.boldClasses).toBe('ir:font-(weight:--weight-bold)');
  });
});

describe('lists (#352)', () => {
  test('nothing set draws as before', () => {
    expect(words(seen.list)).toEqual(expect.arrayContaining(['ir:leading-[1.6]', 'ir:gap-ir-1', 'ir:marker:text-ir-muted']));
  });

  test('a leading step takes the place of the list own line height', () => {
    expect(words(seen.listLeading)).toContain('ir-leading-loose');
    expect(words(seen.listLeading)).not.toContain('ir:leading-[1.6]');
  });

  test('the fine item gap reads the brand setting', () => {
    expect(words(seen.listFine)).toContain('ir:gap-(--list-item-gap)');
    expect(words(seen.listFine)).not.toContain('ir:gap-ir-1');
  });

  test('the marker takes a step of the tones', () => {
    expect(words(seen.listMarker)).toContain('ir-markertone-action');
    expect(words(seen.listMarker)).not.toContain('ir:marker:text-ir-muted');
  });
});

describe('table column heads (#352)', () => {
  test('nothing set keeps the head look', () => {
    expect(words(seen.table.head)).toEqual(expect.arrayContaining(['ir:font-(weight:--table-head-weight)', 'ir:text-ir-ink']));
  });

  test('muted draws small muted words, and keeps bold words and links', () => {
    expect(words(seen.muted.head)).toEqual(expect.arrayContaining(['ir:text-ir-muted', 'ir:text-ir-size-small', 'ir:font-(weight:--weight-regular)']));
    expect(words(seen.muted.head)).not.toContain('ir:text-ir-ink');
    expect([seen.muted.bold, seen.muted.links]).toEqual([1, 1]);
  });
});
