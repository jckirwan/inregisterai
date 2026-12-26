/**
 * The input of a call a page's data lists, with its binds to shared state read (0088). A page's call is asked again when
 * what it gives changes, so this is the whole of what decides which answer a page shows.
 */
import type { StateSlice } from '@inregister/definition';
import { stateForAddress } from './address-bar.ts';
import { stateAt } from './store.ts';
import type { ContractState } from './store.ts';
import type { Constraints } from './judge.ts';

const bindOf = (value: unknown): string | undefined => (typeof value === 'object' && value !== null && typeof (value as { $bind?: unknown }).$bind === 'string' ? (value as { $bind: string }).$bind : undefined);

/**
 * `input` with each `state.` bind read from `state`. `undefined` when a bound value is not there yet, as for an owner whose
 * code is still loading: the call is not made with a hole in it.
 */
export function inputOf(input: Readonly<Record<string, unknown>> | undefined, state: ContractState): { readonly input: Readonly<Record<string, unknown>> | undefined } | undefined {
  if (input === undefined) return { input: undefined };
  const out: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(input)) {
    const path = bindOf(value);
    if (path === undefined) out[field] = value;
    else {
      const read = path.startsWith('state.') ? stateAt(state, path.slice('state.'.length)) : undefined;
      if (read === undefined) return undefined;
      out[field] = read;
    }
  }
  return { input: out };
}

/**
 * What a server asks for before it draws a page at an address: each of the page's calls, with the input the browser will
 * ask with. Fetch each, draw with the answers as `data`, and hand them to the browser's layer with `prime`.
 */
export function pageInputs(
  definition: { readonly contract: { readonly state: Readonly<Record<string, StateSlice>>; readonly constraints?: Constraints } },
  page: { readonly address?: readonly string[]; readonly data?: Readonly<Record<string, { readonly call: string; readonly input?: Readonly<Record<string, unknown>> }>> },
  search: string,
): Readonly<Record<string, { readonly call: string; readonly input: Readonly<Record<string, unknown>> | undefined }>> {
  const state = stateForAddress(definition, page.address, search);
  return Object.fromEntries(Object.entries(page.data ?? {}).map(([name, item]) => [name, { call: item.call, input: inputOf(item.input, state)?.input }]));
}
