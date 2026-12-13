import { existsSync, mkdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Definition } from '@inregister/definition';
import { contractFiles } from './contract.ts';
import { phoneFiles } from './phones.ts';
import { schemaFiles } from './card-schema.ts';
import { webFiles } from './web.ts';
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
}

/** Where a font or picture file lands in the generated web target. */
const SERVED_FILES = 'web/assets/files/';

/** The target a generated file belongs to, or undefined for a file every target shares (tokens, the shared list, the contract). */
function targetOf(path: string): string | undefined {
  const folder = path.split('/')[0] ?? '';
  if (folder === 'web' || folder === 'swift' || folder === 'maui' || folder === 'laravel') return folder;
  // The note names the three phone outputs, so it is written when any of them is.
  return path === 'PHONES-NOTE.txt' ? 'phones' : undefined;
}

/** True when the manifest names no `targets` (everything is written), or names the one this file belongs to. */
function wanted(definition: Definition, path: string): boolean {
  const named = definition.manifest.targets;
  const target = targetOf(path);
  if (named === undefined || target === undefined) return true;
  return target === 'phones' ? ['swift', 'maui', 'laravel'].some(phone => named.includes(phone)) : named.includes(target);
}

/** Every file for every target, whether or not the manifest names it. */
function everything(definition: Definition, outDir: string, options: GenerateOptions): OutputFile[] {
  return [...webFiles(definition, outDir, options), wordsAccessor(definition), ...schemaFiles(definition), ...phoneFiles(definition), ...contractFiles(definition)];
}

/** Only the targets the manifest names are drawn. */
export function generate(definition: Definition, outDir: string = resolve(definition.root, '..', 'generated'), options: GenerateOptions = {}): OutputFile[] {
  return everything(definition, outDir, options).filter(file => wanted(definition, file.path));
}

/**
 * Writes the generated files under `outDir`. Returns the paths written.
 * A file an earlier run wrote for a target the manifest no longer names is removed. Only a path this generator would
 * write is ever removed, so nothing else in `outDir` is touched.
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
  for (const file of all) {
    if (wanted(definition, file.path)) continue;
    const stale = join(outDir, file.path);
    if (!existsSync(stale)) continue;
    rmSync(stale);
    // Take the folders away too, innermost first, and only while they are empty.
    for (let folder = dirname(stale); folder !== resolve(outDir) && folder.startsWith(resolve(outDir)); folder = dirname(folder)) {
      try {
        rmdirSync(folder);
      } catch {
        break;
      }
    }
  }
  return files.map(file => file.path);
}
