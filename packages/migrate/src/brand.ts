import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { colourOf } from './draft.ts';
import { plainPath } from './mui-theme.ts';
import type { Raised, ThemeSetting } from './mui-theme.ts';
import type { FindingsFile } from './findings.ts';
import { wordsInRem } from './words-in-rem.ts';

const DECLARATION = /^\s*(--[\w-]+)\s*:\s*([^{}]+)$/;
const IMPORT = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g;

/** Where a rule applies: the whole site, one part of it, or another look of it, such as dark or print, which is never the brand. */
type Scope = 'site' | 'part' | 'other';

/** The scope of the rule a prelude opens, inside a rule of scope `within`. */
function scopeOf(prelude: string, within: Scope): Scope {
  if (within === 'other') return 'other';
  const text = prelude.trim().toLowerCase().replace(/:not\([^()]*\)/g, '');
  // One selector of a list that is not dark is enough: `:root, .dark` sets the ordinary look too.
  const ordinary = text.split(',').map(one => one.trim()).filter(one => !/(?:^|[^a-z])(?:dark|night)(?![a-z])/.test(one) && !/^@media\b.*\bprint\b/.test(one));
  if (ordinary.length === 0) return 'other';
  if (/^@(?:layer|theme|supports)\b/.test(text)) return within;
  return within === 'site' && ordinary.some(one => /^(?::root|:host|html|body|\*|&)$/.test(one)) ? 'site' : 'part';
}

/** Three bare numbers, which a site wraps in `hsl()`. */
export const PARTS = /^\d*\.?\d+(deg)?\s+\d*\.?\d+%\s+\d*\.?\d+%$/;

/**
 * The brand's name for one of the site's own settings (record 0099): `--primary` is `--site-primary`. Three numbers for
 * `hsl()` say so, as `--site-primary-hsl`, and the check holds them to that form. A whole value whose name ends the same
 * way is renamed, so it is not held to it.
 */
export const siteName = (name: string, parts = false): string => `--site-${name.slice(2)}${parts ? '-hsl' : name.endsWith('-hsl') ? '-colour' : ''}`;

/** What a connected line says the site's value is: the fallback of `var(--site-name, value)`. Any other value is itself. */
export function unwrapSite(name: string, value: string): string {
  const head = /^var\(\s*(--[\w-]+)\s*,\s*/.exec(value);
  return head !== null && (head[1] === siteName(name) || head[1] === siteName(name, true)) && value.endsWith(')') ? value.slice(head[0].length, -1).trim() : value;
}

/** Every custom property a sheet sets, in order, with the scope it is set in. Text in quotes is never taken for a rule. */
function declarations(css: string): { name: string; value: string; scope: Scope }[] {
  const found: { name: string; value: string; scope: Scope }[] = [];
  const open: Scope[] = [];
  let from = 0;
  const end = (at: number): void => {
    const m = DECLARATION.exec(css.slice(from, at));
    if (m !== null) found.push({ name: m[1] ?? '', value: unwrapSite(m[1] ?? '', (m[2] ?? '').trim()), scope: open.at(-1) ?? 'site' });
  };
  for (let at = 0; at < css.length; at++) {
    const c = css[at];
    if (c === '"' || c === "'") {
      for (at++; at < css.length && css[at] !== c && css[at] !== '\n'; at++) if (css[at] === '\\') at++;
    } else if (c === '{') {
      open.push(scopeOf(css.slice(from, at), open.at(-1) ?? 'site'));
      from = at + 1;
    } else if (c === ';' || c === '}') {
      end(at);
      if (c === '}') open.pop();
      from = at + 1;
    }
  }
  return found;
}

/** The files an `@import` names on this machine: a path starting with `.` or `/`. A web address or a package name is not followed. */
function localImport(from: string, target: string): string | undefined {
  if (!target.startsWith('.') && !target.startsWith('/')) return undefined;
  const path = resolve(dirname(from), target);
  for (const candidate of [path, `${path}.css`]) if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  return undefined;
}

/**
 * Every custom property the token CSS sets, and every file that was read to find them.
 * A local `@import` is followed, once for each file, and what it brings in comes before the file's own settings, as in a browser.
 * A later setting wins over an earlier one. What the site sets for itself wins over what it sets for one part, and what it
 * sets for another look, such as dark or print, is left out: a brand is one look, the ordinary one.
 */
export function readTokenFiles(files: readonly string[]): { tokens: Map<string, string>; read: string[] } {
  const site = new Map<string, string>();
  const part = new Map<string, string>();
  const read: string[] = [];
  const seen = new Set<string>();
  const visit = (file: string): void => {
    const path = resolve(file);
    if (seen.has(path)) return;
    seen.add(path);
    read.push(path);
    const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    IMPORT.lastIndex = 0;
    for (let m = IMPORT.exec(text); m !== null; m = IMPORT.exec(text)) {
      const next = localImport(path, m[1] ?? '');
      if (next !== undefined) visit(next);
    }
    const own = text.replace(IMPORT, '');
    for (const { name, value, scope } of declarations(own)) {
      // A value with a comment mark left in it (the comments were taken out above, so it is unclosed or stray) could open or close a
      // comment in a file written from it. It is refused here, so tokens, mapped names and fix all get the same guarantee.
      if (scope !== 'other' && !/\/\*|\*\//.test(value)) (scope === 'site' ? site : part).set(name, value);
    }
  };
  for (const file of files) visit(file);
  return { tokens: new Map([...part, ...site]), read };
}

/** Every custom property the token CSS sets, following local imports. A later file wins over an earlier one. */
export function readTokens(files: readonly string[]): Map<string, string> {
  return readTokenFiles(files).tokens;
}

/**
 * Well-known names a site gives its colours, and the brand setting each one stands for.
 * The first name a site has is used, and only where the site has not set the brand setting itself.
 * The names with a `--color-` prefix are the same names as a Tailwind theme writes them.
 */
export const COMMON_NAMES: readonly (readonly [setting: string, names: readonly string[]])[] = [
  ['--color-text', ['--foreground', '--color-foreground']],
  ['--color-surface', ['--background', '--color-background']],
  ['--color-action', ['--primary', '--color-primary']],
  ['--color-muted', ['--muted-foreground', '--color-muted-foreground']],
  ['--color-line', ['--border', '--color-border']],
  ['--color-danger', ['--destructive', '--color-destructive']],
  ['--color-raised', ['--card', '--color-card']],
  ['--color-overlay', ['--popover', '--color-popover']],
  ['--color-accent', ['--ring', '--color-ring']],
];

/** A colour as three bare numbers, `220 14% 96%`, which a theme wraps in `hsl()` where it uses it. */
const BARE_HSL = /^[\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%(?:\s*\/\s*[\d.]+%?)?$/;

/** One setting the draft gave from a name the site already had. */
export interface Mapped {
  readonly setting: string;
  readonly from: string;
  readonly value: string;
}

/**
 * A site with shadcn's names (`--muted-foreground` beside `--muted`) means a fill by `--muted`, `--accent` and `--secondary`,
 * and its Tailwind theme passes each on as `--color-muted` and so on. A brand means the colour of words by those, so the alias
 * is not the site setting the brand's setting.
 */
export function withoutFills(tokens: ReadonlyMap<string, string>): Map<string, string> {
  const out = new Map(tokens);
  if (!tokens.has('--muted-foreground')) return out;
  for (const name of ['muted', 'accent', 'secondary']) if (new RegExp(`^var\\(\\s*--${name}\\s*\\)$`).test(out.get(`--color-${name}`)?.trim() ?? '')) out.delete(`--color-${name}`);
  return out;
}

/** The brand settings the site names by a common name, so the check can read them. Each is listed, so a person can undo it. */
export function mapCommonNames(tokens: ReadonlyMap<string, string>): Mapped[] {
  const out: Mapped[] = [];
  for (const [setting, names] of COMMON_NAMES) {
    if (tokens.has(setting)) continue;
    const from = names.find(name => tokens.has(name));
    if (from === undefined) continue;
    const raw = (tokens.get(from) ?? '').trim();
    out.push({ setting, from, value: BARE_HSL.test(raw) ? `hsl(${raw})` : raw });
  }
  return out;
}

/**
 * The site's settings the draft brand still has to hold as they are. A connected name lives in `--site-*`, so it, and an
 * alias of it, are left out unless a product setting points at it. Copied as it is, it would override the site's dark look
 * wherever the brand stylesheet is followed.
 */
export function stillNeeded(tokens: ReadonlyMap<string, string>, connected: ReadonlySet<string>, product: ReadonlySet<string>, values: readonly string[]): Map<string, string> {
  const refs = (value: string): string[] => [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(m => m[1]!);
  const needed = new Set<string>();
  const need = (name: string): void => {
    const value = tokens.get(name);
    if (value === undefined || needed.has(name)) return;
    needed.add(name);
    refs(value).forEach(need);
  };
  for (const name of product) need(name);
  values.flatMap(refs).forEach(need);
  const gone = new Set([...connected].filter(name => !needed.has(name)));
  for (let more = true; more; ) {
    more = false;
    for (const [name, value] of tokens)
      if (!needed.has(name) && !gone.has(name) && refs(value).some(ref => gone.has(ref))) {
        gone.add(name);
        more = true;
      }
  }
  return new Map([...tokens].filter(([name]) => !gone.has(name)));
}

/** Colours typed in, most used first, as `[value, findings]`. */
export function typedColours(file: FindingsFile): [string, number][] {
  const count = new Map<string, number>();
  for (const finding of file.findings) {
    if (finding.kind !== 'typed-in-colour') continue;
    const colour = colourOf(finding);
    if (colour !== undefined) count.set(colour, (count.get(colour) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/**
 * A draft brand: the project's own token settings, as they are, then the colours typed in with no name, commented out.
 * Which settings the brand must set is the check's business, so what is missing comes back as its refusals.
 */
export function draftBrand(tokens: ReadonlyMap<string, string>, typed: readonly [string, number][], from: readonly string[], base: string, mapped: readonly Mapped[] = [], themed: readonly ThemeSetting[] = [], raised: readonly Raised[] = [], starter: { readonly id: string; readonly settings: readonly (readonly [string, string])[] } | undefined = undefined): string {
  const about = starter === undefined ? 'The check says which settings are still missing.' : "The site's own settings come first. The rest are a starter's, marked below.";
  const lines = [`/* Draft brand from a scan. ${about} */`, ''];
  if (from.length > 0) lines.push(`/* Settings read from ${from.map(f => plainPath(relative(base, f))).join(', ')}. */`);
  for (const [name, value] of tokens) lines.push(`${name}: ${value};`);
  if (mapped.length > 0) {
    lines.push('', "/* Settings given from the names this site already uses. Delete a line to undo it, or set the setting yourself. */");
    for (const one of mapped) lines.push(`${one.setting}: ${one.value}; /* from ${plainPath(one.from)} */`);
  }
  if (themed.length > 0) {
    lines.push('', "/* Settings read from the site's own MUI theme. Only values the site wrote are here. Delete a line to undo it. */");
    for (const one of themed) {
      const was = raised.find(r => r.setting === one.setting);
      lines.push(`${one.setting}: ${one.value}; /* from ${plainPath(one.from)}${was === undefined ? '' : `; raised from ${plainPath(was.was)}: ${plainPath(was.why)}`} */`);
    }
  }
  if (starter !== undefined && starter.settings.length > 0) {
    lines.push('', `/* Starter: not from your site. These are InRegisterAi's sample brand "${plainPath(starter.id)}", so the brand is whole. Change any of them. */`);
    for (const [name, value] of starter.settings) lines.push(`${name}: ${value};`);
  }
  if (typed.length > 0) {
    lines.push('', '/* Colours typed in with no name. Name each one for what it is for, then use it above. */');
    typed.forEach(([value, n], i) => lines.push(`/* --palette-draft-${i + 1}: ${plainPath(value)}; ${n} finding${n === 1 ? '' : 's'} */`));
  }
  return wordsInRem(`${lines.join('\n')}\n`);
}
