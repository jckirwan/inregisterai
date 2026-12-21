/**
 * Finds where a site uses shadcn/ui or MUI components, and which recipe or atom stands in for each.
 * The mapping is data: the `matches` of every the recipe.json of every recipe. A new recipe adds a mapping with no change here.
 * Only names are matched. Nothing about how either library looks is read from here: a site's own theme is its own.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TodoItem } from './todo.ts';

/** One library component a recipe says it stands in for. */
export interface RecipeMatch {
  readonly recipe: string;
  readonly library: 'shadcn' | 'mui';
  readonly component: string;
  readonly importFrom: string;
  /** Whether the parity work measured it against the recipe. */
  readonly measured: boolean;
}

/** Every match of every recipe in a recipes folder. A recipe with no `matches` adds nothing. */
export function readMatches(recipes: string): RecipeMatch[] {
  if (!existsSync(recipes)) return [];
  const out: RecipeMatch[] = [];
  for (const entry of readdirSync(recipes, { withFileTypes: true })) {
    const file = join(recipes, entry.name, 'recipe.json');
    if (!entry.isDirectory() || !existsSync(file)) continue;
    let data: { name?: unknown; matches?: { library?: unknown; component?: unknown; importFrom?: unknown; parity?: unknown }[] };
    try {
      data = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    for (const match of data.matches ?? []) {
      if ((match.library !== 'shadcn' && match.library !== 'mui') || typeof match.component !== 'string' || typeof match.importFrom !== 'string') continue;
      out.push({ recipe: typeof data.name === 'string' ? data.name : entry.name, library: match.library, component: match.component, importFrom: match.importFrom, measured: match.parity !== null && match.parity !== undefined });
    }
  }
  return out;
}

/** One component a file imports from one of the libraries. */
export interface LibraryUse {
  readonly file: string;
  readonly library: 'shadcn' | 'mui';
  /** The module it comes from, as written. */
  readonly module: string;
  readonly name: string;
}

const IMPORT = /import\s+(?:type\s+)?([\w$]+)?\s*,?\s*(?:\{([^}]*)\})?\s*from\s*(['"])([^'"]+)\3/g;
const shadcnFile = (module: string): string | undefined => /(?:^|\/)components\/ui\/([\w-]+)$/.exec(module)?.[1];
const isMui = (module: string): boolean => module === '@mui/material' || module.startsWith('@mui/material/');

/** The components of shadcn/ui and MUI that one source file imports. The alias in front of `components/ui/` is any. */
export function libraryUsesIn(file: string, source: string): LibraryUse[] {
  const out: LibraryUse[] = [];
  IMPORT.lastIndex = 0;
  for (let m = IMPORT.exec(source); m !== null; m = IMPORT.exec(source)) {
    const module = m[4] ?? '';
    const library = shadcnFile(module) !== undefined ? 'shadcn' : isMui(module) ? 'mui' : undefined;
    if (library === undefined) continue;
    const names = (m[2] ?? '').split(',').map(part => /^\s*(?:type\s+)?([\w$]+)/.exec(part)?.[1]).filter((n): n is string => n !== undefined && n !== 'type');
    // `import Button from '@mui/material/Button'`: the default import is named by the module's last part.
    if (m[1] !== undefined && library === 'mui' && module.includes('/', 1) && module !== '@mui/material') names.push(module.split('/').pop() ?? m[1]);
    else if (m[1] !== undefined) names.push(m[1]);
    for (const name of new Set(names)) out.push({ file, library, module, name });
  }
  return out;
}

/** A use and the recipe that stands in for it, if one does. */
export interface SwapEntry {
  readonly use: LibraryUse;
  readonly recipe?: string;
  readonly measured?: boolean;
}

/**
 * Says which recipe stands in for each use. A shadcn/ui module matches the recipe that names the same file. A MUI component
 * matches by its name. A part of a component, such as `DialogTitle` or `DropdownMenuItem`, goes with the recipe of the whole.
 */
export function matchUses(uses: readonly LibraryUse[], matches: readonly RecipeMatch[]): SwapEntry[] {
  return uses.map(use => {
    const same = matches.filter(m => m.library === use.library);
    const byModule = use.library === 'shadcn' ? same.filter(m => shadcnFile(m.importFrom) === shadcnFile(use.module)) : [];
    const byName = same.filter(m => m.component === use.name);
    const byPart = same.filter(m => use.name.startsWith(m.component) && use.name !== m.component);
    const found = [byModule, byName, byPart].find(list => list.length > 0)?.[0];
    return found === undefined ? { use } : { use, recipe: found.recipe, measured: found.measured };
  });
}

/** The code of a to-do item that is a library component to swap for a recipe or atom. */
export const SWAP = 'swap';

/** To-do items: one for each recipe with uses to swap, and one for the uses no recipe covers yet. Most uses first. */
export function swapTodo(entries: readonly SwapEntry[]): TodoItem[] {
  const by = new Map<string, SwapEntry[]>();
  for (const entry of entries) by.set(entry.recipe ?? '', [...(by.get(entry.recipe ?? '') ?? []), entry]);
  const items: TodoItem[] = [];
  for (const [recipe, list] of by) {
    const names = [...new Set(list.map(e => `${e.use.name} (${e.use.library === 'shadcn' ? 'shadcn/ui' : 'MUI'})`))].join(', ');
    const where = [...new Set(list.map(e => e.use.file))];
    const place = list.slice(0, 5).map(e => ({ file: e.use.file, line: 1, what: `Imports ${e.use.name} from ${e.use.module}.` }));
    items.push(
      recipe === ''
        ? {
            code: SWAP,
            severity: 'warning',
            message: `${names} ${list.length === 1 ? 'has' : 'have'} no recipe yet.`,
            fix: 'Find the job each does with find. Use a shared block if one does it, or add a recipe for it.',
            where,
            clears: list.length,
            findings: place,
          }
        : {
            code: SWAP,
            severity: 'warning',
            message: `${names} can be swapped for the recipe "${recipe}".${list.some(e => e.measured === true) ? '' : ' Its likeness was not measured yet.'}`,
            fix: `Register the recipe "${recipe}" (recipes/${recipe}) and use it where these components are used. Their settings are in the recipe's recipe.json. Classes or sx written straight on a use stay as findings.`,
            where,
            clears: list.length,
            findings: place,
          },
    );
  }
  return items.sort((a, b) => b.clears - a.clears || a.message.localeCompare(b.message));
}
