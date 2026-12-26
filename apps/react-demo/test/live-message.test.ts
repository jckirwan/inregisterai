import { describe, expect, test } from 'bun:test';
import { whatItIs } from '../src/live-message.ts';

/** The site as it stands: it follows one `changed:` key. */
const follows = (...keys: string[]) => (key: string) => keys.includes(key);
const site = follows('changed:plans.list:abc');

describe('what a value from /live does to the site', () => {
  test('a changed: key the site just let go of is ignored', () => {
    // The site followed this key a moment ago, then stopped. The registry can still deliver one last value.
    expect(whatItIs('changed:plans.list:abc', follows())).toBe('ignore');
    expect(whatItIs('changed:plans.list', follows())).toBe('ignore');
  });

  test('any key the site does not know is ignored', () => {
    expect(whatItIs('something-new', site)).toBe('ignore');
    expect(whatItIs('page:home-page:en', site)).toBe('ignore');
  });

  test('a key the site follows one by one is a signal, and brands go where they belong', () => {
    expect(whatItIs('changed:plans.list:abc', site)).toBe('signal');
    expect(whatItIs('brands', site)).toBe('brands');
  });
});
