import { afterEach, describe, expect, test } from 'bun:test';
import { behaviour as scrollTo } from '../src/behaviours/scroll-to.ts';
import { behaviour as watchInView } from '../src/behaviours/watch-in-view.ts';
import { behaviour as watchWidth } from '../src/behaviours/watch-width.ts';

/** The three behaviours that scroll to a part and tell the page what is in view (0208), with a stand-in for the browser. */

const globals = globalThis as unknown as Record<string, unknown>;
const had = { frame: globals['requestAnimationFrame'], observer: globals['IntersectionObserver'] };
afterEach(() => {
  globals['requestAnimationFrame'] = had.frame;
  globals['IntersectionObserver'] = had.observer;
});

const raised: [string, unknown][] = [];
const context = (element: unknown, items: unknown[] = []) =>
  ({ element, items: () => items, lessMotion: () => true, raise: (name: string, detail?: unknown) => void raised.push([name, detail]) }) as unknown as Parameters<typeof watchWidth.attach>[0];

describe('behaviours that scroll to a place and watch for it', () => {
  test('scroll-to moves the box alone, to the item with the key', () => {
    globals['requestAnimationFrame'] = (run: () => void) => (run(), 0);
    const moved: unknown[] = [];
    const rect = (top: number, height: number) => () => ({ top, height, bottom: top + height });
    const box = { scrollHeight: 500, clientHeight: 100, scrollTop: 0, getBoundingClientRect: rect(0, 100), scrollTo: (to: unknown) => moved.push(to), addEventListener: () => {}, removeEventListener: () => {} };
    const item = { key: 'b', element: { isConnected: true, getBoundingClientRect: rect(200, 20) } };
    scrollTo.attach(context(box, [item])).update({ key: 'b' });
    expect(moved).toEqual([{ top: 200, behavior: 'instant' }]);
  });

  test('watch-in-view says enter and leave, once each time it changes', () => {
    raised.length = 0;
    let tell: (entries: { isIntersecting: boolean }[]) => void = () => {};
    globals['IntersectionObserver'] = class {
      constructor(run: typeof tell) {
        tell = run;
      }
      observe(): void {}
      disconnect(): void {}
    };
    watchInView.attach(context({ ownerDocument: { defaultView: null } })).update({});
    for (const isIntersecting of [false, true, true, false]) tell([{ isIntersecting }]);
    expect(raised.map(([name]) => name)).toEqual(['enter', 'leave']);
  });

  test('watch-width says whether the screen is narrow when first drawn and when that changes', () => {
    raised.length = 0;
    let changed = (): void => {};
    const query = { matches: true, addEventListener: (_: string, run: () => void) => (changed = run), removeEventListener: () => {} };
    watchWidth.attach(context({ ownerDocument: { defaultView: { matchMedia: () => query } } })).update({ below: 'lg' });
    query.matches = false;
    changed();
    expect(raised).toEqual([['change', { narrow: true }], ['change', { narrow: false }]]);
  });
});
