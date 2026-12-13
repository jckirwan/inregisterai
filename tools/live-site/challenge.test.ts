import { describe, expect, test } from 'bun:test';
import { CHALLENGE_PATH, isChallenge, judgePage } from './challenge.ts';
import type { Seen } from './challenge.ts';

const SITE = 'https://www.example.com';
const asked: Seen = { kind: 'response', text: 'asked for a challenge', status: 0, url: `${SITE}${CHALLENGE_PATH}` };
const refused: Seen = { kind: 'response', text: '403 from the page', status: 403, url: `${SITE}/pricing`, mitigated: 'challenge' };
const plain403: Seen = { kind: 'response', text: '403 from the page', status: 403, url: `${SITE}/pricing` };
const failedToLoad: Seen = { kind: 'console-error', text: 'console error: Failed to load resource', message: 'Failed to load resource: the server responded with a status of 403 ()' };
const nothingDrawn: Seen = { kind: 'nothing-drawn', text: 'nothing was drawn within 30 seconds' };

describe('the host challenging the watcher (live-site)', () => {
  test('the challenge path and a mitigated response are the challenge', () => {
    expect(isChallenge(asked)).toBe(true);
    expect(isChallenge(refused)).toBe(true);
    expect(isChallenge({ kind: 'request-failed', text: 'failed', url: `${SITE}${CHALLENGE_PATH}` })).toBe(true);
    expect(isChallenge(plain403)).toBe(false);
    expect(isChallenge(failedToLoad)).toBe(false);
  });

  test('a challenged page is a warning and skipped: its 403, its failed-to-load error and nothing drawn do not fail it', () => {
    const judged = judgePage('load /pricing', [asked, refused, failedToLoad, nothingDrawn]);
    expect(judged.failures).toEqual([]);
    expect(judged.challenged).toBe('load /pricing: the host challenged the watcher, not checked');
  });

  test('a mitigated 403 alone, with no challenge request seen, is still a challenge', () => {
    const judged = judgePage('walk', [refused, failedToLoad]);
    expect(judged.failures).toEqual([]);
    expect(judged.challenged).toContain('not checked');
  });

  test('on a challenged page, a page error, another status, another console error or a blank page still fail', () => {
    const others: Seen[] = [
      { kind: 'page-error', text: 'page error: boom' },
      { kind: 'response', text: '500 from /api', status: 500, url: `${SITE}/api` },
      { kind: 'response', text: '404 from /missing.js', status: 404, url: `${SITE}/missing.js` },
      { kind: 'console-error', text: 'console error: TypeError', message: 'TypeError: x is undefined' },
      { kind: 'blank', text: '/pricing went blank after first paint' },
    ];
    const judged = judgePage('load /pricing', [asked, refused, ...others]);
    expect(judged.failures).toEqual(others.map(one => one.text));
    expect(judged.challenged).toBeDefined();
  });

  test('with no challenge, a 403 and a failed-to-load error fail the page as before', () => {
    const judged = judgePage('load /pricing', [plain403, failedToLoad, nothingDrawn]);
    expect(judged.failures).toEqual([plain403.text, failedToLoad.text, nothingDrawn.text]);
    expect(judged.challenged).toBeUndefined();
  });
});
