import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { loadDefinition } from './load.ts';
import { renameSteps } from './rename.ts';
import { expandCardComposition, expandCardShapes, expandItems, print, shortenCard, shortenItems } from './shorthand.ts';
import type { WrittenCard } from './shorthand.ts';

export interface FormatOptions {
  /** Write every file in the long form. Without it, files are written in the shorthand. */
  readonly long?: boolean;
  /** Change nothing on disk. Only say which files would change. */
  readonly dryRun?: boolean;
}

export interface FormatResult {
  /** Every file looked at, relative to the definition folder. */
  readonly files: readonly string[];
  /** The files whose text changed, or would change. */
  readonly changed: readonly string[];
  /** What could not be read as a shape or a placed block. A definition with problems is not rewritten. */
  readonly problems: readonly string[];
}

const ITEM_FILES = [join('contract', 'calls.json'), join('contract', 'maps.json'), join('contract', 'actions.json'), join('contract', 'state.json'), 'helpers.json'];

/**
 * Rewrites a definition's own cards, contract and helpers in one form: the shorthand, or the long form with `long`.
 * A released library's files are never touched. Either way the definition means exactly what it meant before:
 * a piece is only written short where reading it back gives the same thing.
 */
export function formatDefinition(root: string, options: FormatOptions = {}): FormatResult {
  const definition = loadDefinition(resolve(root));
  if (definition.tooDeep !== undefined) throw new Error(`${definition.tooDeep.join(', ')} nests too deep to be rewritten. The check says what to do (IR182).`);
  const problems = [...definition.loadProblems];
  const folders = [...['atoms', 'blocks', 'compositions', 'pages'].map(folder => join(root, folder)), ...(definition.manifest.registerFrom ?? []).map(folder => resolve(root, folder))];
  const texts = new Map<string, string>();

  for (const folder of folders) {
    if (!existsSync(folder)) continue;
    for (const name of readdirSync(folder).filter(file => file.endsWith('.json')).sort()) {
      const file = join(folder, name);
      const written = JSON.parse(readFileSync(file, 'utf8')) as WrittenCard;
      const long = renameSteps(expandCardComposition(expandCardShapes(written, problems), definition.entries, problems), definition.renames);
      texts.set(file, print(options.long === true ? long : shortenCard(long, definition.entries)));
    }
  }
  for (const name of ITEM_FILES) {
    const file = join(root, name);
    if (!existsSync(file)) continue;
    const long = expandItems(JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>, name, problems);
    texts.set(file, print(options.long === true ? long : shortenItems(long)));
  }
  // Each owner's file in state/, in the same form as a page, so "@args.id" is written the same way in both (#137).
  // Only its slices and actions are rewritten. Any other field stays exactly as it was written, for the check to name.
  for (const folder of [root, ...(definition.manifest.registerFrom ?? []).map(folder => resolve(root, folder))].map(folder => join(folder, 'state'))) {
    if (!existsSync(folder)) continue;
    for (const name of readdirSync(folder).filter(file => file.endsWith('.json') && file !== 'tiers.json').sort()) {
      const file = join(folder, name);
      const written = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
      const result: Record<string, unknown> = { ...written };
      for (const kind of ['slices', 'actions'] as const) {
        const items = written[kind];
        if (typeof items !== 'object' || items === null || Array.isArray(items)) continue;
        const long = expandItems(items as Record<string, unknown>, relative(root, file), problems);
        result[kind] = options.long === true ? long : shortenItems(long);
      }
      texts.set(file, print(result));
    }
  }

  const changed = [...texts].filter(([file, text]) => readFileSync(file, 'utf8') !== text).map(([file]) => file);
  if (problems.length === 0 && options.dryRun !== true) for (const file of changed) writeFileSync(file, texts.get(file) ?? '');
  return { files: [...texts.keys()].map(file => relative(root, file)), changed: changed.map(file => relative(root, file)), problems };
}
