/**
 * One composition drawn by itself, such as a block in a post of a content system (0149). A block is drawn as a page of its own
 * that holds that composition and nothing else, with no frame, so there is still one drawer and one way to take HTML over.
 *
 * What is handed in is only ever a value. The page's composition binds each setting and each word to its place in the page's
 * content, so nothing in them is read as a bind, a word, an action or a node, whatever it looks like.
 *
 * This file loads no block, so the drawing service asks it too.
 */
import type { CompositionNode } from '@inregister/definition';
import { validate } from '@inregister/definition/schema';
import type { WebBlockCard, WebDefinition, WebPageCard } from '../definition.ts';
import { ownValue } from '../own.ts';

/** A place for the site's own content in a slot, by name (0106). It is drawn as one empty element, `data-ir-place="<name>"`. */
export interface PlaceInSlot {
  readonly place: string;
}

/** A composition, and the values it is drawn with. */
export interface GivenBlock {
  /** The composition's registered name, such as `plan-card`. */
  readonly block: string;
  /** Its settings, by the names on its card, and `variant` where it has any. */
  readonly props?: Readonly<Record<string, unknown>>;
  /** Its words, by the names on its card. Plain text in the page's language. */
  readonly text?: Readonly<Record<string, string>>;
  /** What each of its slots holds: more compositions, or places for the site's own content. */
  readonly slots?: Readonly<Record<string, readonly (SlottedBlock | PlaceInSlot)[]>>;
}

export interface SlottedBlock extends GivenBlock {
  /** The item of the outer composition this block goes with, in a slot that picks by key (0057), such as a tab's key. */
  readonly key?: string;
}

/** What does not fit, and where. It names only what is on a card, and never a value or a name that was handed in. */
export interface BlockProblem {
  /** Such as `props.plan` or `slots.panels[1].text.title`. Empty for the block itself. */
  readonly at: string;
  readonly problem: string;
}

const NAME = /^[a-z][a-z0-9-]{0,63}$/;

/** Whether text can be a block's id on its page: a lower-case letter, then letters, digits and `-`, at most 64 in all. */
export const isBlockId = (value: unknown): value is string => typeof value === 'string' && NAME.test(value);

const isGroup = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The card of a composition below a page, or nothing: an atom and a page are not drawn by themselves. */
export function blockCard(source: Pick<WebDefinition, 'entries'>, name: unknown): WebBlockCard | undefined {
  const card = typeof name === 'string' ? ownValue(source.entries, name) : undefined;
  return card !== undefined && card.level === 'block' && card.kind === 'composition' ? (card as WebBlockCard) : undefined;
}

/** Whether a composition draws a slot once for each item of a list, with no `pick`. One element cannot be in every copy. */
function repeats(nodes: readonly CompositionNode[] | undefined, slot: string, inList = false): boolean {
  return (nodes ?? []).some(node => {
    const inside = inList || node.each !== undefined;
    if (node.outlet === slot) return inside && node.pick === undefined;
    return [...Object.values(node.slots ?? {}), node.otherwise ?? []].some(list => repeats(list, slot, inside));
  });
}

const FIELDS: ReadonlySet<string> = new Set(['block', 'props', 'text', 'slots']);
const SLOTTED: ReadonlySet<string> = new Set([...FIELDS, 'key']);

/**
 * What is wrong with a block as handed in, against the card of each composition it names. Empty when it fits. It takes anything,
 * so a service can ask it about a request.
 */
export function blockProblems(source: Pick<WebDefinition, 'entries' | 'variants'>, given: unknown): BlockProblem[] {
  const found: BlockProblem[] = [];
  const places = new Set<string>();
  const say = (at: string, problem: string): void => void found.push({ at, problem });
  const visit = (one: unknown, path: string, fields: ReadonlySet<string>): void => {
    const at = (part: string): string => (path === '' ? part : `${path}.${part}`);
    if (!isGroup(one)) return say(path, 'is not a block');
    const card = blockCard(source, one['block']);
    if (card === undefined) return say(path, 'names no composition of the definition');
    if (Object.keys(one).some(name => !fields.has(name))) say(path, `has a field that is not one of ${[...fields].join(', ')}`);
    if (Object.hasOwn(one, 'key') && typeof one['key'] !== 'string') say(at('key'), 'is not text');

    const props = one['props'] ?? {};
    const shapes = card.props?.properties ?? {};
    if (!isGroup(props)) say(at('props'), 'is not an object');
    else {
      for (const name of card.props?.required ?? []) if (!Object.hasOwn(props, name)) say(at(`props.${name}`), 'is missing');
      for (const [name, value] of Object.entries(props)) {
        const shape = ownValue(shapes, name);
        if (shape !== undefined) {
          if (validate(value, shape).length > 0) say(at(`props.${name}`), 'does not fit the shape on its card');
        } else if (name !== 'variant') say(at('props'), 'has a setting the card does not have');
        else if (typeof value !== 'string' || ownValue(ownValue(source.variants, card.name), value) === undefined) say(at('props.variant'), 'is not a variant it has');
      }
    }

    const text = one['text'] ?? {};
    if (!isGroup(text)) say(at('text'), 'is not an object');
    else {
      for (const [name, slot] of Object.entries(card.text ?? {})) if (slot.required && !Object.hasOwn(text, name)) say(at(`text.${name}`), 'is missing');
      for (const [name, words] of Object.entries(text)) {
        if (ownValue(card.text, name) === undefined) say(at('text'), 'has words the card does not have');
        else if (typeof words !== 'string') say(at(`text.${name}`), 'is not text');
      }
    }

    const slots = one['slots'] ?? {};
    if (!isGroup(slots)) return say(at('slots'), 'is not an object');
    for (const [name, list] of Object.entries(slots)) {
      if (card.slots?.includes(name) !== true) say(at('slots'), 'has a slot the card does not have');
      else if (!Array.isArray(list)) say(at(`slots.${name}`), 'is not a list');
      else {
        for (const [index, inner] of (list as unknown[]).entries()) {
          const where = at(`slots.${name}[${index}]`);
          if (!isGroup(inner) || !Object.hasOwn(inner, 'place')) visit(inner, where, SLOTTED);
          else if (!isBlockId(inner['place']) || Object.keys(inner).length > 1) say(where, 'is not a place: give "place" alone, a name in lower case');
          else if (places.has(inner['place'])) say(where, 'is a place that is named twice');
          else if (repeats(card.composition, name)) say(where, 'is a place in a slot the composition draws more than once');
          else places.add(inner['place']);
        }
      }
    }
  };
  visit(given, '', FIELDS);
  return found;
}

/** The node that draws a block, with each value bound to where it is in the content. What its card does not have is left out. */
function nodeFor(source: Pick<WebDefinition, 'entries'>, given: SlottedBlock, at: string): CompositionNode {
  const card = blockCard(source, given.block);
  const bound = (part: 'props' | 'text', has: (name: string) => boolean): Record<string, { $bind: string }> =>
    Object.fromEntries(Object.keys(given[part] ?? {}).filter(has).map(name => [name, { $bind: `${at}${part}.${name}` }]));
  const slots = Object.entries(given.slots ?? {}).filter(([name]) => card?.slots?.includes(name) === true);
  return {
    use: given.block,
    ...(given.key === undefined ? {} : { key: given.key }),
    props: bound('props', name => name === 'variant' || ownValue(card?.props?.properties, name) !== undefined),
    text: bound('text', name => ownValue(card?.text, name) !== undefined),
    slots: Object.fromEntries(slots.map(([name, list]) => [name, list.flatMap((inner, index) => ('place' in inner ? [{ outlet: inner.place }] : blockCard(source, inner.block) === undefined ? [] : [nodeFor(source, inner, `${at}slots.${name}.${index}.`)]))])),
  };
}

/** The name of the page a block is drawn as. No registered name has a `:` in it, so it is never one of the definition's. */
export const blockPageName = (block: string): string => `block:${block}`;

/** A block as a page the page drawer takes: the definition with that page in it, the page's name and its content. */
export function blockAsPage(source: WebDefinition, given: GivenBlock): { readonly definition: WebDefinition; readonly page: string; readonly content: GivenBlock } {
  if (blockCard(source, given.block) === undefined) throw new Error(`The definition has no composition named ${JSON.stringify(given.block)} to draw by itself. An atom or a page is not drawn as a block.`);
  const page = blockPageName(given.block);
  // The address of a block's page is no page's, so no link in it is taken for the current one.
  const card: WebPageCard = { name: page, level: 'page', kind: 'composition', route: '/ir-block', frame: 'plain', composition: [nodeFor(source, given, 'content.')] };
  return { definition: { ...source, entries: { ...source.entries, [page]: card } }, page, content: given };
}

/**
 * The pieces of the definition a block is drawn from, by the names the registry's `index` gives them (0124): the shared ones, the
 * words of its language, and a piece for it and for each composition it reaches, in its own nodes and in what was put in its slots.
 * A site keeps their hashes beside the HTML it saved, and draws the block again when one of them differs (0149).
 *
 * `app` and `content:` are left out, since a composition reads neither. What the definition does not have is left out too.
 */
export function piecesOfBlock(source: Pick<WebDefinition, 'entries' | 'words' | 'manifest'>, given: GivenBlock, language?: string): string[] {
  const pieces = new Set(['atoms', 'library', 'assets']);
  // A picture's words may be in the language without its region, or in the first language.
  const { defaultLanguage } = source.manifest;
  for (const one of [language ?? defaultLanguage, (language ?? defaultLanguage).split('-')[0] ?? '', defaultLanguage]) if (ownValue(source.words, one) !== undefined) pieces.add(`words:${one}`);
  const reach = (name: string | undefined): void => {
    const card = blockCard(source, name);
    if (card === undefined || pieces.has(`block:${name}`)) return;
    pieces.add(`block:${name}`);
    walk(card.composition);
  };
  const walk = (nodes: readonly CompositionNode[] | undefined): void => {
    for (const node of nodes ?? []) {
      reach(node.use);
      for (const list of [...Object.values(node.slots ?? {}), node.otherwise]) walk(list);
    }
  };
  const visit = (one: GivenBlock): void => {
    reach(one.block);
    for (const list of Object.values(one.slots ?? {})) for (const inner of list) if (!('place' in inner)) visit(inner);
  };
  visit(given);
  return [...pieces].sort();
}
