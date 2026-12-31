import { describe, expect, test } from 'bun:test';
import { movesScreens, parseResponsive, screensProblems, screenWidths, withScreens } from '../src/index.ts';

/** Where each screen step starts (0220). */

/** The queries the built stylesheet holds, as the release writes them. */
const BUILT =
  '@media (min-width:40rem){.a{max-width:40rem}}.ir\\:container{width:100%;@media (min-width:48rem){&{max-width:48rem!important}}}' +
  '@media not all and (min-width:64rem){.b{display:none}}:root{--ir-breakpoint-xl:80rem}@container (min-width:48rem){.c{color:red}}.d{max-width:48rem}';

describe('screen widths', () => {
  test('with nothing said, or the usual widths said, the text is given back as it is', () => {
    expect(withScreens(BUILT, undefined)).toBe(BUILT);
    expect(withScreens(BUILT, { md: '48rem' })).toBe(BUILT);
    expect(movesScreens({ md: '48rem' })).toBe(false);
  });

  test('the product queries move, all in one pass, and a container query does not', () => {
    const css = withScreens(BUILT, { sm: '48rem', md: '56.25rem', lg: '75rem', xl: '90rem' });
    expect(css).toContain('@media (min-width:48rem){.a{max-width:48rem}}');
    expect(css).toContain('@media (min-width:56.25rem){&{max-width:56.25rem!important}}');
    expect(css).toContain('@media not all and (min-width:75rem){');
    expect(css).toContain('--ir-breakpoint-xl:90rem');
    expect(css).toContain('@container (min-width:48rem){');
    expect(css).toContain('.d{max-width:48rem}');
  });

  test('a stylesheet with no screen query is refused, loudly', () => {
    expect(() => withScreens('.a{color:red}', { md: '56rem' })).toThrow('no screen query');
  });

  test('a width must be rem, above 20rem, and wider than the step before', () => {
    expect(screensProblems({ phone: '30rem' }).map(one => one.kind)).toEqual(['shape']);
    expect(screensProblems({ md: '900px' }).map(one => one.kind)).toEqual(['width']);
    expect(screensProblems({ sm: '20rem' }).map(one => one.kind)).toEqual(['width']);
    expect(screensProblems({ md: '70rem' }).map(one => one.kind)).toEqual(['order']);
    expect(screensProblems({ md: '56rem', lg: '75rem' })).toEqual([]);
    expect(screenWidths({ md: '900px' }).md).toBe(48);
  });

  test('a responsive value reads the widths it is given', () => {
    const read = parseResponsive('1 md:2', 1, 6, screenWidths({ md: '56.25rem' }));
    expect('value' in read && read.value.steps[0]?.rem).toBe(56.25);
  });
});
