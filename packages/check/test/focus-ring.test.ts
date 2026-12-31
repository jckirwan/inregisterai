import { expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const rings = (settings: Readonly<Record<string, string>>) =>
  checkWith((d: Mutable<Definition>) => Object.assign(d.brands['a'] ?? {}, settings)).filter(one => one.code === 'IR559').map(one => one.message);

test('IR559: what a picked card holds is ringed in the card\'s own words, so a softness is held on the card\'s fill too (0184)', () => {
  // White softened by 40% is 5.7 to 1 on black, and 2.4 to 1 on this blue. The ring on the page is 5.7 to 1 either way.
  const card = { '--focus-ring-softness': '40%', '--chosen-text': '#FFFFFF' };
  expect(rings({ ...card, '--chosen-surface': '#000000' })).toEqual([]);
  expect(rings({ ...card, '--chosen-surface': '#2F6FDE' })).toEqual([expect.stringContaining('"--chosen-surface" (#2F6FDE)')]);
});
