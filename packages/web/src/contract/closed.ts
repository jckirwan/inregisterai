/**
 * What a definition from a registry shuts until a build (0060, 0124). A page is checked against the contract that comes
 * with it, and a site may draw that page over another contract: what it was built with. Where the two differ about what is
 * a visitor's, the build would keep their value as public. Nothing here changes anything: the layer does.
 */
import type { Action, Call, StateSlice } from '@inregister/definition';
import type { WebContract } from '../definition.ts';
import { ownValue } from '../own.ts';
import { stableText } from './cache.ts';

export interface Shut {
  /** Slices, or places inside one, that the registry has as the visitor's and this build holds as public. */
  readonly paths: readonly string[];
  /** Calls the registry has as the visitor's and this build makes as public. */
  readonly calls: readonly string[];
  /** Actions that write public state here in a way the offered contract does not say. */
  readonly actions: readonly string[];
}

export interface Holding {
  readonly state: Readonly<Record<string, StateSlice>>;
  readonly actions: Readonly<Record<string, Action>>;
  readonly calls: Readonly<Record<string, Call>>;
  /** Is this call's answer the visitor's own, as this site holds it? */
  readonly isVisitorCall: (call: string) => boolean;
  /** Is this call's answer the visitor's own, as the offered contract has it? */
  readonly isOfferedVisitorCall: (call: string, offered: Pick<WebContract, 'calls' | 'apis'>) => boolean;
}

const inside = (path: string, name: string): boolean => path === name || path.startsWith(`${name}.`);
export const reaches = (a: string, b: string): boolean => inside(a, b) || inside(b, a);

export function shutBy(held: Holding, offered: Pick<WebContract, 'state' | 'actions' | 'calls' | 'apis'>): Shut {
  const theirs = Object.keys(held.state).filter(name => ownValue(held.state, name)?.visitor === true);
  const isPublic = (path: string): boolean => !theirs.some(name => inside(path, name));
  const paths = Object.keys(offered.state).filter(name => ownValue(offered.state, name)?.visitor === true && isPublic(name) && Object.keys(held.state).some(one => inside(name, one)));
  const calls = Object.keys(held.calls).filter(name => !held.isVisitorCall(name) && held.isOfferedVisitorCall(name, offered));

  /** Does this action, or one it runs, write anything public? */
  const writesPublic = (action: Action | undefined, seen: Set<Action> = new Set()): boolean => {
    if (action === undefined || seen.has(action)) return false;
    seen.add(action);
    return Object.keys(action.sets ?? {}).some(isPublic) || (action.runs ?? []).some(run => writesPublic(ownValue(held.actions, run.action), seen));
  };
  const actions = Object.keys(held.actions).filter(name => {
    const was = ownValue(held.actions, name) as Action;
    const is = ownValue(offered.actions, name);
    // A name the registry no longer has cannot be on a page it sends.
    if (is === undefined) return false;
    const otherSets = Object.entries(was.sets ?? {}).some(([path, value]) => isPublic(path) && stableText(ownValue(is.sets, path)) !== stableText(value));
    const offeredRuns = new Set((is.runs ?? []).map(run => stableText(run)));
    const otherRuns = (was.runs ?? []).some(run => !offeredRuns.has(stableText(run)) && writesPublic(ownValue(held.actions, run.action)));
    return otherSets || otherRuns;
  });
  return { paths, calls, actions };
}
