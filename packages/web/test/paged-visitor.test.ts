/** A signed-in visitor's own list: the view is in the address, and goes with them (records 0088, 0073, 0092). */
import { expect, setDefaultTimeout, test } from 'bun:test';
import { join } from 'node:path';
import { check } from '../../check/src/index.ts';
import { visitorPaged } from './paged-definition.ts';

setDefaultTimeout(60_000);

test('the recipe over a visitor\'s call passes the check', () => {
  expect(check(visitorPaged()).filter(problem => problem.severity === 'error')).toEqual([]);
});

test('signing out leaves no rows and no words of the last visitor, and a page past the end of the next one\'s goes to page 1', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'paged-visitor.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
  if (seen['ana'] === undefined) throw new Error(run.stderr.toString());
  expect(seen).toEqual({
    asking: { rows: null, address: '/books?page=3', q: '', typed: '', page: 3 },
    ana: { rows: 'ana row 3', address: '/books?page=3', q: '', typed: '', page: 3 },
    searched: { rows: 'ana row 3', address: '/books?page=3', q: 'private', typed: 'private', page: 3 },
    // The page number was pressed and says nothing about anyone, so it stays. The words and the rows do not.
    signedOut: { rows: null, address: '/books?page=3', q: '', typed: '', page: 3 },
    ben: { rows: 'ben row 1', address: '/books', q: '', typed: '', page: 1 },
    askedForBen: ['ben  3', 'ben  1'],
    drawnBefore: 'ana private words',
    drawnAfter: '',
    forgotten: '',
    movedOn: false,
    lateData: false,
    olderState: false,
    waking: true,
    leftWaking: { hers: false, typed: false, drawing: false, drawn: true },
    lateWaking: false,
    wakingAgain: true,
    leftAtOnce: { hers: false, typed: false, drawing: false, drawn: true },
    lateAtOnce: false,
    linkSignedOut: { rows: null, address: '/books?sort=year&page=2', q: '', typed: '', page: 2 },
    linkSignedIn: { rows: 'ana row 2', address: '/books?sort=year&page=2', q: '', typed: '', page: 2 },
    // The recipe's page does not say it needs a signed-in visitor, so the call is tried and says why it was not made.
    errors: ['InRegisterAi: the call "books.search" for "books" on "books-page" failed: No visitor is signed in.'],
  });
});
