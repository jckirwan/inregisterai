import { describe, expect, test } from 'bun:test';
import { whyNotDrawable } from '../src/render/uses.ts';
import { keep, kept, keptKey, KEEP_LIMIT, take } from '../src/last-good.ts';
import type { Keeper } from '../src/last-good.ts';

const good = { manifest: { name: 'x', defaultLanguage: 'en', rightToLeft: [] }, entries: { page: { kind: 'composition', composition: [{ use: 'navbar' }] }, navbar: { kind: 'block' } }, words: {}, content: {}, contract: { state: {} } };
const bad = { ...good, entries: { page: good.entries.page } };
const store = (): Keeper & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return { map, getItem: key => map.get(key) ?? null, setItem: (key, value) => void map.set(key, value) };
};

describe('a definition the site can draw', () => {
  test('a complete one is taken', () => {
    expect('value' in take(JSON.stringify(good), whyNotDrawable)).toBe(true);
  });
  test('one missing a composition is refused, naming it', () => {
    expect(take(JSON.stringify(bad), whyNotDrawable)).toEqual({ cause: 'the shared list has no entry named "navbar"' });
  });
  test('one with a part of the wrong kind is refused, and so is one too deep to walk', () => {
    let deep: unknown = { use: 'navbar' };
    for (let at = 0; at < 20_000; at += 1) deep = { use: 'navbar', otherwise: [deep] };
    const why = (value: unknown): unknown => (whyNotDrawable(value) === undefined ? 'taken' : 'refused');
    for (const wrong of [{ manifest: {} }, { contract: {} }, { entries: { ...good.entries, none: null } }, { entries: { ...good.entries, odd: { composition: {} } } }, { entries: { ...good.entries, deep: { composition: [deep] } } }]) expect([Object.keys(wrong), why({ ...good, ...wrong })]).toEqual([Object.keys(wrong), 'refused']);
    expect(take(JSON.stringify(good), () => { throw new RangeError('too deep'); })).toEqual({ cause: 'the definition could not be read' });
  });
  test('a malformed message is refused', () => {
    expect(take('{nope', whyNotDrawable)).toEqual({ cause: 'the message is not valid JSON' });
    expect('cause' in take('[]', whyNotDrawable)).toBe(true);
  });
});

describe('the last good definition, kept across reloads', () => {
  const key = keptKey('https://r.example', 'x');
  test('is read back when it can be drawn', () => {
    const keeper = store();
    keep(keeper, key, JSON.stringify(good));
    expect(kept(keeper, key, whyNotDrawable)?.value.manifest.name).toBe('x');
  });
  test('is ignored when corrupt or no longer drawable', () => {
    const keeper = store();
    keeper.map.set(key, '{broken');
    expect(kept(keeper, key, whyNotDrawable)).toBeUndefined();
    keeper.map.set(key, JSON.stringify(bad));
    expect(kept(keeper, key, whyNotDrawable)).toBeUndefined();
  });
  test('is not kept when too large, and a failing store does not throw', () => {
    const keeper = store();
    keep(keeper, key, 'x'.repeat(KEEP_LIMIT + 1));
    expect(keeper.map.size).toBe(0);
    expect(() => keep({ getItem: () => null, setItem: () => { throw new Error('full'); } }, key, '{}')).not.toThrow();
  });
});
