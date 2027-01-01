import { ownValue } from './own.ts';
import type { BlockCard, Definition, PrintDefault, Tokens } from './types.ts';

/**
 * Print (0032). One set of print values in each brand, sized for the page; phones take none.
 *
 * The paper is white, fixed by the product. A brand's `--print-*` settings say the ink: the colour of words, of quieter words,
 * of links and of lines, the size of body text and the margins of the page. On paper every setting the floors measure is
 * pointed at the paper or at one of those inks, so a dark brand prints dark on white and every floor is measured again on it.
 */
export const PAPER = '#FFFFFF';

/** The brand settings that hold print values. Each is optional, with a product default, and has a floor like any other setting. */
export const PRINT_SETTINGS = ['--print-ink', '--print-muted', '--print-action', '--print-line', '--print-text-size', '--print-margin'] as const;
// The print value of each data colour, and of the words on it, is `--print-data-<n>` and `--print-data-<n>-text`.

/** Whether a setting is a print value, which only the page's print styles read. */
export const isPrintSetting = (name: string): boolean => name.startsWith('--print-');

/**
 * A data colour and the words drawn on it keep their meaning on paper: each takes its print value, `--print-data-<n>` and
 * `--print-data-<n>-text`, which is the screen colour unless the brand says otherwise. A dark brand's light chart colours need
 * darker ones on white.
 */
const isDataColour = (name: string): boolean => /^--data-\d+(-text)?$/.test(name);

/** Words in a quieter colour: muted and disabled. They print in the brand's quieter ink. */
const QUIET = new Set(['--color-muted', '--color-disabled']);
/** The colour of links and actions. It prints in the brand's link ink. */
const ACTION = new Set(['--color-action', '--color-action-hover']);

/**
 * An inverse panel on paper (0047). Its settings are set inline on the panel, so print styles cannot turn it back into the page;
 * it prints as it draws, in ink with the paper's colour for its words. Its accent takes the words' colour, and a card inside it
 * the panel's fill, so every pair the floors hold inside it still reads on paper.
 */
const INVERSE_ON_PAPER: Readonly<Record<string, string>> = {
  '--inverse-panel': 'var(--print-ink)',
  '--inverse-text': PAPER,
  '--inverse-accent': PAPER,
  '--inverse-raised': 'var(--print-ink)',
  '--inverse-line': 'var(--print-line)',
  '--inverse-muted': 'initial',
  '--inverse-button-surface': PAPER,
  '--inverse-button-text': 'var(--print-ink)',
  '--inverse-quiet-surface': 'var(--print-ink)',
  '--inverse-quiet-text': PAPER,
  '--inverse-quiet-hover-surface': 'var(--print-ink)',
  '--inverse-quiet-hover-text': PAPER,
};

/** A brand's own fills for a chosen control, a tab, a table head and a card under a pointer are for the screen: on paper it is drawn in the paper and ink a tick box takes. */
const CHOSEN_ON_PAPER: Readonly<Record<string, string>> = {
  '--tab-selected-surface': 'initial',
  '--tab-underline-surface': 'initial',
  '--tab-underline-text': 'initial',
  '--table-head-surface': 'initial',
  '--card-hover-surface': 'initial',
  // A wash from one colour to another is a flat wash on paper (0111): its first colour is pointed at the paper.
  '--wash-action-end': 'initial',
  '--chosen-surface': 'initial',
  '--chosen-text': 'initial',
  '--chosen-line': 'initial',
  '--day-picked-surface': 'initial',
  '--day-picked-text': 'initial',
  '--day-picked-line': 'initial',
  '--nav-current-surface': 'initial',
  '--nav-current-text': 'initial',
  '--nav-current-mark': 'initial',
  '--inverse-nav-current-surface': 'initial',
  '--inverse-nav-current-mark': 'initial',
  '--side-link-text': 'initial',
  '--inverse-side-link-text': 'initial',
};

/**
 * What each brand setting the floors measure points at on paper: a surface at the paper, words at an ink, an edge at the line
 * ink. Worked out from the floors, so a floor a customer adds is printed too. The page's own pair is fixed first. A setting
 * that is a surface in one floor and words in another is left as it is, and the floors measure it on paper as it stands.
 */
export function printOverrides(definition: Pick<Definition, 'floors'>): Tokens {
  const surfaces = new Set<string>();
  const words = new Set<string>();
  const edges = new Set<string>();
  const data = new Set<string>();
  for (const floor of definition.floors) {
    for (const name of [floor.on, floor.text]) if (isDataColour(name)) data.add(name);
    if (!isDataColour(floor.on)) surfaces.add(floor.on);
    if (isDataColour(floor.text)) continue;
    if (floor.kind === 'non-text') edges.add(floor.text);
    else words.add(floor.text);
  }
  // A line under a link follows its words on paper: a brand's own line colour is for its screen surfaces.
  const out: Record<string, string> = { '--color-surface': PAPER, '--color-text': 'var(--print-ink)', '--link-line-colour': 'currentColor', ...INVERSE_ON_PAPER, ...CHOSEN_ON_PAPER };
  for (const name of surfaces) {
    if (Object.hasOwn(out, name) || words.has(name) || edges.has(name)) continue;
    out[name] = PAPER;
  }
  for (const name of words) {
    if (Object.hasOwn(out, name) || surfaces.has(name)) continue;
    out[name] = QUIET.has(name) ? 'var(--print-muted)' : ACTION.has(name) ? 'var(--print-action)' : 'var(--print-ink)';
  }
  for (const name of edges) {
    if (Object.hasOwn(out, name) || surfaces.has(name)) continue;
    out[name] = 'var(--print-line)';
  }
  for (const name of [...data].sort()) out[name] = `var(--print-${name.slice(2)})`;
  // A camera reads a code's dark on light, so its dark takes the body ink, not the lighter ink of an edge.
  if (out['--qr-ink'] !== undefined) out['--qr-ink'] = 'var(--print-ink)';
  // Body text takes the print size, sized for the page rather than the screen.
  out['--text-body'] = 'var(--print-text-size)';
  return out;
}

/** A brand's settings as they stand on paper: its own, with the print overrides laid over them. */
export function printTokens(definition: Pick<Definition, 'floors'>, tokens: Tokens): Tokens {
  return { ...tokens, ...printOverrides(definition) };
}

/**
 * Whether a block is on paper when a use says nothing about it. The card says so; a coded block whose card says nothing and is
 * made only from blocks hidden in print is hidden too (a menu made from a button), so blocks inherit from
 * their atoms. Anything else prints.
 */
export function printDefault(definition: Pick<Definition, 'entries'>, name: string, seen: ReadonlySet<string> = new Set()): PrintDefault {
  const card: BlockCard | undefined = Object.hasOwn(definition.entries, name) ? definition.entries[name] : undefined;
  if (card === undefined || seen.has(name)) return 'prints';
  if (card.print === 'hidden' || card.print === 'prints') return card.print;
  const from = card.kind === 'coded' ? (card.madeFrom ?? []) : [];
  if (from.length === 0) return 'prints';
  const inner = new Set([...seen, name]);
  return from.every(part => printDefault(definition, part, inner) === 'hidden') ? 'hidden' : 'prints';
}

/** The names of every block hidden in print when a use says nothing, sorted. */
export function hiddenInPrint(definition: Pick<Definition, 'entries'>): string[] {
  return Object.keys(definition.entries)
    .filter(name => ownValue(definition.entries, name)?.level !== 'page' && printDefault(definition, name) === 'hidden')
    .sort();
}
