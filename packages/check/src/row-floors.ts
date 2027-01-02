import { childLists, resolveToken, stepSetting } from '@inregister/definition';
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

/** The words and fill of each dark area (0091): an inverse panel, and a section filled with the action or the solid wash. */
const DARK: readonly (readonly [string, string])[] = [['--inverse-text', '--inverse-panel'], ['--wash-action-text', '--wash-action'], ['--wash-solid-text', '--wash-solid']];

/** The tones any toggle button gives its symbol. */
function symbolTones(definition: Definition): string[] {
  const found = new Set<string>();
  const visit = (nodes: readonly CompositionNode[]): void => {
    for (const node of nodes) {
      for (const name of node.use === 'toggle-button' ? ['icontone', 'pressedtone'] : []) {
        const step = node.props?.[name];
        const scale = definition.scales['tone'];
        if (typeof step === 'string' && scale !== undefined) found.add(stepSetting(scale, step));
      }
      for (const [, children] of childLists(node)) visit(children);
    }
  };
  for (const card of allCards(definition)) visit(card.composition ?? []);
  return [...found];
}

/**
 * The floors a toggle button under a pointer is held to (0083): the brand's share of its words colour over each surface, and
 * over the chosen fill. None for a brand that draws no such fill, so what is already held is not said twice.
 */
export function toggleHoverFloors(definition: Definition, brand: Tokens): { readonly tints: Tokens; readonly floors: readonly Floor[] } {
  const share = resolveToken('--toggle-hover-tint', brand, definition.sharedTokens);
  if (share === undefined || /^\s*0(\.0+)?%?\s*$/.test(share)) return { tints: {}, floors: [] };
  const tints: Record<string, string> = {};
  const floors: Floor[] = [];
  const why = 'Words and symbols on a toggle button under a pointer must be readable. A smaller "--toggle-hover-tint" makes the fill lighter.';
  const hovered = (surface: string): string => {
    const on = `a toggle button under a pointer on ${surface}`;
    tints[on] = `color-mix(in srgb, var(--color-text) var(--toggle-hover-tint), var(${surface}))`;
    return on;
  };
  // Surfaces of one colour are measured once, so a brand is told once.
  const colour = (surface: string): string => resolveToken(surface, brand, definition.sharedTokens) ?? surface;
  for (const surface of SURFACES.filter((one, index) => SURFACES.findIndex(other => colour(other) === colour(one)) === index)) {
    const on = hovered(surface);
    for (const text of ['--color-text', '--color-muted']) floors.push({ text, on, min: 4.5, kind: 'text', why });
    floors.push({ text: '--chosen-line', on, min: 3, kind: 'non-text', why, unset: { '--chosen-line': '--pick-line' } });
    for (const text of symbolTones(definition)) floors.push({ text, on, min: 3, kind: 'non-text', why });
  }
  // A brand's own resting fill is a surface of its own. It takes no symbol tone, which needs a clear wash.
  if ((resolveToken('--toggle-surface', brand, definition.sharedTokens) ?? 'initial') !== 'initial') {
    const on = hovered('--toggle-surface');
    for (const text of ['--color-text', '--color-muted']) floors.push({ text, on, min: 4.5, kind: 'text', why });
  }
  // In a dark area the words and every symbol take the area's words, so that one pair is measured under the same fill.
  for (const [text, fill] of DARK) {
    const on = `a toggle button under a pointer on ${fill}`;
    tints[on] = `color-mix(in srgb, var(${text}) var(--toggle-hover-tint), var(${fill}))`;
    floors.push({ text, on, min: 4.5, kind: 'text', why });
  }
  // On a scrim the fill lies on a see-through layer, which lies on a picture (0107).
  const on = 'a toggle button under a pointer on --wash-scrim';
  tints[on] = 'color-mix(in srgb, var(--wash-scrim-text) var(--toggle-hover-tint), var(--wash-scrim))';
  floors.push({ text: '--wash-scrim-text', on, min: 4.5, kind: 'text', behind: 'anything', why });
  return { tints, floors };
}

/**
 * The floor of a chosen row's own fill (0325): every word and mark in the row takes the one colour of words, so that one pair
 * is held. None for a brand that gives no fill.
 */
export function chosenRowFloors(tokens: Tokens): readonly Floor[] {
  if ((tokens['--row-chosen-surface'] ?? 'initial') === 'initial') return [];
  const why = 'Words and marks on a chosen row of a table must be readable on its fill. Give "--row-chosen-text" a colour that reads on it.';
  return [{ text: '--row-chosen-text', on: '--row-chosen-surface', min: 4.5, kind: 'text', why, unset: { '--row-chosen-text': '--color-text' } }];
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
