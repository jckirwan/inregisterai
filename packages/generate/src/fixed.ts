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

/** A schema, or a map of them, without the sentences that say what it is for. A property named `description` is kept. */
function undescribed(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(undescribed);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, inner]) => !(key === 'description' && typeof inner === 'string'))
      .map(([key, inner]) => [key, undescribed(inner)]),
  );
}

/** What a card says for people and tools. The runtime reads none of it. */
const CARD_NOTES = ['purpose', 'aliases', 'distinctFrom', 'together', 'drag', 'alsoMakes', 'madeFrom', 'builtOn', 'remakes', 'targets'];

function onlyNamed<T>(all: Readonly<Record<string, T>>, names: ReadonlySet<string>): [string, T][] {
  return Object.entries(all).filter(([name]) => names.has(name));
}

/** The web bundle with what nothing reaches left out. Words, content, icons, images and the contract are kept whole. */
export function fixedBundle(bundle: Plain, reached: Reach): Plain {
  const entries = bundle['entries'] as Record<string, Plain>;
  const behaviours = bundle['behaviours'] as Record<string, Plain>;
  const formatters = bundle['formatters'] as Record<string, Plain>;
  const variants = bundle['variants'] as Record<string, unknown> | undefined;
  return {
    ...bundle,
    fixed: true,
    entries: Object.fromEntries(
      onlyNamed(entries, reached.names).map(([name, card]) => [
        name,
        Object.fromEntries(Object.entries(card).filter(([key]) => !CARD_NOTES.includes(key)).map(([key, value]) => [key, ['props', 'text', 'events', 'local'].includes(key) ? undescribed(value) : value])),
      ]),
    ),
    // A helper's card is for the check. The page runs the helper's code, which is in the runtime.
    helpers: {},
    formatters: Object.fromEntries((reached.formatters === undefined ? Object.entries(formatters) : onlyNamed(formatters, reached.formatters)).map(([name, { purpose: _purpose, ...rest }]) => [name, rest])),
    behaviours: Object.fromEntries(onlyNamed(behaviours, reached.behaviours).map(([name, card]) => [name, { name, kind: card['kind'], reads: undescribed(card['reads'] ?? {}) }])),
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

/** A step at a screen size, which an atom joins up while the page runs (`perScreen`), so no code need spell it out. */
const BUILT_AT_RUN_TIME = /^ir:(sm|md|lg|xl|2xl):ir-/;

/**
 * The atoms' stylesheet without the rules only left-out code asks for. A rule goes when it needs a utility class (`ir:…`)
 * that the release's code writes somewhere and the kept code writes nowhere. Every other rule stays, so a class made while
 * the page runs, which no code spells out, keeps its rule.
 */
export function trimStylesheet(css: string, kept: string, all: string): string {
  // The code is read with no backslashes (`codeOf`), so a class is looked for the same way.
  const unused = (written: string): boolean => {
    const name = written.replaceAll('\\', '');
    return name.startsWith('ir:') && !BUILT_AT_RUN_TIME.test(name) && !kept.includes(name) && all.includes(name);
  };
  const root = postcss.parse(css);
  root.walkRules(rule => {
    const selectors = rule.selectors.filter(selector => !requiredClasses(selector).some(unused));
    if (selectors.length === 0) rule.remove();
    else if (selectors.length < rule.selectors.length) rule.selectors = selectors;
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
