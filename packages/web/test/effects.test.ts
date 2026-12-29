import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> & { errors: string[] };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'effects.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('a step that waits, in the live runtime (0134)', () => {
  test('a debounced step asks once with the newest words, the step after it does not wait, and once is once', () => {
    expect(seen['typing']).toEqual({ soon: ['search.typed b', 'search.started', 'search.typed bo', 'search.typed boo'], then: ['search.ask boo'] });
  });

  test('a step still waiting when its page goes is not taken', () => {
    expect(seen['left']).toEqual([]);
  });
});

describe('copy-text and share-link', () => {
  test('copy-text copies its words and says so', () => {
    expect(seen['copy']).toEqual({ said: ['said.copied'], copied: ['AB-12'] });
  });

  test('with nothing to copy, or a browser that refuses, it says failed', () => {
    expect(seen['copyNothing']).toEqual({ said: ['said.failed'], copied: [] });
    expect(seen['refused']).toEqual(['said.failed']);
  });

  test("share-link opens the device's own share, with the whole address", () => {
    expect(seen['share']).toEqual({ said: ['said.shared'], here: ['said.shared'], shared: [{ url: 'http://localhost/plans', title: 'Plans' }, { url: 'http://localhost/here' }] });
  });

  test('where the browser has none it copies the link, and says that it copied', () => {
    expect(seen['shareByCopy']).toEqual({ said: ['said.copied'], copied: ['http://localhost/plans'] });
  });

  test('an address that is not a web page is never shared', () => {
    expect(seen['trick']).toEqual({ said: ['said.failed'], copied: [] });
  });

  test('a person who closes the share window is told nothing, and a share that broke is said', () => {
    expect(seen['closed']).toEqual([]);
    expect(seen['broken']).toEqual(['said.failed']);
  });
});

describe('focus as one page takes the place of another', () => {
  test("it goes to the new page's title, not on the first page and not when the same page is drawn again", () => {
    expect(seen['focus']).toEqual({ first: 'nowhere', onLink: 'a On', again: 'a On', second: { at: 'h1 Second', tabindex: '-1' }, tabindexAfter: false });
  });

  test('a person typing outside the page keeps their place, and a page with no title takes focus itself', () => {
    expect(seen['focusOutside']).toEqual({ typing: 'input', noTitle: true });
  });

  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });
});
