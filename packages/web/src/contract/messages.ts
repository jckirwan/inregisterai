/**
 * The words for a constraint that is not met (0125). A message is a word like any other: the one for this constraint's name,
 * or else the one every use of its rule shares. The rule's arguments fill the blanks, written for the reader's region.
 * The judging holds no words; whoever draws gives it this.
 */
import type { PluralForms, Words } from '@inregister/definition';
import { formatWith, numberFormat } from '../format.ts';
import { ownValue } from '../own.ts';

export interface ConstraintLanguage {
  readonly words: Words;
  /** A language tag, such as `en` or `en-NZ`. */
  readonly locale: string;
}

export function constraintMessage(name: string, constraint: Readonly<Record<string, unknown>> & { readonly rule: string }, language: ConstraintLanguage): string | undefined {
  const word = ownValue(language.words, `constraint.${name}`) ?? ownValue(language.words, `constraint.${constraint.rule}`);
  if (word === undefined) return undefined;
  // An input's name is not words, so it fills no blank.
  const args = Object.fromEntries(Object.entries(constraint).filter(([arg]) => arg !== 'rule' && arg !== 'field'));
  const sentence = typeof word === 'string' ? word : formOf(word, args, language.locale);
  return sentence.replace(/\{(\w+)\}/g, (blank, arg: string) => {
    const value = ownValue(args, arg);
    if (typeof value === 'number') return numberFormat(language.locale).format(value);
    return typeof value === 'string' ? formatWith({ kind: 'date', display: 'long' }, value, {}, language) : blank;
  });
}

/** A word with number forms picks by the rule's number. */
function formOf(word: PluralForms, args: Readonly<Record<string, unknown>>, locale: string): string {
  const count = Object.values(args).find((value): value is number => typeof value === 'number') ?? 0;
  return word[new Intl.PluralRules(locale).select(count)] ?? word.other ?? '';
}
