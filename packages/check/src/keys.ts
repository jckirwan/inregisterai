/**
 * IR676: a slice, an action or a call holds only its own fields. A field nothing reads is not kept quiet: a slice that says
 * `start` for `initial` would otherwise come in, and its state would be empty (#375).
 */
import type { Action, Call, Definition, StateSlice } from '@inregister/definition';
import { error, quoteList } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestIn } from './lookup.ts';

// Tied to the types, so a field added there and not here does not compile.
const SLICE = { purpose: true, shape: true, initial: true, keep: true, shareAcrossTabs: true, visitor: true, address: true, must: true } as const satisfies Record<keyof Required<StateSlice>, true>;
const ACTION = { purpose: true, takes: true, call: true, sets: true, before: true, failed: true, invalidates: true, version: true, runs: true, must: true } as const satisfies Record<keyof Required<Action>, true>;
const CALL = { purpose: true, backend: true, headers: true, fixed: true, takes: true, returns: true, visitor: true, fresh: true, wait: true, changes: true } as const satisfies Record<keyof Required<Call>, true>;

/** Words other tools use for a field, which are not spelled like it. */
const MEANT: Readonly<Record<string, string>> = { start: 'initial', default: 'initial', defaultValue: 'initial', initialValue: 'initial', value: 'initial', schema: 'shape', type: 'shape', description: 'purpose', persist: 'keep', args: 'takes', input: 'takes', output: 'returns', response: 'returns', set: 'sets', then: 'runs' };

function held(definition: Definition, item: unknown, fields: Readonly<Record<string, true>>, kind: string, name: string, where: string, out: Problem[]): void {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) return;
  const known = Object.keys(fields);
  for (const key of Object.keys(item)) {
    if (Object.hasOwn(fields, key)) continue;
    const said = Object.hasOwn(MEANT, key) ? MEANT[key]! : '';
    const near = Object.hasOwn(fields, said) ? said : closestIn(definition, key, fields, 1)[0];
    const article = /^[aeiou]/.test(kind) ? 'an' : 'a';
    out.push(
      error(
        'IR676',
        `The ${kind} "${name}" has "${key}", which ${article} ${kind} does not have, so it would not be read.`,
        `${where}.${key}`,
        near === undefined ? `Take "${key}" out. ${article === 'an' ? 'An' : 'A'} ${kind} has ${quoteList(known)}.` : `Use "${near}" in place of "${key}".`,
      ),
    );
  }
}

export function checkKeys(definition: Definition, out: Problem[]): void {
  for (const owner of Object.values(definition.owners)) {
    for (const [name, slice] of Object.entries(owner.slices)) held(definition, slice, SLICE, 'slice', name, owner.legacy === true ? `contract/state.json: ${name}` : `${owner.file}: ${name}`, out);
    for (const [name, action] of Object.entries(owner.actions)) held(definition, action, ACTION, 'action', name, owner.legacy === true ? `contract/actions.json: ${name}` : `${owner.file}: ${name}`, out);
  }
  for (const [name, call] of Object.entries(definition.contract.calls)) held(definition, call, CALL, 'call', name, `contract/calls.json: ${name}`, out);
}
