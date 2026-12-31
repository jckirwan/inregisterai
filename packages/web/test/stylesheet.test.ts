/**
 * One atoms stylesheet per page, and parts in shadow roots (record 0051): the lifecycle, in happy-dom. The CSS itself is held
 * to a real browser by `bun run frameworks` (`tools/frameworks/parts.ts`).
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { RELEASE_VERSION } from '../src/release.ts';

let seen: Record<string, any> = {};

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'stylesheet.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).toBe('');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, any>;
}, 60_000);

describe('the atoms stylesheet is installed once per page', () => {
  test('every caller gets the one sheet, held on the global object', () => {
    expect(seen['once']).toEqual({ adopted: 1, same: true, onGlobal: true });
  });

  test('it stays while any root uses it, a disposer can be called twice, and the last one takes it off', () => {
    expect(seen['afterOne']).toBe(true);
    expect(seen['disposeTwice']).toBe(true);
    expect(seen['afterAll']).toBe(0);
  });

  test('a part unloading never takes the shared sheet from the others', () => {
    expect(seen['partGone']).toEqual({ kept: true, drawnGone: 0, aborted: true, bAlive: true });
  });
});

describe('a second copy, or another release', () => {
  test('a second copy of the same release is refused in development, with the fix', () => {
    expect(seen['devSecondCopy']).toContain('a second copy of the atoms stylesheet is on the page');
    expect(seen['devSecondCopy']).toContain('Fix: build no atoms CSS into a part');
  });

  test('a copy of an older release is refused in development, naming both releases', () => {
    for (const key of ['devOlder', 'devOlderHandedIn']) {
      expect(seen[key]).toContain('from another release');
      expect(seen[key]).toContain('0.6.0');
      expect(seen[key]).toContain(RELEASE_VERSION);
    }
  });

  test('in production it is warned once, naming both releases, the copy is left alone and the page keeps drawing', () => {
    expect(seen['prodOlder']).toBe('ok');
    expect(seen['prodOlder again']).toBe('ok');
    expect(seen['prodWarned']).toBe(1);
    expect(seen['prodWarning']).toContain('0.6.0');
    expect(seen['prodWarning']).toContain(RELEASE_VERSION);
    // Warn only (0051): a stray sheet of a newer release may hold classes the shared one lacks, so it is not switched off.
    expect(seen['prodLeftOn']).toBe(true);
  });

  test('a second brand stylesheet is refused too', () => {
    expect(seen['devBrands']).toContain('a second brand stylesheet is on the page (sample 2222, beside the installed sample 1111)');
    expect(seen['devBrands']).toContain('data-brand on their own root');
  });

  test('a sheet of another release than the runtime is refused', () => {
    expect(seen['devSheetOfAnotherRelease']).toContain(`the atoms stylesheet is from release 0.6.0, and the runtime is from release ${RELEASE_VERSION}`);
  });

  test('a page that links its own sheets is checked when a block meets them', () => {
    expect(seen['checkTwo']).toContain('a second copy');
    expect(seen['checkOne']).toBe('ok');
    expect(seen['checkOlder']).toContain('from release 0.6.0');
  });

  test("the page's own linked sheet is the one shadow parts adopt, and the document keeps its link", () => {
    expect(seen['fromPage']).toEqual({ adopted: 1, documentKeepsLink: 0 });
  });

  test('with nothing to install it says how to hand the sheet in, and the drawer falls back to the light DOM', () => {
    expect(seen['nothing']).toContain('there is no atoms stylesheet to install');
    expect(seen['drawerFallback']).toBe(false);
  });
});

describe('a part in a shadow root', () => {
  test('adopts the same sheet object as every other root, and @property and @font-face go on the document', () => {
    expect(seen['shadow']).toEqual({ sameObject: true, brands: true, pageWide: 1, rootIsInShadow: true });
    // The document's two sheets from its own install, and the page-wide one, kept while part B lives.
    expect(seen['shadowAfterOne']).toEqual({ documentSheets: 3, bKeeps: true });
    expect(seen['shadowAfterAll']).toBe(2);
  });

  test('mounting twice is refused, and a disposed host mounts again in the same shadow root', () => {
    expect(seen['mountTwice']).toContain('already holds a part');
    expect(seen['remount']).toEqual({ sameShadow: true, roots: 1 });
  });

  test('disposed while its mount is still waiting, it installs and draws nothing', () => {
    expect(seen['cancelled']).toEqual({ drew: 0, installed: false });
  });

  test("the page's brand is mirrored onto a host that has none and followed, a host's own brand is kept, and dispose takes the copy off", () => {
    expect(seen['mirror']).toEqual({ mirrored: 'b', followed: 'a', own: 'c' });
    expect(seen['mirrorGone']).toEqual({ plain: null, own: 'c' });
  });

  test('where constructed sheets are missing, each root gets one <style>, taken off on dispose', () => {
    expect(seen['fallback']).toEqual({ styles: 1, pageWide: 1 });
    expect(seen['fallbackGone']).toEqual({ styles: 0, pageWide: 0 });
  });
});
