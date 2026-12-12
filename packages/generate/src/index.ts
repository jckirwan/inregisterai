import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Definition } from '@inregister/definition';
import { contractFiles } from './contract.ts';
import { phoneFiles } from './phones.ts';
import { schemaFiles } from './card-schema.ts';
import { webFiles } from './web.ts';

/** A file to write: where it goes, relative to the output folder, and what is in it. */
export interface OutputFile {
  readonly path: string;
  /** Text, or the bytes of a file written as they are (a font). */
  readonly content: string | Uint8Array;
}

export const GENERATED_NOTE = 'Written out by InRegisterAi from the definition. Do not edit. Change the definition and run generate again.';

/** Everything each platform needs, worked out from the definition. Nothing is written to disk here. */
/** What a build may set: `fontBase`, the registry origin font files are served from, so the site asks for the same addresses its registry sends. */
export interface GenerateOptions {
  readonly fontBase?: string;
}

export function generate(definition: Definition, outDir: string = resolve(definition.root, '..', 'generated'), options: GenerateOptions = {}): OutputFile[] {
  return [...webFiles(definition, outDir, options), ...schemaFiles(definition), ...phoneFiles(definition), ...contractFiles(definition)];
}

/** Writes the generated files under `outDir`. Returns the paths written. */
export function writeGenerated(definition: Definition, outDir: string, options: GenerateOptions = {}): string[] {
  const files = generate(definition, outDir, options);
  for (const file of files) {
    const target = join(outDir, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.content);
  }
  return files.map(file => file.path);
}
