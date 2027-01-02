import { isBind } from '@inregister/definition';
import type { Bind, SettingValue } from '@inregister/definition';

/**
 * Whether settings that may fight can really hold at once (0222). Each value read is tried as each thing it can be, and a
 * `match`, an `equals` and a `not` are worked out as the page works them out, however deep they are nested. Anything else a
 * bind does is not known, and counts as holding, so nothing is let through on a guess.
 */

/** What a path can hold, where that is known. */
export type Domain = (path: string) => readonly unknown[] | undefined;

/** What a path was handed by the use round it, where that is a bind of its own: the path is then read as that bind. */
export type Given = (path: string) => unknown;
const NOT_GIVEN: Given = () => undefined;

/** A `when` that has to be truthy, or not, for the block to be drawn. */
export interface When {
  readonly bind: unknown;
  readonly truthy: boolean;
}

/** One side of a fight: what the setting is given, and the values of it the rule names. */
export interface Side {
  readonly set: unknown;
  readonly values: readonly SettingValue[] | undefined;
}

/** The most tries at one pair. Past it the pair counts as holding. */
const MOST_TRIES = 4096;
/** The most comparisons at one pair: its tries by what each one reads, which a long `match.to` list makes large. */
const MOST_WORK = 100_000;
const UNKNOWN = Symbol('unknown');
/** Some value no rule and no match names. */
const OTHER = '\u0000';

type Env = ReadonlyMap<string, unknown>;

function worked(value: unknown, env: Env, given: Given): unknown {
  if (!isBind(value)) return value;
  const bind: Bind = value;
  if (bind.as !== undefined) return UNKNOWN;
  const handed = given(bind.$bind);
  const read = handed === undefined ? env.get(bind.$bind) : worked(handed, env, given);
  if (read === UNKNOWN) return UNKNOWN;
  if (bind.via === undefined) return read;
  if (bind.via === 'not') return read !== true;
  if (bind.via !== 'match' && bind.via !== 'equals') return UNKNOWN;
  const to = worked(bind.args?.['to'], env, given);
  // A list or an object is compared field by field when the page runs, which is not done here.
  const plain = (one: unknown): boolean => one === null || typeof one !== 'object';
  if (to === UNKNOWN || !plain(read) || (Array.isArray(to) ? !to.every(plain) : !plain(to))) return UNKNOWN;
  const met = Array.isArray(to) ? to.includes(read) : read === to;
  return bind.via === 'equals' ? met : worked(bind.args?.[met ? 'then' : 'else'], env, given);
}

function holds({ set, values }: Side, env: Env, given: Given): boolean {
  const value = worked(set, env, given);
  if (value === UNKNOWN) return true;
  if (value === undefined || value === null || value === false || value === '') return false;
  return values === undefined || typeof value === 'object' || values.map(String).includes(String(value));
}

/** Every path a value reads, and every value it compares one with. Gives back what working it out once costs. */
function read(value: unknown, paths: Set<string>, compared: Set<unknown>, given: Given): number {
  if (!isBind(value)) return 0;
  let cost = 1;
  const handed = given(value.$bind);
  if (handed === undefined) paths.add(value.$bind);
  else cost += read(handed, paths, compared, given);
  for (const [name, arg] of Object.entries(value.args ?? {})) {
    if (name === 'to') {
      const list: readonly unknown[] = Array.isArray(arg) ? arg : [arg];
      cost += list.length;
      for (const one of list) if (typeof one !== 'object') compared.add(one);
    }
    cost += read(arg, paths, compared, given);
  }
  return cost;
}

/** Whether some values of what is read make every side hold and every `when` what it has to be. */
export function canAllHold(sides: readonly Side[], whens: readonly When[], domain: Domain = () => undefined, given: Given = NOT_GIVEN): boolean {
  const paths = new Set<string>();
  const compared = new Set<unknown>();
  let cost = 0;
  for (const side of sides) {
    cost += read(side.set, paths, compared, given);
    for (const value of side.values ?? []) compared.add(value);
  }
  for (const when of whens) cost += read(when.bind, paths, compared, given);
  const anything = [undefined, true, false, OTHER, ...compared];
  const names = [...paths];
  const choices = names.map(path => domain(path) ?? anything);
  const tries = choices.reduce((total, one) => total * one.length, 1);
  if (tries > MOST_TRIES || tries * cost > MOST_WORK) return true;
  const env = new Map<string, unknown>();
  const tried = (at: number): boolean => {
    if (at === names.length) {
      return (
        sides.every(side => holds(side, env, given)) &&
        whens.every(when => {
          const value = worked(when.bind, env, given);
          return value === UNKNOWN || Boolean(value) === when.truthy;
        })
      );
    }
    return (choices[at] as readonly unknown[]).some(value => {
      env.set(names[at] as string, value);
      return tried(at + 1);
    });
  };
  return tried(0);
}
