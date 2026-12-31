/** One entry of `generated/registry/shared-list.json`. */
export interface SharedListEntry {
  readonly name: string;
  /** Other names people search for. */
  readonly aliases: readonly string[];
  readonly level: string;
  readonly purpose: string;
  readonly kind: 'coded' | 'composition';
  /** The targets that can draw it. */
  readonly targets: readonly string[];
  readonly madeFrom?: readonly string[];
  /**
   * For a composition: the blocks it places, not the atoms. Since there is one level for every composition (0066), this is
   * how a reader such as the drift scanner tells a block that holds others from one that does not.
   */
  readonly holds?: readonly string[];
  readonly builtOn?: string;
  /** For an atom: the element it makes once and keeps, by tag, or `self` (0053). A behaviour writes to it. */
  readonly control?: string;
  /** For an atom: the settings that choose which element its control is, and so make it again when they change. */
  readonly remakes?: readonly string[];
  /** Whether it is on paper when a use says nothing: `prints` or `hidden` (0032). Every use may say `print: show`, `hide` or `only`. */
  readonly print?: 'prints' | 'hidden';
  readonly text: readonly string[];
  readonly props: readonly string[];
  readonly slots: readonly string[];
  readonly events: readonly string[];
}

/** Something kept off the list on purpose, as the shared list carries it. */
export interface SharedListLeftOut {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly reason: string;
  readonly instead: string;
  readonly use: readonly string[];
}

/** One behaviour (0053), as the shared list carries it, so `find` answers a search for one. */
export interface SharedListBehaviour {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly purpose: string;
  /** What a use hands it. */
  readonly reads: readonly string[];
  /** The events it raises on its atom. */
  readonly raises: readonly string[];
  readonly keys: readonly string[];
  /** The ARIA it keeps true, as `place: attribute`. */
  readonly aria: readonly string[];
  /** The WCAG 2.2 criteria it meets, as `2.1.1 Keyboard`. */
  readonly wcag: readonly string[];
}

/** Everything in `generated/registry/shared-list.json`. */
export interface SharedList {
  readonly note: string;
  /** Every target the definition knows. */
  readonly targets: readonly string[];
  readonly entries: readonly SharedListEntry[];
  readonly leftOut: readonly SharedListLeftOut[];
  /** The behaviour registry. Left out of a list written before behaviours. */
  readonly behaviours?: readonly SharedListBehaviour[];
}

/** One answer to a question put to the list. */
export interface Found {
  readonly name: string;
  readonly level: string;
  readonly purpose: string;
  readonly kind: 'coded' | 'composition' | 'behaviour';
  readonly targets: readonly string[];
  readonly aliases: readonly string[];
  /** For a behaviour: the keys it takes, the ARIA it keeps true and the WCAG criteria it meets. */
  readonly behaviour?: Pick<SharedListBehaviour, 'keys' | 'aria' | 'wcag'>;
  /** The names a person writes when placing it, so nobody needs to open a generated file to learn them. */
  readonly props: readonly string[];
  readonly text: readonly string[];
  readonly slots: readonly string[];
  readonly events: readonly string[];
  /** Whether it is on paper when a use says nothing (0032). */
  readonly print: 'prints' | 'hidden';
  /** Why it was found: `name`, `alias` or `purpose`. */
  readonly matched: 'name' | 'alias' | 'purpose';
  /** True for a coded block registered on this registry that the release does not carry, so a site built on the release cannot draw it. */
  readonly outsideRelease?: true;
}

export interface FindResult {
  readonly query: string;
  /** Entries on the list, best first. */
  readonly found: readonly Found[];
  /** Names that were asked for and are left out on purpose. */
  readonly leftOut: readonly SharedListLeftOut[];
  /** Formatters (0067) that fit, which show a value as words. Only a registry adds them: the shared list does not hold them. */
  readonly formatters?: readonly { readonly name: string; readonly purpose: string }[];
}

const MAX_FOUND = 8;

const SMALL_WORDS = new Set(['a', 'an', 'the', 'of', 'in', 'from', 'to']);

/** The words of a text. A card already on disk may have something else there: that finds nothing, and stops no one. */
function words(text: unknown): string[] {
  if (typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(word => word !== '');
}

/** `whole` is the question with its small words, so a name such as `check-in-check-out` is met by the words it is made of. */
function scoreName(wanted: readonly string[], joined: string, name: string, whole = joined): number {
  if (name === joined || name === whole) return 100;
  const parts = words(name);
  const shared = wanted.filter(word => parts.includes(word)).length;
  if (shared > 0) return 40 + (30 * shared) / Math.max(parts.length, wanted.length);
  return wanted.some(word => word.length >= 3 && name.includes(word)) ? 30 : 0;
}

function scoreEntry(wanted: readonly string[], entry: SharedListEntry, whole: string): { score: number; matched: Found['matched'] } {
  const joined = wanted.join('-');
  const byName = scoreName(wanted, joined, entry.name, whole);
  const byAlias = Math.max(0, ...entry.aliases.filter(alias => typeof alias === 'string').map(alias => scoreName(wanted, joined, alias, whole))) * 0.95;
  const purpose = words(entry.purpose);
  const told = wanted.filter(word => word.length >= 3 && purpose.some(part => part === word || part === `${word}s`)).length;
  // Three words or more, and the purpose has each: that says more than a name that shares one of them.
  const byPurpose = told >= 3 && told === wanted.length ? 55 : (20 * told) / wanted.length;
  if (byName >= byAlias && byName >= byPurpose) return { score: byName, matched: 'name' };
  return byAlias >= byPurpose ? { score: byAlias, matched: 'alias' } : { score: byPurpose, matched: 'purpose' };
}

/** The formatters whose name fits a search, or whose purpose has every word of it, best first. */
export function findFormatters(formatters: Readonly<Record<string, { readonly purpose: string }>>, query: string): { name: string; purpose: string }[] {
  const wanted = words(query);
  if (wanted.length === 0) return [];
  return Object.entries(formatters)
    .map(([name, { purpose }]) => ({ name, purpose, score: Math.max(scoreName(wanted, wanted.join('-'), name), wanted.every(word => word.length >= 3 && words(purpose).includes(word)) ? 20 : 0) }))
    .filter(one => one.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'en'))
    .slice(0, 4)
    .map(({ name, purpose }) => ({ name, purpose }));
}

/** Searches the shared list by name, other name and purpose. Also says when a name was left out on purpose. */
export function find(list: SharedList, query: string): FindResult {
  // The small words of a question match the small words of a name, so they are left out unless they are all there is.
  const asked = words(query);
  const meant = asked.filter(word => !SMALL_WORDS.has(word));
  const wanted = meant.length > 0 ? meant : asked;
  const joined = wanted.join('-');
  if (wanted.length === 0) return { query, found: [], leftOut: [] };
  // A behaviour is searched as an entry is: its reads stand for settings and its events for events.
  const behaviours = new Map((list.behaviours ?? []).map(one => [one.name, one]));
  const asEntries: SharedListEntry[] = [...behaviours.values()].map(one => ({ name: one.name, aliases: one.aliases, level: 'behaviour', purpose: one.purpose, kind: 'coded', targets: list.targets, text: [], props: one.reads, slots: [], events: one.raises, print: 'hidden' }));
  const found = [...list.entries, ...asEntries]
    .map(entry => ({ entry, ...scoreEntry(wanted, entry, asked.join('-')) }))
    .filter(candidate => candidate.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name, 'en'))
    .slice(0, MAX_FOUND)
    .map(({ entry, matched }): Found => {
      const behaviour = entry.level === 'behaviour' ? behaviours.get(entry.name) : undefined;
      return {
        name: entry.name,
        level: entry.level,
        purpose: entry.purpose,
        kind: behaviour === undefined ? entry.kind : 'behaviour',
        targets: entry.targets,
        aliases: entry.aliases,
        ...(behaviour === undefined ? {} : { behaviour: { keys: behaviour.keys, aria: behaviour.aria, wcag: behaviour.wcag } }),
        props: entry.props,
        text: entry.text,
        slots: entry.slots,
        events: entry.events,
        print: entry.print ?? 'prints',
        matched,
      };
    });
  const leftOut = list.leftOut.filter(item => [item.name, ...item.aliases].some(name => name === joined || wanted.includes(name)));
  return { query, found, leftOut };
}

/** The answer as plain lines for a person to read. */
export function formatFound(result: FindResult): string {
  const formatters = result.formatters ?? [];
  const shown = formatters.length === 0 ? '' : `\n\nFormatters, which show a value as words (use as "@<value> as <name>", read with get):\n${formatters.map(one => `- ${one.name}: ${one.purpose}`).join('\n')}`;
  const lines: string[] = [];
  for (const item of result.leftOut) {
    lines.push(`"${item.name}" is left out on purpose. ${item.reason}`);
    lines.push(`  instead: ${item.instead}`);
    if (item.use.length > 0) lines.push(`  use:     ${item.use.join(', ')}`);
    lines.push('');
  }
  if (result.found.length === 0) {
    lines.push(`Nothing on the shared list matches "${result.query}".`);
    return `${lines.join('\n')}${shown}`;
  }
  for (const item of result.found) {
    if (item.behaviour !== undefined) {
      lines.push(`${item.name}  (behaviour)`);
      lines.push(`  ${item.purpose}`);
      if (item.aliases.length > 0) lines.push(`  also called: ${item.aliases.join(', ')}`);
      lines.push(`  attach:      "behaviours": [{ "${item.name}": { ... } }] on an atom`);
      if (item.props.length > 0) lines.push(`  reads:       ${item.props.join(', ')}`);
      if (item.events.length > 0) lines.push(`  raises:      ${item.events.join(', ')}`);
      if (item.behaviour.keys.length > 0) lines.push(`  keys:        ${item.behaviour.keys.join(', ')}`);
      if (item.behaviour.aria.length > 0) lines.push(`  keeps true:  ${item.behaviour.aria.join(', ')}`);
      lines.push(`  meets:       ${item.behaviour.wcag.join('; ')}`);
      continue;
    }
    const drawnBy = item.targets.length > 0 ? item.targets.join(', ') : 'no target yet';
    lines.push(`${item.name}  (${item.level}, ${item.kind})`);
    lines.push(`  ${item.purpose}`);
    if (item.aliases.length > 0) lines.push(`  also called: ${item.aliases.join(', ')}`);
    if (item.outsideRelease === true) lines.push('  registered here, not in the release: a site built on the release cannot draw it');
    lines.push(`  drawn by:    ${drawnBy}`);
    if (item.props.length > 0) lines.push(`  settings:    ${item.props.join(', ')}`);
    if (item.text.length > 0) lines.push(`  words:       ${item.text.join(', ')}`);
    if (item.slots.length > 0) lines.push(`  slots:       ${item.slots.join(', ')}`);
    if (item.events.length > 0) lines.push(`  events:      ${item.events.join(', ')}`);
    lines.push(`  on paper:    ${item.print === 'hidden' ? 'hidden in print' : 'prints'} (a use may say print: show, hide or only)`);
  }
  return `${lines.join('\n')}${shown}`;
}
