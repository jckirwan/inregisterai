import { wordSettings } from '@inregister/check';
import { BASE_CONFIG } from '@inregister/definition';

// A value ends on its line, and each digit is read once: a site's own files are read here, however they are written.
const LINE = /^(--[\w-]+): ([^;\n]*);/gm;
const IN_PX = /(?<![\w.-])(\d+(?:\.\d+)?|\.\d+)px(?![\w-])/g;

/**
 * A drafted brand's sizes of words in rem, at the same size, so they grow with the words a person sets in their browser and the
 * draft passes the check (0303, IR549). A token a size of words points at is written the same way.
 */
export function wordsInRem(css: string): string {
  const values = new Map([...css.matchAll(LINE)].map(found => [found[1]!, found[2]!]));
  const words = new Set(wordSettings({ scales: BASE_CONFIG.scales.scales, optionalSettings: BASE_CONFIG.optionalSettings }));
  for (const name of words) for (const found of (values.get(name) ?? '').matchAll(/var\(\s*(--[\w-]+)/g)) words.add(found[1]!);
  const inRem = (value: string): string => value.replace(IN_PX, (all, pixels: string) => (Number(pixels) > 0 ? `${Number((Number(pixels) / 16).toFixed(6))}rem` : all));
  return css.replace(LINE, (all, name: string, value: string) => (words.has(name) ? `${name}: ${inRem(value)};` : all));
}
