/** Prints the measurements of the local fallback fonts, for FALLBACK_FONTS in src/font-metrics.ts. macOS only. */
import { readFileSync } from 'node:fs';
import { readFontMetrics } from '../src/font-metrics.ts';

for (const file of ['Arial.ttf', 'Times New Roman.ttf', 'Courier New.ttf']) {
  console.log(file, JSON.stringify(readFontMetrics(new Uint8Array(readFileSync(`/System/Library/Fonts/Supplemental/${file}`)))));
}
