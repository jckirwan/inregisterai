/**
 * The guard: every setting of every atom that is meant to change what is drawn does change it. It is dealt into parts, one
 * test file each, so `bun run test:shards` runs them side by side.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { deadSettings, opened, part } from './draw.ts';
import { KNOWN } from './known.ts';

export const PARTS = 4;

export function partOfGuard(at: number): void {
  describe(`every setting of an atom changes what is drawn, part ${at} of ${PARTS}`, () => {
    let open: Awaited<ReturnType<typeof opened>>;
    beforeAll(async () => {
      open = await opened();
    }, 60_000);
    afterAll(async () => {
      await open.close();
    });
    for (const card of part(at, PARTS)) {
      test(
        card.name,
        async () => {
          const known = KNOWN[card.name] ?? {};
          const dead = (await deadSettings(open, [card])).map(one => one.setting);
          // A setting newly dead is a fault. A known one that now draws comes off the list.
          expect(dead.sort()).toEqual(Object.keys(known).sort());
        },
        120_000,
      );
    }
  });
}
