import type { Bind, PluralForms, TextValue, WordRef, Words } from '@inregister/definition';
import { runHelper } from '../helpers.ts';

/** Slot content a parent handed down. It is drawn in the parent's scope, not the child's. */
export type SlotFill = () => Node[];

/** Everything a `$bind` path can start from at one point in the tree. */
export interface Scope {
  /** The enclosing composite's own props. */
  readonly props: Readonly<Record<string, unknown>>;
  /** The enclosing composite's own text slots, already turned into words. */
  readonly text: Readonly<Record<string, string>>;
  /** The page's content. Only set at page level. */
  readonly content: unknown;
  /** The page's data, by name. Only set at page level. */
  readonly data: Readonly<Record<string, unknown>>;
  /** Where each of the page's calls is, by the same names as `data`: `pending`, `ready` or `error`. Only set at page level. */
  readonly status?: Readonly<Record<string, string>>;
  /** Shared state, by the names in `contract/state.json`. Only set at page level, so a composite cannot read it. */
  readonly state: Readonly<Record<string, unknown>> | undefined;
  /** Loop variables from `each` / `as`. */
  readonly vars: Readonly<Record<string, unknown>>;
  /** What an event carried. Only set while resolving `on` args. */
  readonly event?: unknown;
  /** Slot content handed to the enclosing composite. */
  readonly slots: Readonly<Record<string, SlotFill>>;
}

export function isBind(value: unknown): value is Bind {
  return typeof value === 'object' && value !== null && '$bind' in value && typeof value.$bind === 'string';
}

export function isWordRef(value: unknown): value is WordRef {
  return typeof value === 'object' && value !== null && '$word' in value && typeof value.$word === 'string';
}

function step(from: unknown, key: string): unknown {
  if (from === null || from === undefined) return undefined;
  if (Array.isArray(from)) return key === 'length' ? from.length : from[Number(key)];
  if (typeof from === 'object') return (from as Readonly<Record<string, unknown>>)[key];
  return undefined;
}

/** Follows a dotted `$bind` path from the right starting point. A path that leads nowhere gives `undefined`. */
export function resolveBind(path: string, scope: Scope): unknown {
  const [head = '', ...rest] = path.split('.');
  let value: unknown;
  switch (head) {
    case 'props':
      value = scope.props;
      break;
    case 'text':
      value = scope.text;
      break;
    case 'content':
      value = scope.content;
      break;
    case 'data':
      value = scope.data;
      break;
    case 'status':
      // A loop variable called `status` is the writer's own, and wins, as the check reads it.
      value = Object.hasOwn(scope.vars, 'status') ? scope.vars['status'] : scope.status;
      break;
    case 'state':
      value = scope.state;
      break;
    case 'event':
      value = scope.event;
      break;
    default:
      value = scope.vars[head];
  }
  for (const key of rest) value = step(value, key);
  return value;
}

/** A value is a literal, or a `$bind`. A bind with `via` is passed through that named helper. */
export function resolveValue(value: unknown, scope: Scope): unknown {
  if (!isBind(value)) return value;
  const found = resolveBind(value.$bind, scope);
  if (value.via === undefined) return found;
  const args: Record<string, unknown> = {};
  for (const [name, arg] of Object.entries(value.args ?? {})) args[name] = resolveValue(arg, scope);
  return runHelper(value.via, found, args);
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function isPluralForms(word: string | PluralForms): word is PluralForms {
  return typeof word !== 'string';
}

/** Words for one language, with the language itself for number rules and number formatting. */
export interface Language {
  readonly id: string;
  readonly words: Words;
}

const said = new Set<string>();

/** A word the page asks for and the language does not have shows as nothing. In development that is said once in the console, with the key. */
function warnMissing(key: string, language: string): void {
  if (globalThis.process?.env?.['NODE_ENV'] === 'production') return;
  const note = `${language}:${key}`;
  if (said.has(note)) return;
  said.add(note);
  console.warn(`InRegisterAi: the word "${key}" has no text in the language "${language}", so it shows as nothing. Add it to the words for "${language}".`);
}

function resolveWord(ref: WordRef, scope: Scope, language: Language): string {
  const key = ref.select === undefined ? ref.$word : `${ref.$word}.${asText(resolveValue(ref.select, scope))}`;
  const word = language.words[key];
  if (word === undefined) {
    warnMissing(key, language.id);
    return '';
  }

  const values: Record<string, unknown> = {};
  for (const [name, bind] of Object.entries(ref.values ?? {})) values[name] = resolveValue(bind, scope);

  let sentence: string;
  if (isPluralForms(word)) {
    // The number that picks the form is the first number among the blanks.
    const count = Object.values(values).find((value): value is number => typeof value === 'number') ?? 0;
    const form = new Intl.PluralRules(language.id).select(count);
    sentence = word[form] ?? word.other ?? '';
  } else {
    sentence = word;
  }

  const numbers = new Intl.NumberFormat(language.id);
  return sentence.replace(/\{(\w+)\}/g, (blank, name: string) => {
    const value = values[name];
    if (typeof value === 'number') return numbers.format(value);
    return value === undefined ? blank : asText(value);
  });
}

/** Turns a text value into the words to show, in the current language. */
export function resolveText(value: TextValue, scope: Scope, language: Language): string {
  if (isWordRef(value)) return resolveWord(value, scope, language);
  return asText(resolveValue(value, scope));
}
