import { configureStore, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';

/**
 * The demo's own note of the last thing that happened, shown in the bar.
 *
 * This is all Redux holds here. Shared state, the activation of owners, actions and the one cache of backend answers
 * live in the contract layer (`contract.ts`), and React reads them through the adapter. A copy of an answer in a store
 * would be a second cache, so there is none.
 */
const activitySlice = createSlice({
  name: 'activity',
  initialState: { last: '' },
  reducers: {
    noted(state, action: PayloadAction<string>) {
      state.last = action.payload;
    },
  },
});

export const { noted } = activitySlice.actions;

export const store = configureStore({ reducer: { activity: activitySlice.reducer } });

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
