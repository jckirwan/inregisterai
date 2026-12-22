import { childLists } from '@inregister/definition';
import type { CompositionNode, Definition, Floor, Tokens } from '@inregister/definition';
import { allCards } from './walk.ts';

/** The colour each row tone of a table is a share of, as the table draws it (issue 354). */
const TINTS: Readonly<Record<string, string>> = { muted: '--color-text', warning: '--color-warning', danger: '--color-danger', chosen: '--color-action' };
/** The words that may be written on a row, and the marks that may be drawn on it. */
const WORDS = ['--color-text', '--color-muted', '--color-secondary', '--color-action', '--color-accent', '--color-danger', '--color-success', '--color-warning'];
const MARKS = [1, 2, 3, 4, 5, 6, 7, 8].map(step => `--data-${step}`);
/** The surfaces a table may stand on. */
const SURFACES = ['--color-surface', '--color-raised', '--color-overlay'];

/** Which of the table's row looks any page or composition asks for. */
function asked(definition: Definition): { readonly tones: boolean; readonly hover: boolean } {
  let tones = false;
  let hover = false;
  const visit = (nodes: readonly CompositionNode[]): void => {
    for (const node of nodes) {
      if (node.use === 'table') {
        tones ||= node.props?.['rowtones'] !== undefined;
        hover ||= node.props?.['rowhover'] !== undefined && node.props['rowhover'] !== false;
      }
      for (const [, children] of childLists(node)) visit(children);
    }
  };
  for (const card of allCards(definition)) visit(card.composition ?? []);
  return { tones, hover };
}

/**
 * The floors a tinted row is held to, and the tints themselves as settings to measure against: each tone, and the hover tint,
 * over each surface. None unless some table asks for them, so a brand is not held to a look no page draws.
 */
export function rowFloors(definition: Definition): { readonly tints: Tokens; readonly floors: readonly Floor[] } {
  const { tones, hover } = asked(definition);
  const looks: [string, string, string][] = [
    ...(tones ? Object.entries(TINTS).map(([tone, colour]): [string, string, string] => [`a ${tone} row`, colour, '--row-tint']) : []),
    ...(hover ? [['a row under a pointer', '--color-text', '--row-hover-tint'] as [string, string, string]] : []),
  ];
  const tints: Record<string, string> = {};
  const floors: Floor[] = [];
  for (const [look, colour, share] of looks) {
    for (const surface of SURFACES) {
      const on = `${look} on ${surface}`;
      tints[on] = `color-mix(in srgb, var(${colour}) var(${share}), var(${surface}))`;
      const why = `Words and marks in ${look} of a table must be readable on it. A smaller "${share}" makes the tint weaker.`;
      for (const text of WORDS) floors.push({ text, on, min: 4.5, kind: 'text', why });
      for (const text of MARKS) floors.push({ text, on, min: 3, kind: 'non-text', why });
    }
  }
  return { tints, floors };
}
