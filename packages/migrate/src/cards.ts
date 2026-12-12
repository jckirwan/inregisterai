import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { find } from '../../generate/src/find.ts';
import type { SharedList } from '../../generate/src/find.ts';

/** What was found about one exported component of the shared library. */
export interface LibraryExport {
  readonly name: string;
  /** The file it was found in. */
  readonly file: string;
  /** Props with a type the card can say: `size?: 'regular' | 'small'`. Keys end in `?` when optional. */
  readonly props: Readonly<Record<string, string>>;
  /** Handlers, such as `onPress`, as event names. */
  readonly events: readonly string[];
}

export type Match = 'matched' | 'probable' | 'new';

export interface CardDraft {
  readonly export: LibraryExport;
  /** The block name, in kebab case. */
  readonly name: string;
  readonly match: Match;
  /** The shared block it matches or looks like. */
  readonly like?: string;
}

const PASCAL = /^[A-Z][A-Za-z0-9]*$/;

/** `PrimaryButton` becomes `primary-button`. */
export function kebab(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

function exportedNames(source: string, file: string): string[] {
  const names = new Set<string>();
  for (const m of source.matchAll(/\bexport\s+(?:default\s+)?(?:async\s+)?(?:function|class|const)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1] ?? '');
  for (const m of source.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
    for (const part of (m[1] ?? '').split(',')) {
      const as = /^\s*(?:[\w$]+\s+as\s+)?([\w$]+)\s*$/.exec(part)?.[1];
      if (as !== undefined && as !== 'default') names.add(as);
    }
  }
  if (/\bexport\s+default\b/.test(source)) {
    const fileName = basename(file).replace(/\.[^.]+$/, '');
    if (PASCAL.test(fileName)) names.add(fileName);
  }
  return [...names].filter(n => PASCAL.test(n));
}

/** The members of `interface NameProps { ... }` or `type NameProps = { ... }`. */
function propsOf(source: string, name: string): { props: Record<string, string>; events: string[] } {
  const props: Record<string, string> = {};
  const events: string[] = [];
  const body =
    new RegExp(`(?:interface\\s+${name}Props\\b[^{]*|type\\s+${name}Props\\s*=\\s*)\\{([^}]*)\\}`).exec(source)?.[1] ?? '';
  for (const line of body.split(/[;\n]/)) {
    const m = /^\s*([A-Za-z_$][\w$]*)(\?)?\s*:\s*([^;,]+?)\s*,?\s*$/.exec(line);
    if (m === null) continue;
    const [, key = '', optional = '', rawType = ''] = m;
    const type = rawType.trim();
    if (key === 'children' || key === 'className' || key === 'style') continue;
    if (/^on[A-Z]/.test(key)) {
      events.push(key.slice(2).charAt(0).toLowerCase() + key.slice(3));
      continue;
    }
    if (/^('[^']*'|"[^"]*")(\s*\|\s*('[^']*'|"[^"]*"))*$/.test(type)) {
      props[`${key}${optional}`] = type.replace(/['"]/g, '').split('|').map(s => s.trim()).join(' | ');
    } else if (type === 'string' || type === 'number' || type === 'boolean') props[`${key}${optional}`] = type;
  }
  return { props, events };
}

/** The components a library file or files export, with the props and events a card can carry. */
export function readLibrary(files: readonly string[]): LibraryExport[] {
  const out = new Map<string, LibraryExport>();
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const name of exportedNames(source, file)) {
      if (out.has(name)) continue;
      out.set(name, { name, file, ...propsOf(source, name) });
    }
  }
  return [...out.values()];
}

/** Says, for each export, whether the shared list already has it (matched), has something like it (probable), or not (new). */
export function matchCards(exports: readonly LibraryExport[], list: SharedList | undefined): CardDraft[] {
  return exports.map(item => {
    const name = kebab(item.name);
    if (list === undefined) return { export: item, name, match: 'new' as const };
    const exact = list.entries.find(e => e.name === name || e.aliases.includes(name));
    if (exact !== undefined) return { export: item, name, match: 'matched' as const, like: exact.name };
    const close = find(list, name.replace(/-/g, ' ')).found.find(f => f.matched === 'name' || f.matched === 'alias');
    if (close !== undefined) return { export: item, name, match: 'probable' as const, like: close.name };
    return { export: item, name, match: 'new' as const };
  });
}

/** A block card for an export, in the definition's own shape. `web` is the path from the draft to the source file. */
export function cardJson(draft: CardDraft, webPath: string): Record<string, unknown> {
  const props: Record<string, unknown> = { ...draft.export.props };
  const events: Record<string, unknown> = {};
  for (const e of draft.export.events) events[e] = { type: 'object', properties: {}, required: [] };
  return {
    name: draft.name,
    level: 'atom',
    kind: 'coded',
    purpose: `TODO: say in one sentence what ${draft.name} is for.${draft.like === undefined ? '' : ` It looks like the shared block ${draft.like}.`}`,
    targets: { web: webPath },
    ...(Object.keys(props).length > 0 ? { props } : {}),
    ...(Object.keys(events).length > 0 ? { events } : {}),
  };
}
