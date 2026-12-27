import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { BASE_WORDS, CONSTRAINT_RULES, MISSING_WORD, ownWords, withBaseWords } from '@inregister/definition';
import { applyOverlay } from '../src/index.ts';
import { SAMPLE, WHOLE_CHECK_LIMIT, checkWith, codes } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

describe('the base of words (0139)', () => {
  test('every rule has its message, and every language of the base says the same keys', () => {
    const keys = Object.keys(BASE_WORDS['en'] ?? {});
    expect(keys).toContain(MISSING_WORD);
    for (const rule of Object.keys(CONSTRAINT_RULES)) expect(keys).toContain(`constraint.${rule}`);
    for (const language of ['es', 'fr']) expect(Object.keys(BASE_WORDS[language] ?? {})).toEqual(keys);
  });

  test('a site\'s own word wins, and a region takes its language\'s words', () => {
    const own = { en: { [MISSING_WORD]: 'None' }, 'en-nz': {} };
    const { words, filledWords } = withBaseWords(own, BASE_WORDS, ['en', 'en-nz'], 'en');
    expect(words['en']?.[MISSING_WORD]).toBe('None');
    expect(words['en-nz']?.[MISSING_WORD]).toBe('Not known');
    expect(filledWords['en']).not.toContain(MISSING_WORD);
    expect(ownWords(words['en'] ?? {}, filledWords['en'])).toEqual(own.en);
  });

  test('a language the base does not ship takes nothing, and nothing is filled that the default language lacks', () => {
    const { words } = withBaseWords({ en: {}, de: {} }, BASE_WORDS, ['en', 'de'], 'en');
    expect(words['de']).toEqual({});
    expect(words['en']?.[MISSING_WORD]).toBe('Not known');
    expect(withBaseWords({ de: {}, en: {} }, BASE_WORDS, ['de', 'en'], 'de').words['en']).toEqual({});
  });

  /** The sample with German added, saying everything the sample's own files say except the keys named. */
  const german = (...leftOut: string[]) => checkWith(definition => {
    const own = Object.fromEntries(definition.manifest.languages.map(language => [language, ownWords(definition.words[language] ?? {}, definition.filledWords?.[language])]));
    const de = Object.fromEntries(Object.entries(own['en'] ?? {}).filter(([key]) => !leftOut.includes(key)));
    definition.manifest.languages.push('de');
    Object.assign(definition, withBaseWords({ ...own, de }, BASE_WORDS, definition.manifest.languages, definition.manifest.defaultLanguage));
  }).filter(problem => problem.code === 'IR210').map(problem => problem.where);

  test('a language the product has no words for is not asked for the words of rules the site does not use', () => {
    expect(german()).toEqual([]);
  });

  test('it is asked for the words the site uses, and for a product word the site wrote in another language', () => {
    expect(german('constraint.required', 'format.missing').sort()).toEqual(['words/de.json: constraint.required', 'words/de.json: format.missing']);
  });

  test('the sample passes with none of the product\'s words of its own, and an unused one is not warned of', () => {
    const problems = checkWith(definition => {
      const own = Object.fromEntries(definition.manifest.languages.map(language => [language, Object.fromEntries(Object.entries(definition.words[language] ?? {}).filter(([key]) => !Object.hasOwn(BASE_WORDS['en'] ?? {}, key)))]));
      Object.assign(definition, withBaseWords(own, BASE_WORDS, definition.manifest.languages, definition.manifest.defaultLanguage));
    });
    expect(codes(problems)).toEqual([]);
  });

  test('a change that takes out a site\'s own word shows the product\'s again', () => {
    const said = applyOverlay(SAMPLE, { words: { en: { [MISSING_WORD]: 'None' } } }, '(test)');
    expect(said.words['en']?.[MISSING_WORD]).toBe('None');
    const back = applyOverlay(said, { words: { en: { [MISSING_WORD]: null }, es: { [MISSING_WORD]: null }, fr: { [MISSING_WORD]: null } } } as never, '(test)');
    expect(back.words['en']?.[MISSING_WORD]).toBe('Not known');
  });
});
