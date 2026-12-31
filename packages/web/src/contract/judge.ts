/**
 * Judging what an action's inputs must be (0125): the fields around the press and the action's args together, before its
 * call and its `sets`. The rules are the product's own, coded once. No words are held here: `messageFor` gives them.
 */
import { closedReason, ruleHolds } from '@inregister/definition/constraints';
import type { Constraint, StateSlice } from '@inregister/definition';
import { plainOf } from '../blocks/mask.ts';
import { ownValue } from '../own.ts';
import { argsToJudge, collectFields, filesOf, scopeOf, valuesOf } from './fields.ts';
import type { Control } from './fields.ts';
import { markInputs, report } from './marks.ts';
import { stateAt } from './store.ts';
import type { ContractState } from './store.ts';

/** The words to say for a constraint that is not met, or nothing where the language has none. */
export type MessageFor = (name: string, constraint: Constraint) => string | undefined;

export type Constraints = Readonly<Record<string, Constraint>>;

/** The first constraint each field does not meet. */
export interface Refusal {
  readonly field: string;
  readonly name: string;
  readonly constraint: Constraint;
  /** The closed day's own reason, which is said in place of the constraint's words. */
  readonly said?: string;
}

const warned = new Set<string>();

export function judge(must: Readonly<Record<string, readonly string[]>> | undefined, constraints: Constraints, values: Readonly<Record<string, unknown>>): Refusal[] {
  return Object.entries(must ?? {}).flatMap(([field, names]): Refusal[] => {
    for (const name of names) {
      const constraint = ownValue(constraints, name);
      if (constraint === undefined) {
        // The check refuses a name with no constraint, so the layer was not given them. The backend still checks.
        if (!warned.has(name)) console.warn(`InRegisterAi: the constraint "${name}" is not known here, so it is not judged. Give the layer "constraints" from the contract.`);
        warned.add(name);
      } else if (!ruleHolds(constraint.rule, ownValue(values, field), constraint, values)) {
        const said = constraint.rule === 'open-day' ? closedReason(constraint, ownValue(values, field), values) : undefined;
        return [{ field, name, constraint, ...(said === undefined ? {} : { said }) }];
      }
    }
    return [];
  });
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

const same = (one: unknown, other: unknown): boolean => JSON.stringify(one) === JSON.stringify(other);

/**
 * The fields a write of a slice may not hold: ones it changes to a value that does not meet what the slice says. A field's
 * starting value is always taken, whatever its rule, so that nothing that clears a slice, a sign-out above all, is ever
 * refused.
 */
export function unfit(slice: StateSlice, constraints: Constraints, before: unknown, after: unknown): Refusal[] {
  if (slice.must === undefined || !isRecord(after)) return [];
  const was = isRecord(before) ? before : {};
  const initial = isRecord(slice.initial) ? slice.initial : {};
  const changed = Object.entries(slice.must).filter(([field]) => !Object.is(ownValue(after, field), ownValue(was, field)) && !same(ownValue(after, field), ownValue(initial, field)));
  return judge(Object.fromEntries(changed), constraints, after);
}

/** Each slice a write would change to a value that does not fit it. */
export function judgeSlices(slices: Readonly<Record<string, StateSlice>>, constraints: Constraints, before: ContractState, after: ContractState): { readonly slice: string; readonly refusals: readonly Refusal[] }[] {
  return Object.entries(slices).flatMap(([slice, declared]) => {
    if (declared.must === undefined) return [];
    const value = stateAt(after, slice);
    const was = stateAt(before, slice);
    if (value === undefined || Object.is(value, was)) return [];
    const refusals = unfit(declared, constraints, was, value);
    return refusals.length === 0 ? [] : [{ slice, refusals }];
  });
}

/** Puts a refusal's words on the field of that name around the press, when there is one, as the browser shows its own. */
export function showRefusal(origin: Element, refusal: Refusal, messageFor: MessageFor | undefined, until?: AbortSignal): void {
  const scope = scopeOf(origin);
  const input = scope.querySelector<Control>(`[name="${refusal.field.replace(/["\\]/g, '\\$&')}"]`);
  const words = refusal.said ?? messageFor?.(refusal.name, refusal.constraint);
  if (input === null || typeof input.setCustomValidity !== 'function' || words === undefined || words === '') return;
  markInputs(scope, [[input, words]], until);
  report(input);
}

/** What is said of a refusal: the words, or the constraint's name where there are none. */
export const reasonOf = (refusal: Refusal, messageFor: MessageFor | undefined): string => refusal.said ?? (messageFor?.(refusal.name, refusal.constraint) || refusal.name);

export interface InputsToJudge {
  readonly must: Readonly<Record<string, readonly string[]>> | undefined;
  readonly constraints: Constraints;
  /** The element that asked. Left out, only the args are there to judge. */
  readonly origin: Element | undefined;
  /** The fields the call needs filled, which the browser judges with its own words. */
  readonly needed: readonly string[];
  readonly args: Readonly<Record<string, unknown>>;
  readonly messageFor: MessageFor | undefined;
  /** Aborts when the visitor shown now leaves: their fields' messages go with them. */
  readonly until?: AbortSignal | undefined;
}

export type Judged = { readonly fields: Readonly<Record<string, string>> } | { readonly field: string; readonly reason: string; readonly byConstraint?: true };

/** Reads the fields and judges them with the args. One refusal and nothing is to be called or set. */
export function judgeInputs({ must, constraints, origin, needed, args, messageFor, until }: InputsToJudge): Judged {
  let refusals: Refusal[] = [];
  let unshown: Control | undefined;
  let refused = { field: '', reason: '' };
  const fields =
    origin === undefined
      ? {}
      : collectFields(
          origin,
          needed,
          (field, reason) => (refused = { field, reason }),
          (scope, inputs) => {
            refusals = judge(must, constraints, { ...valuesOf(inputs), ...filesOf(inputs, must), ...argsToJudge(args) });
            const marks = refusals.flatMap(refusal => {
              const input = inputs.find(one => one.name === refusal.field);
              const given = ownValue(args, refusal.field);
              // A value the args give in place of what the field holds is not the field's to answer for.
              if (input === undefined || (given !== undefined && String(given) !== plainOf(input))) return [];
              const words = refusal.said ?? messageFor?.(refusal.name, refusal.constraint);
              if (words === undefined || words === '' || input.willValidate === false) {
                unshown ??= input;
                return [];
              }
              return [[input, words] as const];
            });
            markInputs(scope, marks, until);
          },
        );
  if (fields === undefined) return refused;
  if (origin === undefined) refusals = judge(must, constraints, argsToJudge(args));
  const first = refusals[0];
  if (first === undefined) return { fields };
  // The browser does not judge this field, or there are no words for it, so it is at least given the focus.
  unshown?.focus();
  return { field: first.field, reason: reasonOf(first, messageFor), byConstraint: true };
}
