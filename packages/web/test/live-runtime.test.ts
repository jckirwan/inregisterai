import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, Record<string, unknown>>;
let report: Record<string, Seen> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'live-runtime.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  report = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof report;
  if (report.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('one live, keyed runtime (0053): a person keeps their place while the page changes around them', () => {
  test('nothing is said on the console', () => {
    expect(report.errors).toEqual([]);
  });

  for (const host of ['plain', 'react', 'vue']) {
    describe(`hosted by ${host === 'plain' ? 'ir-page in plain HTML' : host === 'react' ? 'React 19' : 'Vue 3'}`, () => {
      test('a field keeps focus and typed text while a value beside it changes', () => {
        expect(report[host]?.['beside']).toEqual({ same: true, focused: true, typed: 'typed note', shown: true });
      });

      test('a field inside a part shown by `when` keeps focus and typed text while a value in that part changes', () => {
        expect(report[host]?.['when']).toEqual({ same: true, focused: true, typed: 'typed inner', noteKept: 'typed note' });
      });

      test('a keyed list reorders without making any item again', () => {
        expect(report[host]?.['reorder']).toEqual({ order: 'c,a,b', sameItems: true, focused: true, typed: 'typed b' });
      });

      test('removing an item keeps the state of the others', () => {
        expect(report[host]?.['remove']).toEqual({ order: 'c,b', sameItems: true, gone: true, focused: true, typed: ['typed b', 'typed c'] });
      });

      test('a composite given a new setting keeps its own field', () => {
        expect(report[host]?.['composite']).toEqual({ same: true, focused: true, typed: 'ada@example.com', rows: 2 });
      });

      test('a new language changes the words in place, and draws nothing again', () => {
        expect(report[host]?.['language']).toEqual({ same: true, focused: true, typed: ['typed note', 'ada@example.com'], lang: 'fr', label: 'Note (fr)' });
      });
    });
  }
});
