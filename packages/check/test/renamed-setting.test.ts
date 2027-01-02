import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import { SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

describe('a setting that took a new name', () => {
  test('the old name is refused, and the fix says the new one', () => {
    const page = { name: 't-old', level: 'block', kind: 'composition', purpose: 'Test.', composition: [{ 'segment-field': { field: 'stay', name: 'from', range: true, end: '2027-01-08' } }] };
    const problems = check(applyOverlay(SAMPLE, { story: 'An old card.', entries: [page] } as never, 'x'));
    expect(problems.filter(one => one.code === 'IR105').map(one => one.fix)).toEqual(['It is now "endvalue". Write "endvalue" instead.']);
  });
});
