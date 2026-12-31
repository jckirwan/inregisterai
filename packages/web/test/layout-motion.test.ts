import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  layout: Record<string, string[]>;
  list: { inline: string[]; separator: string; roles: (string | null)[]; quoted: string; bulletsSeparator: string; bullets: string[] };
  motion: {
    otherwiseFirst: (string | null)[];
    staggered: { index: string; stagger: boolean; waiting: boolean }[];
    watchedBefore: number;
    afterView: boolean[];
    whenOn: (string | null)[];
    whenOffAgain: number;
    calmWaiting: number;
  };
}
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'layout-motion.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

const sorted = (list: readonly string[] | undefined): string[] => [...(list ?? [])].sort();

describe('a row centres and spreads its items, and lines them up (#127)', () => {
  test('left alone it draws exactly what it drew before', () => {
    expect(sorted(seen.layout['rowDefault'])).toEqual(sorted(['ir:@container', 'ir:flex', 'ir:w-full', 'ir:min-w-0', 'ir:max-w-full', 'ir:flex-wrap', 'ir:*:min-w-0', 'ir:*:basis-auto', 'ir:gap-x-ir-4', 'ir:gap-y-ir-2', 'ir:justify-start', 'ir:items-center']));
    expect(seen.layout['rowGrowFirst']).toContain('ir:items-end');
    expect(seen.layout['rowGrowFirst']).toContain('ir:@sm:*:first:grow');
  });

  test('spread and align each give one class, and align takes the place of the one grow suits', () => {
    expect(seen.layout['rowCentred']).toContain('ir:justify-center');
    expect(seen.layout['rowCentred']).toContain('ir:items-baseline');
    expect(seen.layout['rowCentred']).not.toContain('ir:items-center');
    expect(seen.layout['rowEvenly']).toContain('ir:justify-evenly');
    expect(seen.layout['rowEvenly']).toContain('ir:items-stretch');
  });
});

describe('columns split at the screen size they name, and take a frame and space per screen (#127)', () => {
  test('left alone, proportions still split at md', () => {
    expect(seen.layout['columnsDefaultSplit']).toContain('ir:md:grid-cols-(--ir-split)');
  });

  test('split lg moves the split and the sticky column to lg', () => {
    expect(seen.layout['columnsLg']).toContain('ir:lg:grid-cols-(--ir-split)');
    // One class keeps the column in view (#530). Where it stands at each width is measured in styles-as-classes.test.ts.
    expect(seen.layout['columnsLg']).toContain('ir:lg:*:first:ir-kept');
    expect((seen.layout['columnsLg'] ?? []).filter(one => one.startsWith('md:'))).toEqual([]);
  });

  test('a frame step caps and centres the columns, and steps per screen give a class for each screen size', () => {
    for (const one of ['ir:mx-auto', 'ir-frame-wide', 'ir-gap-2', 'ir:lg:ir-gap-4', 'ir-paddinginline-3', 'ir:md:ir-paddinginline-5']) expect(seen.layout['columnsFrame']).toContain(one);
    expect(seen.layout['columnsFrame']).not.toContain('ir:gap-ir-4');
  });
});

describe('a container takes a frame step and padding per screen (#127)', () => {
  test('left alone it draws exactly what it drew before', () => {
    expect(sorted(seen.layout['containerDefault'])).toEqual(sorted(['ir:mx-auto', 'ir:block', 'ir:w-full', 'ir:min-w-0', 'ir:container', 'ir:xl:max-w-(--ir-breakpoint-xl)']));
  });

  test('a frame step takes the place of Tailwind’s container widths', () => {
    expect(seen.layout['containerFrame']).toContain('ir-frame-narrow');
    expect(seen.layout['containerFrame']).not.toContain('ir:container');
    expect((seen.layout['containerFrame'] ?? []).filter(one => one.startsWith('max-w-'))).toEqual([]);
    for (const one of ['ir-paddinginline-2', 'ir:md:ir-paddinginline-4', 'ir:2xl:ir-paddinginline-6']) expect(seen.layout['containerFrame']).toContain(one);
  });

  test('a step between two others is taken per screen as well (#369)', () => {
    for (const one of ['ir-paddingblock-2-5', 'ir:md:ir-paddingblock-3-5', 'ir-paddinginline-2', 'ir:md:ir-paddinginline-1-5']) expect(seen.layout['containerHalfSteps']).toContain(one);
  });

  test('a value that is not steps per screen adds nothing', () => {
    expect((seen.layout['containerBadSteps'] ?? []).filter(one => one.includes('padding'))).toEqual([]);
  });
});

describe('text takes a measure step (#127)', () => {
  test('left alone it is the regular step, the 70 characters it always had', () => {
    expect(seen.layout['textDefault']).toContain('ir-measure-regular');
    expect(seen.layout['textNarrow']).toContain('ir-measure-narrow');
    expect(seen.layout['textNarrow']).not.toContain('ir-measure-regular');
  });
});

describe('an inline list runs its items on with a separator between them (#128)', () => {
  test('the items sit in one line, each still a list item, and the separator is shown after all but the last', () => {
    expect(seen.list.inline).toContain('ir:flex-row');
    expect(seen.list.inline).toContain('ir:[&>*:not(:last-child)]:after:content-(--ir-separator)');
    expect(seen.list.roles).toEqual(['listitem', 'listitem', 'listitem']);
  });

  test('the separator is the words given, with empty words for a screen reader, and a quote cannot end it', () => {
    expect(seen.list.separator).toBe('"·" / ""');
    expect(seen.list.quoted).toBe('"a \\"quoted\\" \\\\ word" / ""');
  });

  test('a list that is not inline shows no separator and draws as before', () => {
    expect(seen.list.bulletsSeparator).toBe('');
    expect(seen.list.bullets).toContain('ir:list-disc');
    expect(seen.list.bullets).toContain('ir:gap-ir-1');
  });
});

describe('when with otherwise (#128)', () => {
  test('what otherwise holds is drawn while when is false, and the two take turns as the state changes', () => {
    expect(seen.motion.otherwiseFirst[0]).toBe('not yet');
    expect(seen.motion.whenOn[0]).toBe('shown');
    expect(seen.motion.whenOn).not.toContain('not yet');
    expect(seen.motion.whenOffAgain).toBe(1);
  });
});

describe('motion on view, one after another (#129)', () => {
  test('each item of a staggered each knows its place and the brand step', () => {
    expect(seen.motion.staggered.map(one => [one.index, one.stagger])).toEqual([
      ['0', true],
      ['1', true],
      ['2', true],
    ]);
  });

  test('an item that enters on view waits until it comes into view, then plays', () => {
    expect(seen.motion.staggered.every(one => one.waiting)).toBe(true);
    expect(seen.motion.watchedBefore).toBe(3);
    expect(seen.motion.afterView).toEqual([false, true, true]);
  });

  test('nothing waits for a person who asked for less motion', () => {
    expect(seen.motion.calmWaiting).toBe(0);
  });
});
