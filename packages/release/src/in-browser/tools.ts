/**
 * The check and the generator in a browser (record 0190), for a page that holds a definition's files, such as a content
 * system's settings page. They are the same code the command line runs, reading files held in memory, so they say the
 * same and write the same. Nothing is asked of the network and no file is written.
 */
import { loadDefinition } from '@inregister/definition';
import { check } from '../../../check/src/index.ts';
import type { Problem } from '../../../check/src/index.ts';
import { generate } from '../../../generate/src/index.ts';
import type { OutputFile } from '../../../generate/src/index.ts';
import { mount } from './files.ts';

export type { OutputFile, Problem };

/** The files by their path, such as `definition/inregister.json` or `library/library.json`. Text, or a font or picture's bytes. */
export type Files = Readonly<Record<string, string | Uint8Array>>;

export interface Folders {
  /** The folder of `files` that holds `inregister.json`. Default the top. */
  readonly definition?: string;
  /** Where the generated files would be written, beside the others: paths in them are worked out from here. Default `generated`. */
  readonly out?: string;
  /** The registry origin font files are served from, as `generate` takes it. */
  readonly fontBase?: string;
}

/** Holds the files under one top folder and gives the definition read from them. */
function read(files: Files, folders: Folders): { definition: ReturnType<typeof loadDefinition>; out: string } {
  const encoder = new TextEncoder();
  const at = (path: string): string => `/site/${path}`.replace(/\/+/g, '/').replace(/\/(\.\/)+/g, '/').replace(/\/\.?$/, '');
  mount(Object.entries(files).map(([path, content]) => [at(path), typeof content === 'string' ? encoder.encode(content) : content] as const));
  return { definition: loadDefinition(at(folders.definition ?? '')), out: at(folders.out ?? 'generated') };
}

/** Every problem the check finds, as `inregister check` does. */
export function checkFiles(files: Files, folders: Folders = {}): Problem[] {
  return check(read(files, folders).definition);
}

/** Every file `inregister generate` would write, by its path under the out folder. */
export function generateFiles(files: Files, folders: Folders = {}): OutputFile[] {
  const { definition, out } = read(files, folders);
  if (definition.tooDeep !== undefined && definition.tooDeep.length > 0) throw new Error(`${definition.tooDeep.join(', ')} nests too deep to be read, so nothing was written (IR182).`);
  return generate(definition, out, folders.fontBase === undefined ? {} : { fontBase: folders.fontBase });
}
