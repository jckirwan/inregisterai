import { configureStore, createSlice, current } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { applySets, definition, initialState, keepAndShare, readKept } from '@inregister/web';
import type { ContractState, SetSources } from '@inregister/web';
import { useDispatch, useSelector } from 'react-redux';
import { createContractApi } from '../../../generated/contract/rtk.ts';
import { liveDefinition, onLiveDefinition, REGISTRY } from './live.ts';

/** The start of the names kept state is stored under, and of the channel tabs share it on. */
const KEEP_AS = 'inregister-react';

/** The contract layer for React: the generated RTK Query api. Nothing else here talks to the backend. */
// Built with a registry, the calls go to its stand-in backend. Otherwise they go to the one on the site's own address.
export const contractApi = createContractApi(REGISTRY === '' ? '' : `${REGISTRY}/backend`);

/** What an action's `sets` needs: the `sets` itself, what the action was given, and what its call gave back. */
export interface SetsRequest extends SetSources {
  readonly sets: Readonly<Record<string, unknown>> | undefined;
}

/**
 * Shared state from `contract/state.json`, kept in Redux.
 * It starts as the definition says, and changes only the way an action's `sets` in the definition says.
 */
const sharedSlice = createSlice({
  name: 'shared',
  // Each slice starts as the definition says, or as it was kept, as its `keep` asks.
  initialState: (): Record<string, unknown> => ({ ...readKept(definition.contract.state, initialState(definition.contract.state), KEEP_AS) }),
  reducers: {
    setsApplied(state, action: PayloadAction<SetsRequest>) {
      const before = current(state);
      const next = applySets(before, action.payload.sets, action.payload);
      // A value equal to the one there leaves the state as it is, so nothing that reads it is told.
      return next === before ? state : { ...next };
    },
    /** Another tab changed a shared slice. */
    sharedReplaced: (_state, action: PayloadAction<ContractState>) => ({ ...action.payload }),
    /** A slice the live definition adds starts as that definition says. A slice already here is not reset. */
    slicesSeeded(state, action: PayloadAction<Record<string, unknown>>) {
      const added = Object.entries(action.payload).filter(([name]) => !Object.hasOwn(state, name));
      if (added.length === 0) return;
      return { ...current(state), ...Object.fromEntries(added) };
    },
  },
});

/** The demo's own note of the last thing that happened, shown in the bar. */
const activitySlice = createSlice({
  name: 'activity',
  initialState: { last: '' },
  reducers: {
    noted(state, action: PayloadAction<string>) {
      state.last = action.payload;
    },
  },
});

export const { setsApplied, sharedReplaced, slicesSeeded } = sharedSlice.actions;
export const { noted } = activitySlice.actions;

export const store = configureStore({
  reducer: {
    [contractApi.reducerPath]: contractApi.reducer,
    shared: sharedSlice.reducer,
    activity: activitySlice.reducer,
  },
  middleware: getDefault => getDefault().concat(contractApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

/** The shared state, seen as the plain store the shared runtime keeps and shares. */
const sharedStore = {
  get: (): ContractState => store.getState().shared,
  set: (next: ContractState): void => {
    store.dispatch(sharedReplaced(next));
  },
  subscribe(listener: (state: ContractState) => void): () => void {
    let last = store.getState().shared;
    return store.subscribe(() => {
      const now = store.getState().shared;
      if (Object.is(now, last)) return;
      last = now;
      listener(now);
    });
  },
};

// Kept and shared as `contract/state.json` says, by the same code the plain site uses.
// When the live definition adds a slice, it is seeded (read back from storage if kept) and then kept too.
let stopKeeping = keepAndShare(definition.contract.state, sharedStore, KEEP_AS);
onLiveDefinition(() => {
  const slices = liveDefinition().contract.state;
  stopKeeping();
  const added = Object.fromEntries(Object.entries(readKept(slices, initialState(slices), KEEP_AS)).filter(([name]) => !Object.hasOwn(store.getState().shared, name)));
  store.dispatch(slicesSeeded(added));
  stopKeeping = keepAndShare(slices, sharedStore, KEEP_AS);
});
