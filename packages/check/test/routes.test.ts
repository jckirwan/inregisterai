import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { addPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const pair = (one: string, two: string) =>
  checkWith(definition => {
    addPage(definition, [], { name: 'one-page', route: one });
    addPage(definition, [], { name: 'two-page', route: two });
  }).filter(problem => problem.code === 'IR189');

describe('two pages that share a route (IR189)', () => {
  test('the sample has none', () => {
    expect(codes(checkWith(() => {}))).not.toContain('IR189');
  });

  test('the same route, said once and naming both pages', () => {
    const found = pair('/a', '/a');
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain('"two-page" and "one-page" share the route "/a"');
  });

  test('a slash at the end makes no difference', () => {
    expect(pair('/a', '/a/')).toHaveLength(1);
  });

  test('what a parameter is called, or how it is written, makes no difference', () => {
    for (const [one, two] of [['/a/:id', '/a/:slug'], ['/a/:id', '/a/[slug]'], ['/a/{id}/b', '/a/:key/b'], ['/a/*', '/a/[...rest]']] as const) expect(pair(one, two)).toHaveLength(1);
  });

  test('routes a router can tell apart are not refused', () => {
    for (const [one, two] of [['/a/:id', '/a/new'], ['/a/:id', '/b/:id'], ['/a/:id', '/a/:id/edit'], ['/a/:id', '/a/*'], ['/a', '/A']] as const) expect(pair(one, two)).toEqual([]);
  });
});
