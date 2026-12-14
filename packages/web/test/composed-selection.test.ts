import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

/** What `dom/composed-selection.dom.ts` saw. */
interface Seen {
  accordion: { drawn: string[]; oneGroup: boolean; twoCopiesApart: boolean; groupIsStackId: boolean };
  accordionChanged: { drawn: string[]; addedJoins: boolean; keptOnReorder: boolean };
  accordionMany: (string | null)[];
  accordionBack: boolean;
  accordionPanels: { drawn: string[][]; linkKept: boolean };
  errors: string[];
}

let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composed-selection.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('the accordion, a composition of disclosure atoms (#174)', () => {
  test('gives every disclosure one native name, made from its handle, so one is open at a time', () => {
    expect(seen.accordion).toEqual({ drawn: ['Question a', 'Question b', 'Question c'], oneGroup: true, twoCopiesApart: true, groupIsStackId: true });
  });

  test('a section added later joins the group, and one that moves keeps its element', () => {
    expect(seen.accordionChanged).toEqual({ drawn: ['Question c', 'Question a', 'Question b', 'Question d'], addedJoins: true, keptOnReorder: true });
  });

  test('takes the name away with many, and gives it back without', () => {
    expect(seen.accordionMany).toEqual([null, null, null, null]);
    expect(seen.accordionBack).toBe(true);
  });

  test('a section holds any blocks the page keys to it, after its words, and they move with it (0057)', () => {
    expect(seen.accordionPanels).toEqual({ drawn: [['Answer b', 'Link b'], ['Answer a', 'Extra a', 'More a'], []], linkKept: true });
  });

  test('says nothing on the console', () => {
    expect(seen.errors).toEqual([]);
  });
});
