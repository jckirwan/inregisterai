import { writesOf, writtenPaths } from './store.ts';
/**
 * What a definition from a registry shuts until a build (0060, 0124). A page is checked against the contract that comes
 * with it, and a site may draw that page over another contract: what it was built with. Where the two differ about what is
 * a visitor's, the build would keep their value as public. Nothing here changes anything: the layer does.
 */
import type { Action, Call, StateSlice } from '@inregister/definition';
import { addressFields } from '@inregister/definition/address';
import type { WebContract } from '../definition.ts';
import { ownValue } from '../own.ts';
import { stableText } from './cache.ts';

export interface Shut {
  /** Slices, or places inside one, that the registry has as the visitor's and this build holds as public. */
  readonly paths: readonly string[];
  /** Calls the registry has as the visitor's and this build makes as public. */
  readonly calls: readonly string[];
  /** Actions that write an input to public state here, where the offered contract does not. */
  readonly actions: readonly string[];
}

export interface Holding {
  readonly state: Readonly<Record<string, StateSlice>>;
  readonly actions: Readonly<Record<string, Action>>;
  readonly calls: Readonly<Record<string, Call>>;
  /** Does this site sign visitors in? With no sign-in no one leaves, so only the page's address is looked at. */
  readonly signIn: boolean;
  /** Is this call's answer the visitor's own, as this site holds it? */
  readonly isVisitorCall: (call: string) => boolean;
  /** Is this call's answer the visitor's own, as the offered contract has it? */
  readonly isOfferedVisitorCall: (call: string, offered: Pick<WebContract, 'calls' | 'apis'>) => boolean;
}

const inside = (path: string, name: string): boolean => path === name || path.startsWith(`${name}.`);
export const reaches = (a: string, b: string): boolean => inside(a, b) || inside(b, a);

/** Does a write to this path reach a field kept in the page's address? */
function inAddress(state: Readonly<Record<string, StateSlice>>, path: string): boolean {
  return Object.entries(state).some(([name, slice]) => slice.visitor !== true && addressFields(slice.address).some(({ field }) => reaches(path, `${name}.${field}`)));
}

/** Every input a value is made from, such as "args.name". */
function inputsOf(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return [];
  const bound = (value as { $bind?: unknown }).$bind;
  return [...(typeof bound === 'string' ? [bound] : []), ...Object.values(value).flatMap(inputsOf)];
}

export function shutBy(held: Holding, offered: Pick<WebContract, 'state' | 'actions' | 'calls' | 'apis'>): Shut {
  const theirs = Object.keys(held.state).filter(name => ownValue(held.state, name)?.visitor === true);
  const isPublic = (path: string): boolean => !theirs.some(name => inside(path, name));
  const offeredTheirs = Object.keys(offered.state).filter(name => ownValue(offered.state, name)?.visitor === true);
  // Each public slice here that meets one of theirs there: the narrower of the two is what is shut.
  const paths = [...new Set(offeredTheirs.flatMap(name => Object.keys(held.state).flatMap(one => (inside(name, one) ? [name] : inside(one, name) ? [one] : []))))].filter(isPublic);
  const calls = Object.keys(held.calls).filter(name => !held.isVisitorCall(name) && held.isOfferedVisitorCall(name, offered));

  /** Does this action, or one it runs, write to a path of this kind? */
  const writes = (kind: (path: string) => boolean, action: Action | undefined, seen: Set<Action> = new Set()): boolean => {
    if (action === undefined || seen.has(action)) return false;
    seen.add(action);
    return writtenPaths(action).some(kind) || (action.runs ?? []).some(run => writes(kind, ownValue(held.actions, run.action), seen));
  };
  const addressed = (path: string): boolean => inAddress(held.state, path);
  // The door has judged every input the offered action writes to public state: a page that gives a visitor's value there is
  // refused. So only an input this build writes there, and the registry does not, could be one. A fixed value never is.
  const actions = Object.keys(held.actions).filter(name => {
    const was = ownValue(held.actions, name) as Action;
    const is = ownValue(offered.actions, name);
    // A name the registry no longer has cannot be on a page it sends.
    if (is === undefined) return false;
    const inputsTo = (kind: (path: string) => boolean): ReadonlySet<string> => new Set(writesOf(is).flatMap(([path, value]) => (kind(path) ? inputsOf(value) : [])));
    const offeredRuns = new Set((is.runs ?? []).map(run => stableText(run)));
    /** Does this build write an input to a place of this kind, itself or through what it runs, that is not among those judged? A run the registry has too is judged with the action it runs. */
    const strays = (kind: (path: string) => boolean, judged: ReadonlySet<string>): boolean => {
      const unjudged = (value: unknown): boolean => inputsOf(value).some(input => !judged.has(input));
      return (
        writesOf(was).some(([path, value]) => kind(path) && unjudged(value)) ||
        (was.runs ?? []).some(run => !offeredRuns.has(stableText(run)) && unjudged(run) && writes(kind, ownValue(held.actions, run.action)))
      );
    };
    // An address is kept in history and sent on, and the door lets less into one than into other state.
    if (strays(addressed, inputsTo(path => inAddress(offered.state, path)))) return true;
    return held.signIn && strays(isPublic, inputsTo(path => !offeredTheirs.some(one => reaches(path, one))));
  });
  return held.signIn ? { paths, calls, actions } : { paths: [], calls: [], actions };
}
