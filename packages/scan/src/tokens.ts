/** Colour tokens read from CSS files: every custom property whose value is a colour. */
import { readFileSync } from 'node:fs';
import { parseColour } from './colour.ts';
import { filesMatching } from './glob.ts';

const CUSTOM_PROPERTY = /(--[\w-]+)\s*:\s*([^;{}]+)/g;

/** The colour tokens in the files the patterns match, by name. A later file wins over an earlier one. */
export function readTokenFiles(patterns: readonly string[]): { readonly settings: Record<string, string>; readonly files: readonly string[] } {
  const settings: Record<string, string> = {};
  const files = patterns.flatMap(pattern => filesMatching(pattern));
  for (const file of files) {
    const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
    CUSTOM_PROPERTY.lastIndex = 0;
    for (let match = CUSTOM_PROPERTY.exec(css); match !== null; match = CUSTOM_PROPERTY.exec(css)) {
      const value = (match[2] ?? '').trim();
      if (parseColour(value) !== null) settings[match[1] ?? ''] = value;
    }
  }
  return { settings, files };
}
