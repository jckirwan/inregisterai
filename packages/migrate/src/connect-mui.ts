/**
 * Connecting a MUI site to its brand (0099): the site's one `ThemeProvider` becomes ours, which renders MUI's own with the
 * site's theme and lays over it only what the brand has changed since the migration. Nothing here writes a file.
 */
import { dirname, relative } from 'node:path';
import { PLAIN_COLOUR, PLAIN_FONT, px, THEME_PATHS } from './mui-theme.ts';
import type { MuiTheme } from './mui-theme.ts';
import { parseColour } from '../../definition/src/measure.ts';
import { codeOf, importsOf, lineAt } from './source.ts';

export const PROVIDER = 'InRegisterAiThemeProvider';
/** Its file's name, in the case most linters ask for. */
export const PROVIDER_FILE = 'theme-provider';

export interface SourceFile {
  /** From the site's root, with forward slashes. */
  readonly file: string;
  readonly text: string;
}

export interface MuiConnect {
  /** The one change to the site, shaped like the mount's entry: `into` applies it to the file's text as other changes leave it. */
  readonly edit?: { readonly file: string; readonly before: string; readonly into: (text: string) => string; readonly added: readonly string[] };
  /** Why nothing is changed. With no `edit` and no `why`, the site has no MUI provider to connect. */
  readonly why?: string;
}

export interface ConnectOptions {
  /** The mount folder, from the site's root. */
  readonly folder: string;
  /** True for a Next.js site. */
  readonly next?: boolean;
}

const MODULES = new Set(['@mui/material', '@mui/material/styles']);
const DEFAULT_MODULE = '@mui/material/styles/ThemeProvider';

/** The local names a file gives MUI's ThemeProvider. */
const providersOf = (code: string): string[] =>
  importsOf(code).flatMap(one => one.names.filter(name => (MODULES.has(one.module) && name.imported === 'ThemeProvider') || (one.module === DEFAULT_MODULE && name.imported === 'default')).map(name => name.local));

const escaped = (name: string): string => name.replace(/\$/g, '\\$&');
const openings = (code: string, name: string): number[] => [...code.matchAll(new RegExp(`<${escaped(name)}(?![\\w$.-])`, 'g'))].map(match => match.index);

/** The opening tag that starts at `at`, up to its `>`, with what is inside braces and quotes blanked. */
function tagAt(code: string, at: number): { bare: string; end: number } | undefined {
  let depth = 0;
  let bare = '';
  for (let i = at; i < code.length; i++) {
    const c = code.charAt(i);
    if (c === '"' || c === "'" || c === '`') {
      const close = code.indexOf(c, i + 1);
      if (close < 0) return undefined;
      i = close;
      continue;
    }
    if (c === '{' && depth++ === 0) bare += '{';
    else if (c === '}') depth--;
    else if (depth === 0) {
      bare += c;
      if (c === '>') return { bare, end: i + 1 };
    }
  }
  return undefined;
}

const IMPORTS = /^[ \t]*import(?![\w$])([^'";()=]*?)\bfrom\s*(['"])(@mui\/material(?:\/styles(?:\/ThemeProvider)?)?)\2[ \t]*;?[ \t]*\r?\n?/gm;

/** After the comments and the `'use client'` or `'use strict'` lines a file opens with. */
function withImport(text: string, line: string): string {
  const at = /^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(['"])use [a-z ]+\1;?)*/.exec(text)?.[0].length ?? 0;
  const before = text.slice(0, at);
  return `${before}${before === '' || before.endsWith('\n') ? '' : '\n'}${line}\n${text.slice(at)}`;
}

/** Swaps the tags, adds the import, and takes MUI's name out of its import when nothing else reads it. */
function swapped(file: string, text: string, local: string, line: string): string {
  const code = codeOf(file, text);
  const name = escaped(local);
  const edits: [from: number, to: number, with_: string][] = [];
  for (const match of code.matchAll(new RegExp(`(</?)${name}(?![\\w$.-])`, 'g'))) edits.push([match.index + match[1]!.length, match.index + match[0].length, PROVIDER]);
  if (edits.length === 0) return text;
  const imports = [...code.matchAll(IMPORTS)];
  let rest = code.replace(new RegExp(`</?${name}(?![\\w$.-])`, 'g'), ' ');
  for (const match of imports) rest = rest.replace(match[0], ' ');
  // `export { X as ThemeProvider }` only gives a name out: it does not read MUI's.
  if (!new RegExp(`(?<![\\w$.]|\\bas\\s{1,20})${name}(?![\\w$])`).test(rest)) {
    for (const match of imports) {
      const all = text.slice(match.index, match.index + match[0].length);
      const clause = match[1]!;
      let kept: string;
      if (match[3] === DEFAULT_MODULE) {
        if (clause.trim() !== local) continue;
        kept = '';
      } else {
        const without = clause.replace(new RegExp(`([{,])\\s*ThemeProvider(?:\\s+as\\s+${name})?\\s*(,|(?=\\s*\\}))`), (_all, open: string, comma: string) => (comma === ',' ? open : open === '{' ? '{' : ''));
        if (without === clause) continue;
        kept = /\{\s*,?\s*\}/.test(without) ? without.replace(/,?\s*\{\s*,?\s*\}/, '') : without;
      }
      edits.push([match.index, match.index + match[0].length, kept.trim() === '' ? '' : all.replace(clause, () => kept)]);
    }
  }
  let out = text;
  for (const [from, to, put] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, from) + put + out.slice(to);
  return withImport(out, line);
}

/** A sign that the provider holds the app, not one corner of it. */
const APP_FILE = /(^|\/)(main|index|_app|app|layout|providers?|theme-?(provider|registry))\.[jt]sx?$/i;
const APP_INSIDE = /<(App|Component|RouterProvider|BrowserRouter|Routes|CssBaseline)(?![\w$])|\{\s*(props\.)?children\s*\}/;

/** Finds the site's providers and, when one is certain, how to swap it. Everything read here is the site's own, untrusted text. */
export function planMuiConnect(files: readonly SourceFile[], options: ConnectOptions): MuiConnect {
  const own = files.filter(one => !one.file.startsWith(`${options.folder}/`) && !/\.(test|spec|stories)\./.test(one.file)).map(one => ({ ...one, code: codeOf(one.file, one.text) }));
  const mui = own.filter(one => /['"]@mui\/(material|joy)/.test(one.code));
  if (mui.length === 0) return {};
  const refused = (test: RegExp, why: string): MuiConnect | undefined => {
    const found = mui.find(one => test.test(one.code));
    return found === undefined ? undefined : { why: `${found.file} ${why}` };
  };
  const early =
    refused(/(?<![\w$])(Experimental_)?CssVarsProvider(?![\w$])/, 'uses CssVarsProvider, the older way to give a CSS variables theme, which this does not swap.') ??
    refused(/^[ \t]*export\s+(\*|\{[^}]*(?<![\w$])ThemeProvider(?![\w$])[^}]*\})\s*from\s*['"]@mui\/material/m, "passes MUI's ThemeProvider on under the site's own module, so where it is used is not certain.") ??
    refused(/<[A-Za-z_$][\w$]*\.ThemeProvider(?![\w$])/, 'names ThemeProvider through a namespace, not by a plain import.');
  if (early !== undefined) return early;

  const uses: { file: (typeof own)[number]; local: string; at: number }[] = [];
  for (const file of mui) {
    for (const local of new Set(providersOf(file.code))) {
      if (new RegExp(`createElement\\(\\s*${escaped(local)}(?![\\w$])`).test(file.code)) return { why: `${file.file} renders MUI's ThemeProvider with createElement.` };
      for (const at of openings(file.code, local)) uses.push({ file, local, at });
    }
  }
  if (uses.length === 0) {
    if (mui.some(one => one.code.includes(`<${PROVIDER}`)) || own.some(one => one.code.includes(`<${PROVIDER}`))) return {};
    return own.some(one => /<ThemeProvider(?![\w$])/.test(one.code))
      ? { why: "The ThemeProvider the site renders does not come from MUI by a plain import, so what it does with a theme is not known." }
      : { why: 'No ThemeProvider of MUI is rendered, so there is nowhere to lay the brand over the theme.' };
  }
  if (uses.length > 1) return { why: `There are ${uses.length} MUI ThemeProviders (${uses.map(one => `${one.file.file}:${lineAt(one.file.code, one.at)}`).slice(0, 4).join(', ')}), so which one holds the app is not certain.` };

  const { file, local, at } = uses[0]!;
  const tag = tagAt(file.code, at);
  if (tag === undefined || !/\stheme\s*=\s*\{/.test(tag.bare)) return { why: `${file.file} gives its ThemeProvider no theme={...} to lay the brand over.` };
  const close = file.code.indexOf(`</${local}`, tag.end);
  if (!APP_FILE.test(file.file) && !APP_INSIDE.test(file.code.slice(tag.end, close < 0 ? tag.end : close))) return { why: `${file.file} has the one ThemeProvider, but nothing shows it holds the whole app.` };
  if (options.next === true && /(^|\/)app\//.test(file.file) && !/^\s*(['"])use client\1/.test(file.code)) return { why: `${file.file} is a server component, and a theme cannot be handed to a client one from there.` };
  if (new RegExp(`(?<![\\w$])${PROVIDER}(?![\\w$])`).test(file.code)) return { why: `${file.file} has a name ${PROVIDER} already.` };

  let path = relative(dirname(file.file), `${options.folder}/${PROVIDER_FILE}`).split('\\').join('/');
  if (!path.startsWith('.')) path = `./${path}`;
  const line = `import { ${PROVIDER} } from '${path}';`;
  return { edit: { file: file.file, before: file.text, into: text => swapped(file.file, text, local, line), added: [line, `<${PROVIDER}>   (in place of <${local}>, with the same props)`] } };
}

/** The settings a brand sheet gives a page that names no brand, with each `var()` followed to its value. */
export function defaultSettings(brandCss: string): Map<string, string> {
  const raw = new Map<string, string>();
  // Only the screen's look: print has blocks of its own further down.
  const screen = brandCss.split(/^@media /m)[0]!;
  for (const block of screen.matchAll(/^(?::root, :host|:root:not\(\[data-brand\]\),[^{]*) \{\n([\s\S]*?)\n\}/gm))
    for (const line of block[1]!.matchAll(/^\s*(--[\w-]+):\s*(.*);$/gm)) raw.set(line[1]!, line[2]!.trim());
  const follow = (value: string, depth: number): string | undefined => {
    let lost = false;
    const out = value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_all, name: string) => {
      const next = depth < 8 ? raw.get(name) : undefined;
      const found = next === undefined ? undefined : follow(next, depth + 1);
      if (found === undefined) lost = true;
      return found ?? '';
    });
    return lost || out.includes('var(') ? undefined : out;
  };
  return new Map([...raw].flatMap(([name, value]) => (follow(value, 0) === undefined ? [] : [[name, follow(value, 0)!] as const])));
}

/** How the brand names a theme value it can follow: the theme path is in the name. */
export const MUI_PREFIX = '--site-mui-';

export interface MuiSiteSetting {
  /** Such as `--site-mui-palette-primary-main`. */
  readonly name: string;
  /** What the site's theme says, as a brand may hold it. */
  readonly value: string;
  /** The product setting with the same meaning, to join to when its value is the same. */
  readonly sameAs?: string;
}

/**
 * The paths a brand can follow: each palette group's `main` (its shades are worked out from it), the text, background and
 * divider colours, the corner, the font and the body size.
 */
const FOLLOWED = /^(palette\.(\w+\.main|(text|background)\.\w+|divider)|shape\.borderRadius|typography\.(fontFamily|fontSize))$/;

/** One `--site-mui-*` setting for each value of the site's themes the brand can follow. A dark theme is left out. */
export function muiSiteSettings(themes: readonly MuiTheme[]): MuiSiteSetting[] {
  const out = new Map<string, MuiSiteSetting>();
  for (const theme of themes) {
    if (theme.values.get('palette.mode') === 'dark') continue;
    for (const [path, value] of theme.values) {
      if (!FOLLOWED.test(path) || /Channel$/.test(path)) continue;
      let written: string | undefined;
      if (path.startsWith('palette.')) written = typeof value === 'string' && PLAIN_COLOUR.test(value) && parseColour(value) !== undefined ? value.trim() : undefined;
      else if (path === 'typography.fontFamily') written = typeof value === 'string' && PLAIN_FONT.test(value) ? value.trim() : undefined;
      else if (typeof value === 'number' && (path === 'shape.borderRadius' ? value >= 0 : value > 0)) written = px(value);
      if (written === undefined) continue;
      const name = `${MUI_PREFIX}${path.replaceAll('.', '-')}`;
      const sameAs = THEME_PATHS.find(([of]) => of === path)?.[1];
      out.set(name, { name, value: written, ...(sameAs === undefined ? {} : { sameAs }) });
    }
  }
  return [...out.values()];
}

export interface ProviderOptions {
  /** The brand stylesheet as it is at migration, the one copied into the mount folder. It holds the `--site-mui-*` settings. */
  readonly brandCss: string;
  readonly typescript: boolean;
  readonly next?: boolean;
  /** The registry to follow. Left out, the line is empty and the provider only passes through. */
  readonly registry?: string;
}

/** The wrapper's file for the mount folder, by name. What it does with a brand is the release's `./mui` entry. */
export function providerFiles(options: ProviderOptions): Map<string, string> {
  const rows = [...defaultSettings(options.brandCss)].filter(([name]) => name.startsWith(MUI_PREFIX)).map(([name, value]) => `  ${JSON.stringify(name)}: ${JSON.stringify(value)},`);
  const t = (type: string): string => (options.typescript ? type : '');
  const text = `// Written by @inregisterai/migrate. MUI's ThemeProvider, following your brand. Your theme stays as you wrote it: only a
// setting that changed in the registry since the migration is laid over it.
${options.next === true ? "'use client';\n" : ''}
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { followMuiBrand } from '@inregister/release/mui';
${t("import type { LayTheme } from '@inregister/release/mui';\n")}import { createElement, useEffect, useMemo, useState } from 'react';
${t("import type { ComponentProps } from 'react';\n")}
// The registry to follow. Empty: your theme as it is.
const REGISTRY${t(': string')} = ${JSON.stringify(options.registry ?? '')};

// What the brand said at migration, for each value of your theme it can follow.
const AT_MIGRATION = {
${rows.join('\n')}
};

export function ${PROVIDER}({ theme, ...props }${t(': ComponentProps<typeof ThemeProvider>')}) {
  const [lay, setLay] = useState${t('<LayTheme | null>')}(null);
  useEffect(() => (REGISTRY ? followMuiBrand(REGISTRY, AT_MIGRATION, createTheme, next => setLay(() => next)) : undefined), []);
  const laid = useMemo(() => (lay ? lay(theme) : theme), [theme, lay]);
  return createElement(ThemeProvider, { ...props, theme: laid }${t(' as ComponentProps<typeof ThemeProvider>')});
}
`;
  return new Map([[`${PROVIDER_FILE}.${options.typescript ? 'ts' : 'js'}`, text]]);
}
