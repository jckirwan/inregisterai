import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { dropContrastSides, checkWith, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** What brand A is told, with a dark panel and these settings. */
const wheres = (settings: Readonly<Record<string, string>>): string[] =>
  checkWith(d => {
    dropContrastSides(d);
    Object.assign((d as Mutable<Definition>).brands['a'] ?? {}, { '--inverse-panel': '#101418', ...settings });
  }).map(problem => problem.where);

describe('IR505: something always shows the current page in a dark side bar (0114)', () => {
  const MARK = '--inverse-nav-current-mark';
  const FILL = '--inverse-nav-current-surface';

  test('a bright mark passes on the panel and on a fill', () => {
    expect(wheres({ [MARK]: '#ffb400' })).toEqual([]);
    expect(wheres({ [MARK]: '#ffb400', [FILL]: '#2a2f38' })).toEqual([]);
  });

  test('a mark lost on the panel, or on the fill, is refused', () => {
    expect(wheres({ [MARK]: '#2a2f38' })).toEqual([`brands/a.css: ${MARK} on --inverse-panel`]);
    expect(wheres({ [MARK]: '#5a6270', [FILL]: '#4a5160' })).toEqual([`brands/a.css: ${MARK} on ${FILL}`]);
  });

  test('no mark needs a fill that is seen on the panel', () => {
    expect(wheres({ [MARK]: 'transparent' })).toEqual(['brands/a.css: --inverse-panel on --inverse-panel']);
    expect(wheres({ [MARK]: 'transparent', [FILL]: '#2a2f38' })).toEqual([`brands/a.css: ${FILL} on --inverse-panel`]);
    expect(wheres({ [MARK]: 'transparent', [FILL]: '#3566e6' })).toEqual([]);
  });
});
