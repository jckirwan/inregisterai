import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BREAKPOINTS, CONTAINERS, parseResponsive, valueAt } from '@inregister/definition';
import type { Responsive } from '@inregister/definition';
import { gridColumnClasses, readColumns } from '../../web/src/responsive.ts';
import { ROOT, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function read(text: string): Responsive {
  const result = parseResponsive(text, 1, 6);
  if (!('value' in result)) throw new Error(`could not read ${text}: ${result.problem}`);
  return result.value;
}

describe('values that change with width', () => {
  test('follow the screen when written with Tailwind breakpoints', () => {
    expect(read('1 md:2 xl:3')).toEqual({ base: 1, on: { kind: 'screen' }, steps: [{ size: 'md', rem: 48, value: 2 }, { size: 'xl', rem: 80, value: 3 }] });
    expect(read('  2  ')).toEqual({ base: 2, on: { kind: 'screen' }, steps: [] });
  });

  test('follow the nearest container, or a named one, when written with Tailwind container sizes', () => {
    expect(read('1 @md:2')).toEqual({ base: 1, on: { kind: 'container', name: undefined }, steps: [{ size: '@md', rem: 28, value: 2 }] });
    expect(read('1 @3xl/page:2 @6xl/page:3')).toEqual({
      base: 1,
      on: { kind: 'container', name: 'page' },
      steps: [{ size: '@3xl', rem: 48, value: 2 }, { size: '@6xl', rem: 72, value: 3 }],
    });
  });

  test('give the right value at each width', () => {
    const value = read('1 @3xl/page:2 @6xl/page:3');
    expect([30, 48, 60, 72, 90].map(rem => valueAt(value, rem))).toEqual([1, 2, 2, 3, 3]);
  });

  test('are refused, with a reason, when they cannot be read', () => {
    for (const text of ['', 'md:2', '0', '7', '1 tablet:2', '1 md:x', '1 xl:3 md:2', '1 md:2 md:3', '1.5', '1 md:2 @lg:3', '1 @md/a:2 @lg/b:3', '1 @md/Page:2', '1 @huge:2']) {
      expect({ text, refused: 'problem' in parseResponsive(text, 1, 6) }).toEqual({ text, refused: true });
    }
  });

  test('use the same breakpoints and container sizes as Tailwind', () => {
    // Tailwind's own theme, as installed. If Tailwind changes its defaults, this test says so.
    const theme = readFileSync(join(ROOT, 'packages', 'web', 'node_modules', 'tailwindcss', 'theme.css'), 'utf8');
    for (const [name, rem] of Object.entries(BREAKPOINTS)) expect(theme).toContain(`--breakpoint-${name}: ${rem}rem;`);
    for (const [name, rem] of Object.entries(CONTAINERS)) expect(theme).toContain(`--container-${name}: ${rem}rem;`);
  });

  test('become Tailwind grid classes on the web when they follow the screen, and are measured when they follow a container', () => {
    expect(gridColumnClasses(read('1 md:2 xl:3'))).toBe('ir:grid-cols-1 ir:md:grid-cols-2 ir:xl:grid-cols-3');
    expect(gridColumnClasses(read('2 2xl:6'))).toBe('ir:grid-cols-2 ir:2xl:grid-cols-6');
    expect(gridColumnClasses(read('1 @3xl/page:2'))).toBeUndefined();
    expect(readColumns('md:2')).toBeUndefined();
  });
});

describe('the check', () => {
  const withMasonry = (columns: string, container?: string | true): ReturnType<typeof checkWith> =>
    checkWith(d => {
      const page = entry(d, 'team-page');
      page.composition = [{ use: 'container', ...(container === undefined ? {} : { container }), slots: { body: [{ use: 'masonry', props: { columns }, slots: { items: [] } }] } }];
    });

  test('IR122 a count that cannot be read is refused', () => {
    const problems = withMasonry('1 xl:3 md:2');
    expect(codes(problems)).toContain('IR122');
    expect(problems.find(problem => problem.code === 'IR122')?.fix).toContain('"1 @3xl/page:2"');
  });

  test('a count that follows the screen, the nearest container or a named container that exists passes', () => {
    for (const [columns, container] of [['1 md:2 xl:3', undefined], ['1 @md:2', true], ['1 @3xl/page:2 @6xl/page:3', 'page']] as const) {
      expect({ columns, found: codes(withMasonry(columns, container)).filter(code => code.startsWith('IR12')) }).toEqual({ columns, found: [] });
    }
  });

  test('IR124 a count that follows a container nobody names is refused, and the fix names the ones that exist', () => {
    const problems = withMasonry('1 @3xl/main:2', 'page');
    expect(codes(problems)).toContain('IR124');
    expect(problems.find(problem => problem.code === 'IR124')?.fix).toContain('"page"');
  });

  test('IR123 a container must be true or a name of lower-case words', () => {
    // The page is rewritten without its words, so IR214 (an unused word) is not what this test is about.
    const found = (container: string): string[] => codes(withMasonry('1', container)).filter(code => code !== 'IR214');
    for (const container of ['Page', 'side panel', '']) expect({ container, found: found(container) }).toEqual({ container, found: ['IR123'] });
    expect(found('side-panel')).toEqual([]);
  });
});
