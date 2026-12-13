import { describe, expect, test } from 'bun:test';
import type { WebDefinition } from '@inregister/web';
import { asSent, whatItIs } from '../src/live-message.ts';

// A small stand-in for the built definition, with the note the generator writes at the top of its file.
const built = { note: 'Written by the generator.', manifest: { name: 'sample' }, entries: { 'home-page': { kind: 'page', route: '/' } } } as unknown as WebDefinition;
const drawn = asSent(built);

/** The site as it stands: it follows one `changed:` key, and draws the built definition. */
const site = (follows: readonly string[] = ['changed:plans.list:abc']) => ({ follows: (key: string) => follows.includes(key), drawn });

describe('what a value from /live does to the site', () => {
  test('a changed: key the site just let go of is never drawn as the definition', () => {
    // The site followed this key a moment ago, then stopped. The registry can still deliver one last value.
    expect(whatItIs('changed:plans.list:abc', '0', site([]))).toBe('ignore');
    expect(whatItIs('changed:plans.list', '3', site([]))).toBe('ignore');
  });

  test('any key the site does not know is ignored, whatever its value', () => {
    for (const value of ['0', '{}', 'null', drawn, '{"entries":{}}']) expect(whatItIs('something-new', value, site())).toBe('ignore');
    expect(whatItIs('page:home-page:en', '<p>Hello</p>', site())).toBe('ignore');
  });

  test('a key the site follows one by one is a signal', () => {
    expect(whatItIs('changed:plans.list:abc', '1', site())).toBe('signal');
  });

  test('a real change to the definition is drawn', () => {
    const changed = JSON.stringify({ manifest: { name: 'sample' }, entries: { 'home-page': { kind: 'page', route: '/home' } } });
    expect(whatItIs('definition', changed, site())).toBe('definition');
  });

  test('the definition the site was built with is not drawn again', () => {
    // The registry sends it without the generator's note, so it matches what is drawn.
    expect(whatItIs('definition', JSON.stringify({ manifest: { name: 'sample' }, entries: { 'home-page': { kind: 'page', route: '/' } } }), site())).toBe('same');
  });

  test('plan and brands go where they belong', () => {
    expect(whatItIs('plan', '{}', site())).toBe('plan');
    expect(whatItIs('brands', ':root{}', site())).toBe('brands');
  });
});
