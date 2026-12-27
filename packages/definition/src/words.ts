/**
 * The base of words (0054, 0139): what the product itself has to say, in the languages it ships. It is the missing value and
 * the ordinal forms of the formatters, and the message of each constraint rule. It sits under every definition, as the base
 * brand settings do (0132): a site's own word under the same key wins.
 */
import en from '../base/words/en.json';
import es from '../base/words/es.json';
import fr from '../base/words/fr.json';
import { ownValue } from './own.ts';
import type { Words } from './types.ts';

export const BASE_WORDS: Readonly<Record<string, Words>> = { en, es, fr };

/** A definition's words: its own, with the base under them, and which keys of each language came from the base. */
export interface LayeredWords {
  readonly words: Record<string, Words>;
  readonly filledWords: Record<string, readonly string[]>;
}

/**
 * Lays a base under a definition's own words. A region, such as `en-NZ`, takes its language's. A key is filled only when
 * every language of the definition then has it, so a language the base does not ship is never left a word behind the
 * others (IR210): the site writes that word, as it writes all its own. `without` names keys that were taken out on purpose.
 */
export function withBaseWords(own: Readonly<Record<string, Words>>, base: Readonly<Record<string, Words>>, languages: readonly string[], without: ReadonlySet<string> = new Set()): LayeredWords {
  const baseOf = (language: string): Words => ownValue(base, language) ?? ownValue(base, language.split('-')[0] ?? language) ?? {};
  const words: Record<string, Words> = Object.fromEntries(languages.map(language => [language, { ...ownValue(own, language) }]));
  const filled: Record<string, string[]> = {};
  const keys = new Set(languages.flatMap(language => Object.keys(baseOf(language))));
  for (const key of keys) {
    if (without.has(key)) continue;
    if (!languages.every(language => Object.hasOwn(words[language] as Words, key) || Object.hasOwn(baseOf(language), key))) continue;
    for (const language of languages) {
      const said = words[language] as Record<string, Words[string]>;
      if (Object.hasOwn(said, key)) continue;
      said[key] = baseOf(language)[key] as Words[string];
      (filled[language] ??= []).push(key);
    }
  }
  return { words: { ...own, ...words }, filledWords: filled };
}

/** A language's words with those the base filled taken out: what the definition's own files hold. */
export function ownWords(words: Words, filled: readonly string[] | undefined): Words {
  if (filled === undefined) return words;
  const taken = new Set(filled);
  return Object.fromEntries(Object.entries(words).filter(([key]) => !taken.has(key)));
}
