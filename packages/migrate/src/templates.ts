/**
 * Elements of a library in templates that are not JSX: Blade, HTML, Vue and Svelte. A recipe names the element with `tag`, and
 * each file that writes it gets a to-do item. Nothing in a template is ever rewritten.
 */
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { nameOf } from './libraries.ts';
import type { LibraryUse, RecipeMatch } from './libraries.ts';
import { filesUnder, projectFile } from './project.ts';

export const isTemplate = (name: string): boolean => /\.(?:blade\.php|html|vue|svelte)$/.test(name);

/** The text with what stands between two marks blanked, and its lines kept. A mark never closed is left as it is. */
function blank(text: string, open: string, close: string): string {
  const out: string[] = [];
  let at = 0;
  for (let from = text.indexOf(open); from >= 0; from = text.indexOf(open, at)) {
    const to = text.indexOf(close, from + open.length);
    if (to < 0) break;
    out.push(text.slice(at, from), text.slice(from, to).replace(/[^\n]/g, ' '));
    at = to + close.length;
  }
  return out.length === 0 ? text : `${out.join('')}${text.slice(at)}`;
}

/** The library elements one template writes, each once, with the line of the first. */
export function templateUsesIn(file: string, source: string, matches: readonly RecipeMatch[]): LibraryUse[] {
  const tags = new Map(matches.flatMap(m => (m.tag === undefined ? [] : [[m.tag, m] as const])));
  if (tags.size === 0) return [];
  const text = blank(blank(source, '<!--', '-->'), '{{--', '--}}');
  const found = new Map<string, number>();
  for (const m of text.matchAll(/<([a-z][\w.:-]*)(?=[\s/>])/g)) if (tags.has(m[1] as string) && !found.has(m[1] as string)) found.set(m[1] as string, m.index);
  return [...found].map(([tag, at]) => {
    const match = tags.get(tag) as RecipeMatch;
    return { file, library: match.library, libraryName: nameOf(match), module: '', name: match.component, tag, line: text.slice(0, at).split('\n').length };
  });
}

/** The library elements in every template of a project. What a package manager put in `vendor` is not the site's. */
export function templateUses(project: string, matches: readonly RecipeMatch[]): LibraryUse[] {
  if (!matches.some(m => m.tag !== undefined)) return [];
  return filesUnder(project, isTemplate).flatMap(path => {
    const file = relative(project, path).split('\\').join('/');
    if (/^(?:vendor|\.next)\//.test(file) || projectFile(project, file) === undefined) return [];
    return templateUsesIn(file, readFileSync(path, 'utf8'), matches);
  });
}
