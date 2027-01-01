import { describe, expect, test } from 'bun:test';
import { isWatcherNoise } from './noise.ts';

const blocked = "Blocked script execution in 'about:blank' because the document's frame is sandboxed and the 'allow-scripts' permission is not set.";

describe("the watcher's own console error (live-site)", () => {
  test('is left out only while the watcher stands in for the socket', () => {
    expect(isWatcherNoise(blocked, true)).toBe(true);
    expect(isWatcherNoise(blocked, false)).toBe(false);
  });

  test('is that exact message and no other', () => {
    expect(isWatcherNoise(blocked.replace('about:blank', 'https://example.org/'), true)).toBe(false);
    expect(isWatcherNoise(`${blocked} TypeError`, true)).toBe(false);
    expect(isWatcherNoise('TypeError: x is undefined', true)).toBe(false);
  });
});
