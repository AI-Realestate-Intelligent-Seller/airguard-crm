import { createSlice } from '@reduxjs/toolkit';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

/** Staff for owner/assignee pickers, cached per permission ("demos:read" → [...]). */
export const getStaffAsyncThunk = createApiThunk(
  'staff/getStaff',
  async (permission) => ({ permission, list: (await ApiRequests.getStaff(permission)).data }),
  {
    silent: true,
    condition: (permission, { getState }) => {
      const { staff } = getState();
      return !staff.byPermission[permission] && !staff.pending[permission];
    },
  }
);

const staffSlice = createSlice({
  name: 'staff',
  initialState: { byPermission: {}, pending: {}, ...thunkStatusState },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(getStaffAsyncThunk.pending, (state, { meta }) => {
        state.pending[meta.arg] = true;
      })
      .addCase(getStaffAsyncThunk.fulfilled, (state, { payload }) => {
        state.byPermission[payload.permission] = payload.list;
        delete state.pending[payload.permission];
      })
      .addCase(getStaffAsyncThunk.rejected, (state, { meta }) => {
        delete state.pending[meta.arg];
      });
    addThunkStatusMatchers(builder, 'staff');
  },
});

export default staffSlice.reducer;
