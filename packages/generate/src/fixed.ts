import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import postcss from 'postcss';
import { isPage, usedNames } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';

/**
 * A site that has chosen to be fixed at build time (`fixedAtBuild` in inregister.json, record 0089): what its pages reach,
 * and the cards and stylesheet rules that leaves. Following a registry live stays the normal way. The layers, the door, the
 * shared list and a registry's live values are not touched by this: it is one step in writing a fixed site's web files.
 * Where what is reached cannot be known, it is kept, and said.
 */

/** What a site fixed at build time reaches. */
export interface Reach {
  /** Every block, composition and page reached, by name. */
  readonly names: ReadonlySet<string>;
  readonly behaviours: ReadonlySet<string>;
  /** Formatters a bind names in `as`, or `undefined` when the site's own code may name any of them. */
  readonly formatters: ReadonlySet<string> | undefined;
  /** Why something was kept that the pages may not use. */
  readonly unknown: readonly string[];
}

/** The behaviours and the `as` names a composition writes, at any depth. */
function namedIn(value: unknown, behaviours: Set<string>, as: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) namedIn(item, behaviours, as);
    return;
  }
  if (typeof value !== 'object' || value === null) return;
  const node = value as CompositionNode & { readonly as?: unknown; readonly $bind?: unknown };
  if (typeof node.$bind === 'string' && typeof node.as === 'string') as.add(node.as);
  if (Array.isArray(node.behaviours)) for (const behaviour of node.behaviours) behaviours.add(behaviour.use);
  for (const inner of Object.values(value)) namedIn(inner, behaviours, as);
}

/** Code that names an element from a value: which atoms it draws cannot be read from it. So is code in a file it imports. */
const UNREADABLE = /\bir-\$\{|['"]ir-['"]\s*\+|\bblockTag\s*\(|(?:from|import)\s*\(?\s*['"]\.{1,2}\//;

/** What the pages, and the names the site keeps, reach: through compositions, `madeFrom`, and the names in the site's own atoms' code. */
export function reach(definition: Definition): Reach {
  const chosen = definition.manifest.fixedAtBuild;
  const keep = typeof chosen === 'object' ? (chosen.keep ?? []) : [];
  const names = new Set<string>();
  const unknown: string[] = [];
  const behaviours = new Set<string>();
  const as = new Set<string>();
  let ownCode = false;
  const queue = [...Object.values(definition.entries).filter(isPage).map(card => card.name), ...keep];
  for (let at = 0; at < queue.length; at += 1) {
    const name = queue[at] as string;
    const card = Object.hasOwn(definition.entries, name) ? definition.entries[name] : undefined;
    if (card === undefined || names.has(name)) continue;
    names.add(name);
    namedIn(card.composition ?? [], behaviours, as);
    queue.push(...usedNames(card.composition), ...(card.madeFrom ?? []));
    if (card.kind !== 'coded' || definition.locked.includes(name)) continue;
    // The site's own code. It may make no atom (IR721), but the check cannot read every way of doing so, so the atoms it names
    // are kept all the same: one too many is safe. What else the code does cannot be read.
    ownCode = true;
    const source = definition.sources[name]?.['web'];
    for (const match of source?.matchAll(/\bir-([a-z0-9-]+)/g) ?? []) queue.push(match[1] as string);
    if (source === undefined || UNREADABLE.test(source)) {
      unknown.push(`every atom is kept: the code of "${name}" may draw any of them`);
      queue.push(...Object.values(definition.entries).filter(one => one.kind === 'coded').map(one => one.name));
    }
  }
  if (ownCode) unknown.push("every formatter is kept: the site's own code may ask for one by name");
  return { names, behaviours, formatters: ownCode ? undefined : as, unknown };
}

type Plain = Record<string, unknown>;

function onlyNamed<T>(all: Readonly<Record<string, T>>, names: ReadonlySet<string>): [string, T][] {
  return Object.entries(all).filter(([name]) => names.has(name));
}

/** The web bundle with what nothing reaches left out. Words, content, icons, images and the contract are kept whole. */
export function fixedBundle(bundle: Plain, reached: Reach): Plain {
  const variants = bundle['variants'] as Record<string, unknown> | undefined;
  const formatters = bundle['formatters'] as Record<string, Plain>;
  return {
    ...bundle,
    fixed: true,
    entries: Object.fromEntries(onlyNamed(bundle['entries'] as Record<string, Plain>, reached.names)),
    // The product's helpers are code in the runtime. A site's own is its card: named steps the page works through (0084).
    helpers: Object.fromEntries(Object.entries(bundle['helpers'] as Record<string, Plain>).filter(([, helper]) => helper['steps'] !== undefined)),
    formatters: reached.formatters === undefined ? formatters : Object.fromEntries(onlyNamed(formatters, reached.formatters)),
    behaviours: Object.fromEntries(onlyNamed(bundle['behaviours'] as Record<string, Plain>, reached.behaviours)),
    ...(variants === undefined ? {} : { variants: Object.fromEntries(onlyNamed(variants, reached.names)) }),
  };
}

/** A name a kept card asks for that the trimmed bundle does not hold. Empty when nothing was left out by mistake. */
export function leftOutByMistake(whole: Plain, trimmed: Plain, reached: Reach): string[] {
  const holds = (bundle: Plain, part: string, name: string): boolean => Object.hasOwn((bundle[part] ?? {}) as Plain, name);
  const behaviours = new Set<string>();
  const as = new Set<string>();
  const uses = new Set<string>(reached.names);
  for (const card of Object.values(trimmed['entries'] as Record<string, { composition?: readonly CompositionNode[] }>)) {
    namedIn(card.composition ?? [], behaviours, as);
    for (const name of usedNames(card.composition)) uses.add(name);
  }
  const missing: string[] = [];
  for (const [part, what, names] of [['entries', 'card', uses], ['behaviours', 'behaviour', behaviours], ['formatters', 'formatter', as]] as const) {
    for (const name of names) if (holds(whole, part, name) && !holds(trimmed, part, name)) missing.push(`the ${what} "${name}"`);
  }
  return missing;
}

/** What the release says of which settings each class of an atom needs (`web/ir-atoms.needs.json`, 0221). */
export interface ClassNeeds {
  readonly always: readonly string[];
  readonly behaviours: Readonly<Record<string, readonly string[]>>;
  readonly atoms: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
}

/** What the site gives each atom: its settings by name, or `'all'` where that cannot be known. */
export interface Given {
  readonly atoms: ReadonlyMap<string, ReadonlySet<string> | 'all'>;
  /** Names any atom may be given, set by code or by a behaviour. */
  readonly any: ReadonlySet<string>;
}

const isPlain = (value: unknown): value is Plain => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The settings the site gives: in each use on a reached page or composition, by its words, by the variant it picks, and what is
 * bound to data, which counts with every value. A name that kept code sets on an element, or a behaviour's code or settings
 * say, counts for every atom. An atom named in `keep`, or by its tag in the site's own code, is placed by that code, so it
 * counts with every setting.
 */
export function settingsGiven(definition: Definition, bundle: Plain, reached: Reach, code: string, own: string, needs: ClassNeeds): Given {
  const atoms = new Map<string, Set<string> | 'all'>();
  const any = new Set<string>();
  const variants = (bundle['variants'] ?? {}) as Record<string, Record<string, Plain>>;
  const everything = (name: string): void => void atoms.set(name, 'all');
  const gives = (name: string, settings: readonly string[]): void => {
    const held = atoms.get(name) ?? new Set<string>();
    if (held === 'all') return;
    for (const one of settings) held.add(one);
    atoms.set(name, held);
  };
  const said = (value: unknown): void => {
    if (typeof value === 'string') any.add(value);
    else if (Array.isArray(value)) value.forEach(said);
    else if (isPlain(value)) for (const [key, inner] of Object.entries(value)) {
      any.add(key);
      said(inner);
    }
  };
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!isPlain(value)) return;
    const use = value['use'];
    if (typeof use === 'string') {
      const props = value['props'] ?? {};
      // Settings bound as a whole may be any of them.
      if (!isPlain(props) || Object.keys(props).some(key => key.startsWith('$'))) everything(use);
      else gives(use, Object.entries(props).flatMap(([key, set]) => (set === false ? [] : [key])));
      gives(use, [...Object.keys(value), ...Object.keys(isPlain(value['text']) ? value['text'] : {})]);
      const chosen = isPlain(props) ? props['variant'] : undefined;
      const own = variants[use] ?? {};
      // A variant bound to data may be any of the atom's.
      for (const [name, sets] of Object.entries(own)) if (chosen !== undefined && (typeof chosen !== 'string' || chosen === name)) gives(use, Object.keys(sets));
      if (value['behaviours'] !== undefined) said(value['behaviours']);
    }
    Object.values(value).forEach(walk);
  };
  walk(bundle['entries']);
  const chosen = definition.manifest.fixedAtBuild;
  for (const name of typeof chosen === 'object' ? (chosen.keep ?? []) : []) everything(name);
  for (const match of own.matchAll(/(?<![\w-])ir-([a-z]+(?:-[a-z]+)*)/g)) everything(match[1] as string);
  for (const behaviour of Object.keys((bundle['behaviours'] ?? {}) as Plain)) for (const name of needs.behaviours[behaviour] ?? []) any.add(name);
  for (const match of code.matchAll(/(?:set|toggle)Attribute\(\s*["'`]([a-z]+)["'`]|\.([a-z]+)\s*=(?!=)/g)) any.add((match[1] ?? match[2]) as string);
  return { atoms, any };
}

/**
 * Whether no atom on the site can write a class: every kept atom that writes it needs a setting the site never gives that
 * atom. A class the release does not list, one the runtime puts on, and one the site's own code says all stay.
 */
export function neverWritten(needs: ClassNeeds, given: Given, kept: readonly string[], own: string, drawn: ReadonlySet<string> = new Set()): (name: string) => boolean {
  const writers = new Map<string, boolean>();
  for (const atom of kept) {
    const held = given.atoms.get(atom);
    for (const [key, names] of Object.entries(needs.atoms[atom] ?? {})) {
      const met = held === 'all' || (key === '' ? [] : key.split(' ')).every(one => held?.has(one) === true || given.any.has(one));
      for (const name of names) writers.set(name, met || writers.get(name) === true);
    }
  }
  const always = new Set(needs.always);
  return name => writers.get(name) === false && !always.has(name) && !drawn.has(name) && !own.includes(name);
}

const IMPORTED = /(?:\bfrom|\bimport)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g;

/** The code of these files and of every file they import, with no backslashes, so a class is spelled as its name. */
export function codeOf(files: readonly string[]): string {
  const seen = new Set<string>();
  const queue = files.map(file => resolve(file));
  const code: string[] = [];
  for (let at = 0; at < queue.length; at += 1) {
    const file = queue[at] as string;
    if (seen.has(file) || !existsSync(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    code.push(text.replaceAll('\\', ''));
    for (const match of text.matchAll(IMPORTED)) queue.push(join(dirname(file), match[1] as string));
  }
  return code.join('\n');
}

/** The classes an element must have to match a selector: those written outside every bracket, without their escapes. */
export function requiredClasses(selector: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current: string | undefined;
  const close = (): void => {
    if (current !== undefined && current !== '') out.push(current);
    current = undefined;
  };
  for (let index = 0; index < selector.length; index += 1) {
    const char = selector.charAt(index);
    if (char === '\\') {
      const hex = /^([0-9a-fA-F]{1,6})\s?/.exec(selector.slice(index + 1));
      if (current !== undefined) current += hex === null ? selector.charAt(index + 1) : String.fromCodePoint(Number.parseInt(hex[1] as string, 16));
      index += hex === null ? 1 : hex[0].length;
    } else if (/[\w-]/.test(char) || char.charCodeAt(0) > 127) {
      if (current !== undefined) current += char;
    } else {
      close();
      if (char === '(' || char === '[') depth += 1;
      else if (char === ')' || char === ']') depth -= 1;
      else if (char === '.' && depth === 0) current = '';
      else if (char === '"' || char === "'") {
        let end = index + 1;
        while (end < selector.length && selector.charAt(end) !== char) end += selector.charAt(end) === '\\' ? 2 : 1;
        index = end;
      }
    }
  }
  close();
  return out;
}

/** The `data-ir` attributes and `ir-` classes a selector cannot match without: those written outside every function. */
export function requiredNames(selector: string): string[] {
  let outside = selector.replace(/\\./g, '__');
  for (let last = ''; last !== outside; ) {
    last = outside;
    outside = outside.replace(/:[a-z-]+\((?:[^()]|\([^()]*\))*\)/g, '');
  }
  return [...outside.matchAll(/\[(data-ir-[\w-]+)|(?<!\[[^\]]*)\.(ir-[\w-]+)/g)].map(match => (match[1] ?? match[2]) as string);
}

/** A step at a screen size, which an atom joins up while the page runs (`perScreen`), so no code need spell it out. */
const BUILT_AT_RUN_TIME = /^ir:(sm|md|lg|xl|2xl):ir-/;

/**
 * The atoms' stylesheet without the rules only left-out code asks for. A rule goes when it needs a utility class (`ir:…`)
 * that the release's code writes somewhere and the kept code writes nowhere. Every other rule stays, so a class made while
 * the page runs, which no code spells out, keeps its rule. An animation goes when only the rules left out played it, and the kept
 * code does not name it.
 */
export function trimStylesheet(css: string, kept: string, all: string, never: (name: string) => boolean = () => false): string {
  // The code is read with no backslashes (`codeOf`), so a class is looked for the same way.
  const unused = (written: string): boolean => {
    const name = written.replaceAll('\\', '');
    return name.startsWith('ir:') && !BUILT_AT_RUN_TIME.test(name) && ((!kept.includes(name) && all.includes(name)) || never(name));
  };
  // The same for a `data-ir` attribute or an `ir-` class the selector cannot do without, by either way code writes it.
  const unsaid = (forms: readonly string[]): boolean => {
    const said = (code: string): boolean => forms.some(form => new RegExp(`(?<![\\w-])${form}(?![\\w-])`).test(code));
    return said(all) && !said(kept);
  };
  const absent = new Map<string, boolean>();
  const marked = (selector: string): boolean =>
    requiredNames(selector).some(name => {
      const known = absent.get(name) ?? unsaid(name.startsWith('data-') ? [name, name.slice(5).replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())] : [name]);
      absent.set(name, known);
      return known;
    });
  const root = postcss.parse(css);
  const played = (): Set<string> => {
    const names = new Set<string>();
    root.walkDecls(({ value }) => {
      for (const [name] of value.matchAll(/[\w-]+/g)) names.add(name);
    });
    return names;
  };
  const before = played();
  root.walkRules(rule => {
    const selectors = rule.selectors.filter(selector => !requiredClasses(selector).some(unused) && !marked(selector));
    if (selectors.length === 0) rule.remove();
    else if (selectors.length < rule.selectors.length) rule.selectors = selectors;
  });
  const after = played();
  root.walkAtRules('keyframes', rule => {
    if (before.has(rule.params) && !after.has(rule.params) && !kept.includes(rule.params)) rule.remove();
  });
  // A rule or at-rule left holding nothing goes too.
  let emptied = true;
  while (emptied) {
    emptied = false;
    root.walk(node => {
      if ((node.type === 'rule' || node.type === 'atrule') && node.nodes !== undefined && node.nodes.length === 0) {
        node.remove();
        emptied = true;
      }
    });
  }
  return root.toString();
}
