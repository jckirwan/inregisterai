/**
 * Judging what an action's inputs must be (0125): the fields around the press and the action's args together, before its
 * call and its `sets`. The rules are the product's own, coded once. No words are held here: `messageFor` gives them.
 */
import { ruleHolds } from '@inregister/definition/constraints';
import type { Constraint } from '@inregister/definition';
import { ownValue } from '../own.ts';
import { collectFields, valuesOf } from './fields.ts';
import type { Control } from './fields.ts';
import { markInputs } from './marks.ts';

/** The words to say for a constraint that is not met, or nothing where the language has none. */
export type MessageFor = (name: string, constraint: Constraint) => string | undefined;

export type Constraints = Readonly<Record<string, Constraint>>;

/** The first constraint each field does not meet. */
export interface Refusal {
  readonly field: string;
  readonly name: string;
  readonly constraint: Constraint;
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
      } else if (!ruleHolds(constraint.rule, ownValue(values, field), constraint, values)) return [{ field, name, constraint }];
    }
    return [];
  });
}

/** What is said of a refusal: the words, or the constraint's name where there are none. */
export const reasonOf = (refusal: Refusal, messageFor: MessageFor | undefined): string => messageFor?.(refusal.name, refusal.constraint) || refusal.name;

export interface InputsToJudge {
  readonly must: Readonly<Record<string, readonly string[]>> | undefined;
  readonly constraints: Constraints;
  /** The element that asked. Left out, only the args are there to judge. */
  readonly origin: Element | undefined;
  /** The fields the call needs filled, which the browser judges with its own words. */
  readonly needed: readonly string[];
  readonly args: Readonly<Record<string, unknown>>;
  readonly messageFor: MessageFor | undefined;
}

export type Judged = { readonly fields: Readonly<Record<string, string>> } | { readonly field: string; readonly reason: string };

/** Reads the fields and judges them with the args. One refusal and nothing is to be called or set. */
export function judgeInputs({ must, constraints, origin, needed, args, messageFor }: InputsToJudge): Judged {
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
            refusals = judge(must, constraints, { ...valuesOf(inputs), ...args });
            const marks = refusals.flatMap(refusal => {
              const input = inputs.find(one => one.name === refusal.field);
              const given = ownValue(args, refusal.field);
              // A value the args give in place of what the field holds is not the field's to answer for.
              if (input === undefined || (given !== undefined && String(given) !== input.value)) return [];
              const words = messageFor?.(refusal.name, refusal.constraint);
              if (words === undefined || words === '' || input.willValidate === false) {
                unshown ??= input;
                return [];
              }
              return [[input, words] as const];
            });
            markInputs(scope, marks);
          },
        );
  if (fields === undefined) return refused;
  if (origin === undefined) refusals = judge(must, constraints, args);
  const first = refusals[0];
  if (first === undefined) return { fields };
  // The browser does not judge this field, or there are no words for it, so it is at least given the focus.
  unshown?.focus();
  return { field: first.field, reason: reasonOf(first, messageFor) };
}
