/** The regions in `inregister.json` (record 0164). */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { check } from '../src/index.ts';
import { applyOverlay } from '../src/overlay.ts';
import { WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const found = (manifest: Readonly<Record<string, unknown>>) => check(applyOverlay(SAMPLE, { manifest }, 'mistake')).map(one => [one.code, one.fix]);

describe('regions', () => {
  test('two letters or three digits, with or without a default one, pass', () => {
    expect(found({ regions: ['NZ', 'AU', '419'], defaultRegion: 'NZ' })).toEqual([]);
    expect(found({ regions: ['GB'] })).toEqual([]);
  });

  test('IR228 a code that is not a region is refused, and the one meant is named', () => {
    for (const [code, fix] of [['UK', 'Write "GB".'], ['nz', 'Write "NZ".'], ['QQ', 'Use two'], ['ZZ', 'Use two'], ['999', 'Use two'], ['New Zealand', 'Use two'], [7, 'Use two'], [null, 'Use two']] as const) {
      const problems = found({ regions: [code] });
      expect([code, problems.map(([one]) => one)]).toEqual([code, ['IR228']]);
      expect(problems[0]?.[1]).toStartWith(fix);
    }
  });

  test('IR228 a region listed twice, and something that is not a list', () => {
    expect(found({ regions: ['NZ', 'NZ'] })).toEqual([['IR228', 'List it once.']]);
    expect(found({ regions: 'NZ', defaultRegion: 'NZ' }).map(([code]) => code)).toEqual(['IR228']);
  });

  test('IR229 a default that is not listed', () => {
    expect(found({ regions: ['NZ'], defaultRegion: 'AU' }).map(([code]) => code)).toEqual(['IR229']);
    expect(found({ defaultRegion: 'AU' })).toEqual([['IR229', 'Add "regions": ["AU"], or leave "defaultRegion" out.']]);
  });
});
