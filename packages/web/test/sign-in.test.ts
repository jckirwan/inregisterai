import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

/**
 * The signed-in visitor end to end (0060): the real gateway with a stand-in identity provider, the contract layer and
 * `ir-page`, in a fake DOM. See `dom/sign-in.dom.ts` for each step.
 */
type Seen = Record<string, Record<string, unknown>> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'sign-in.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('a page that needs a signed-in visitor', () => {
  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });

  test('before the gateway answers, nothing is drawn, the page says it is busy, and none of its calls is made', () => {
    expect(seen['first']).toEqual({ busy: 'true', children: 0, calls: 0 });
  });

  test('with no one signed in, the sign-in step is drawn in its place, and its call never leaves', () => {
    expect(seen['signedOut']).toEqual({ status: 'signed-out', shown: 'home-page', calls: 0, sent: ['/session'] });
  });

  test('signed in, the page is drawn with its data, and no token reaches page code, state or storage', () => {
    expect(seen['signedIn']).toEqual({ status: 'signed-in', shown: 'team-page', people: true, hasField: true, chosen: 'team', tokenSeen: false });
  });

  test('a refused call is refreshed once, never in a loop, then the visitor is signed out and their data goes', () => {
    expect(seen['expired']).toEqual({ status: 'expired', refreshes: 1, apiCalls: 1, shown: 'home-page', peopleGone: true, cached: 'nothing', chosen: '', stored: [], cookie: null });
  });

  test('signed in again, the page comes back with what the visitor had typed', () => {
    expect(seen['back']).toEqual({ status: 'signed-in', shown: 'team-page', people: true, typedKept: 'kept@example.com' });
  });

  test('someone else signing in on the same browser is not given what the first visitor typed (security review)', () => {
    expect(seen['other']).toEqual({ typedKept: '', shown: 'team-page' });
  });

  test('what was typed is given back only for a short time (security review)', () => {
    expect(seen['late']).toEqual({ typedKept: '' });
  });

  test('a chosen sign-out leaves no visitor data in any cache, slice, storage or cookie; public answers stay', () => {
    expect(seen['signOut']).toEqual({ status: 'signed-out', visitorCached: 'nothing', publicCached: 'something', chosen: '', stored: [], cookie: null, providerSignedOut: true, shown: 'home-page', tokenSeen: false });
  });
});
