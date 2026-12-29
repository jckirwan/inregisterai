import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { canonicalText, sha256, valuesHash } from '../src/values-hash.ts';

/** The hash a site keeps beside the HTML it saved (0170). Another language must be able to give the same one. */
describe('the hash of a block\'s values', () => {
  const block = { id: 'post-1', block: 'plan-card', props: { plan: { name: 'Solo', id: 'a' } }, text: { chooseLabel: 'Choose' }, language: 'en' };

  test('its SHA-256 is the one everybody has, at every length round the end of a block', () => {
    for (let length = 0; length < 200; length += 1) {
      const text = 'aé😀'.repeat(length);
      expect(sha256(text)).toBe(createHash('sha256').update(text).digest('hex'));
    }
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  test('is of the text the guide describes', () => {
    const text = '{"block":"plan-card","id":"post-1","language":"en","props":{"plan":{"id":"a","name":"Solo"}},"region":"","slots":[],"text":{"chooseLabel":"Choose"}}';
    expect(valuesHash(block)).toBe(createHash('sha256').update(text).digest('hex'));
  });

  test('the order of names, what is undefined, and what is left out change nothing', () => {
    const same = valuesHash(block);
    expect(valuesHash({ ...block, props: { plan: { id: 'a', name: 'Solo' } }, slots: {} })).toBe(same);
    expect(valuesHash({ ...block, props: { plan: { id: 'a', name: 'Solo' }, picked: undefined } })).toBe(same);
    expect(valuesHash({ ...block, pageAddress: '/a' } as typeof block)).toBe(same);
  });

  test('each value changes it', () => {
    const all = [block, { ...block, id: 'post-2' }, { ...block, block: 'tab-set' }, { ...block, language: 'fr' }, { ...block, region: 'NZ' }, { ...block, text: { chooseLabel: 'choose' } }, { ...block, props: {} }, { ...block, slots: { body: [{ place: 'a' }] } }];
    expect(new Set(all.map(one => valuesHash(one))).size).toBe(all.length);
  });

  test('is written as PHP can write it, which cannot tell {} from [] or a list from names in number order', () => {
    expect(canonicalText({ b: {}, a: [], c: { 0: 'x', 1: 'y' }, d: { 1: 'x' } })).toBe('{"a":[],"b":[],"c":["x","y"],"d":{"1":"x"}}');
    // By character, not by the halves JavaScript keeps one in.
    expect(canonicalText({ '😀': 1, '\uffee': 2 })).toBe('{"\uffee":2,"😀":1}');
    expect(canonicalText(['/', '"\\', '\n\u0001', '\u2028<&\'', null, undefined, 1.5, true])).toBe('["/","\\"\\\\","\\n\\u0001","\u2028<&\'",null,null,1.5,true]');
  });
});
