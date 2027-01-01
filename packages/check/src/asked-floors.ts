import { childLists, isBind } from '@inregister/definition';
import type { CompositionNode, Definition, Floor, Tokens } from '@inregister/definition';
import { allCards } from './walk.ts';

/** What a use gives a setting, by name: in the node's own settings, in those of one screen, and in a variant of the block. */
type Given = (setting: string) => unknown;

/** A look some atoms can be drawn in, with the brand settings only it reads. */
interface Look {
  readonly settings: readonly string[];
  /** Whether a use of this atom, given these settings, can be drawn in it. */
  readonly asks: (atom: string, given: Given) => boolean;
}

const named = (value: unknown, look: string): boolean => value === look || isBind(value);
const CODE_MARKS = ['language', 'linenumbers', 'marked', 'added', 'removed', 'was'];

const LOOKS: readonly Look[] = [
  { settings: ['--wash-scrim-soft'], asks: (atom, given) => atom === 'stack' && named(given('scrimstrength'), 'soft') },
  { settings: ['--wash-scrim-strong'], asks: (atom, given) => atom === 'stack' && named(given('scrimstrength'), 'strong') },
  { settings: ['--watermark-ink'], asks: atom => atom === 'watermark' },
  { settings: ['--disclosure-filled-surface'], asks: (atom, given) => atom === 'disclosure' && named(given('look'), 'filled') },
  { settings: ['--disclosure-nested-surface', '--disclosure-nested-tone'], asks: (atom, given) => atom === 'disclosure' && named(given('look'), 'nested') },
  {
    settings: ['--code-keyword', '--code-string', '--code-number', '--code-comment', '--code-name'],
    // Rich text comes with its own code, whose language is known only when it is drawn.
    asks: (atom, given) => atom === 'rich-text' || atom === 'rich-text-editor' || (atom === 'code-sample' && CODE_MARKS.some(mark => given(mark) !== undefined && given(mark) !== false)),
  },
];

/** The brand settings of the looks that no card, page or variant can ask for. */
export function looksNotAsked(definition: Definition): ReadonlySet<string> {
  const left = new Set(LOOKS);
  const see = (atom: string, settings: unknown): void => {
    const given: Given = setting => (settings as Readonly<Record<string, unknown>> | undefined)?.[setting];
    for (const look of left) if (look.asks(atom, given)) left.delete(look);
  };
  const visit = (node: CompositionNode): void => {
    if (node.use !== undefined) for (const settings of [node.props, ...Object.values(node.reach ?? {})]) see(node.use, settings);
    for (const [, children] of childLists(node)) children.forEach(visit);
  };
  for (const card of allCards(definition)) (card.composition ?? []).forEach(visit);
  for (const set of Object.values(definition.variants ?? {})) for (const body of Object.values(set.variants ?? {})) see(set.block, body?.settings);
  return new Set([...left].flatMap(look => look.settings));
}

/**
 * Whether a floor is on a look that nothing draws and that the brand leaves as it comes. A brand is not held to a look no page
 * asks for: the colours that come with it are worked out from the brand's own, which were picked before the look was there.
 */
export function floorNotAsked(definition: Definition, tokens: Tokens, unasked: ReadonlySet<string>, floor: Floor): boolean {
  const asCome = (name: string): boolean => tokens[name] === undefined || tokens[name] === definition.optionalSettings[name]?.default;
  const looks = [floor.text, floor.on].filter(name => unasked.has(name));
  return looks.length > 0 && looks.every(asCome);
}
