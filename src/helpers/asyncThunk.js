import { createAsyncThunk } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { getErrorMessage } from './apiError';

/**
 * createAsyncThunk wrapper used by every slice:
 *  - the payload creator returns plain data (usually response.data)
 *  - errors are toasted (unless { silent: true }) and rejected with { message, status }
 *  - optional `condition(arg, { getState })` to skip duplicate fetches
 */
export const createApiThunk = (type, payloadCreator, { silent = false, condition } = {}) =>
  createAsyncThunk(
    type,
    async (arg, thunkApi) => {
      try {
        return await payloadCreator(arg, thunkApi);
      } catch (error) {
        const message = getErrorMessage(error);
        if (!silent) toast.error(message);
        return thunkApi.rejectWithValue({ message, status: error?.response?.status ?? 0 });
      }
    },
    condition ? { condition } : undefined
  );

/** Base state every slice gets so components can read loadings.<thunkName>. */
export const thunkStatusState = { loadings: {}, errors: {} };

/**
 * Track pending/fulfilled/rejected of all the slice's thunks:
 *   state.loadings.getUsers === true while running
 *   state.errors.getUsers   === error message if it failed
 * Call last inside extraReducers (after addCase calls).
 */
export const addThunkStatusMatchers = (builder, sliceName) => {
  const name = (action) => action.type.split('/')[1];
  const ownAction = (suffix) => (action) => action.type.startsWith(`${sliceName}/`) && action.type.endsWith(suffix);

  builder
    .addMatcher(ownAction('/pending'), (state, action) => {
      state.loadings[name(action)] = true;
      state.errors[name(action)] = null;
    })
    .addMatcher(ownAction('/fulfilled'), (state, action) => {
      state.loadings[name(action)] = false;
    })
    .addMatcher(ownAction('/rejected'), (state, action) => {
      state.loadings[name(action)] = false;
      state.errors[name(action)] = action.payload?.message ?? action.error?.message;
    });
};
