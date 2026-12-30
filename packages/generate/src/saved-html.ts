/**
 * What HTML a site may show that an editor saved (0170): the elements, attributes, classes and styles the drawer writes for the
 * compositions the site offers, where an address may lead, and which words are the definition's own. Whoever sends a post can send any
 * HTML beside it, so a site refuses what is not here, and the reader's browser draws the block instead.
 *
 * `written.json` is what each atom writes, read off its drawings by `bun run saved-html`. Nothing in it is typed by hand.
 */
import { BREAKPOINT_NAMES, childLists } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition } from '@inregister/definition';
import { webBundle } from './web.ts';
import written from './written.json';

/** The same expression as `placementOf` in the web target's `saved-html.ts`. A test holds them to one. */
const PLACEMENT = /^ir:(?:.*:)?-?(?:fixed|absolute|sticky|inset-.*|(?:top|bottom|left|right|start|end|z)-.*|[wh]-screen|ir-cover|ir-layer-.*)!?$/;

/** What an attribute holds. A list names the few values it may have. */
type Holds = string | readonly string[];

/** One element an atom writes. */
export interface SavedPart {
  readonly attributes: Readonly<Record<string, Holds>>;
  readonly classes: readonly string[];
  /** The first word of each class that names a step of the definition, such as `ir-gap` of `ir-gap-4`. */
  readonly steps?: readonly string[];
  /** The first word of each class that names a step from a screen size up, such as `ir-gap` of `ir:lg:ir-gap-5`, and the setting of the atom that says it: `gap`, here `3 lg:5`. */
  readonly screens?: Readonly<Record<string, string>>;
  /** The classes that take an element out of its place in the page, in the sets they were written in. Left out, it has none. */
  readonly placements?: readonly string[];
  /**
   * For each attribute here that tells what the element is, or whether Tab stops at it: sets of settings. Its
   * atom writes it when its own tag has every setting of one set. One set to `false` is not there. An attribute of that kind that is not here is only ever a behaviour's (`behaved`).
   */
  readonly needs?: Readonly<Record<string, readonly (readonly string[])[]>>;
  /** For each attribute here: the settings of its atom one of whose value it says, whole, alone or with a comma and more after it. */
  readonly from?: Readonly<Record<string, readonly string[]>>;
  /** For each property of its `style`, what the value looks like. */
  readonly styles?: Readonly<Record<string, string>>;
}

export interface SavedHtmlRules {
  /** atoms[name][element]: what stands in an atom and in no other inside it, itself too. `` is the block's own element, `place` a place. */
  readonly atoms: Readonly<Record<string, Readonly<Record<string, SavedPart>>>>;
  /** For each composition offered, the atoms it is made of. */
  readonly blocks: Readonly<Record<string, readonly string[]>>;
  /** What may put a whole part away, with `hidden` or `inert`: compositions with a behaviour that does, and atoms that do it themselves. */
  readonly hiding: { readonly blocks: readonly string[]; readonly atoms: readonly string[] };
  /** For each attribute that tells what an element is: the compositions with a behaviour that writes it on what an atom holds. */
  readonly behaved: Readonly<Record<string, readonly string[]>>;
  /** Expressions here are whole: each starts with `^` and ends with `$`. In PCRE give them `u` and `D`, or `$` also matches before a last line break. */
  readonly classPattern: string;
  /** A step from a screen size up. It gives the size, the first word and the step. */
  readonly screenPattern: string;
  /** For each first word of `screens`, the steps of the definition there are, a company's own too. */
  readonly screenSteps: Readonly<Record<string, readonly string[]>>;
  /** A class that takes an element out of its place. */
  readonly placementPattern: string;
  readonly plainPattern: string;
  /** The text of the one `<style>` a block may start with, with `{id}` where the block's id goes. */
  readonly layoutPattern: string;
  readonly addresses: { readonly schemes: readonly string[]; readonly hosts: readonly string[]; readonly files: readonly string[]; readonly own: readonly string[] };
  /** The compositions offered whose HTML cannot be checked, each with the atoms of the site's own that are in it. */
  readonly unchecked: Readonly<Record<string, readonly string[]>>;
}

/** The texts a language's blocks may show that no post gave. */
export interface SavedHtmlWords {
  /** Whole texts of the definition, some with a `{name}` a value goes in. */
  readonly texts: readonly string[];
  /** Runs of letters the platform writes beside numbers: months, days, units. */
  readonly platform: readonly string[];
}

/** The elements whose address is a file the page shows by itself. */
const FILES = ['audio', 'img', 'source', 'track', 'video'];
const NUMBER = '-?[0-9]{1,6}(?:\\.[0-9]{1,20})?';
/** A step at the end of a setting's name, such as `2-5` of `--space-2-5`. */
const STEP = '[0-9]{1,3}(?:-[0-9]{1,3})?';
const escaped = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
const looks = (values: Iterable<string>): string => `^(?:${[...new Set(values)].sort().map(value => escaped(value).replaceAll('"\\*"', '"[^"\\\\]{0,80}"').replaceAll('#', NUMBER).replaceAll('@', STEP).replaceAll('~', '[a-z][a-z0-9-]{0,63}')).join('|')})$`;

/** The rules a layout is written with (`layoutCss` in the server's drawer): how many columns, and which column each child is in. */
const LAYOUT = ((): string => {
  const at = '\\[data-ir-server="{id}_s[0-9]{1,4}"\\]';
  const rules = `(?:${at}\\{grid-template-columns:repeat\\([1-6],minmax\\(0,1fr\\)\\)\\}(?:${at}>:nth-child\\([1-6]n\\+[1-6]\\)\\{grid-column:[1-6]\\})*)`;
  const query = '(?:@media \\(min-width: [0-9]{1,3}(?:\\.[0-9]{1,4})?rem\\)|@container (?:[a-z][a-z0-9-]{0,63} )?\\(min-width: [0-9]{1,3}(?:\\.[0-9]{1,4})?rem\\))';
  return `^${rules}(?:\\n${rules}|\\n${query}\\{${rules}\\})*$`;
})();

function* nodesIn(nodes: readonly CompositionNode[] | undefined): Generator<CompositionNode> {
  for (const node of nodes ?? []) {
    yield node;
    for (const [, list] of childLists(node)) yield* nodesIn(list);
  }
}

/** Every composition and atom a composition is made of, itself among them. */
function reached(definition: Definition, name: string, found = new Set<string>()): Set<string> {
  const card = definition.entries[name];
  if (card === undefined || found.has(name)) return found;
  found.add(name);
  for (const node of nodesIn((card as BlockCard).composition)) if (node.use !== undefined) reached(definition, node.use, found);
  return found;
}

/** The behaviours a composition's own nodes attach. */
function behavioursIn(card: BlockCard): string[] {
  return [...nodesIn(card.composition)].flatMap(node => (node.behaviours ?? []).map(one => one.use));
}

/** Every text written into a composition, wherever it stands. */
function* textsIn(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (typeof value === 'object' && value !== null) for (const inner of Object.values(value)) yield* textsIn(inner);
}

export function savedHtmlRules(definition: Definition, offered: readonly BlockCard[]): SavedHtmlRules {
  type Written = Readonly<Record<string, { attributes: Record<string, Holds>; classes: string[]; needs?: Record<string, string[][]>; from?: Record<string, string[]>; steps?: string[]; screens?: Record<string, string>; placements?: string[]; styles?: Record<string, string[]> }>>;
  const known = written.atoms as unknown as Readonly<Record<string, Written>>;
  const blocks: Record<string, string[]> = {};
  const unchecked: Record<string, string[]> = {};
  for (const card of offered) {
    const atoms = [...reached(definition, card.name)].filter(name => definition.entries[name]?.kind === 'coded').sort();
    const own = atoms.filter(name => !Object.hasOwn(known, `ir-${name}`));
    if (own.length > 0) unchecked[card.name] = own;
    else blocks[card.name] = atoms.map(name => `ir-${name}`);
  }
  const atoms = Object.fromEntries(
    ['', 'place', 'part', ...[...new Set(Object.values(blocks).flat())].sort()].map(name => [
      name,
      Object.fromEntries(Object.entries(known[name] ?? {}).map(([tag, { styles, ...part }]) => [tag, { ...part, ...(styles === undefined ? {} : { styles: Object.fromEntries(Object.entries(styles).map(([property, values]) => [property, looks(values)])) }) }])),
    ]),
  );
  const screenSteps: Record<string, string[]> = {};
  for (const [atom, parts] of Object.entries(atoms)) for (const { screens } of Object.values(parts)) for (const [word, setting] of Object.entries(screens ?? {})) {
    const steps = (definition.entries[atom.slice(3)] as BlockCard).props?.properties?.[setting]?.enum ?? [];
    screenSteps[word] = [...new Set([...(screenSteps[word] ?? []), ...steps.map(String)])].sort();
  }
  const bundle = webBundle(definition);
  const own = new Set<string>(Object.values(definition.entries).flatMap(card => ('route' in card && typeof card.route === 'string' ? [card.route] : [])));
  for (const image of Object.values(bundle.images.items)) for (const { url } of Object.values(image.variants)) own.add(url);
  for (const card of offered) for (const name of reached(definition, card.name)) for (const text of textsIn((definition.entries[name] as BlockCard).composition)) if (/^(?:\/(?!\/)|#[\w-]|(?:https?|mailto|tel):)/.test(text)) own.add(text);
  const sorted = <T>(record: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(record).sort(([one], [two]) => (one < two ? -1 : 1)));
  /** The compositions offered that attach one of some behaviours, or are made of one that does. */
  const attaching = (some: readonly string[]): string[] => Object.keys(blocks).filter(name => [...reached(definition, name)].some(one => behavioursIn(definition.entries[one] as BlockCard).some(behaviour => some.includes(behaviour)))).sort();
  return {
    atoms,
    blocks: sorted(blocks),
    hiding: { blocks: attaching(written.hiding.behaviours), atoms: written.hiding.atoms },
    behaved: Object.fromEntries(Object.entries(written.behaved as Record<string, string[]>).map(([name, some]) => [name, attaching(some)])),
    classPattern: '^ir-[A-Za-z0-9_-]{1,80}$',
    screenPattern: `^ir:(${BREAKPOINT_NAMES.join('|')}):(ir-[a-z]+)-([a-z0-9-]{1,80})$`,
    screenSteps: sorted(screenSteps),
    placementPattern: PLACEMENT.source,
    // No mark that could end it, and nothing that starts as an address does: what holds an address is listed as one.
    plainPattern: "^(?!\\s*(?:[A-Za-z][A-Za-z0-9+.-]*:|//))[^<>\"'&\\\\`]{0,4000}$",
    layoutPattern: LAYOUT,
    addresses: { schemes: written.schemes, hosts: definition.manifest.pictureHosts ?? [], files: FILES, own: [...own].sort() },
    unchecked: sorted(unchecked),
  };
}

/** Words the platform writes for a language: the names of months and days, large numbers, spans of time. */
function platformWords(language: string, units: readonly string[]): string[] {
  const texts: string[] = [];
  const days = [...Array.from({ length: 12 }, (_, month) => Date.UTC(2024, month, 1, 9)), ...Array.from({ length: 7 }, (_, day) => Date.UTC(2024, 0, day + 1, 9))];
  for (const style of ['long', 'short'] as const) {
    for (const time of days) {
      texts.push(new Intl.DateTimeFormat(language, { day: 'numeric', month: style, weekday: style, year: 'numeric', hour: 'numeric', timeZone: 'UTC', calendar: 'gregory' }).format(time));
      texts.push(new Intl.DateTimeFormat(language, { month: style, year: 'numeric', timeZone: 'UTC', calendar: 'gregory' }).format(time));
    }
    for (const size of [1e3, 2e3, 1e6, 2e6, 1e9, 2e9, 1e12, 2e12]) texts.push(new Intl.NumberFormat(language, { notation: 'compact', compactDisplay: style }).format(size));
    for (const unit of ['second', 'minute', 'hour', 'day', 'week', 'month', 'quarter', 'year'] as const) for (const count of [-2, -1, 0, 1, 2]) texts.push(new Intl.RelativeTimeFormat(language, { numeric: 'auto', style }).format(count, unit));
    for (const type of ['conjunction', 'disjunction'] as const) texts.push(new Intl.ListFormat(language, { type, style }).format(['1', '2', '3']));
    for (const unit of ['hour', 'minute', ...units]) for (const count of [1, 2]) texts.push(new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: style }).format(count));
  }
  return texts;
}

/** The definition's own texts for a language, and the platform's words. */
export function savedHtmlWords(definition: Definition, offered: readonly BlockCard[], language: string): SavedHtmlWords {
  const texts = new Set<string>();
  const { words } = webBundle(definition) as unknown as { words: Readonly<Record<string, unknown>> };
  // A picture's words may be in the language without its region, or in the first language.
  for (const one of new Set([language, language.split('-')[0] ?? '', definition.manifest.defaultLanguage])) for (const text of textsIn(words[one])) texts.add(text.trim());
  for (const card of offered) for (const name of reached(definition, card.name)) for (const text of textsIn((definition.entries[name] as BlockCard).composition)) texts.add(text.trim());
  texts.delete('');
  const platform = new Set<string>();
  // A unit a use names itself, over its formatter, is not known here, so its block is drawn in the reader's browser.
  const units = Object.values(definition.formatters ?? {}).flatMap(one => (one.kind === 'unit' && one.unit !== undefined ? [one.unit] : []));
  for (const text of platformWords(language, units)) for (const run of text.match(/[\p{L}\p{M}]+/gu) ?? []) platform.add(run);
  return { texts: [...texts].sort(), platform: [...platform].sort() };
}
