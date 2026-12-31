import { resolveToken } from '@inregister/definition';
import type { Floor, Tokens } from '@inregister/definition';

/**
 * The floors of a calendar's own colours (0179). Each is held only where the brand sets one of them: unset, a day is drawn in
 * the chosen and highlight colours, which have floors of their own, so a brand is not told twice.
 */
export function dayFloors(tokens: Tokens, shared: Tokens): readonly Floor[] {
  const set = (name: string): boolean => (resolveToken(name, tokens, shared) ?? 'initial') !== 'initial';
  const first = (...names: readonly string[]): string => names.find(set) ?? (names.at(-1) as string);
  const floors: Floor[] = [];
  if (set('--day-picked-surface') || set('--day-picked-text')) {
    floors.push({ text: first('--day-picked-text', '--chosen-text', '--color-text'), on: first('--day-picked-surface', '--chosen-surface', '--pick-surface'), min: 4.5, kind: 'text', why: 'The number of a picked day must be readable on its fill.' });
  }
  if (set('--day-picked-line')) floors.push({ text: '--day-picked-line', on: '--color-surface', min: 3, kind: 'non-text', why: 'The edge of a picked day must be visible on the page.' });
  if (set('--day-range-surface')) floors.push({ text: '--color-text', on: '--day-range-surface', min: 4.5, kind: 'text', why: 'The days between the ends of a range must be readable on the band.' });
  if (set('--day-weekend-surface')) {
    floors.push({ text: '--color-text', on: '--day-weekend-surface', min: 4.5, kind: 'text', why: 'A weekend day must be readable on its tint.' });
    floors.push({ text: '--color-muted', on: '--day-weekend-surface', min: 4.5, kind: 'text', why: "A closed day, a day of another month and a column's name must be readable on the weekend tint." });
  }
  if (set('--day-today-line')) floors.push({ text: '--day-today-line', on: '--color-surface', min: 3, kind: 'non-text', why: 'The ring round today must be visible on the page.' });
  if (set('--day-range-line')) floors.push({ text: '--day-range-line', on: '--color-surface', min: 3, kind: 'non-text', why: 'The edge of a picked range must be visible on the page.' });
  if (set('--day-refused-text')) floors.push({ text: '--day-refused-text', on: '--color-surface', min: 4.5, kind: 'text', why: 'The number of a closed day must be readable.' });
  if (set('--day-weekend-text')) floors.push({ text: '--day-weekend-text', on: first('--day-weekend-surface', '--highlight-surface'), min: 4.5, kind: 'text', why: 'The number of a weekend day must be readable on its tint.' });
  return floors;
}
