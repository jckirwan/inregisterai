import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import { collectFields } from '@inregister/web';
import type { ActionRequest } from '@inregister/web';
import { ENDPOINT_FOR } from '../../../generated/contract/rtk.ts';
import { contractApi, noted, setsApplied } from './store.ts';
import type { AppDispatch, RootState } from './store.ts';
import { liveDefinition } from './live.ts';

type CallName = keyof typeof ENDPOINT_FOR;

function isCallName(name: string): name is CallName {
  return Object.hasOwn(ENDPOINT_FOR, name);
}

/** Any one endpoint, seen without its own input type. */
interface AnyEndpoint {
  initiate(input: unknown): ThunkAction<{ unwrap(): Promise<unknown> }, RootState, unknown, UnknownAction>;
}

/** The number of the latest call of each action. An answer that comes late must not undo a newer one. */
const turns = new Map<string, number>();

/**
 * Carries out a named action the page asked for, the React way: through Redux.
 *
 * Nothing about any one action is written here. The definition says which call carries an action out
 * and which shared state it sets. A call runs as the matching RTK Query endpoint, and `sets` goes to the shared slice.
 */
export async function runAction(dispatch: AppDispatch, request: ActionRequest): Promise<void> {
  const { action, args, origin } = request;
  const definition = liveDefinition();
  const known = definition.contract.actions[action];
  if (known === undefined) {
    dispatch(noted(`${action}: not known to this app`));
    return;
  }
  const turn = (turns.get(action) ?? 0) + 1;
  turns.set(action, turn);
  try {
    let result: unknown;
    if (known.call !== undefined) {
      if (!isCallName(known.call)) {
        dispatch(noted(`${action}: not known to this app`));
        return;
      }
      const takes = definition.contract.calls[known.call]?.takes;
      const fields = collectFields(origin, takes?.required ?? []);
      if (fields === undefined) return;
      // The check has made sure the fields and args fit what the call takes. The types cannot see that.
      const endpoint = contractApi.endpoints[ENDPOINT_FOR[known.call]] as unknown as AnyEndpoint;
      result = await dispatch(endpoint.initiate(takes === undefined ? undefined : { ...fields, ...args })).unwrap();
    }
    // State changes only once the call, if there is one, has worked, and only for the latest call of this action.
    if (known.sets !== undefined && turns.get(action) === turn) dispatch(setsApplied({ sets: known.sets, args, result }));
    dispatch(noted(`${action}: done`));
  } catch {
    dispatch(noted(`${action}: failed`));
  }
}
