import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Group {
  readonly set: string;
  readonly legend: string;
}
interface Field {
  readonly host: string;
  readonly label: string;
  readonly words: string;
}
interface Table {
  readonly role: string | null;
  readonly sorts: readonly (string | null)[];
  readonly row: readonly string[];
}
type Seen = Readonly<Record<'framed' | 'plain', Group>> &
  Readonly<Record<'seen' | 'unseen' | 'unseenList', Field>> &
  Readonly<Record<'number' | 'hinted', { readonly placeholder: string | null; readonly classes: string }>> &
  Readonly<Record<'unsorted' | 'sorted' | 'resorted' | 'cleared' | 'third' | 'first', Table>> & { readonly errors: readonly string[] };

let seen: Seen;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'plain-groups.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

const words = (classes: string): string[] => classes.split(' ').filter(one => one !== '');

describe('a plain field group (#357)', () => {
  test('a group with no look set keeps its frame', () => {
    expect(words(seen.framed.set)).toEqual(expect.arrayContaining(['ir:ir-frame-tier', 'ir:p-ir-4']));
    expect(words(seen.framed.legend)).toContain('ir:text-ir-ink');
  });

  test('plain has no frame and no padding, and a small muted title close over its fields', () => {
    expect(words(seen.plain.set)).toEqual(expect.arrayContaining(['ir:m-0', 'ir:border-0', 'ir:p-0']));
    expect(seen.plain.set).not.toContain('ir-frame-tier');
    expect(words(seen.plain.legend)).toEqual(expect.arrayContaining(['ir:p-0', 'ir:pb-ir-1', 'ir:text-ir-size-small', 'ir:text-ir-muted']));
  });
});

describe('a field label that is not drawn (#357)', () => {
  test('the label stays, read out and not drawn', () => {
    expect(words(seen.seen.label)).not.toContain('ir:sr-only');
    expect(words(seen.unseen.label)).toEqual(['ir:sr-only']);
    expect(seen.unseen.words).toBe('Price min');
  });

  test('a field that opens a list leaves no gap where the label was', () => {
    expect(seen.unseenList.host).not.toContain('gap');
  });
});

describe('a number field with an example in it (#357)', () => {
  test('takes a placeholder and a step of room above and below', () => {
    expect(seen.number.placeholder).toBeNull();
    expect(words(seen.number.classes)).toContain('ir:py-ir-2');
    expect(seen.hinted.placeholder).toBe('Min');
    expect(words(seen.hinted.classes)).toContain('ir-paddingblock-1');
    expect(words(seen.hinted.classes)).not.toContain('ir:py-ir-2');
  });
});

describe('a plain table that says how it is sorted (#357)', () => {
  test('nothing set says nothing', () => expect(seen.unsorted.sorts).toEqual([null, null, null]));
  test('only the sorted head says its way, and the table stays a table', () => {
    expect(seen.sorted.sorts).toEqual([null, 'ascending', null]);
    expect(seen.sorted.role).toBeNull();
  });
  test('the head that was sorted stops saying so', () => expect(seen.resorted.sorts).toEqual([null, null, 'descending']));
  test('no direction says nothing', () => expect(seen.cleared.sorts).toEqual([null, null, null]));
});

describe('the column that heads each row (#357)', () => {
  test('is the one named', () => expect(seen.third.row).toEqual(['td', 'td', 'th:row']));
  test('is the first with rowheader, as before', () => expect(seen.first.row).toEqual(['th:row', 'td', 'td']));
  test('nothing is said on the console', () => expect(seen.errors).toEqual([]));
});
