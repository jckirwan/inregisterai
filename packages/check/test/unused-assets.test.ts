import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { join } from 'node:path';
import type { FontAsset, IconSet, ImageAsset } from '@inregister/definition';
import { SAMPLE, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const figtree = SAMPLE.fonts['figtree'] as FontAsset;
const logo = SAMPLE.images['logo'] as ImageAsset;
const material = SAMPLE.iconSets['material'] as IconSet;

describe('assets nothing uses (IR830, IR831)', () => {
  test('the sample uses every asset it registers', () => {
    expect(codes(checkWith(() => {})).filter(code => code === 'IR830' || code === 'IR831')).toEqual([]);
  });

  test('a font no brand draws in is a warning', () => {
    const problems = checkWith(d => {
      d.fonts['spare'] = { ...figtree, name: 'spare', family: 'Spare Sans', file: 'assets/spare.json' } as never;
    });
    expect(codes(problems)).toEqual(['IR830']);
    expect(problems[0]?.severity).toBe('warning');
    expect(problems[0]?.fix).toContain('"remove": { "assets": ["spare"] }');
  });

  test('a font named only in the shared settings, or only as a display face, counts as used', () => {
    expect(codes(checkWith(d => {
      d.fonts['spare'] = { ...figtree, name: 'spare', family: 'Spare Sans', file: 'assets/spare.json' } as never;
      d.sharedTokens['--font-display'] = '"Spare Sans", sans-serif';
    }))).not.toContain('IR830');
  });

  test('an icon set no brand picks and no icon pins is a warning', () => {
    const problems = checkWith(d => {
      d.iconSets['spare'] = { ...material, name: 'spare', file: 'assets/spare.json' } as never;
    });
    expect(codes(problems)).toEqual(['IR830']);
  });

  test('an image no page shows is a warning', () => {
    const problems = checkWith(d => {
      d.images['spare'] = { ...logo, name: 'spare', file: 'assets/spare.json' } as never;
    });
    expect(codes(problems)).toEqual(['IR830']);
  });

  test('a stored file nothing names is a warning, and a file a font names is not', () => {
    const stored = Object.values(SAMPLE.assetFiles)[0];
    const problems = checkWith(d => {
      d.assetFiles['b'.repeat(64)] = { path: stored?.path ?? join(SAMPLE.root, 'assets', 'files', 'x.woff2'), bytes: 1 };
    });
    expect(codes(problems)).toEqual(['IR831']);
    expect(problems[0]?.fix).toContain(`"remove": { "files": ["${'b'.repeat(64)}"] }`);
  });

  test('an asset from a released library is left alone', () => {
    expect(codes(checkWith(d => {
      d.fonts['spare'] = { ...figtree, name: 'spare', family: 'Spare Sans', file: '../library/assets/spare.json' } as never;
    }))).toEqual([]);
  });
});
