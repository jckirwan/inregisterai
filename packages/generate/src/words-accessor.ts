import type { Definition } from '@inregister/definition';
import type { OutputFile } from './index.ts';

const NOTE = 'Written out by InRegisterAi from the definition. Do not edit. Change the definition and run generate again.';

/**
 * `web/words.ts`: a typed `word()` for an app that draws its own screens, such as a React app being moved over.
 * `WordKey` is every key of the shared words, so a key that does not exist is a type error.
 * Blocks never use this: they read words by key from the page. It is for the app's own code only.
 */
export function wordsAccessor(definition: Definition): OutputFile {
  const { manifest, words } = definition;
  const keys = [...new Set(manifest.languages.flatMap(language => Object.keys(words[language] ?? {})))].sort();
  const table = Object.fromEntries(manifest.languages.map(language => [language, words[language] ?? {}]));
  const union = (values: readonly string[]): string => (values.length === 0 ? 'never' : values.map(v => JSON.stringify(v)).join(' | '));
  const content = `/* ${NOTE} */

/** Every key of the shared words. */
export type WordKey = ${union(keys)};
/** Every language the definition has. */
export type Language = ${union(manifest.languages)};

type Forms = Readonly<Partial<Record<Intl.LDMLPluralRule, string>>>;
const DEFAULT_LANGUAGE: Language = ${JSON.stringify(manifest.defaultLanguage)};
const WORDS: Readonly<Record<Language, Readonly<Record<string, string | Forms>>>> = ${JSON.stringify(table, null, 2)};

let current: Language = DEFAULT_LANGUAGE;

/** Sets the language \`word()\` reads from now on. */
export function setLanguage(language: Language): void {
  current = language;
}

/**
 * The words for a key, in the language set with \`setLanguage\`, or the default language when that one lacks the key.
 * \`{name}\` is filled from \`values\`. A word with number forms picks its form from \`values.count\` with the language's plural rules.
 */
export function word(key: WordKey, values: Readonly<Record<string, string | number>> = {}): string {
  const found = WORDS[current][key] ?? WORDS[DEFAULT_LANGUAGE][key];
  let text = '';
  if (typeof found === 'string') text = found;
  else if (found !== undefined) {
    const count = typeof values['count'] === 'number' ? values['count'] : 0;
    text = found[new Intl.PluralRules(current).select(count)] ?? found.other ?? '';
  }
  return text.replace(/\\{(\\w+)\\}/g, (all, name: string) => (values[name] === undefined ? all : String(values[name])));
}
`;
  return { path: 'web/words.ts', content };
}
