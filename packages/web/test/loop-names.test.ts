import { describe, expect, test } from 'bun:test';
import { resolveBind } from '../src/render/resolve.ts';
import type { Scope } from '../src/render/resolve.ts';

/** The check reads the name an `each ... as` gives before any other start of a path, so the drawer must too. */
describe('a list item named like a start of a path', () => {
  const scope = (name: string): Scope => ({ props: {}, text: {}, content: undefined, data: {}, state: undefined, vars: { [name]: { t: 'AAA' } }, slots: {} });
  for (const name of ['item', 'props', 'text', 'content', 'data', 'state', 'event', 'status', 'local', 'address', 'constraint', 'handle', 'open', 'overlays', 'slots']) {
    test(`as ${name}`, () => {
      expect(resolveBind(`${name}.t`, scope(name))).toBe('AAA');
    });
  }
});
