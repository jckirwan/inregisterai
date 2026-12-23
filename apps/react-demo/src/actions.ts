import type { ActionOutcome, ActionRequest } from '@inregister/web';
import { layer } from './contract.ts';
import { noted } from './store.ts';
import type { AppDispatch } from './store.ts';

/**
 * Carries out a named action the page asked for, through the contract layer.
 *
 * Nothing about any one action is written here. The definition says which call carries an action out, which shared
 * state it sets and which cached answers it makes out of date. The layer does all of it, and says what became of it.
 * What it came to is handed back, so the page takes the steps after the action only when it worked.
 */
export async function runAction(dispatch: AppDispatch, request: ActionRequest): Promise<ActionOutcome> {
  const outcome = await layer.run(request);
  const said: Record<string, string> = {
    done: 'done',
    failed: 'failed',
    unknown: 'not known to this app',
    invalid: 'a field is not filled in',
    superseded: 'replaced by a newer one',
    timeout: 'took too long to get ready',
    withdrawn: 'withdrawn',
    error: 'could not get ready',
    pending: 'waiting',
  };
  dispatch(noted(`${request.action}: ${said[outcome.status] ?? outcome.status}`));
  return outcome;
}
