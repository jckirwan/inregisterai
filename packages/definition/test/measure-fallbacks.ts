/** Prints the measurements of the local fallback fonts and their italics, for FALLBACK_FONTS in src/font-metrics.ts. macOS only. */
import { readFileSync } from 'node:fs';
import { readFontMetrics } from '../src/font-metrics.ts';

for (const file of ['Arial.ttf', 'Arial Italic.ttf', 'Times New Roman.ttf', 'Times New Roman Italic.ttf', 'Courier New.ttf', 'Courier New Italic.ttf']) {
  console.log(file, JSON.stringify(readFontMetrics(new Uint8Array(readFileSync(`/System/Library/Fonts/Supplemental/${file}`)))));
}
