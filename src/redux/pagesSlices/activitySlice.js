import { createSlice } from '@reduxjs/toolkit';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getActivityAsyncThunk = createApiThunk('activity/getActivity', async (params) => (await ApiRequests.getActivity(params)).data);

const activitySlice = createSlice({
  name: 'activity',
  initialState: { list: { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 }, ...thunkStatusState },
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getActivityAsyncThunk.fulfilled, (state, { payload }) => {
      state.list = payload;
    });
    addThunkStatusMatchers(builder, 'activity');
  },
});

export default activitySlice.reducer;
