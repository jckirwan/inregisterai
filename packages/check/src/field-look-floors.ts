import { childLists, isBind, ownValue, resolveToken, stepSetting, variantKey } from '@inregister/definition';
import type { CompositionNode, Definition, Floor } from '@inregister/definition';
import { problemList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { leastPixels } from './scales.ts';
import { allCards, usesByBlock } from './walk.ts';
import type { Use } from './walk.ts';

/**
 * A field drawn in a look of its own (its `look` setting) is held to the floors a field is held to. Filled takes the brand's
 * `--field-filled-surface`; outlined, underlined and bare stand on the page. A brand is held only to the looks a page asks for.
 */
export const FIELDS: readonly string[] = ['text-field', 'text-area', 'number-field', 'date-field', 'time-field', 'select'];

const SURFACES: Readonly<Record<string, string>> = { filled: '--field-filled-surface', outlined: '--color-surface', underlined: '--color-surface', bare: '--color-surface' };

/** Every use of a block in a card or a page, with the file it is in. */
function* nodesOf(definition: Definition): Generator<{ readonly node: CompositionNode; readonly card: string; readonly file: string }> {
  for (const card of allCards(definition)) {
    const left = [...(card.composition ?? [])];
    for (let node = left.pop(); node !== undefined; node = left.pop()) {
      yield { node, card: card.name, file: card.file };
      for (const [, children] of childLists(node)) left.push(...children);
    }
  }
}

/** Every field a card or a page draws. */
function* fieldsUsed(definition: Definition): Generator<{ readonly node: CompositionNode; readonly card: string; readonly file: string }> {
  for (const use of nodesOf(definition)) {
    const { node } = use;
    // A button drawn as a field, with a field's look, is held as a field is.
    if (node.use !== undefined && (FIELDS.includes(node.use) || (node.use === 'button' && node.props?.['look'] !== undefined))) yield use;
  }
}

/** What a use gives a setting: its own value, or else that of the variant it picks. A variant taken from a value may be any of the block's. */
function given(definition: Definition, node: CompositionNode, setting: string): readonly unknown[] {
  const own: unknown = node.props?.[setting];
  if (own !== undefined) return [own];
  const variant: unknown = node.props?.['variant'];
  if (variant === undefined) return [];
  const sets = Object.values(definition.variants ?? {}).filter(set => set.block === node.use);
  return sets.flatMap(set => Object.entries(set.variants ?? {}).flatMap(([name, body]) => {
    const value: unknown = isBind(variant) || variantKey(set, name) === variant ? ownValue(body?.settings, setting) : undefined;
    return value === undefined ? [] : [value];
  }));
}

/**
 * The looks a use may draw. One handed through from a composition's own setting (0235) is what the uses of that composition
 * write there, so a composition that only can take a look asks nothing of a brand. One from any other value may be any of them.
 * Each composition's setting is followed once for all fields (`seen`): its looks are then already among those asked.
 */
function looksAsked(definition: Definition, uses: ReadonlyMap<string, readonly Use[]>, node: CompositionNode, card: string, setting: string, seen: Set<string>): readonly unknown[] {
  return given(definition, node, setting).flatMap(look => {
    if (!isBind(look)) return [look];
    const own = look.via === undefined && look.as === undefined && look.$bind.startsWith('props.') ? look.$bind.slice('props.'.length) : undefined;
    if (own === undefined || own.includes('.')) return Object.keys(SURFACES);
    const key = `${card}.${own}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return (uses.get(card) ?? []).flatMap(use => looksAsked(definition, uses, use.node, use.card.name, own, seen));
  });
}

/** Everything a floor asks for, without the words of why. */
const pairOf = ({ why: _why, ...asks }: Floor): string => JSON.stringify(Object.entries(asks).sort(([a], [b]) => a.localeCompare(b)));

export function fieldLookFloors(definition: Definition): readonly Floor[] {
  const asked = new Set<string>();
  const uses = usesByBlock(definition);
  const seen = new Set<string>();
  for (const { node, card } of fieldsUsed(definition)) {
    for (const one of looksAsked(definition, uses, node, card, 'look', seen)) {
      const surface = typeof one === 'string' && Object.hasOwn(SURFACES, one) ? SURFACES[one] : undefined;
      if (surface !== undefined) asked.add(surface);
    }
  }
  const fields = definition.floors.filter(floor => floor.on === '--field-surface');
  // A pair the brand is held to on that surface anyway is not said twice.
  const held = new Set(definition.floors.map(pairOf));
  return [...asked].flatMap(surface => fields.map(floor => ({ ...floor, on: surface })).filter(floor => !held.has(pairOf(floor))));
}

/** Under this an iPhone zooms the page in when a person enters the field, and does not zoom back. */
const ZOOMS_UNDER = 16;

/** IR535 (warning): a field's own `size` is under 16px on the smallest screen. A field that names no size is the brand's body size, and is not told of. */
export function fieldZoom(definition: Definition): Problem[] {
  const out = problemList();
  const scale = definition.scales['size'];
  if (scale === undefined) return out;
  const sized = [...fieldsUsed(definition)].filter(used => used.node.use !== 'button').flatMap(used => given(definition, used.node, 'size').map(size => ({ ...used, size })));
  for (const { node, card, file, size } of sized) {
    const step = typeof size === 'string' ? size.trim().split(/\s+/)[0] : undefined;
    const known = scale.steps.find(one => String(one) === step);
    if (known === undefined) continue;
    const setting = stepSetting(scale, known);
    const small = Object.entries(definition.brands).flatMap(([id, tokens]) => {
      const value = resolveToken(setting, tokens, definition.sharedTokens);
      const pixels = value === undefined ? undefined : leastPixels(value);
      return pixels !== undefined && pixels < ZOOMS_UNDER ? [`${pixels}px in brand "${id}"`] : [];
    });
    if (small.length === 0) continue;
    out.push(
      warning('IR535', `"${card}" draws the words of a "${node.use}" at "${step}" on a phone (${small.join(', ')}), under ${ZOOMS_UNDER}px. An iPhone zooms the page in when a person enters such a field.`, file, `Give it a step of ${ZOOMS_UNDER}px or more on the smallest screen and the smaller one from a size up, such as "lede md:${step}", or leave it if the zoom is meant.`),
    );
  }
  return out;
}
