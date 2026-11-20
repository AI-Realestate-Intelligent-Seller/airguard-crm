import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

/** Pass { force: true } to refetch; otherwise skipped while loading or once loaded. */
export const getRolesAsyncThunk = createApiThunk('roles/getRoles', async () => (await ApiRequests.getRoles()).data, {
  silent: true,
  condition: (arg, { getState }) => {
    const { roles } = getState();
    if (arg?.force) return !roles.loadings.getRoles;
    return !roles.loaded && !roles.loadings.getRoles;
  },
});

export const createRoleAsyncThunk = createApiThunk('roles/createRole', async (body) => {
  const { data } = await ApiRequests.createRole(body);
  toast.success(`Role "${data.name}" created`);
  return data;
});

export const updateRoleAsyncThunk = createApiThunk('roles/updateRole', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateRole(id, body);
  toast.success(`Role "${data.name}" saved`);
  return data;
});

export const deleteRoleAsyncThunk = createApiThunk('roles/deleteRole', async (id) => {
  await ApiRequests.deleteRole(id);
  toast.success('Role deleted');
  return id;
});

const roleSlice = createSlice({
  name: 'roles',
  initialState: { list: [], loaded: false, ...thunkStatusState },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(getRolesAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
        state.loaded = true;
      })
      .addCase(createRoleAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.push(payload);
      })
      .addCase(updateRoleAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = state.list.map((r) => (r.id === payload.id ? payload : r));
      })
      .addCase(deleteRoleAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = state.list.filter((r) => r.id !== payload);
      });
    addThunkStatusMatchers(builder, 'roles');
  },
});

export default roleSlice.reducer;
