/**
 * The swap as a codemod: a use of a shadcn/ui or MUI component whose every prop maps becomes the recipe's atom.
 * The mapping is data, the `swap` rule of a match in `recipe.json`. A use with a prop the rule does not name is left alone, with the reason.
 * Classes (`className`, `cn()`) and `sx` are never mapped: they stay as findings for the scan. Only names and the site's own words are
 * written, and a string from the source is written with JSON.stringify.
 */
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { readTag } from './codemods.ts';
import type { Attr, Edit } from './codemods.ts';
import type { FileChange, FixResult } from './fix.ts';
import { libraryUsesIn, matchUses } from './libraries.ts';
import type { RecipeMatch, SwapAttribute, SwapRule } from './libraries.ts';
import { filesUnder, isSource } from './project.ts';

/** A use that was left alone, and why. */
export interface SwapLeft {
  readonly file: string;
  readonly line: number;
  readonly name: string;
  readonly reason: string;
}

const CLASSES = new Set(['className', 'class', 'sx', 'style']);
const PLAIN_NAME = /^[A-Za-z_$][\w$]*$/;

/** The text of a quoted literal, or undefined when the value is anything else. */
const literal = (value: string | undefined): string | undefined => {
  const m = value === undefined ? undefined : /^(["'])([^"'\\\n]*)\1$/.exec(value) ?? /^\{\s*(["'])([^"'\\\n]*)\1\s*\}$/.exec(value);
  return m?.[2];
};

/** Where the `{`-expression that starts at `at` ends, or -1 when it is not balanced. Strings and templates are skipped. */
function closeBrace(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === '"' || c === "'" || c === '`') {
      const close = text.indexOf(c, i + 1);
      if (close < 0) return -1;
      i = close;
    } else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return -1;
}

/** The attributes one mapped value is written as: the variant's own settings, or the one attribute. */
function written(map: SwapAttribute, value: string): string[] {
  const looks = own(map.looks, value);
  return looks === undefined ? [`${map.to}="${value}"`] : Object.entries(looks).map(([k, v]) => `${k}="${v}"`);
}

/** One element rewritten, as the span it replaces and what replaces it, or the reason it stays. */
function rewrite(text: string, at: number, name: string, rule: SwapRule): { from: number; to: number; text: string } | { reason: string } {
  const tag = readTag(text, at);
  if (tag === undefined) return { reason: 'The element could not be read with certainty (a spread, or an attribute that is not plain).' };
  const out: string[] = [];
  const seen = new Set<string>();
  for (const attr of tag.attrs as Attr[]) {
    if (CLASSES.has(attr.name)) return { reason: `${attr.name} is written on the element. Classes and sx stay as findings for the scan, so the use is left alone.` };
    const map = own(rule.attributes, attr.name);
    if (map === undefined) return { reason: `The ${attr.name} prop is not one the recipe maps.` };
    seen.add(attr.name);
    if (map.flag === true) {
      if (attr.value !== undefined && !/^\{\s*true\s*\}$/.test(attr.value)) return { reason: `${attr.name} is not plain true or false, so the use is left alone.` };
      out.push(map.to);
      continue;
    }
    const given = literal(attr.value);
    const to = given === undefined ? undefined : own(map.values, given);
    if (to === undefined) return { reason: `The value of ${attr.name} is not one the recipe maps.` };
    out.push(...written(map, to));
  }
  for (const [prop, map] of Object.entries(rule.attributes)) if (!seen.has(prop) && map.whenAbsent !== undefined) out.push(...written(map, map.whenAbsent));
  let end = tag.end;
  if (!tag.selfClosing) {
    const close = text.indexOf(`</${name}>`, tag.end);
    if (close < 0) return { reason: 'The closing tag could not be found.' };
    const body = text.slice(tag.end, close).trim();
    end = close + `</${name}>`.length;
    if (body !== '') {
      if (rule.text === undefined) return { reason: 'The use has children, and the recipe says no attribute they map to.' };
      if (body.startsWith('{')) {
        if (closeBrace(body, 0) !== body.length - 1 || /[<>]/.test(body.replace(/=>/g, ''))) return { reason: 'The child is not one plain expression.' };
        out.push(`${rule.text}=${body}`);
      } else if (/[<>{}]/.test(body)) return { reason: 'The child holds more than words or one value.' };
      else out.push(`${rule.text}={${JSON.stringify(body.replace(/\s+/g, ' '))}}`);
    }
  }
  return { from: at, to: end, text: `<${rule.tag}${out.length === 0 ? '' : ` ${out.join(' ')}`} />` };
}

/** A value the object holds itself. A name such as `constructor` or `toString` is on every object and is never found. */
const own = <T>(table: Readonly<Record<string, T>> | undefined, key: string): T | undefined => (table !== undefined && Object.hasOwn(table, key) ? table[key] : undefined);

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Removes `name` from a one-line import it is in, or the whole line when it was the only name. Left alone when anything else still uses it. */
function dropImport(lines: string[], name: string, edits: Map<number, string | null>): void {
  const rest = lines.filter(l => !/^\s*import\b/.test(l)).join('\n');
  if (new RegExp(`(?<![\\w$.])${escape(name)}(?![\\w$])`).test(rest)) return;
  lines.forEach((l, i) => {
    const m = /^(\s*import\s+(?:type\s+)?)(?:([\w$]+)\s*,?\s*)?\{([^}]*)\}(\s*from\s*(['"][^'"]+['"];?))\s*$/.exec(l);
    if (m === null) return;
    const names = (m[3] ?? '').split(',').map(n => n.trim()).filter(Boolean);
    if (!names.some(n => n === name)) return;
    const kept = names.filter(n => n !== name);
    edits.set(i + 1, kept.length === 0 && m[2] === undefined ? null : `${m[1]}${m[2] === undefined ? '' : `${m[2]}${kept.length > 0 ? ', ' : ' '}`}${kept.length > 0 ? `{ ${kept.join(', ')} }` : ''}${m[4]}`);
  });
}

/** Works out every swap in one project, without writing anything. A project and the recipes' matches in, the changes and the uses left alone out. */
export function planSwaps(project: string, matches: readonly RecipeMatch[]): FixResult & { readonly leftUses: readonly SwapLeft[] } {
  const changes: FileChange[] = [];
  const leftUses: SwapLeft[] = [];
  for (const path of filesUnder(project, isSource)) {
    const file = relative(project, path);
    const text = readFileSync(path, 'utf8');
    const entries = matchUses(libraryUsesIn(file, text), matches).filter(e => e.swap !== undefined);
    if (entries.length === 0) continue;
    const original = text.split('\n');
    const replacements: { from: number; to: number; text: string }[] = [];
    for (const entry of entries) {
      const name = entry.use.name;
      if (!PLAIN_NAME.test(name)) continue;
      const open = new RegExp(`<${escape(name)}(?=[\\s/>])`, 'g');
      for (let m = open.exec(text); m !== null; m = open.exec(text)) {
        // A parent with `asChild` hands its own props and handlers to this element, which the recipe does not know about.
        const done = /\basChild(?:=\{true\})?\s*>\s*$/.test(text.slice(Math.max(0, m.index - 200), m.index)) ? { reason: 'The parent passes its own props with asChild, so the use is left alone.' } : rewrite(text, m.index, name, entry.swap as SwapRule);
        if ('reason' in done) leftUses.push({ file, line: text.slice(0, m.index).split('\n').length, name, reason: done.reason });
        else replacements.push(done);
      }
    }
    if (replacements.length === 0) continue;
    // From the last to the first, so each offset still holds. A span of several lines keeps its newlines, so the lines stay numbered as they were.
    let next = text;
    for (const r of [...replacements].sort((a, b) => b.from - a.from)) next = `${next.slice(0, r.from)}${r.text}${'\n'.repeat(text.slice(r.from, r.to).split('\n').length - 1)}${next.slice(r.to)}`;
    const after = next.split('\n');
    const edits = new Map<number, string | null>();
    after.forEach((line, i) => {
      if (line === original[i]) return;
      edits.set(i + 1, line.trim() === '' && (original[i] ?? '').trim() !== '' ? null : line);
    });
    const view = after.map((line, i) => (edits.get(i + 1) === null ? '' : line));
    for (const entry of entries) dropImport(view, entry.use.name, edits);
    changes.push({
      file,
      edits: [...edits].sort((a, b) => a[0] - b[0]).map(([line, to]) => ({ line, after: to, before: original[line - 1] ?? '' }) satisfies Edit & { before: string }),
      addedImports: [],
      findings: [],
    });
  }
  return { changes, untouched: 0, untouchedKinds: {}, left: [], expected: [], leftUses };
}
