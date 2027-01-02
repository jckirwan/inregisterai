import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { usedBehaviours } from '../../generate/src/web.ts';
import { applyOverlay, check } from '../src/index.ts';
import { canAllHold } from '../src/holds.ts';
import { SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** What a person may send the registry, which runs these on it. */
const sent = (composition: unknown[], slots: string[]) =>
  applyOverlay(
    SAMPLE,
    {
      entries: [
        { name: 'odd-frame', level: 'block', kind: 'composition', purpose: 'A frame.', slots, composition },
        { name: 'odd-page', level: 'page', kind: 'composition', purpose: 'A page.', route: '/odd', composition: [{ use: 'odd-frame' }] },
      ],
    } as never,
    'test.json',
  );

describe('a definition as it is sent', () => {
  for (const slot of ['constructor', 'toString', '__proto__']) {
    test(`a slot named "${slot}" with nothing in it does not crash the check`, () => {
      const definition = sent(
        [
          { use: 'stack', slots: { body: [{ outlet: slot }] } },
          { use: 'link', props: { underline: 'none', to: '/a' }, text: { label: 'A' } },
        ],
        [slot],
      );
      expect(() => check(definition)).not.toThrow();
    });
  }

  test('a "behaviours" key that is no list, inside a value, does not crash what the generator reads', () => {
    const definition = sent([{ use: 'stack', props: { data: { behaviours: 5 } } }], []);
    expect(() => usedBehaviours(definition)).not.toThrow();
  });

  test('a very long "match.to" list is given up on quickly, and the pair counts as holding', () => {
    const bind = { $bind: 'a', via: 'match', args: { to: Array.from({ length: 200_000 }, () => 'x'), then: true, else: false } };
    const start = performance.now();
    const held = canAllHold([], [{ bind, truthy: true }, { bind, truthy: false }], () => Array.from({ length: 2000 }, (_, n) => `v${n}`));
    expect(performance.now() - start).toBeLessThan(500);
    expect(held).toBe(true);
  });
});
