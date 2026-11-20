import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getUsersAsyncThunk = createApiThunk('users/getUsers', async (params) => (await ApiRequests.getUsers(params)).data);

export const getUserStatsAsyncThunk = createApiThunk('users/getUserStats', async () => (await ApiRequests.getUserStats()).data, { silent: true });

export const getUserAsyncThunk = createApiThunk('users/getUser', async (id) => (await ApiRequests.getUser(id)).data, { silent: true });

/** { id, scope, page, append } — append=true for "Load more" */
export const getUserActivityAsyncThunk = createApiThunk('users/getUserActivity', async ({ id, scope = 'all', page = 1, limit = 15 }) => {
  const { data } = await ApiRequests.getUserActivity(id, { scope, page, limit });
  return data;
});

export const createUserAsyncThunk = createApiThunk('users/createUser', async (body) => (await ApiRequests.createUser(body)).data);

export const updateUserAsyncThunk = createApiThunk('users/updateUser', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateUser(id, body);
  toast.success('Profile updated');
  return data;
});

export const changeUserRoleAsyncThunk = createApiThunk('users/changeUserRole', async ({ id, roleId }) => {
  const { data } = await ApiRequests.changeUserRole(id, roleId);
  toast.success(`Role changed to ${data.role?.name}`);
  return data;
});

export const setUserStatusAsyncThunk = createApiThunk('users/setUserStatus', async ({ id, isActive }) => {
  const { data } = await ApiRequests.setUserStatus(id, isActive);
  toast.success(isActive ? `${data.fullName} can sign in again` : `${data.fullName} has been deactivated`);
  return data;
});

export const resetUserPasswordAsyncThunk = createApiThunk('users/resetUserPassword', async ({ id, password }) => {
  await ApiRequests.resetUserPassword(id, password);
  toast.success('Password reset. All their sessions were signed out.');
  return id;
});

export const revokeUserSessionsAsyncThunk = createApiThunk('users/revokeUserSessions', async (id) => {
  const { data } = await ApiRequests.revokeUserSessions(id);
  toast.success(data.revoked ? `Signed out of ${data.revoked} session(s)` : 'No active sessions to sign out');
  return { id, revoked: data.revoked };
});

export const resetUserTwoFactorAsyncThunk = createApiThunk('users/resetUserTwoFactor', async (id) => {
  const { data } = await ApiRequests.resetUserTwoFactor(id);
  toast.success(`Two-step verification turned off for ${data.fullName}`);
  return data;
});

export const deleteUserAsyncThunk = createApiThunk('users/deleteUser', async (id) => {
  await ApiRequests.deleteUser(id);
  toast.success('User deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 10, totalPages: 0, totalResults: 0 };

const initialState = {
  list: emptyPage,
  stats: null,
  current: null, // user on the details page
  activity: { ...emptyPage, scope: 'all' },
  ...thunkStatusState,
};

/** Merge a freshly returned user everywhere it is displayed. */
const syncUser = (state, user) => {
  state.list.results = state.list.results.map((u) => (u.id === user.id ? { ...u, ...user } : u));
  if (state.current?.id === user.id) state.current = { ...state.current, ...user };
};

const userSlice = createSlice({
  name: 'users',
  initialState,
  reducers: {
    clearCurrentUser: (state) => {
      state.current = null;
      state.activity = { ...emptyPage, scope: 'all' };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getUsersAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getUserStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(getUserAsyncThunk.pending, (state, { meta }) => {
        if (state.current?.id !== meta.arg) state.current = null;
      })
      .addCase(getUserAsyncThunk.fulfilled, (state, { payload }) => {
        state.current = payload;
      })
      .addCase(getUserActivityAsyncThunk.fulfilled, (state, { payload, meta }) => {
        const append = meta.arg.append && payload.page > 1;
        state.activity = {
          ...payload,
          scope: meta.arg.scope || 'all',
          results: append ? [...state.activity.results, ...payload.results] : payload.results,
        };
      })
      .addCase(revokeUserSessionsAsyncThunk.fulfilled, (state, { payload }) => {
        if (state.current?.id === payload.id) state.current.activeSessions = 0;
      })
      .addCase(resetUserPasswordAsyncThunk.fulfilled, (state, { payload }) => {
        if (state.current?.id === payload) state.current.activeSessions = 0;
      })
      .addCase(deleteUserAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((u) => u.id !== payload);
        state.list.totalResults = Math.max(0, state.list.totalResults - 1);
        if (state.current?.id === payload) state.current = null;
      })
      .addCase(resetUserTwoFactorAsyncThunk.fulfilled, (state, { payload }) => syncUser(state, payload))
      .addCase(setUserStatusAsyncThunk.fulfilled, (state, { payload }) => {
        syncUser(state, payload);
        if (!payload.isActive && state.current?.id === payload.id) state.current.activeSessions = 0; // deactivation signs them out
      })
      .addMatcher(
        (action) => updateUserAsyncThunk.fulfilled.match(action) || changeUserRoleAsyncThunk.fulfilled.match(action),
        (state, { payload }) => syncUser(state, payload)
      );
    addThunkStatusMatchers(builder, 'users');
  },
});

export const { clearCurrentUser } = userSlice.actions;
export default userSlice.reducer;
