import { childLists, isBind, ownValue, resolveToken, stepSetting } from '@inregister/definition';
import type { Bind, BlockCard as Card, CompositionNode, Definition, Floor, Tokens } from '@inregister/definition';
import { allCards } from './walk.ts';

/**
 * The floors a toned checkbox, radio or switch is held to (#375): its box or track at 3 to 1 on what it can stand on. The mark
 * or knob in it is the page's colour, so the same number holds it.
 *
 * The tone's own floors already cover the page, a field, a raised and an overlay surface (a data colour by IR513). In an
 * inverse panel, a filled stack and a band the tick takes the area's words, or the area points the tone at them, so those are
 * held by the area's floors. What is left are the fills that keep the page's tones, and they are read here.
 */
export const TICKS: readonly string[] = ['checkbox', 'radio', 'switch'];

/** Fills of the brand's that a tick can stand on: a footer bar, a closed part, a table's head, a card or a box under a pointer. */
const FILLS: readonly string[] = ['--footer-surface', '--disclosure-surface', '--table-head-surface', '--card-hover-surface', '--halo-tint'];
/** The washes a stack keeps the page's colours on. The action wash and the scrim give what is in them their words colour. */
const WASHES: readonly string[] = ['muted', 'danger', 'success', 'warning', 'clear'];

export interface Ticks {
  /** The tone settings any tick is given. */
  readonly tones: readonly string[];
  readonly picked: boolean;
  readonly washes: readonly string[];
  /** For each of those washes, the data tones of the ticks that can stand on it. */
  readonly washData: Readonly<Record<string, readonly string[]>>;
  /** The data colours of the filled tags a toned tick stands in. */
  readonly fills: readonly string[];
}

export function tickUses(definition: Definition): Ticks {
  const scale = definition.scales['tone'];
  const steps = (scale?.steps ?? []).map(String);
  const data = (definition.scales['fill']?.steps ?? []).map(String);
  const washes = new Set<string>();
  const fills = new Set<string>();
  /** The data tones that can stand on each wash. `unknown` marks a wash that holds a place filled from outside. */
  const washData = new Map<string, Set<string>>();
  /** Whether these nodes, or a composition they place, leave a place for content this walk cannot see. */
  const open = (nodes: readonly CompositionNode[], seen: Set<string>): boolean =>
    nodes.some(node => {
      if (node.outlet !== undefined) return true;
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (used !== undefined && used.kind !== 'coded' && !seen.has(used.name)) {
        seen.add(used.name);
        if (open(used.composition ?? [], seen)) return true;
      }
      return childLists(node).some(([, children]) => open(children, seen));
    });
  let picked = false;
  /** The tones a bound tone can be: where it is a setting of the composition that lists its own, those; else any. */
  const offered = (bind: Bind, props: Card['props']): readonly unknown[] => {
    const name = bind.via === undefined && bind.$bind.startsWith('props.') ? bind.$bind.slice('props.'.length) : '';
    return ownValue(props?.properties, name)?.enum ?? steps;
  };
  /** The tones of the ticks in these nodes and in the compositions they place, each composition read once. */
  const toned = (nodes: readonly CompositionNode[], seen: Set<string>, props: Card['props']): Set<string> => {
    const found = new Set<string>();
    for (const node of nodes) {
      const tone: unknown = node.use !== undefined && TICKS.includes(node.use) ? node.props?.['tone'] : undefined;
      for (const step of isBind(tone) ? offered(tone, props) : [tone]) if (typeof step === 'string' && steps.includes(step)) found.add(step);
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (used !== undefined && used.kind !== 'coded' && !seen.has(used.name)) {
        seen.add(used.name);
        for (const step of toned(used.composition ?? [], seen, used.props)) found.add(step);
      }
      for (const [, children] of childLists(node)) for (const step of toned(children, seen, props)) found.add(step);
    }
    return found;
  };
  const tones = new Set<string>();
  const visit = (nodes: readonly CompositionNode[], props: Card['props']): void => {
    for (const node of nodes) {
      for (const step of toned([{ ...node, use: node.use !== undefined && TICKS.includes(node.use) ? node.use : undefined, slots: {} } as CompositionNode], new Set(), props)) tones.add(step);
      picked ||= node.use === 'card' && node.props?.['picked'] !== undefined && node.props['picked'] !== false;
      // Only a stack, or a tag that holds one, can stand behind a tick. A badge or a button's wash holds none.
      const wash: unknown = node.use === 'stack' || (node.use === 'tag' && toned([node], new Set(), props).size > 0) ? node.props?.['wash'] : undefined;
      for (const one of isBind(wash) ? WASHES : [wash]) {
        if (typeof one !== 'string' || !WASHES.includes(one)) continue;
        washes.add(one);
        // A place filled from outside may hold a tick in any tone a tick is given.
        const under = open([node], new Set()) ? steps : toned([node], new Set(), props);
        washData.set(one, new Set([...(washData.get(one) ?? []), ...under]));
      }
      const fill: unknown = node.use === 'tag' ? node.props?.['fill'] : undefined;
      if (fill !== undefined && toned([node], new Set(), props).size > 0) for (const one of isBind(fill) ? data : [fill]) if (typeof one === 'string') fills.add(one);
      for (const [, children] of childLists(node)) visit(children, props);
    }
  };
  for (const card of allCards(definition)) visit(card.composition ?? [], card.props);
  const settings = (found: Iterable<string>): string[] => (scale === undefined ? [] : [...found].map(step => stepSetting(scale, step)));
  const byWash = Object.fromEntries([...washData].map(([wash, found]) => [wash, settings([...found].filter(step => data.includes(step)))]));
  return { tones: settings(tones), washData: byWash, picked, washes: [...washes], fills: [...fills].map(step => `--${step}`) };
}

/** The floors of one brand, and `rows` are the tinted rows a table of the definition draws. */
export function tickFloors(uses: Ticks, tokens: Tokens, shared: Tokens, rows: readonly string[]): readonly Floor[] {
  const set = (name: string): boolean => (resolveToken(name, tokens, shared) ?? 'initial') !== 'initial';
  const washes = uses.washes.filter(wash => set(`--wash-${wash}`));
  const on = [
    ...FILLS.filter(set),
    // With --chosen-text a picked card gives its ticks that colour, which has a floor of its own on the card's fill.
    ...(uses.picked && !set('--chosen-text') ? [set('--chosen-surface') ? '--chosen-surface' : '--pick-surface'] : []),
    ...uses.fills,
    ...rows,
  ];
  const why = 'A checkbox, radio or switch in a tone must be seen on what it stands on, here and on any fill of the brand it can be placed on.';
  // A data colour is held on a wash only where a tick in it can stand there; the tones of the words are held on every one.
  const data = new Set(Object.values(uses.washData).flat());
  const isData = (tone: string): boolean => /^--data-\d+$/.test(tone) || data.has(tone);
  return uses.tones.flatMap(text => [...on, ...washes.filter(wash => !isData(text) || uses.washData[wash]?.includes(text) === true).map(wash => `--wash-${wash}`)].map(surface => ({ text, on: surface, min: 3, kind: 'non-text' as const, why })));
}
