import { createSlice } from '@reduxjs/toolkit';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

/** Static lookups (departments, role colors, permission catalogue) — fetched once. */
export const getMetaAsyncThunk = createApiThunk('meta/getMeta', async () => (await ApiRequests.getMeta()).data, {
  silent: true,
  condition: (_, { getState }) => !getState().meta.loaded && !getState().meta.loadings.getMeta,
});

const metaSlice = createSlice({
  name: 'meta',
  initialState: {
    loaded: false,
    departments: [],
    roleColors: [],
    permissions: { modules: [], actionLabels: {} },
    options: {},
    ...thunkStatusState,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getMetaAsyncThunk.fulfilled, (state, { payload }) => ({ ...state, ...payload, loaded: true }));
    addThunkStatusMatchers(builder, 'meta');
  },
});

export default metaSlice.reducer;
