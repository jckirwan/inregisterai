import { existsSync, mkdirSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Definition } from '@inregister/definition';
import { contractFiles } from './contract.ts';
import { phoneFiles } from './phones.ts';
import { schemaFiles } from './card-schema.ts';
import { webFiles } from './web.ts';
import { wordpressFiles } from './wordpress.ts';
import { wordsAccessor } from './words-accessor.ts';

/** A file to write: where it goes, relative to the output folder, and what is in it. */
export interface OutputFile {
  readonly path: string;
  /** Text, or the bytes of a file written as they are (a font). */
  readonly content: string | Uint8Array;
}

export const GENERATED_NOTE = 'Written out by InRegisterAi from the definition. Do not edit. Change the definition and run generate again.';

/** What a build may set: `fontBase`, the registry origin font files are served from, so the site asks for the same addresses its registry sends. */
export interface GenerateOptions {
  readonly fontBase?: string;
  /**
   * A folder the site serves as it stands, such as a Next.js site's `public/`. Each font and picture file is also written
   * there, under `assets/files/`, so the site serves it at the same address with no copy step of its own.
   */
  readonly files?: string;
  /** Where a line about what was done is said, such as what a fixed build left out. */
  readonly say?: (line: string) => void;
}

/** Where a font or picture file lands in the generated web target. */
const SERVED_FILES = 'web/assets/files/';

/** The target a generated file belongs to, or undefined for a file every target shares (tokens, the shared list, the contract). */
function targetOf(path: string): string | undefined {
  const folder = path.split('/')[0] ?? '';
  if (folder === 'web' || folder === 'swift' || folder === 'maui' || folder === 'laravel' || folder === 'wordpress') return folder;
  // The note names the three phone outputs, so it is written when any of them is.
  return path === 'PHONES-NOTE.txt' ? 'phones' : undefined;
}

/** True when the manifest names no `targets` (every platform's files are written), or names the one this file belongs to. A WordPress site's are written only when it is named. */
function wanted(definition: Definition, path: string): boolean {
  const named = definition.manifest.targets;
  const target = targetOf(path);
  if (target === undefined) return true;
  if (named === undefined) return target !== 'wordpress';
  return target === 'phones' ? ['swift', 'maui', 'laravel'].some(phone => named.includes(phone)) : named.includes(target);
}

/** Every file for every target, whether or not the manifest names it. */
function everything(definition: Definition, outDir: string, options: GenerateOptions): OutputFile[] {
  return [...webFiles(definition, outDir, options), wordsAccessor(definition), ...schemaFiles(definition), ...phoneFiles(definition), ...wordpressFiles(definition), ...contractFiles(definition)];
}

/** Only the targets the manifest names are drawn. */
export function generate(definition: Definition, outDir: string = resolve(definition.root, '..', 'generated'), options: GenerateOptions = {}): OutputFile[] {
  return everything(definition, outDir, options).filter(file => wanted(definition, file.path));
}

/** The folders the generator wrote to this run: the first folder of every path it wrote. */
function ownedFolders(files: readonly OutputFile[]): string[] {
  return [...new Set(files.filter(file => file.path.includes('/')).map(file => file.path.split('/')[0] ?? ''))].filter(name => name !== '');
}

/** Every file under a folder, as paths relative to `base`, with `/` between parts. */
function filesUnder(base: string, folder: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(base, folder), { withFileTypes: true })) {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) found.push(...filesUnder(base, path));
    else found.push(path);
  }
  return found;
}

/**
 * Removes the named paths, and every file in the owned folders that is not in `written`, with the folders they leave
 * empty. Nothing else in `outDir` is touched: not the top of it, and not a folder the generator did not write to.
 */
function removeStale(outDir: string, named: readonly string[], owned: readonly string[], written: ReadonlySet<string> = new Set()): void {
  const root = resolve(outDir);
  const stale = [...named, ...owned.filter(folder => existsSync(join(root, folder))).flatMap(folder => filesUnder(root, folder).filter(path => !written.has(path)))];
  for (const path of stale) {
    const file = join(root, path);
    if (!existsSync(file)) continue;
    rmSync(file);
    // Take the folders away too, innermost first, and only while they are empty.
    for (let up = dirname(file); up !== root && up.startsWith(root); up = dirname(up)) {
      try {
        rmdirSync(up);
      } catch {
        break;
      }
    }
  }
}

/**
 * Writes the generated files under `outDir`. Returns the paths written.
 * A file an earlier run wrote for a target the manifest no longer names is removed, and so is any file this run did not
 * write inside a folder it wrote to, such as one the generator has retired. A folder it wrote nothing to is left alone,
 * so nothing else in `outDir` is touched.
 */
export function writeGenerated(definition: Definition, outDir: string, options: GenerateOptions = {}): string[] {
  const all = everything(definition, outDir, options);
  const files = all.filter(file => wanted(definition, file.path));
  for (const file of files) {
    const target = join(outDir, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.content);
    // A file the site serves goes to its served folder too, at the address the stylesheet and the pages ask for.
    if (options.files !== undefined && file.path.startsWith(SERVED_FILES)) {
      const served = join(options.files, 'assets', 'files', file.path.slice(SERVED_FILES.length));
      mkdirSync(dirname(served), { recursive: true });
      writeFileSync(served, file.content);
    }
  }
  const written = new Set(files.map(file => file.path));
  // A file of a target the manifest no longer names: only a path this generator would write is removed.
  const unnamed = all.filter(file => !written.has(file.path) && !wanted(definition, file.path));
  removeStale(outDir, unnamed.map(file => file.path), []);
  // A file in a folder this run wrote to that it did not write itself: retired by the generator.
  removeStale(outDir, [], ownedFolders(files), written);
  return files.map(file => file.path);
}
