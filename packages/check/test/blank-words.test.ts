import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Sets one word in every language, so only the rule under test can speak. */
function everywhere(d: Mutable<Definition>, key: string, value: unknown): void {
  for (const language of Object.keys(d.words)) (d.words as Record<string, Record<string, unknown>>)[language] = { ...d.words[language], [key]: value };
}

describe('a word may not be only spaces (#294)', () => {
  test('a word of one non-breaking space is refused in each language, naming text reserve (IR218)', () => {
    const problems = checkWith(d => everywhere(d, 'plans.choose', ' '));
    expect(codes(problems).filter(code => code === 'IR218')).toHaveLength(3);
    const first = problems.find(problem => problem.code === 'IR218');
    expect(first?.message).toBe('The word "plans.choose" in "en" is only spaces, so a translator sees nothing to translate and a screen reader may read a blank.');
    expect(first?.where).toBe('words/en.json: plans.choose');
    expect(first?.fix).toContain('reserve');
  });

  test('plain spaces, a thin space, a zero-width space, nothing at all, and one form of a word with number forms are refused', () => {
    for (const value of ['   ', ' ', '​', '', '　\t']) {
      expect({ value, codes: codes(checkWith(d => everywhere(d, 'plans.choose', value))).filter(code => code === 'IR218') }).toEqual({ value, codes: ['IR218', 'IR218', 'IR218'] });
    }
    const forms = codes(checkWith(d => {
      const en = d.words['en'] as Record<string, unknown>;
      const key = Object.keys(en).find(name => typeof en[name] === 'object');
      if (key === undefined) throw new Error('the sample has no word with number forms');
      en[key] = { ...(en[key] as object), other: ' ' };
    }));
    expect(forms).toContain('IR218');
  });

  test('a word with a space inside real words passes', () => {
    expect(codes(checkWith(d => everywhere(d, 'plans.choose', 'Choose a plan')))).not.toContain('IR218');
  });
});
