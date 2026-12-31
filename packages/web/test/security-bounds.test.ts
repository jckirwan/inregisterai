/** Work on data from outside stays bounded, and what is saved or edited carries nothing that would run (0210, 0217, 0218). */
import { describe, expect, test } from 'bun:test';
import { csv } from '../src/behaviours/save-file.ts';
import { toBlocks, toValue } from '../src/blocks/rich-model.ts';
import { colourCode } from '../src/code-colour.ts';
import { compareText } from '../src/compare-text.ts';
import { HELPERS } from '../src/helpers.ts';

const timed = (job: () => unknown): number => {
  const from = performance.now();
  job();
  return performance.now() - from;
};

describe('work on data from outside', () => {
  test('HTML with one long run of a name is coloured in one pass', () => {
    for (const code of ['a'.repeat(60_000), 'a.'.repeat(30_000), 'a-'.repeat(30_000)]) expect(timed(() => colourCode(code, 'html'))).toBeLessThan(500);
    expect(colourCode('<a data-x:y.z="1">', 'html').filter(part => part.kind === 'name').map(part => part.text)).toEqual(['data-x:y.z']);
  });

  test('many names cut to the same key cost their number, not its square', () => {
    const items = Array.from({ length: 10_000 }, (_, at) => ({ name: `${'x'.repeat(64)}${at}` }));
    let rows: readonly { key: string }[] = [];
    expect(timed(() => (rows = HELPERS['grouped-levels'](items, { by: 'name', leaves: false }) as readonly { key: string }[]))).toBeLessThan(2000);
    expect(new Set(rows.map(row => row.key)).size).toBe(10_000);
  });

  test('all the changed lines of one comparison share one budget', () => {
    const lines = (word: string): string => Array.from({ length: 200 }, (_, at) => `${at} ${`${word} `.repeat(200)}end`).join('\n');
    let spent = 0;
    const found = compareText(lines('old'), lines('new'), work => (spent += work));
    expect(spent).toBeLessThan(2_100_000);
    // Past the budget a changed line still says it changed.
    expect(found.filter(line => line.kind === 'added')).toHaveLength(200);
    expect(found.at(-1)?.parts).toEqual([{ text: found.at(-1)!.text, changed: false }]);
  });
});

describe('what leaves the page', () => {
  test('a CSV cell that another spreadsheet would split is quoted', () => {
    expect(csv([{ a: 'x;=1+1' }, { a: 'x\t=1' }, { a: '\n=1' }], ['a'], [])).toBe('a\r\n"x;=1+1"\r\n"x\t=1"\r\n"\'\n=1"');
  });

  test('a link that would not be made one is not kept by the editor', () => {
    const value = toValue(toBlocks([{ parts: [{ text: 'a', link: 'javascript:alert(1)' }, { text: 'b', link: 'https://example.com/' }] }, { table: [[{ text: 'c', link: 'javascript:alert(1)' }]] }]));
    expect(JSON.stringify(value)).not.toContain('javascript:');
    expect(JSON.stringify(value)).toContain('https://example.com/');
  });
});
