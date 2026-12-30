/** Our side of every page: a definition built on the release, with the recipes as a site registers them, and the page that draws it. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brandFile, MUI, SHADCN } from './brands.ts';
import { PAIRS, SAVED_NOTE } from './pairs.ts';
import type { Pair } from './pairs.ts';

const camel = (name: string): string => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

/** Puts a page's own name in front of each of its words, so two pages may both say `#open`. */
function named(node: unknown, space: string): unknown {
  if (typeof node === 'string') return node.startsWith('#') ? `#${space}.${node.slice(1)}` : node;
  if (Array.isArray(node)) return node.map(item => named(item, space));
  if (typeof node !== 'object' || node === null) return node;
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, named(value, space)]));
}

/** The card of one page. */
function card(name: string, pair: Pair): Record<string, unknown> {
  const content = pair.lists === undefined ? {} : { content: { key: name, shape: pair.lists.shape } };
  return { name: `${name}-page`, level: 'page', kind: 'composition', route: `/${name}`, frame: 'plain', purpose: `Our side of ${name}, for bun run parity.`, ...content, composition: named(pair.ours, camel(name)) };
}

/** The folders of the recipes that match one of the pages, and of each recipe one is made with. */
function registeredFrom(recipes: string): string[] {
  const read = (name: string): { readonly matches?: readonly { readonly page?: string }[]; readonly uses?: readonly string[] } => JSON.parse(readFileSync(join(recipes, name, 'recipe.json'), 'utf8'));
  const names = readdirSync(recipes, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).filter(name => read(name).matches?.some(match => match.page !== undefined && match.page in PAIRS));
  for (let at = 0; at < names.length; at += 1) for (const other of read(names[at] as string).uses ?? []) if (!names.includes(other)) names.push(other);
  return names.map(name => join(recipes, name, 'blocks'));
}

/** Writes the definition into `folder`, beside the release in `release`. `icons` is the file of the icon set MUI draws. */
export function writeOurs(folder: string, release: string, recipes: string, icons: string): void {
  const write = (path: string, value: unknown): void => {
    mkdirSync(join(folder, path, '..'), { recursive: true });
    writeFileSync(join(folder, path), typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
  };
  const folders = registeredFrom(recipes);
  write('inregister.json', { name: 'Parity', brands: ['shadcn', 'mui'], defaultBrand: 'shadcn', brandNames: { shadcn: 'shadcn/ui, neutral', mui: 'MUI, light' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: join(release, 'library'), registerFrom: folders });
  const neutral = readFileSync(join(release, 'library', 'brands', 'neutral.css'), 'utf8');
  write('brands/shadcn.css', brandFile(neutral, SHADCN));
  write('brands/mui.css', brandFile(neutral, MUI));
  const words: Record<string, string> = {};
  for (const [name, pair] of Object.entries(PAIRS)) {
    const used = JSON.stringify(pair.ours);
    for (const [key, text] of Object.entries(pair.words)) if (used.includes(`"#${key}"`)) words[`${camel(name)}.${key}`] = text;
    write(`pages/${name}.json`, card(name, pair));
    if (pair.lists !== undefined) write(`content/${name}.en.json`, pair.lists.values);
  }
  write('words/en.json', words);
  write('compositions/saved-note.json', SAVED_NOTE);
  // The page loads the library's own fonts for both sides, as a site that moves over does.
  for (const family of ['Geist Variable', 'Roboto']) {
    const name = family.toLowerCase().replaceAll(' ', '-');
    write(`assets/${name}.json`, { name, kind: 'font', family, fallback: 'sans', licence: 'SIL Open Font Licence 1.1', loaded: 'site' });
  }
  write('assets/material.json', readFileSync(icons, 'utf8'));
}

/** The page that draws our side, in the brand of the library beside it. */
export const oursHtml = (name: string, pair: Pair): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${name}</title>
<link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/release/web/ir-atoms.css"><link rel="stylesheet" href="/generated/web/brands.css">
</head><body data-brand="${pair.library === 'shadcn' ? 'shadcn' : 'mui'}" style="margin:0"><main style="padding:24px"><div id="pane"></div></main>
<script type="module">
  import * as ir from '/release/web/index.js';
  const definition = await (await fetch('/generated/web/definition.json')).json();
  ir.useDefinition(definition);
  ir.defineBlocks();
  // A link stays on the page, as the library's does.
  document.addEventListener('click', event => { if (event.target.closest('a[href]')) event.preventDefault(); });
  ir.drawPage(document.getElementById('pane'), { definition, route: '/${name}', language: 'en', onAction: () => {} });
</script></body></html>`;
