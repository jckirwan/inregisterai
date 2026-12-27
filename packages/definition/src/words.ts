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
 * Lays a base under a definition's own words. A region, such as `en-NZ`, takes its language's. A language the base does not
 * ship takes nothing: the check asks it only for the words the site uses or writes (IR210). A key the default language
 * would not have, from the base or its own, is filled nowhere, so no language is left a word ahead of it (IR211).
 * `without` names keys that were taken out on purpose.
 */
export function withBaseWords(own: Readonly<Record<string, Words>>, base: Readonly<Record<string, Words>>, languages: readonly string[], defaultLanguage: string | undefined, without: ReadonlySet<string> = new Set()): LayeredWords {
  // A manifest that names no default language is the check's to refuse, so it is read as one with no words.
  const baseOf = (language: string | undefined): Words => (language === undefined ? {} : (ownValue(base, language) ?? ownValue(base, language.split('-')[0] ?? language) ?? {}));
  const words: Record<string, Words> = Object.fromEntries(languages.map(language => [language, { ...ownValue(own, language) }]));
  const filled: Record<string, string[]> = {};
  const ownDefault = defaultLanguage === undefined ? {} : (ownValue(own, defaultLanguage) ?? {});
  const inDefault = (key: string): boolean => Object.hasOwn(ownDefault, key) || Object.hasOwn(baseOf(defaultLanguage), key);
  for (const language of languages) {
    const said = words[language] as Record<string, Words[string]>;
    for (const [key, word] of Object.entries(baseOf(language))) {
      if (without.has(key) || Object.hasOwn(said, key) || !inDefault(key)) continue;
      said[key] = word;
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
