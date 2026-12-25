/**
 * Connecting a MUI site to its brand (0099): the site's one `ThemeProvider` becomes ours, which renders MUI's own with the
 * site's theme and lays over it only what the brand has changed since the migration. Nothing here writes a file.
 */
import { dirname, relative } from 'node:path';
import { THEME_PATHS } from './mui-theme.ts';
import { codeOf, importsOf, lineAt } from './source.ts';

export const PROVIDER = 'InRegisterAiThemeProvider';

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

const IMPORTS = /^[ \t]*import\s+([^'";()=]*?)\s*\bfrom\s*(['"])(@mui\/material(?:\/styles(?:\/ThemeProvider)?)?)\2[ \t]*;?[ \t]*\r?\n?/gm;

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
  if (!new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(rest)) {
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
    refused(/(?<![\w$])(Experimental_)?CssVarsProvider(?![\w$])/, 'uses CssVarsProvider. A CSS variables theme is not one this lays a brand over.') ??
    refused(/(?<![\w$])(experimental_)?extendTheme(?![\w$])/, 'makes a CSS variables theme with extendTheme, which this does not lay a brand over.') ??
    refused(/(?<![\w$.])(cssVariables|colorSchemes)\s*:/, 'gives its theme cssVariables or colorSchemes, which this does not lay a brand over.') ??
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

  let path = relative(dirname(file.file), `${options.folder}/${PROVIDER}`).split('\\').join('/');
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

export interface ProviderOptions {
  /** The brand stylesheet as it is at migration, the one copied into the mount folder. */
  readonly brandCss: string;
  readonly typescript: boolean;
  readonly next?: boolean;
  /** The registry to follow. Left out, the line is empty and the provider only passes through. */
  readonly registry?: string;
}

/** The wrapper's file for the mount folder, by name. */
export function providerFiles(options: ProviderOptions): Map<string, string> {
  const settings = defaultSettings(options.brandCss);
  const rows = THEME_PATHS.flatMap(([path, setting, kind]) => {
    const value = settings.get(setting.replace(/^--font-/, '--ir-font-'));
    return value === undefined ? [] : [`  [${[path, setting, kind, value].map(one => JSON.stringify(one)).join(', ')}],`];
  });
  const t = (type: string): string => (options.typescript ? type : '');
  const text = `// Written by @inregisterai/migrate. MUI's ThemeProvider, following your brand. Your theme stays as you wrote it: only a
// setting that changed in the registry since the migration is laid over it.
${options.typescript ? '/* eslint-disable @typescript-eslint/no-explicit-any */\n' : ''}${options.next === true ? "'use client';\n" : ''}
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { createElement, useEffect, useMemo, useState } from 'react';
${t("import type { ComponentProps } from 'react';\n")}
// The registry to follow. Empty: your theme as it is.
const REGISTRY${t(': string')} = ${JSON.stringify(options.registry ?? '')};

// Theme path, brand setting, kind, and what the brand said at migration.
const AT_MIGRATION${t(': readonly (readonly [string, string, string, string])[]')} = [
${rows.join('\n')}
];

${t('type Changed = Record<string, any>;\n')}const NONE${t(': Changed')} = {};

// A colour as MUI can read it: #rrggbb or rgba(). The browser works out the rest, such as color-mix or oklch.
function colour(text${t(': string')})${t(': string | undefined')} {
  const paint = document.createElement('canvas').getContext('2d');
  if (!paint) return undefined;
  // From two starting colours, a value the browser refuses gives two answers.
  const [first, second] = ['#000000', '#ffffff'].map(start => {
    paint.fillStyle = start;
    paint.fillStyle = text;
    return String(paint.fillStyle);
  });
  if (first !== second) return undefined;
  if (/^(#|rgb)/.test(first${t('!')})) return first;
  paint.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
  return \`rgba(\${r}, \${g}, \${b}, \${Math.round((a${t('!')} / 255) * 1000) / 1000})\`;
}

function usable(kind${t(': string')}, value${t(': string | undefined')})${t(': string | number | undefined')} {
  const text = value?.trim();
  if (!text) return undefined;
  if (kind === 'colour') return colour(text);
  if (kind === 'font') return /^[\\w\\s,'"-]+$/.test(text) ? text : undefined;
  const length = /^(\\d*\\.?\\d+)(px|rem)?$/.exec(text);
  if (!length || (!length[2] && Number(length[1]) !== 0)) return undefined;
  const size = Number(length[1]) * (length[2] === 'rem' ? 16 : 1);
  return kind === 'size' && size === 0 ? undefined : size;
}

function changesIn(read${t(': (setting: string) => string | undefined')})${t(': Changed')} {
  const changed${t(': Changed')} = {};
  for (const [path, setting, kind, was] of AT_MIGRATION) {
    const now = usable(kind, read(setting));
    const before = usable(kind, was);
    if (now !== undefined && before !== undefined && now !== before) changed[path] = now;
  }
  return changed;
}

// The text styles again, with the new font where they used the theme's, and sizes in step with the body size.
function retype(type${t(': any')}, family${t(': string | undefined')}, size${t(': number | undefined')})${t(': any')} {
  const ratio = size === undefined ? 1 : size / (type.fontSize || 14);
  const walk = (node${t(': any')})${t(': any')} =>
    Object.fromEntries(
      Object.entries(node).map(([key, value]${t(': [string, any]')}) => {
        if (key === 'fontFamily' && family !== undefined && value === type.fontFamily) return [key, family];
        const rem = key === 'fontSize' && typeof value === 'string' ? /^([\\d.]+)rem$/.exec(value) : null;
        if (rem) return [key, \`\${Number(rem[1]) * ratio}rem\`];
        return [key, value && typeof value === 'object' && !Array.isArray(value) ? walk(value) : value];
      }),
    );
  const out = walk(type);
  if (size !== undefined) {
    out.fontSize = size;
    out.pxToRem = (px${t(': number')}) => type.pxToRem(px * ratio);
  }
  return out;
}

function lay(theme${t(': any')}, changed${t(': Changed')})${t(': any')} {
  const paths = Object.keys(changed);
  // A dark theme keeps its own look, since a brand is one look. So does a theme that is not a whole MUI theme.
  if (!paths.length || !theme?.palette?.augmentColor || theme.palette.mode === 'dark' || theme.vars) return theme;
  try {
    const over${t(': any')} = { palette: {} };
    for (const path of paths) {
      const value = changed[path];
      const [group, key = '', part] = path.split('.');
      // light, dark and contrastText are worked out again from the new main colour.
      if (part === 'main') over.palette[key] = theme.palette.augmentColor({ color: { main: value }, name: key });
      else if (group === 'palette' && part) over.palette[key] = { ...over.palette[key], [part]: value };
      else if (group === 'palette') over.palette[key] = value;
      else if (group === 'shape') over.shape = { [key]: value };
    }
    const family = changed['typography.fontFamily'];
    const size = changed['typography.fontSize'];
    if (family !== undefined || size !== undefined) over.typography = retype(theme.typography, family, size);
    return createTheme(theme, over);
  } catch (problem) {
    console.warn('InRegisterAi: the brand could not be laid over the theme.', problem);
    return theme;
  }
}

export function ${PROVIDER}({ theme, ...props }${t(': ComponentProps<typeof ThemeProvider>')}) {
  const [changed, setChanged] = useState(NONE);
  useEffect(() => {
    if (!REGISTRY) return undefined;
    let stop${t(': (() => void) | undefined')};
    let gone = false;
    // The release's core needs a browser, so it is loaded here and never on a server.
    void import('@inregister/release/core').then(({ followBrand }) => {
      if (gone) return;
      stop = followBrand(REGISTRY, {
        onBrand: read => {
          const next = changesIn(read);
          setChanged(was => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
        },
      });
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  const laid${t(': any')} = useMemo(() => {
    if (changed === NONE || !Object.keys(changed).length) return theme;
    return typeof theme === 'function' ? (outer${t(': any')}) => lay((theme${t(' as any')})(outer), changed) : lay(theme, changed);
  }, [theme, changed]);
  return createElement(ThemeProvider, { ...props, theme: laid }${t(' as any')});
}
`;
  return new Map([[`${PROVIDER}.${options.typescript ? 'ts' : 'js'}`, text]]);
}
