import { describe, expect, test } from 'bun:test';
import { changedKey, signalValue, tagOf, versionTag } from '../src/plan.ts';

describe('the tag of a version on a change signal (0148)', () => {
  const key = changedKey('team.list', 'abc');

  test('is the same for the same key, version and salt, as a number or as text', async () => {
    expect(await versionTag(key, 7, 's')).toBe(await versionTag(key, '7', 's'));
    expect(await versionTag(key, 7, 's')).toMatch(/^[0-9a-f]{32}$/);
  });

  test('differs with the version, the key and the salt, and never holds the version', async () => {
    const tag = await versionTag(key, 'v-2026', 's');
    expect(tag).not.toBe(await versionTag(key, 'v-2027', 's'));
    expect(tag).not.toBe(await versionTag(changedKey('team.list', 'abd'), 'v-2026', 's'));
    expect(tag).not.toBe(await versionTag(key, 'v-2026', 't'));
    expect(tag).not.toContain('2026');
  });

  test('travels in the value of the key after the count, and a bare count has none', () => {
    expect(signalValue(3)).toBe('3');
    expect(tagOf('3')).toBeUndefined();
    expect(tagOf(undefined)).toBeUndefined();
    expect(tagOf(signalValue(3, 'a'.repeat(32)))).toBe('a'.repeat(32));
    expect(tagOf('3:not-a-tag')).toBeUndefined();
  });
});
