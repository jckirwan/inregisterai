import { configureStore, createSlice, current } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { applySets, definition, initialState } from '@inregister/web';
import type { SetSources } from '@inregister/web';
import { useDispatch, useSelector } from 'react-redux';
import { createContractApi } from '../../../generated/contract/rtk.ts';
import { REGISTRY } from './live.ts';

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
  initialState: (): Record<string, unknown> => ({ ...initialState(definition.contract.state) }),
  reducers: {
    setsApplied(state, action: PayloadAction<SetsRequest>) {
      return { ...applySets(current(state), action.payload.sets, action.payload) };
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

export const { setsApplied } = sharedSlice.actions;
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
