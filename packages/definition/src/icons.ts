import { ownValue } from './own.ts';
import { listShapeAfter } from './list-shapes.ts';
import { handledParts } from './registry.ts';
import { childLists, isBind, isPage } from './types.ts';
import type { Bind, BlockCard, CompositionNode, Definition, IconNode, IconSet, PageCard, Schema } from './types.ts';

/** The icons coded blocks draw for themselves, such as a close cross or an open arrow. Every brand's set must have them. */
export const BLOCK_ICONS = ['close', 'down', 'check', 'warning', 'person', 'next', 'back', 'info', 'add', 'menu', 'zoom-in', 'external-link'] as const;

/** An icon found in a set: the set, the set's own name for it, and how to draw it. */
export interface FoundIcon {
  readonly set: IconSet;
  readonly own: string;
  readonly nodes: readonly IconNode[];
}

/** Splits `"set:name"` into its set and name. A name with no set gives no set. */
export function splitIconName(name: string): { readonly set?: string; readonly name: string } {
  const at = name.indexOf(':');
  return at === -1 ? { name } : { set: name.slice(0, at), name: name.slice(at + 1) };
}

/** The shared name an icon goes by: an older name is turned into the base set's name for it. */
export function canonicalIcon(definition: Definition, name: string): string {
  return ownValue(ownValue(definition.iconSets, definition.baseIconSet)?.aliases, name) ?? name;
}

/**
 * Finds an icon in a set. A pinned name (`"material:close"`) looks only in the set it names.
 */
export function findIcon(definition: Definition, setName: string, name: string): FoundIcon | undefined {
  const split = splitIconName(name);
  const set = ownValue(definition.iconSets, split.set ?? setName);
  if (set === undefined) return undefined;
  // A pinned name is the set's own name first. A plain name is a shared name first, so an older name keeps its meaning
  // even where the base set has since added an icon of that name (Lucide's own "person" is reached as "lucide:person").
  const shared = canonicalIcon(definition, split.name);
  const alias = (name: string): string | undefined => ownValue(set.aliases, name);
  const order = split.set === undefined ? [alias(shared), shared, alias(split.name), split.name] : [split.name, alias(split.name), alias(shared), shared];
  for (const own of order) {
    if (own === undefined) continue;
    const nodes = ownValue(set.icons, own);
    if (nodes !== undefined) return { set, own, nodes };
  }
  return undefined;
}

/** The icon set a brand draws with: its `--icon-set` setting, or the base set. */
export function brandIconSet(definition: Definition, brand: string): string {
  const value = ownValue(ownValue(definition.brands, brand), '--icon-set');
  const name = typeof value === 'string' ? value.trim().replace(/^["']|["']$/g, '') : '';
  return name === '' ? definition.baseIconSet : name;
}

/** The shape of what each name in scope holds: a loop's item, by the name its `as` gives it. */
type Loops = Readonly<Record<string, Schema | undefined>>;

/**
 * The shape declared for a path read in a card: a setting of the card, a loop's item, the page's content, or what a call
 * of the page's data gives (or its map). Undefined where nothing declares one.
 */
function declaredAt(definition: Definition, card: BlockCard | PageCard, loops: Loops, path: string): Schema | undefined {
  const [head = '', ...rest] = path.split('.');
  let shape: Schema | undefined;
  if (Object.hasOwn(loops, head)) shape = loops[head];
  else if (head === 'props') shape = card.props;
  else if (head === 'content' && isPage(card)) shape = card.content?.shape;
  else if (head === 'data' && isPage(card)) {
    const item = ownValue(card.data, rest.shift() ?? '');
    shape = item === undefined ? undefined : item.map === undefined ? ownValue(definition.contract.calls, item.call)?.returns : ownValue(definition.contract.maps, item.map)?.shape;
  }
  for (const part of rest) shape = ownValue(shape?.properties, part);
  return shape;
}

/** The loops a node and what is in it are read with: the outer ones, and its own `each` when it has one. */
function loopsOf(definition: Definition, card: BlockCard | PageCard, outer: Loops, node: CompositionNode): Loops {
  if (!isBind(node.each) || typeof node.as !== 'string') return outer;
  return { ...outer, [node.as]: givenList(definition, card, outer, node.each)?.items };
}

/** The shape of a list a bind gives. The product's helpers hand its items on (`listShapeAfter`), and a site's own says what it gives. */
function givenList(definition: Definition, card: BlockCard | PageCard, loops: Loops, bind: Bind): Schema | undefined {
  const helper = bind.via === undefined ? undefined : ownValue(definition.helpers, bind.via);
  return listShapeAfter(bind, declaredAt(definition, card, loops, bind.$bind), helper === undefined || helper.keepsShape === true) ?? helper?.returns;
}

/** A fixed list of names, without the empty one that draws nothing. */
function closedList(shape: Schema | undefined): readonly string[] | undefined {
  return shape?.enum?.every(one => typeof one === 'string') === true ? (shape.enum as readonly string[]).filter(one => one !== '') : undefined;
}

/** The icon fields of a card's list settings, such as `options` and `icon`. */
function listIcons(card: Definition['entries'][string] | undefined): readonly (readonly [setting: string, field: string, shape: Schema])[] {
  return Object.entries(card?.props?.properties ?? {}).flatMap(([setting, list]) =>
    Object.entries(list.items?.properties ?? {}).flatMap(([field, shape]) => (shape.format === 'icon' ? [[setting, field, shape] as const] : [])),
  );
}

/**
 * Whether a shape is an icon this card takes from whoever uses it: a setting of the card, or a field of the items of a list
 * setting. Its name is checked there, with what is given there.
 */
function taken(card: BlockCard | PageCard, shape: Schema | undefined): boolean {
  if (shape?.format !== 'icon' || isPage(card)) return false;
  return Object.values(card.props?.properties ?? {}).includes(shape) || listIcons(card).some(([, , own]) => own === shape);
}

/**
 * The names a value given to an icon setting can be, read in the card that writes it. A name typed in is itself. A value
 * read from a shape with a fixed list can be any of the list, whether it is a setting of the card, a field of a loop's item,
 * the content or a call's answer (0212). A setting of the card that takes an icon is checked where the card is used, with
 * what is given there, so it adds nothing here. The `or` and `match` helpers can give what they name, and a site's own
 * helper (0084) any name of the fixed list it says it gives. Undefined when the name cannot be known.
 */
function iconNames(definition: Definition, card: BlockCard | PageCard, loops: Loops, value: unknown): readonly string[] | undefined {
  if (typeof value === 'string') return value === '' ? [] : [value];
  if (!isBind(value) || value.as !== undefined) return undefined;
  const either = (...values: readonly unknown[]): readonly string[] | undefined => {
    const names = values.map(one => iconNames(definition, card, loops, one));
    return names.every(one => one !== undefined) ? names.flat() : undefined;
  };
  if (value.via === 'match') return either(value.args?.['then'], value.args?.['else']);
  const gives = value.via === undefined ? undefined : ownValue(definition.helpers, value.via);
  if (gives?.steps !== undefined) return closedList(gives.returns);
  if (value.via !== undefined && value.via !== 'or') return undefined;
  const own = declaredAt(definition, card, loops, value.$bind);
  const given = closedList(own) ?? (taken(card, own) ? [] : undefined);
  if (value.via === undefined) return given;
  const otherwise = either(value.args?.['else']);
  return given === undefined || otherwise === undefined ? undefined : [...given, ...otherwise];
}

/**
 * The names the icon field of a list can be, where a list is given to a setting. A list typed in is read item by item. A list
 * read from a shape has the field's fixed names, or, when it is this card's own list, is checked where the card is used.
 */
function listNames(definition: Definition, card: BlockCard | PageCard, loops: Loops, value: unknown, field: string): readonly (string | undefined)[] {
  if (Array.isArray(value)) {
    return value.flatMap((item): readonly (string | undefined)[] => {
      const given = typeof item === 'object' && item !== null ? ownValue(item as Record<string, unknown>, field) : undefined;
      return given === undefined ? [] : (iconNames(definition, card, loops, given) ?? [undefined]);
    });
  }
  if (!isBind(value) || value.as !== undefined) return [];
  const otherwise = value.via === 'or' ? listNames(definition, card, loops, value.args?.['else'], field) : [];
  const list = value.via === 'or' ? declaredAt(definition, card, loops, value.$bind) : givenList(definition, card, loops, value);
  const shape = ownValue(list?.items?.properties, field);
  if (shape === undefined) return otherwise;
  return [...(closedList(shape) ?? (taken(card, shape) ? [] : [undefined])), ...otherwise];
}

/** The settings of a card that `are`, such as those with one format, read once for each card however often it is placed. */
export function settingsWith(are: (setting: Schema) => boolean): (card: Definition['entries'][string] | undefined) => readonly string[] {
  const known = new Map<object, readonly string[]>();
  return card => {
    if (card === undefined) return [];
    let names = known.get(card);
    if (names === undefined) known.set(card, (names = Object.entries(card.props?.properties ?? {}).flatMap(([name, setting]) => (are(setting) ? [name] : []))));
    return names;
  };
}

/** The atoms' icon settings that draw the named symbol while off and its filled form, `<name>-filled`, while on. */
const PAIRED: Readonly<Record<string, readonly string[]>> = { checkbox: ['markicon'], radio: ['markicon'], switch: ['knobicon'] };

/**
 * Which settings of a block are drawn as such a pair: an atom's own, or a composition's setting that it hands to one, so an
 * icon given where the composition is used brings its filled form too.
 */
function pairedSettings(definition: Definition): (use: string) => ReadonlyMap<string, string> {
  const known = new Map<string, Map<string, string>>();
  // Each such setting, by name, with the atom's setting it ends in.
  const of = (use: string): ReadonlyMap<string, string> => {
    let found = known.get(use);
    if (found !== undefined) return found;
    // Held before the walk, so a block inside itself ends.
    known.set(use, (found = new Map(ownValue(PAIRED, use)?.map(one => [one, one]))));
    const visit = (nodes: readonly CompositionNode[]): void => {
      for (const node of nodes) {
        for (const [setting, ends] of node.use === undefined ? [] : of(node.use)) {
          const value = ownValue(node.props, setting);
          if (isBind(value) && value.$bind.startsWith('props.')) found.set(value.$bind.slice('props.'.length), ends);
        }
        for (const [, children] of childLists(node)) visit(children);
      }
    };
    visit(ownValue(definition.entries, use)?.composition ?? []);
    return found;
  };
  return of;
}

/**
 * Every icon given to a setting with the format `icon`, in every page and composite, with where it was found: on a block, or
 * on a part of a composition, such as `"trigger.icon"`. A value whose name cannot be known has no name.
 */
export function iconUses(definition: Definition): { readonly card: string; readonly file: string; readonly name: string | undefined; readonly value: unknown; readonly filledFor?: string }[] {
  const found: { card: string; file: string; name: string | undefined; value: unknown; filledFor?: string }[] = [];
  const paired = pairedSettings(definition);
  const iconSettings = settingsWith(setting => setting.format === 'icon');
  for (const card of Object.values(definition.entries)) {
    const take = (use: string | undefined, settings: Readonly<Record<string, unknown>> | undefined, loops: Loops): void => {
      // A toggle button marked by its filled symbol draws that symbol too (0083), so every brand's set must have it, and a
      // release must carry it. A name that cannot be known here has no filled form to look for.
      if (use === 'toggle-button' && settings?.['mark'] === 'filled' && settings['icon'] !== undefined) {
        const names = iconNames(definition, card, loops, settings['icon']);
        for (const name of names === undefined || names.length === 0 ? [undefined] : names.map(one => `${one}-filled`)) found.push({ card: card.name, file: card.file, name, value: settings['icon'] });
      }
      const used = use === undefined ? undefined : ownValue(definition.entries, use);
      for (const prop of iconSettings(used)) {
        const value = ownValue(settings, prop);
        if (value === undefined) continue;
        const names = iconNames(definition, card, loops, value);
        for (const name of names ?? [undefined]) found.push({ card: card.name, file: card.file, name, value });
        // The filled form is drawn while it is on, so a release carries it too.
        const ends = use === undefined ? undefined : paired(use).get(prop);
        if (ends !== undefined) for (const name of names ?? []) found.push({ card: card.name, file: card.file, name: `${name}-filled`, value, filledFor: ends });
      }
      for (const [prop, field] of listIcons(used)) {
        const value = ownValue(settings, prop);
        if (value === undefined) continue;
        for (const name of listNames(definition, card, loops, value, field)) if (name !== '') found.push({ card: card.name, file: card.file, name, value });
      }
    };
    const visit = (nodes: readonly CompositionNode[], outer: Loops): void => {
      for (const node of nodes) {
        const loops = loopsOf(definition, card, outer, node);
        take(node.use, node.props, loops);
        const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
        if (node.reach !== undefined && used?.composition !== undefined) {
          const parts = handledParts(used.composition);
          for (const [handle, settings] of Object.entries(node.reach)) take(parts.get(handle)?.use, settings, loops);
        }
        for (const [, children] of childLists(node)) visit(children, loops);
      }
    };
    visit(card.composition ?? [], {});
  }
  return found;
}

/** The icons the definition draws: the blocks' own, and every name typed into a page or composite. Shared names; pins kept as `set:name`. */
export function iconsUsed(definition: Definition): string[] {
  const names = new Set<string>(BLOCK_ICONS.map(name => canonicalIcon(definition, name)));
  for (const use of iconUses(definition)) {
    if (use.name === undefined) continue;
    const split = splitIconName(use.name);
    names.add(split.set === undefined ? canonicalIcon(definition, use.name) : use.name);
  }
  return [...names].sort();
}
