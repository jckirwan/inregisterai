import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RELEASE_VERSION } from '../../web/src/release.ts';

/**
 * The published migrate installs the release it was built with, so a new release needs a new migrate published beside it.
 * The newest entry of the changelog says which release that migrate is for.
 */
describe('migrate and the release it installs', () => {
  const read = (name: string): string => readFileSync(join(import.meta.dir, '..', name), 'utf8');
  const newest = read('CHANGELOG.md').split(/^## /m)[1] ?? '';

  test('the newest changelog entry is for the release in this repository', () => {
    expect(newest).toContain(`For release ${RELEASE_VERSION} of InRegisterAi.`);
  });

  test('the newest changelog entry is the version the build gives the package', () => {
    const built = /MIGRATE_VERSION'\] \?\? '([^']+)'/.exec(read('build.ts'))?.[1];
    expect(newest.split(' ')[0]).toBe(built ?? '');
  });
});
