/** A signed-in visitor's own list: the view is in the address, and goes with them (records 0088, 0073, 0092). */
import { expect, setDefaultTimeout, test } from 'bun:test';
import { join } from 'node:path';
import { check } from '../../check/src/index.ts';
import { visitorPaged } from './paged-definition.ts';

setDefaultTimeout(60_000);

test('the recipe over a visitor\'s call passes the check', () => {
  expect(check(visitorPaged()).filter(problem => problem.severity === 'error')).toEqual([]);
});

test('a link to page 3 is kept while sign-in is checked, and signing out leaves the next person at page 1 with no rows of the last', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'paged-visitor.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
  if (seen['ana'] === undefined) throw new Error(run.stderr.toString());
  const view = { address: '/books?q=a&page=3', q: 'a', page: 3 };
  expect(seen).toEqual({
    asking: { rows: null, ...view },
    ana: { rows: 'ana row 3', ...view },
    signedOut: { rows: null, address: '/books', q: '', page: 1 },
    ben: { rows: 'ben row 1', address: '/books', q: '', page: 1 },
    askedForBen: ['ben  1'],
    linkSignedOut: { rows: null, address: '/books?q=sea&page=2', q: 'sea', page: 2 },
    linkSignedIn: { rows: 'ana row 2', address: '/books?q=sea&page=2', q: 'sea', page: 2 },
    // The recipe's page does not say it needs a signed-in visitor, so the call is tried and says why it was not made.
    errors: ['InRegisterAi: the call "books.search" for "books" on "books-page" failed: No visitor is signed in.'],
  });
});
